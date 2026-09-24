import { whatsAppTools, WhatsAppMessageRequest } from '../tools/WhatsAppTools.js';
import { gmailTools, GmailSendRequest } from '../tools/GmailTools.js';
import { geminiTools, GeminiPromptRequest } from '../tools/GeminiTools.js';
import { socialTools, MetaPostRequest, TikTokPostRequest } from '../tools/SocialTools.js';
import { logger } from '../../core/Logger.js';

export interface B2bExecutionResult {
  success: boolean;
  platform: string;
  message: string;
  evidence?: any;
  verified?: boolean;
}

export class B2bAutomationEngine {
  private static instance: B2bAutomationEngine;

  public static getInstance(): B2bAutomationEngine {
    if (!B2bAutomationEngine.instance) {
      B2bAutomationEngine.instance = new B2bAutomationEngine();
    }
    return B2bAutomationEngine.instance;
  }

  /**
   * WhatsApp Web automation with human typing, zero-popup upload, and double-check (✓✓) assertion.
   */
  public async sendWhatsApp(
    recipient: string,
    messageText: string,
    attachmentPath?: string,
    skipIfAlreadySentToday: boolean = false
  ): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating WhatsApp dispatch to WhatsAppTools: ${recipient}`);

    const res = await whatsAppTools.sendWhatsAppMessage({
      recipient,
      message: messageText,
      mediaPath: attachmentPath,
      skipIfAlreadySentToday,
    });

    return {
      success: res.success,
      platform: 'whatsapp',
      message: res.success
        ? `Message dispatched to ${res.recipient} (State: ${res.state})`
        : `WhatsApp dispatch failed: ${res.error}`,
      evidence: {
        state: res.state,
        verified: res.verified,
        tokensSaved: res.tokensSaved,
        timestamp: res.timestamp,
      },
      verified: res.verified,
    };
  }

  /**
   * Google Gemini Web UI prompt injection, stream detection, and markdown extraction.
   */
  public async promptGemini(promptText: string, saveToVault: boolean = true): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating Gemini prompt to GeminiTools: ${promptText.substring(0, 30)}...`);

    const res = await geminiTools.promptGemini({
      prompt: promptText,
      saveToVault,
    });

    return {
      success: res.success,
      platform: 'gemini',
      message: res.success ? 'Gemini prompt executed successfully' : `Gemini error: ${res.error}`,
      evidence: {
        responseText: res.responseMarkdown,
        savedVaultPath: res.savedVaultPath,
        tokensSaved: res.tokensSaved,
      },
      verified: res.success,
    };
  }

  /**
   * Gmail Web automation: compose, type subject/body, attach, and dispatch (Rule 15 foreground fallback).
   */
  public async sendGmail(
    recipient: string,
    subject: string,
    bodyText: string,
    attachmentPath?: string,
    cc?: string
  ): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating Gmail dispatch to GmailTools: ${recipient} (Rule 15 fallback)`);

    const res = await gmailTools.sendGmail({
      to: recipient,
      cc,
      subject,
      body: bodyText,
      attachments: attachmentPath ? [attachmentPath] : undefined,
    });

    return {
      success: res.success,
      platform: 'gmail',
      message: res.success
        ? `Gmail dispatched to ${res.to} with toast verification`
        : `Gmail dispatch failed: ${res.error}`,
      evidence: {
        toastDetected: res.toastDetected,
        verified: res.verified,
        tokensSaved: res.tokensSaved,
      },
      verified: res.verified,
    };
  }

  /**
   * Facebook Page post creation via Meta Business Suite.
   */
  public async postToFacebook(content: string, imagePath?: string): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating Facebook post to SocialTools`);

    const res = await socialTools.postToMeta({
      caption: content,
      imagePaths: imagePath ? [imagePath] : undefined,
      platforms: ['facebook'],
    });

    return {
      success: res.success,
      platform: 'facebook',
      message: res.success ? 'Facebook post published successfully' : `Facebook error: ${res.error}`,
      evidence: { verified: res.verified, tokensSaved: res.tokensSaved },
      verified: res.verified,
    };
  }

  /**
   * Instagram post publishing via Meta Business Suite.
   */
  public async postToInstagram(caption: string, imagePath: string): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating Instagram post to SocialTools`);

    const res = await socialTools.postToMeta({
      caption,
      imagePaths: [imagePath],
      platforms: ['instagram'],
    });

    return {
      success: res.success,
      platform: 'instagram',
      message: res.success ? 'Instagram post published successfully' : `Instagram error: ${res.error}`,
      evidence: { verified: res.verified, tokensSaved: res.tokensSaved },
      verified: res.verified,
    };
  }

  /**
   * TikTok video publishing via TikTok Creator Studio Web.
   */
  public async postToTikTok(videoPath: string, caption: string): Promise<B2bExecutionResult> {
    logger.info('B2B', `Delegating TikTok post to SocialTools`);

    const res = await socialTools.postToTikTok({
      videoPath,
      title: caption,
    });

    return {
      success: res.success,
      platform: 'tiktok',
      message: res.success ? 'TikTok video published successfully' : `TikTok error: ${res.error}`,
      evidence: { verified: res.verified, tokensSaved: res.tokensSaved },
      verified: res.verified,
    };
  }

  /**
   * Universal social post dispatcher.
   */
  public async postSocial(
    platform: 'facebook' | 'instagram' | 'tiktok',
    caption: string,
    mediaPath?: string
  ): Promise<B2bExecutionResult> {
    if (platform === 'tiktok') {
      return this.postToTikTok(mediaPath || '', caption);
    }
    if (platform === 'instagram') {
      return this.postToInstagram(caption, mediaPath || '');
    }
    return this.postToFacebook(caption, mediaPath);
  }
}

export const b2bAutomationEngine = B2bAutomationEngine.getInstance();
