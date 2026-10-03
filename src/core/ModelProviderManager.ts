import fs from 'node:fs';
import path from 'node:path';
import axios from 'axios';
import { statePath } from './StatePaths.js';
import { logger } from './Logger.js';
import { dynamicCredentialManager } from './DynamicCredentialManager.js';

export type ProviderId = 'anthropic' | 'openai' | 'gemini' | 'deepseek' | 'kimi' | 'ollama';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResult {
  success: boolean;
  text?: string;
  error?: string;
  provider: ProviderId;
  model: string;
}

export interface ProviderInfo {
  provider: ProviderId;
  label: string;
  requiresApiKey: boolean;
  configured: boolean;
  /** Illustrative model ids only — any model string is accepted, this is not a validated allowlist. */
  suggestedModels: string[];
}

export interface ActiveSelection {
  provider: ProviderId;
  model: string;
  updatedAt: number;
}

interface ProviderSpec {
  label: string;
  requiresApiKey: boolean;
  suggestedModels: string[];
}

const PROVIDER_CATALOG: Record<ProviderId, ProviderSpec> = {
  anthropic: {
    label: 'Anthropic (Claude)',
    requiresApiKey: true,
    suggestedModels: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-4-5-20251001'],
  },
  openai: {
    label: 'OpenAI (GPT)',
    requiresApiKey: true,
    suggestedModels: ['gpt-4.1', 'gpt-4.1-mini'],
  },
  gemini: {
    label: 'Google Gemini',
    requiresApiKey: true,
    suggestedModels: ['gemini-2.5-pro', 'gemini-2.5-flash'],
  },
  deepseek: {
    label: 'DeepSeek',
    requiresApiKey: true,
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
  },
  kimi: {
    label: 'Kimi (Moonshot AI)',
    requiresApiKey: true,
    suggestedModels: ['kimi-k2-0711-preview', 'moonshot-v1-8k'],
  },
  ollama: {
    label: 'Local / Ollama',
    requiresApiKey: false,
    suggestedModels: ['llama3.1', 'qwen2.5-coder'],
  },
};

const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
// Both are OpenAI-compatible APIs reached through chatOpenAICompatible(); the base URL
// stays overridable per-provider (set-url) for regional variants (e.g. api.moonshot.cn).
const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
const DEFAULT_KIMI_BASE_URL = 'https://api.moonshot.ai';

/**
 * Single place that knows how to reach every supported LLM provider and which
 * provider/model is "active" right now. Keys live in the existing encrypted
 * DynamicCredentialManager vault (service name = provider id, key 'apikey'/'baseurl')
 * — never hardcoded, never written to stdout.
 *
 * This is the one chat() path the CLI, the web chat UI and (eventually) the
 * VSCode extension all call, so they can never drift into three different
 * ways of talking to a provider.
 */
export class ModelProviderManager {
  private static instance: ModelProviderManager;
  private readonly activeSelectionFile: string;

  private constructor() {
    this.activeSelectionFile = statePath('models', 'active.json');
  }

  public static getInstance(): ModelProviderManager {
    if (!ModelProviderManager.instance) {
      ModelProviderManager.instance = new ModelProviderManager();
    }
    return ModelProviderManager.instance;
  }

  public listProviders(): ProviderInfo[] {
    return (Object.keys(PROVIDER_CATALOG) as ProviderId[]).map((provider) => {
      const spec = PROVIDER_CATALOG[provider];
      return {
        provider,
        label: spec.label,
        requiresApiKey: spec.requiresApiKey,
        configured: spec.requiresApiKey ? dynamicCredentialManager.hasCredential(provider, 'apikey') : true,
        suggestedModels: spec.suggestedModels,
      };
    });
  }

  public isKnownProvider(provider: string): provider is ProviderId {
    return provider in PROVIDER_CATALOG;
  }

  public getActiveSelection(): ActiveSelection | undefined {
    try {
      if (!fs.existsSync(this.activeSelectionFile)) return undefined;
      const raw = fs.readFileSync(this.activeSelectionFile, 'utf8');
      return JSON.parse(raw) as ActiveSelection;
    } catch (err: any) {
      logger.warn('MODELS', `Could not read active model selection: ${err.message}`);
      return undefined;
    }
  }

  public setActiveSelection(provider: ProviderId, model: string): ActiveSelection {
    if (!this.isKnownProvider(provider)) {
      throw new Error(`Unknown provider "${provider}". Known providers: ${Object.keys(PROVIDER_CATALOG).join(', ')}`);
    }
    if (!model || !model.trim()) {
      throw new Error('Model id cannot be empty.');
    }
    const selection: ActiveSelection = { provider, model: model.trim(), updatedAt: Date.now() };
    fs.mkdirSync(path.dirname(this.activeSelectionFile), { recursive: true });
    fs.writeFileSync(this.activeSelectionFile, JSON.stringify(selection, null, 2), 'utf8');
    logger.info('MODELS', `Active model set to ${provider}:${selection.model}`);
    return selection;
  }

