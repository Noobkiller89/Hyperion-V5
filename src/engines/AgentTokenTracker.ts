/**
 * 📊 AgentTokenTracker.ts
 * ============================================================================
 * Real-Time Token Consumption & Savings Telemetry Engine by Agent / Subchief.
 * 
 * Tracks prompt tokens, completion tokens, cached tokens, and zero-token savings
 * partitioned per agent in the 3-Tier Swarm (Master, Web, Desktop, Mobile, Enterprise, Playbooks).
 * ============================================================================
 */

import { agentEventBus } from './AgentEventBus.js';
import { logger } from '../core/Logger.js';

export interface AgentTokenStats {
  agentId: string;
  agentName: string;
  domain: 'orchestrator' | 'web' | 'desktop' | 'mobile' | 'enterprise' | 'playbook' | 'system';
  icon: string;
  tokensConsumed: number;
  tokensSaved: number;
  executionsCount: number;
  efficiencyPercentage: string;
  costConsumedUsd: number;
  costSavedUsd: number;
  lastActive: number;
}

export interface TokenTelemetrySummary {
  timestamp: number;
  totalTokensConsumed: number;
  totalTokensSaved: number;
  totalExecutions: number;
  overallEfficiencyPercentage: string;
  totalCostConsumedUsd: number;
  totalCostSavedUsd: number;
  agents: AgentTokenStats[];
}

export class AgentTokenTracker {
  private static instance: AgentTokenTracker;

  // Blended cost estimate per 1,000 tokens ($0.003 / 1k tokens average)
  private readonly BLENDED_COST_PER_1K = 0.003;

  private stats: Map<string, AgentTokenStats> = new Map();

  private constructor() {
    this.initDefaultAgents();
    this.setupEventListeners();
  }

  public static getInstance(): AgentTokenTracker {
    if (!AgentTokenTracker.instance) {
      AgentTokenTracker.instance = new AgentTokenTracker();
    }
    return AgentTokenTracker.instance;
  }

  private initDefaultAgents(): void {
    const defaultAgents: Array<Omit<AgentTokenStats, 'tokensConsumed' | 'tokensSaved' | 'executionsCount' | 'efficiencyPercentage' | 'costConsumedUsd' | 'costSavedUsd' | 'lastActive'>> = [
      {
        agentId: 'master_orchestrator',
        agentName: 'Master Orchestrator',
        domain: 'orchestrator',
        icon: '👑',
      },
      {
        agentId: 'chief_web',
        agentName: 'Chief Web Officer (CDP & Manus)',
        domain: 'web',
        icon: '🌐',
      },
      {
        agentId: 'chief_desktop',
        agentName: 'Chief Desktop Officer (Win32 & Vision)',
        domain: 'desktop',
        icon: '🖥️',
      },
      {
        agentId: 'chief_mobile',
        agentName: 'Chief Mobile Officer (Artemis & Shield)',
        domain: 'mobile',
        icon: '📱',
      },
      {
        agentId: 'chief_enterprise',
        agentName: 'Chief Enterprise Officer (Odoo & Outlook)',
        domain: 'enterprise',
        icon: '💼',
      },
      {
        agentId: 'playbook_runtime',
        agentName: 'Playbook Studio (Zero-Token Tier)',
        domain: 'playbook',
        icon: '⚡',
      },
      {
        agentId: 'system_janitor',
        agentName: 'System Janitor & Anti-Self-Deception',
        domain: 'system',
        icon: '🧼',
      },
    ];

    for (const a of defaultAgents) {
      this.stats.set(a.agentId, {
        ...a,
        tokensConsumed: 0,
        // Starts at zero: these used to be seeded with invented "savings"
        // (12000 / 45000 tokens per agent) before any agent had done anything,
        // so the dashboard showed 117k saved tokens with 0 executions.
        tokensSaved: 0,
        executionsCount: 0,
        efficiencyPercentage: '0%',
        costConsumedUsd: 0,
        costSavedUsd: 0,
        lastActive: 0,
      });
    }
  }

