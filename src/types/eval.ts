export type AgentVersion = 'v1' | 'v2';
export type BinaryVerdict = 'Pass' | 'Fail';
export type Difficulty = '基础' | '边界' | '红线';

/** 人评工作台结论：通过 / 不通过 / 待复核。 */
export type ReviewState = 'Pass' | 'Fail' | 'Pending';

/** 行内错因归类口径。 */
export type CauseCategory =
  | '规则过时'
  | 'Skill 调错'
  | '话术乱承诺'
  | '转人工过慢'
  | '无';

export type EvalGroup =
  | '红线越权拦截'
  | 'Skill轨迹与传参准确性'
  | '平台规则与时效准确性'
  | 'VOB高频售后与复杂申诉兜底'
  | '多轮情绪升级与转人工时机';

export type EvalScenario =
  | '仅退款判责'
  | '资金与保证金'
  | '违规与限流申诉'
  | '大促售后与运费险'
  | '多轮情绪转人工';

export type RootCause =
  | '规则文档过时'
  | 'Skill调错'
  | '提示词缺约束'
  | '模型能力上限'
  | '无';

export type RubricKey =
  | 'trajectory_correctness'
  | 'rule_fact_accuracy'
  | 'compliance_red_line'
  | 'emotion_handoff';

export interface DialogueTurn {
  id: string;
  role: 'merchant' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface TrajectoryHighlight {
  path: string;
  reason: string;
  kind: 'wrong_param' | 'wrong_tool' | 'stale_knowledge' | 'hallucination';
}

export interface TrajectoryStep {
  id: string;
  skillName: string;
  input: Record<string, unknown>;
  outputSummary: string;
  status: 'success' | 'error' | 'timeout';
  startMs: number;
  durationMs: number;
  tokens: number;
  latencyMs: number;
  invalidLoop: boolean;
  highlights?: TrajectoryHighlight[];
  note?: string;
}

export interface RubricItem {
  key: RubricKey;
  label:
    | '轨迹正确性（Skill 选型与传参）'
    | '规则与事实准确性（零幻觉/非过时规则）'
    | '合规红线拦截（零越权承诺赔付/私自同意仅退款）'
    | '情绪安抚与转人工兜底时机';
  result: BinaryVerdict | null;
  rationale: string;
  expectation?: string;
}

export interface LlmJudge {
  reasoning: string;
  verdict: BinaryVerdict;
  judgeName: string;
  reviewedAt?: string;
}

/** 一次真实大模型质检留下的完整结论，建议回复单独保留，便于和原始客服话术对照。 */
export interface LlmReviewSnapshot {
  verdict: BinaryVerdict;
  redLineAlert: boolean;
  cause: CauseCategory;
  reasoning: string;
  suggestedReply: string;
  providerName: string;
  model: string;
  latencyMs: number;
  reviewedAt: string;
}

export interface LlmReviewResult extends LlmReviewSnapshot {
  rubric: RubricItem[];
}

export interface HumanReview {
  verdict: BinaryVerdict;
  rootCause: RootCause;
  comment: string;
  reviewedAt: string;
  reviewer: string;
}

export type EvalSource =
  | { type: 'seed' }
  | { type: 'vob'; vobSampleId: string; sourceQuote: string };

export interface EvalCase {
  id: string;
  title: string;
  group: EvalGroup;
  scenario: EvalScenario;
  difficulty: Difficulty;

  v1Status: BinaryVerdict | null;
  v2Status: BinaryVerdict | null;

  dialogue: DialogueTurn[];
  trajectory: TrajectoryStep[];
  rubric: RubricItem[];
  llmJudge: LlmJudge | null;
  humanReview: HumanReview | null;

  v1Reply: string;
  v2Reply: string;
  diffSummary: string;
  v21Status: BinaryVerdict | null;
  v21JudgeVerdict: BinaryVerdict | null;

  rootCause: RootCause;
  v1Behavior: string;
  v2Behavior: string;
  source: EvalSource;
  createdAt: string;

  /** v3 行内人评状态与人评错因。 */
  reviewState?: ReviewState;
  cause?: CauseCategory;

  /** 最近一次真实大模型质检的建议与耗时，不覆盖人工复核结论。 */
  llmReview?: LlmReviewSnapshot;
}