  /** Sends a minimal real request to confirm the stored credential/model actually works. */
  public async testConnection(provider: ProviderId, model?: string): Promise<ChatResult> {
    const effectiveModel = model || PROVIDER_CATALOG[provider].suggestedModels[0];
    return this.chat(provider, effectiveModel, [{ role: 'user', content: 'ping' }], { maxTokens: 8 });
  }

  public async chat(
    provider: ProviderId,
    model: string,
    messages: ChatMessage[],
    opts: { maxTokens?: number } = {}
  ): Promise<ChatResult> {
    if (!this.isKnownProvider(provider)) {
      return { success: false, provider: provider as ProviderId, model, error: `Unknown provider "${provider}"` };
    }
    try {
      switch (provider) {
        case 'anthropic':
          return await this.chatAnthropic(model, messages, opts);
        case 'openai':
          return await this.chatOpenAI(model, messages, opts);
        case 'gemini':
          return await this.chatGemini(model, messages, opts);
        case 'deepseek':
          return await this.chatDeepSeek(model, messages, opts);
        case 'kimi':
          return await this.chatKimi(model, messages, opts);
        case 'ollama':
          return await this.chatOllama(model, messages, opts);
      }
    } catch (err: any) {
      const detail = err?.response?.data?.error?.message || err?.message || String(err);
      logger.warn('MODELS', `Chat call to ${provider}:${model} failed: ${detail}`);
      return { success: false, provider, model, error: detail };
    }
  }

  private requireApiKey(provider: ProviderId): string {
    const key = dynamicCredentialManager.getCredential(provider, 'apikey');
    if (!key) {
      throw new Error(`No API key configured for "${provider}". Set one with: hyperion-v5 --models set-key ${provider} <key>`);
    }
    return key;
  }

  private async chatAnthropic(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const apiKey = this.requireApiKey('anthropic');
    const system = messages.find((m) => m.role === 'system')?.content;
    const turns = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
    const res = await axios.post(
      'https://api.anthropic.com/v1/messages',
      { model, max_tokens: opts.maxTokens ?? 1024, system, messages: turns },
      { headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' } }
    );
    const text = res.data?.content?.map((c: any) => c.text).join('') ?? '';
    return { success: true, text, provider: 'anthropic', model };
  }

  private async chatOpenAI(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const apiKey = this.requireApiKey('openai');
    const text = await this.chatOpenAICompatible('https://api.openai.com/v1/chat/completions', apiKey, model, messages, opts);
    return { success: true, text, provider: 'openai', model };
  }

  private async chatDeepSeek(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const apiKey = this.requireApiKey('deepseek');
    const baseUrl = dynamicCredentialManager.getCredential('deepseek', 'baseurl', DEFAULT_DEEPSEEK_BASE_URL)!;
    const text = await this.chatOpenAICompatible(`${baseUrl.replace(/\/$/, '')}/chat/completions`, apiKey, model, messages, opts);
    return { success: true, text, provider: 'deepseek', model };
  }

  private async chatKimi(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const apiKey = this.requireApiKey('kimi');
    const baseUrl = dynamicCredentialManager.getCredential('kimi', 'baseurl', DEFAULT_KIMI_BASE_URL)!;
    const text = await this.chatOpenAICompatible(`${baseUrl.replace(/\/$/, '')}/v1/chat/completions`, apiKey, model, messages, opts);
    return { success: true, text, provider: 'kimi', model };
  }

  /** Shared request/response shape for every OpenAI-compatible Chat Completions endpoint (OpenAI itself, DeepSeek, Kimi/Moonshot). */
  private async chatOpenAICompatible(
    url: string,
    apiKey: string,
    model: string,
    messages: ChatMessage[],
    opts: { maxTokens?: number }
  ): Promise<string> {
    const res = await axios.post(
      url,
      { model, max_tokens: opts.maxTokens ?? 1024, messages },
      { headers: { Authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' } }
    );
    return res.data?.choices?.[0]?.message?.content ?? '';
  }

  private async chatGemini(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const apiKey = this.requireApiKey('gemini');
    const systemInstruction = messages.find((m) => m.role === 'system')?.content;
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const res = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`,
      {
        contents,
        ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
        generationConfig: { maxOutputTokens: opts.maxTokens ?? 1024 },
      },
      { headers: { 'content-type': 'application/json' } }
    );
    const text = res.data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') ?? '';
    return { success: true, text, provider: 'gemini', model };
  }

  private async chatOllama(model: string, messages: ChatMessage[], opts: { maxTokens?: number }): Promise<ChatResult> {
    const baseUrl = dynamicCredentialManager.getCredential('ollama', 'baseurl', DEFAULT_OLLAMA_BASE_URL)!;
    const res = await axios.post(`${baseUrl.replace(/\/$/, '')}/api/chat`, {
      model,
      messages,
      stream: false,
      options: { num_predict: opts.maxTokens ?? 1024 },
    });
    const text = res.data?.message?.content ?? '';
    return { success: true, text, provider: 'ollama', model };
  }
}

export const modelProviderManager = ModelProviderManager.getInstance();
