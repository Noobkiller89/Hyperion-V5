/**
 * 🏛️ AgentTypes.ts
 * ============================================================================
 * Strongly-typed contracts, interfaces, and DTOs for the 3-Tier Multi-Agent Swarm.
 * Standardizes the 4-Tier Cognitive Cascade (Playbook -> DeltaRepair -> Swarm DAG -> Synthesis).
 * ============================================================================
 */

export type AgentDomain = 'web' | 'desktop' | 'mobile' | 'enterprise';

export type ExecutionTier =
  | 'TIER_0_PLAYBOOK'
  | 'TIER_1_DELTA_REPAIR'
  | 'TIER_2_SWARM_DAG'
  | 'TIER_3_AUTO_SYNTHESIS';

export interface ExecutionContext {
  traceId: string;
  domain?: AgentDomain;
  action: string;
  params: Record<string, any>;
  blackboard?: any;
  stepId?: string;
  retryCount?: number;
}

export interface ExecutionOutput {
  success: boolean;
  data?: any;
  error?: string;
  durationMs: number;
  artifacts?: string[];
  remediated?: boolean;
}

/**
 * NOTE (honesty gap, tracked in _docs/PLAN_DE_REMEDIACION_FASES.md FASE R7):
 * subchiefs generally call each executor's own domain-specific convenience
 * methods directly (e.g. `odooAccountingExecutor.reconcileInvoice(...)`)
 * rather than going through this execute()/validate()/compensate()
 * contract, so most executors' validate()/compensate() implementations —
 * including genuinely-written Saga rollback logic in several of them — are
 * unreachable from any live dispatch path today. Only add a case that
 * routes through the generic contract when you've confirmed nothing else
 * already handles that action via a direct method call.
 */
export interface ITacticalExecutor {
  readonly id: string;
  readonly domain: AgentDomain;
  readonly description: string;
  readonly capabilities: string[];
  execute(context: ExecutionContext): Promise<ExecutionOutput>;
  validate?(context: ExecutionContext): Promise<boolean>;
  compensate?(context: ExecutionContext): Promise<boolean>;
}

export interface SubchiefHealth {
  domain: AgentDomain;
  status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE';
  surfaceReady: boolean;
  activeExecutors: string[];
  latencyMs: number;
  lastIncident?: string;
}

export interface SubchiefDirective {
  action: string;
  traceId?: string;
  params?: Record<string, any>;
  [key: string]: any;
}

export interface SubchiefExecutionResult {
  success: boolean;
  domain: AgentDomain;
  action: string;
  data?: any;
  error?: string;
  durationMs: number;
  traceId?: string;
  remediated?: boolean;
  artifacts?: string[];
}

export interface ISubchief {
  readonly id: string;
  readonly domain: AgentDomain;
  readonly capabilities: string[];
  getHealth(): Promise<SubchiefHealth>;
  executeDirective(directive: SubchiefDirective | any, params?: Record<string, any>): Promise<SubchiefExecutionResult | any>;
  compensateDirective?(directive: SubchiefDirective | any): Promise<boolean>;
  selfHeal(incidentDescription: string): Promise<boolean>;
}

export interface OrchestrationStep {
  id: string;
  domain: AgentDomain;
  action: string;
  params: Record<string, any>;
  critical?: boolean;
  compensatedBy?: { domain: AgentDomain; action: string; params: Record<string, any> };
}

export interface OrchestrationPlan {
  traceId: string;
  goal: string;
  tier: ExecutionTier;
  steps: OrchestrationStep[];
  plannedAt: number;
  matchedPlaybook?: string;
}

export interface OrchestrationResult {
  success: boolean;
  traceId: string;
  goal: string;
  tierUsed: ExecutionTier;
  stepsExecuted: number;
  totalPlannedSteps: number;
  subchiefsInvolved: string[];
  finalReport: string;
  durationMs: number;
  tokensSaved: number;
  stepReports: Array<{ stepId: string; domain: string; success: boolean; data?: any; error?: string }>;
  compensatedSteps?: string[];
  synthesizedPlaybook?: string;
}