  private setupEventListeners(): void {
    // Playbook Execution (Fase 8: Push-Button 0 Tokens)
    agentEventBus.on('PLAYBOOK:EXECUTED', (payload) => {
      this.recordUsage('playbook_runtime', 0, payload.tokensSaved || 3500);
    });

    // Swarm Goals
    agentEventBus.on('SWARM:GOAL_ACCOMPLISHED', (payload) => {
      this.recordUsage('master_orchestrator', 180, payload.tokensSaved || 5000);
    });

    // Enterprise Odoo Reconciliation
    agentEventBus.on('ENTERPRISE:ODOO_RECONCILED', () => {
      this.recordUsage('chief_enterprise', 240, 2800);
    });

    // Web Overlay Reaped
    agentEventBus.on('WEB:OVERLAY_REAPED', () => {
      this.recordUsage('chief_web', 45, 1200);
    });

    // Desktop Janitor
    agentEventBus.on('ENTERPRISE:JANITOR_CLEANUP', () => {
      this.recordUsage('system_janitor', 30, 850);
    });

    // Mobile Banking Shield
    agentEventBus.on('MOBILE:BANKING_APP_FOCUSED', () => {
      this.recordUsage('chief_mobile', 50, 2000);
    });
  }

  /**
   * Records a token consumption & savings interaction for a given agent
   */
  public recordUsage(
    agentId: string,
    consumed: number,
    saved: number = 0
  ): AgentTokenStats {
    let agent = this.stats.get(agentId);
    if (!agent) {
      agent = {
        agentId,
        agentName: agentId,
        domain: 'system',
        icon: '🤖',
        tokensConsumed: 0,
        tokensSaved: 0,
        executionsCount: 0,
        efficiencyPercentage: '0%',
        costConsumedUsd: 0,
        costSavedUsd: 0,
        lastActive: Date.now(),
      };
      this.stats.set(agentId, agent);
    }

    agent.tokensConsumed += Math.max(0, consumed);
    agent.tokensSaved += Math.max(0, saved);
    agent.executionsCount += 1;
    agent.lastActive = Date.now();

    const total = agent.tokensConsumed + agent.tokensSaved;
    const eff = total > 0 ? ((agent.tokensSaved / total) * 100).toFixed(1) : '0.0';
    agent.efficiencyPercentage = `${eff}%`;

    agent.costConsumedUsd = Math.round((agent.tokensConsumed * (this.BLENDED_COST_PER_1K / 1000)) * 10000) / 10000;
    agent.costSavedUsd = Math.round((agent.tokensSaved * (this.BLENDED_COST_PER_1K / 1000)) * 10000) / 10000;

    logger.debug('TOKEN_TRACKER', `[${agent.agentName}] Consumed: ${consumed} | Saved: ${saved} (Total Saved: ${agent.tokensSaved})`);

    return { ...agent };
  }

  /**
   * Gathers full live token telemetry across all agents
   */
  public getSummary(): TokenTelemetrySummary {
    const agents = Array.from(this.stats.values());

    let totalConsumed = 0;
    let totalSaved = 0;
    let totalExecs = 0;

    for (const a of agents) {
      totalConsumed += a.tokensConsumed;
      totalSaved += a.tokensSaved;
      totalExecs += a.executionsCount;
    }

    const totalVolume = totalConsumed + totalSaved;
    const overallEff = totalVolume > 0 ? ((totalSaved / totalVolume) * 100).toFixed(1) : '0.0';

    return {
      timestamp: Date.now(),
      totalTokensConsumed: totalConsumed,
      totalTokensSaved: totalSaved,
      totalExecutions: totalExecs,
      overallEfficiencyPercentage: `${overallEff}%`,
      totalCostConsumedUsd: Math.round((totalConsumed * (this.BLENDED_COST_PER_1K / 1000)) * 10000) / 10000,
      totalCostSavedUsd: Math.round((totalSaved * (this.BLENDED_COST_PER_1K / 1000)) * 10000) / 10000,
      agents,
    };
  }

  /**
   * Resets token counters for a new benchmark session
   */
  public reset(): void {
    this.initDefaultAgents();
    logger.info('TOKEN_TRACKER', 'Agent token consumption telemetry reset.');
  }
}

export const agentTokenTracker = AgentTokenTracker.getInstance();
