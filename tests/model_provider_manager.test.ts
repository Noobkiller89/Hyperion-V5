import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { modelProviderManager } from '../src/core/ModelProviderManager.js';
import { dynamicCredentialManager } from '../src/core/DynamicCredentialManager.js';

vi.mock('axios');

describe('ModelProviderManager', () => {
  beforeEach(() => {
    vi.mocked(axios.post).mockReset();
    dynamicCredentialManager.deleteCredential('anthropic', 'apikey');
    dynamicCredentialManager.deleteCredential('openai', 'apikey');
    dynamicCredentialManager.deleteCredential('gemini', 'apikey');
    dynamicCredentialManager.deleteCredential('deepseek', 'apikey');
    dynamicCredentialManager.deleteCredential('deepseek', 'baseurl');
    dynamicCredentialManager.deleteCredential('kimi', 'apikey');
    dynamicCredentialManager.deleteCredential('kimi', 'baseurl');
    dynamicCredentialManager.deleteCredential('ollama', 'baseurl');
  });

  it('lists every known provider with configured=false until a key is set', () => {
    const providers = modelProviderManager.listProviders();
    const ids = providers.map((p) => p.provider);
    expect(ids).toEqual(['anthropic', 'openai', 'gemini', 'deepseek', 'kimi', 'ollama']);
    expect(providers.find((p) => p.provider === 'anthropic')?.configured).toBe(false);
    expect(providers.find((p) => p.provider === 'deepseek')?.configured).toBe(false);
    expect(providers.find((p) => p.provider === 'kimi')?.configured).toBe(false);
    expect(providers.find((p) => p.provider === 'ollama')?.configured).toBe(true); // no key required
  });

  it('reflects a stored API key as configured', () => {
    dynamicCredentialManager.setCredential('openai', 'apikey', 'sk-test-12345', false);
    const providers = modelProviderManager.listProviders();
    expect(providers.find((p) => p.provider === 'openai')?.configured).toBe(true);
  });

  it('persists and reloads the active model selection', () => {
    expect(modelProviderManager.getActiveSelection()).toBeUndefined();
    const selection = modelProviderManager.setActiveSelection('anthropic', 'claude-sonnet-5-5');
    expect(selection.provider).toBe('anthropic');
    expect(selection.model).toBe('claude-sonnet-5-5');

    const reread = modelProviderManager.getActiveSelection();
    expect(reread?.provider).toBe('anthropic');
    expect(reread?.model).toBe('claude-sonnet-5-5');
  });

  it('rejects an unknown provider when setting the active selection', () => {
    expect(() => modelProviderManager.setActiveSelection('not-a-provider' as any, 'x')).toThrow(/Unknown provider/);
  });

  it('fails a chat call with a clear error when no key is configured', async () => {
    const result = await modelProviderManager.chat('anthropic', 'claude-sonnet-5-5', [{ role: 'user', content: 'hi' }]);
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/No API key configured/);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('calls the Anthropic Messages API with the stored key and returns the text', async () => {
    dynamicCredentialManager.setCredential('anthropic', 'apikey', 'sk-ant-secret', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { content: [{ type: 'text', text: 'pong' }] } });

    const result = await modelProviderManager.chat('anthropic', 'claude-sonnet-5-5', [{ role: 'user', content: 'ping' }]);

    expect(result).toEqual({ success: true, text: 'pong', provider: 'anthropic', model: 'claude-sonnet-5-5' });
    const [url, body, config] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((body as any).model).toBe('claude-sonnet-5-5');
    expect((config as any).headers['x-api-key']).toBe('sk-ant-secret');
  });

  it('calls the OpenAI chat completions API with a Bearer token', async () => {
    dynamicCredentialManager.setCredential('openai', 'apikey', 'sk-openai-secret', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { choices: [{ message: { content: 'pong' } }] } });

    const result = await modelProviderManager.chat('openai', 'gpt-4.1', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(true);
    expect(result.text).toBe('pong');
    const [, , config] = vi.mocked(axios.post).mock.calls[0];
    expect((config as any).headers.Authorization).toBe('Bearer sk-openai-secret');
  });

  it('calls the Gemini generateContent endpoint with the key as a query param', async () => {
    dynamicCredentialManager.setCredential('gemini', 'apikey', 'gemini-secret', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { candidates: [{ content: { parts: [{ text: 'pong' }] } }] } });

    const result = await modelProviderManager.chat('gemini', 'gemini-2.5-flash', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(true);
    expect(result.text).toBe('pong');
    const [url] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toContain('key=gemini-secret');
  });

  it('calls the DeepSeek OpenAI-compatible endpoint with a Bearer token', async () => {
    dynamicCredentialManager.setCredential('deepseek', 'apikey', 'sk-deepseek-secret', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { choices: [{ message: { content: 'pong' } }] } });

    const result = await modelProviderManager.chat('deepseek', 'deepseek-chat', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(true);
    expect(result.text).toBe('pong');
    const [url, , config] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('https://api.deepseek.com/chat/completions');
    expect((config as any).headers.Authorization).toBe('Bearer sk-deepseek-secret');
  });

  it('respects a custom DeepSeek base URL credential', async () => {
    dynamicCredentialManager.setCredential('deepseek', 'apikey', 'sk-deepseek-secret', false);
    dynamicCredentialManager.setCredential('deepseek', 'baseurl', 'https://proxy.local/deepseek', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { choices: [{ message: { content: 'pong' } }] } });

    await modelProviderManager.chat('deepseek', 'deepseek-chat', [{ role: 'user', content: 'ping' }]);

    const [url] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('https://proxy.local/deepseek/chat/completions');
  });

  it('calls the Kimi/Moonshot OpenAI-compatible endpoint with a Bearer token', async () => {
    dynamicCredentialManager.setCredential('kimi', 'apikey', 'sk-kimi-secret', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { choices: [{ message: { content: 'pong' } }] } });

    const result = await modelProviderManager.chat('kimi', 'kimi-k2-0711-preview', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(true);
    expect(result.text).toBe('pong');
    const [url, , config] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('https://api.moonshot.ai/v1/chat/completions');
    expect((config as any).headers.Authorization).toBe('Bearer sk-kimi-secret');
  });

  it('respects a custom Kimi base URL credential (e.g. the China endpoint)', async () => {
    dynamicCredentialManager.setCredential('kimi', 'apikey', 'sk-kimi-secret', false);
    dynamicCredentialManager.setCredential('kimi', 'baseurl', 'https://api.moonshot.cn', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { choices: [{ message: { content: 'pong' } }] } });

    await modelProviderManager.chat('kimi', 'moonshot-v1-8k', [{ role: 'user', content: 'ping' }]);

    const [url] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('https://api.moonshot.cn/v1/chat/completions');
  });

  it('calls Ollama locally without requiring any credential', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { message: { content: 'pong' } } });

    const result = await modelProviderManager.chat('ollama', 'llama3.1', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(true);
    const [url] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('http://127.0.0.1:11434/api/chat');
  });

  it('respects a custom Ollama base URL credential', async () => {
    dynamicCredentialManager.setCredential('ollama', 'baseurl', 'http://192.168.1.50:11434', false);
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { message: { content: 'pong' } } });

    await modelProviderManager.chat('ollama', 'llama3.1', [{ role: 'user', content: 'ping' }]);

    const [url] = vi.mocked(axios.post).mock.calls[0];
    expect(url).toBe('http://192.168.1.50:11434/api/chat');
  });

  it('surfaces the provider API error message instead of throwing', async () => {
    dynamicCredentialManager.setCredential('openai', 'apikey', 'sk-bad', false);
    vi.mocked(axios.post).mockRejectedValueOnce({ response: { data: { error: { message: 'invalid_api_key' } } } });

    const result = await modelProviderManager.chat('openai', 'gpt-4.1', [{ role: 'user', content: 'ping' }]);

    expect(result.success).toBe(false);
    expect(result.error).toBe('invalid_api_key');
  });
});
