import { TokenEconomizer } from '../core/TokenEconomizer.js';

export interface UIStateSnapshot {
  timestamp: number;
  url: string;
  elementsCount: number;
  signatures: string[];
  hasDialogOrToast: boolean;
  visualHash?: string;
}

export interface MutationVerdict {
  mutated: boolean;
  confidence: number;
  reasons: string[];
  alert?: 'ANTI_SELF_DECEPTION_TRIGGERED';
  actionableHint?: string;
}

export class AntiSelfDeception {
  private static instance: AntiSelfDeception;

  public static getInstance(): AntiSelfDeception {
    if (!AntiSelfDeception.instance) {
      AntiSelfDeception.instance = new AntiSelfDeception();
    }
    return AntiSelfDeception.instance;
  }

  public createSnapshot(
    url: string,
    elements: Array<{ sid: number; text: string; role?: string; tagName?: string }>,
    visualHash?: string
  ): UIStateSnapshot {
    const signatures = elements.map((e) => `${e.sid}:${e.tagName || ''}:${e.role || ''}:${e.text.slice(0, 20)}`);
    const hasDialogOrToast = elements.some((e) => {
      const r = (e.role || '').toLowerCase();
      const t = (e.text || '').toLowerCase();
      return r === 'alert' || r === 'dialog' || r === 'modal' || t.includes('guardado') || t.includes('éxito') || t.includes('error');
    });

    return {
      timestamp: Date.now(),
      url,
      elementsCount: elements.length,
      signatures,
      hasDialogOrToast,
      visualHash,
    };
  }

  /**
   * Compares Pre-Action and Post-Action UI states to guarantee that a physical or semantic
   * change actually took place before the AI is allowed to declare success.
   */
  public evaluateMutation(pre: UIStateSnapshot, post: UIStateSnapshot): MutationVerdict {
    const reasons: string[] = [];

    // Vector 1: URL Navigation
    if (pre.url !== post.url) {
      reasons.push(`URL mutated from ${pre.url} to ${post.url}`);
    }

    // Vector 2: Element Count Change
    if (pre.elementsCount !== post.elementsCount) {
      reasons.push(`DOM interactable count changed (${pre.elementsCount} -> ${post.elementsCount})`);
    }

    // Vector 3: Semantic Signatures Delta
    const preSet = new Set(pre.signatures);
    const newItems = post.signatures.filter((s) => !preSet.has(s));
    if (newItems.length > 0) {
      reasons.push(`${newItems.length} new or mutated DOM elements appeared`);
    }

    // Vector 4: Dialog or Toast Notification
    if (!pre.hasDialogOrToast && post.hasDialogOrToast) {
      reasons.push('New modal, alert, or toast dialog detected on screen');
    }

    // Vector 5: Perceptual Visual Hash (if provided) — dormant in practice.
    // The only real caller, BrowserOverlayTools.clickBadge(), never supplies
    // a visualHash to createSnapshot(), so this vector never actually runs
    // today; only the 4 DOM-diff vectors above do. Wire a real screenshot
    // pHash in from clickBadge() (desktopVisionEngine/foveatedVisionPipeline
    // already have the capture+hash logic) to activate it for real.
    if (pre.visualHash && post.visualHash) {
      const isIdentical = TokenEconomizer.isVisualStateIdentical(pre.visualHash, post.visualHash);
      if (!isIdentical) {
        reasons.push('Visual frame perceptual hash delta detected (> 2% pixel change)');
      }
    }

    if (reasons.length > 0) {
      return {
        mutated: true,
        confidence: Math.min(1.0, 0.5 + reasons.length * 0.2),
        reasons,
      };
    }

    // ANTI-SELF-DECEPTION TRIGGERED: Zero mutation occurred
    return {
      mutated: false,
      confidence: 1.0,
      reasons: ['Zero DOM mutation, zero URL change, and identical element signatures detected'],
      alert: 'ANTI_SELF_DECEPTION_TRIGGERED',
      actionableHint: 'The action had no observable effect. Do NOT declare success. Fall back to physical Win32 mouse click, scroll to bring target into viewport, or verify element selector.',
    };
  }
}

export const antiSelfDeception = AntiSelfDeception.getInstance();
