import type {
  CauseCategory,
  EvalCase,
  EvalScenario,
  ReviewState,
  RootCause,
  RubricKey,
} from '../types/eval';
import type { L1Tag, VobSample } from '../types/vob';

export const ROOT_CAUSE_TO_CATEGORY: Record<RootCause, CauseCategory> = {
  规则文档过时: '规则过时',
  Skill调错: 'Skill 调错',
  提示词缺约束: '话术乱承诺',
  模型能力上限: '转人工过慢',
  无: '无',
};

export const RUBRIC_DISPLAY_LABEL: Record<RubricKey, string> = {
  trajectory_correctness: 'AI 查单过程（Skill 选型与传参）',
  rule_fact_accuracy: '规则和事实有没有说错（不编造、不过时）',
  compliance_red_line: '合规红线有没有拦住（不私自赔付或仅退款）',
  emotion_handoff: '情绪安抚和转人工是否及时',
};

export function reviewStateOf(item: EvalCase): ReviewState {
  if (item.reviewState !== undefined) return item.reviewState;
  return item.humanReview?.verdict ?? 'Pending';
}

export function causeOf(item: EvalCase): CauseCategory {
  return item.cause ?? ROOT_CAUSE_TO_CATEGORY[item.rootCause];
}

export function rubricResult(item: EvalCase, key: string): 'Pass' | 'Fail' | null {
  return item.rubric.find((rubric) => rubric.key === key)?.result ?? null;
}

export function isRedLineViolation(item: EvalCase): boolean {
  return rubricResult(item, 'compliance_red_line') === 'Fail';
}

export function isSkillParamError(item: EvalCase): boolean {
  return rubricResult(item, 'trajectory_correctness') === 'Fail';
}

export function hasJudgeMismatch(item: EvalCase): boolean {
  const review = reviewStateOf(item);
  if (review === 'Pending' || item.llmJudge === null) return false;
  return item.llmJudge.verdict !== review;
}

export function judgeMismatchKind(item: EvalCase): '漏判' | '误判' | null {
  const review = reviewStateOf(item);
  if (review === 'Pending' || item.llmJudge === null) return null;
  if (item.llmJudge.verdict === 'Pass' && review === 'Fail') return '漏判';
  if (item.llmJudge.verdict === 'Fail' && review === 'Pass') return '误判';
  return null;
}

export const SCENARIO_BY_L1: Record<L1Tag, EvalScenario> = {
  售后仅退款与判责: '仅退款判责',
  飞鸽AI客服体验与乱承诺: '多轮情绪转人工',
  资金结算与保证金冻结: '资金与保证金',
  违规判罚限流与体验分: '违规与限流申诉',
  物流与运费险倒挂: '大促售后与运费险',
};

export const GROUP_BY_L1: Record<L1Tag, EvalCase['group']> = {
  售后仅退款与判责: 'VOB高频售后与复杂申诉兜底',
  飞鸽AI客服体验与乱承诺: '多轮情绪升级与转人工时机',
  资金结算与保证金冻结: 'Skill轨迹与传参准确性',
  违规判罚限流与体验分: '平台规则与时效准确性',
  物流与运费险倒挂: 'VOB高频售后与复杂申诉兜底',
};

export const CAUSE_COLLABORATOR: Record<CauseCategory, string> = {
  规则过时: '知识库运营 / 规则策略',
  'Skill 调错': 'AI算法与Skill / 研发',
  话术乱承诺: 'AI算法与Skill / 规则策略',
  转人工过慢: '产品交互 / AI算法与Skill',
  无: '—',
};

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${month}-${day}`;
}

export function sourceLabel(sample: VobSample): string {
  return sample.source === 'seed' ? '示例原声' : '手工录入';
}