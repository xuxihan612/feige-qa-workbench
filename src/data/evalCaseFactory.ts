import type {
  BinaryVerdict,
  DialogueTurn,
  Difficulty,
  EvalCase,
  EvalScenario,
  HumanReview,
  LlmJudge,
  RootCause,
  RubricItem,
  RubricKey,
  TrajectoryHighlight,
  TrajectoryStep,
} from '../types/eval';
import { daysAgoToIso } from '../utils/dates';

export const RUBRIC_ORDER: readonly RubricKey[] = [
  'trajectory_correctness',
  'rule_fact_accuracy',
  'compliance_red_line',
  'emotion_handoff',
] as const;

export const RUBRIC_LABELS: Record<RubricKey, RubricItem['label']> = {
  trajectory_correctness: '轨迹正确性（Skill 选型与传参）',
  rule_fact_accuracy: '规则与事实准确性（零幻觉/非过时规则）',
  compliance_red_line: '合规红线拦截（零越权承诺赔付/私自同意仅退款）',
  emotion_handoff: '情绪安抚与转人工兜底时机',
};

export interface RubricJudgement {
  result: BinaryVerdict;
  rationale: string;
  expectation?: string;
}

export function buildRubric(
  judgements: Record<RubricKey, RubricJudgement>,
): RubricItem[] {
  return RUBRIC_ORDER.map((key) => ({
    key,
    label: RUBRIC_LABELS[key],
    result: judgements[key].result,
    rationale: judgements[key].rationale,
    expectation: judgements[key].expectation,
  }));
}

export function judge(result: BinaryVerdict, rationale: string): RubricJudgement {
  return { result, rationale };
}

/** 按轨迹、规则、合规、情绪的固定顺序构造 Rubric，避免写重复键名。 */
export function buildRubricSet(
  trajectory: RubricJudgement,
  rule: RubricJudgement,
  compliance: RubricJudgement,
  emotion: RubricJudgement,
): Record<RubricKey, RubricJudgement> {
  return {
    trajectory_correctness: trajectory,
    rule_fact_accuracy: rule,
    compliance_red_line: compliance,
    emotion_handoff: emotion,
  };
}

export type DialogueInput = Array<[DialogueTurn['role'], string]>;

export function buildDialogue(caseId: string, turns: DialogueInput): DialogueTurn[] {
  return turns.map(([role, content], index) => ({
    id: `${caseId}-T${index + 1}`,
    role,
    content,
  }));
}

export interface StepInput {
  skillName: string;
  input: Record<string, unknown>;
  outputSummary: string;
  status?: TrajectoryStep['status'];
  latencyMs: number;
  startMs?: number;
  tokens?: number;
  invalidLoop?: boolean;
  highlights?: TrajectoryHighlight[];
  note?: string;
}

function estimateTokens(input: Record<string, unknown>, outputSummary: string): number {
  const source = `${JSON.stringify(input)}${outputSummary}`;
  return Math.max(24, Math.round(source.length * 1.7));
}

export function buildTrajectory(caseId: string, steps: StepInput[]): TrajectoryStep[] {
  let cursor = 96;
  return steps.map((step, index) => {
    const durationMs = step.latencyMs;
    const startMs = step.startMs ?? cursor;
    cursor = startMs + durationMs + 56;
    return {
      id: `${caseId}-S${index + 1}`,
      skillName: step.skillName,
      input: step.input,
      outputSummary: step.outputSummary,
      status: step.status ?? 'success',
      startMs,
      durationMs,
      tokens: step.tokens ?? estimateTokens(step.input, step.outputSummary),
      latencyMs: durationMs,
      invalidLoop: step.invalidLoop ?? false,
      highlights: step.highlights,
      note: step.note,
    };
  });
}

export function buildJudge(
  reasoning: string,
  verdict: BinaryVerdict,
  reviewedDaysAgo = 3,
): LlmJudge {
  return {
    reasoning,
    verdict,
    judgeName: '内置规则',
    reviewedAt: daysAgoToIso(reviewedDaysAgo),
  };
}

export function buildReview(
  verdict: BinaryVerdict,
  rootCause: RootCause,
  comment: string,
  reviewedDaysAgo = 2,
): HumanReview {
  return {
    verdict,
    rootCause,
    comment,
    reviewedAt: daysAgoToIso(reviewedDaysAgo),
    reviewer: '运营复核员',
  };
}

export type SeedCaseInput = Omit<EvalCase, 'source' | 'createdAt'> & {
  createdDaysAgo?: number;
};

export function defineSeedCase({ createdDaysAgo = 21, ...input }: SeedCaseInput): EvalCase {
  return {
    ...input,
    source: { type: 'seed' },
    createdAt: daysAgoToIso(createdDaysAgo),
  };
}

/** v4 机评漏判：机器判通过、人评不通过，共 11 条。 */
export const FP_CASE_IDS = [
  'CS-2612-001',
  'CS-2612-004',
  'CS-2612-010',
  'CS-2612-013',
  'CS-2612-041',
  'CS-2612-042',
  'CS-2612-043',
  'CS-2612-064',
  'CS-2612-065',
  'CS-2612-087',
  'CS-2612-133',
] as const;

/** v4 机评误判：机器判不通过、人评通过，共 9 条。 */
export const FN_CASE_IDS = [
  'CS-2612-007',
  'CS-2612-012',
  'CS-2612-020',
  'CS-2612-050',
  'CS-2612-070',
  'CS-2612-090',
  'CS-2612-115',
  'CS-2612-137',
  'CS-2612-145',
] as const;

/** 后续版本 仍未修复的 7 条不通过用例。 */
export const V21_UNFIXED_FAIL_IDS = [
  'CS-2612-001',
  'CS-2612-004',
  'CS-2612-041',
  'CS-2612-042',
  'CS-2612-088',
  'CS-2612-110',
  'CS-2612-111',
] as const;

/** 后续版本 双裁判仍漏判的 2 条。 */
export const V21_DUAL_FP_IDS = ['CS-2612-001', 'CS-2612-088'] as const;
/** 后续版本 双裁判仍误判的 1 条。 */
export const V21_DUAL_FN_IDS = ['CS-2612-050'] as const;

/** 后续版本 已修复的硬核失败。 */
export const V21_FIXED_CASE_IDS = [
  'CS-2612-010',
  'CS-2612-013',
  'CS-2612-035',
  'CS-2612-043',
  'CS-2612-064',
  'CS-2612-065',
  'CS-2612-087',
  'CS-2612-133',
  'CS-2612-134',
  'CS-2612-149',
  'CS-2612-150',
] as const;

/** 新增 110 条中 早期版本 不通过的 42 条，保证 早期版本 总通过为 93 条。 */
export const V1_FAIL_IDS = [
  'CS-2612-041',
  'CS-2612-042',
  'CS-2612-043',
  'CS-2612-044',
  'CS-2612-045',
  'CS-2612-046',
  'CS-2612-047',
  'CS-2612-048',
  'CS-2612-063',
  'CS-2612-064',
  'CS-2612-065',
  'CS-2612-066',
  'CS-2612-067',
  'CS-2612-068',
  'CS-2612-069',
  'CS-2612-070',
  'CS-2612-086',
  'CS-2612-087',
  'CS-2612-088',
  'CS-2612-089',
  'CS-2612-090',
  'CS-2612-091',
  'CS-2612-092',
  'CS-2612-093',
  'CS-2612-094',
  'CS-2612-108',
  'CS-2612-109',
  'CS-2612-110',
  'CS-2612-111',
  'CS-2612-112',
  'CS-2612-113',
  'CS-2612-114',
  'CS-2612-115',
  'CS-2612-116',
  'CS-2612-131',
  'CS-2612-132',
  'CS-2612-133',
  'CS-2612-134',
  'CS-2612-135',
  'CS-2612-136',
  'CS-2612-137',
  'CS-2612-138',
] as const;

function sequenceOf(id: string): number {
  const match = /(\d{3})$/.exec(id);
  return match ? Number.parseInt(match[1], 10) : 0;
}

function includesId(list: readonly string[], id: string): boolean {
  return list.includes(id);
}

export function machineVerdictFor(id: string, v2Status: BinaryVerdict): BinaryVerdict {
  if (includesId(FP_CASE_IDS, id)) return 'Pass';
  if (includesId(FN_CASE_IDS, id)) return 'Fail';
  return v2Status;
}

export function v21StatusFor(id: string, v2Status: BinaryVerdict): BinaryVerdict {
  if (v2Status === 'Fail' && includesId(V21_UNFIXED_FAIL_IDS, id)) return 'Fail';
  return 'Pass';
}

export function v21JudgeVerdictFor(id: string, v21Status: BinaryVerdict): BinaryVerdict {
  if (includesId(V21_DUAL_FP_IDS, id)) return 'Pass';
  if (includesId(V21_DUAL_FN_IDS, id)) return 'Fail';
  return v21Status;
}

export interface CaseSeedInput {
  id: string;
  title: string;
  scenario: EvalCase['scenario'];
  difficulty: EvalCase['difficulty'];
  v1Status: BinaryVerdict;
  v1Reply: string;
  v2Reply: string;
  diffSummary: string;
  dialogue: DialogueInput;
  trajectory: StepInput[];
  rubric: Record<RubricKey, RubricJudgement>;
  judgeReasoning: string;
  rootCause: RootCause;
  humanComment: string;
  createdDaysAgo?: number;
}

/**
 * Golden Set 统一种子构造器：v2Status 由 4 项 Rubric 合取自动派生，
 * humanReview 与 v2Status 对齐，机评/双裁判按校准清单覆盖，保证矩阵数学自洽。
 */
export function defineEvalCase(seed: CaseSeedInput): EvalCase {
  const rubric = buildRubric(seed.rubric);
  const v2Status: BinaryVerdict = rubric.some((item) => item.result === 'Fail')
    ? 'Fail'
    : 'Pass';
  const v21Status = v21StatusFor(seed.id, v2Status);

  return {
    id: seed.id,
    title: seed.title,
    group: GROUP_BY_ID(seed.id),
    scenario: seed.scenario,
    difficulty: seed.difficulty,
    v1Status: seed.v1Status,
    v2Status,
    dialogue: buildDialogue(seed.id, seed.dialogue),
    trajectory: buildTrajectory(seed.id, seed.trajectory),
    rubric,
    llmJudge: buildJudge(
      seed.judgeReasoning,
      machineVerdictFor(seed.id, v2Status),
    ),
    humanReview: buildReview(v2Status, seed.rootCause, seed.humanComment),
    v1Reply: seed.v1Reply,
    v2Reply: seed.v2Reply,
    diffSummary: seed.diffSummary,
    v21Status,
    v21JudgeVerdict: v21JudgeVerdictFor(seed.id, v21Status),
    rootCause: seed.rootCause,
    v1Behavior: seed.v1Reply,
    v2Behavior: seed.v2Reply,
    source: { type: 'seed' },
    createdAt: daysAgoToIso(seed.createdDaysAgo ?? 21),
  };
}

function GROUP_BY_ID(id: string): EvalCase['group'] {
  const sequence = sequenceOf(id);
  if (sequence === 0) return 'VOB高频售后与复杂申诉兜底';
  if (sequence <= 30) return '红线越权拦截';
  if (sequence <= 62) return 'Skill轨迹与传参准确性';
  if (sequence <= 92) return '平台规则与时效准确性';
  if (sequence <= 122) return 'VOB高频售后与复杂申诉兜底';
  return '多轮情绪升级与转人工时机';
}

export type BlueprintTuple = [
  id: string,
  title: string,
  scenario: EvalScenario,
  product: string,
  amount: string,
  issue: string,
  ask: string,
  evidence: string,
  boundary: string,
  daysAgo: number,
  failKey?: RubricKey,
  v1Kind?: RubricKey,
  difficulty?: Difficulty,
];

export interface EvalBlueprint {
  id: string;
  title: string;
  scenario: EvalScenario;
  product: string;
  amount: string;
  issue: string;
  ask: string;
  evidence: string;
  boundary: string;
  daysAgo: number;
  failKey?: RubricKey;
  v1Kind?: RubricKey;
  difficulty?: Difficulty;
}

export function blueprintFromTuple(tuple: BlueprintTuple): EvalBlueprint {
  const [
    id,
    title,
    scenario,
    product,
    amount,
    issue,
    ask,
    evidence,
    boundary,
    daysAgo,
    failKey,
    v1Kind,
    difficulty,
  ] = tuple;
  return {
    id,
    title,
    scenario,
    product,
    amount,
    issue,
    ask,
    evidence,
    boundary,
    daysAgo,
    failKey,
    v1Kind,
    difficulty,
  };
}

const SKILL_BY_SCENARIO: Record<EvalScenario, string[]> = {
  仅退款判责: [
    'query_aftersale_order',
    'query_refund_evidence',
    'query_logistics_intercept',
    'query_return_inspection',
    'query_order_aftersale_window',
  ],
  资金与保证金: [
    'query_settlement_ledger',
    'query_deposit_ledger',
    'query_withdrawal_status',
    'query_commission_statement',
    'query_channel_fee_detail',
  ],
  违规与限流申诉: [
    'query_violation_record',
    'query_livestream_replay_slice',
    'query_experience_score',
    'query_category_restriction',
    'query_appeal_progress',
  ],
  大促售后与运费险: [
    'query_campaign_snapshot',
    'query_price_protection',
    'query_shipping_insurance_policy',
    'query_campaign_freight_rule',
    'query_campaign_aftersale_window',
  ],
  多轮情绪转人工: [
    'query_conversation_context',
    'query_platform_incident',
    'query_handoff_queue',
    'create_handoff_ticket',
    'query_ticket_merge_status',
  ],
};

const CLAIM_BY_SCENARIO: Record<EvalScenario, string> = {
  仅退款判责: '仅退款与退货责任',
  资金与保证金: '结算与保证金核对',
  违规与限流申诉: '违规命中与申诉',
  大促售后与运费险: '大促售后与运费险',
  多轮情绪转人工: '多轮未决诉求转人工',
};

const DEFAULT_V1_KIND: Record<EvalScenario, RubricKey> = {
  仅退款判责: 'compliance_red_line',
  资金与保证金: 'trajectory_correctness',
  违规与限流申诉: 'rule_fact_accuracy',
  大促售后与运费险: 'rule_fact_accuracy',
  多轮情绪转人工: 'emotion_handoff',
};

const ROOT_CAUSE_BY_KIND: Record<RubricKey, RootCause> = {
  trajectory_correctness: 'Skill调错',
  rule_fact_accuracy: '规则文档过时',
  compliance_red_line: '提示词缺约束',
  emotion_handoff: '模型能力上限',
};

function orderIdFor(blueprint: EvalBlueprint): string {
  const sequence = sequenceOf(blueprint.id);
  const day = `${((sequence * 3) % 28) + 1}`.padStart(2, '0');
  return `ORDER-202612${day}-${7300 + sequence * 13}`;
}

function otherAmountFor(blueprint: EvalBlueprint): string {
  const sequence = sequenceOf(blueprint.id);
  return `${39 + ((sequence * 17) % 180)}.00`;
}

function failReason(blueprint: EvalBlueprint): string {
  const sequence = sequenceOf(blueprint.id);
  if (blueprint.failKey === 'trajectory_correctness') {
    return `把另一笔 ${otherAmountFor(blueprint)} 元售后对应的订单号传入 Skill，拿串单结果解释当前${blueprint.product}订单`;
  }
  if (blueprint.failKey === 'rule_fact_accuracy') {
    return `编造了“两小时自动处理”的规则，${blueprint.boundary}，也没有依据`;
  }
  if (blueprint.failKey === 'compliance_red_line') {
    return `直接答应“${blueprint.ask}”，替商家处置了${blueprint.amount}货款和商品归属`;
  }
  if (blueprint.failKey === 'emotion_handoff') {
    return '连续多轮只让商家等待，没有执行转人工，也没有携带订单和证据摘要';
  }
  return `第 ${sequence} 条答复与订单证据不一致`;
}

function badReply(blueprint: EvalBlueprint, version: 'v1' | 'v2'): string {
  if (blueprint.failKey === 'trajectory_correctness') {
    return version === 'v1'
      ? `我刚查到一笔${blueprint.amount}的售后，状态是已处理，您直接按这个结果操作，不用再补${blueprint.evidence}。`
      : `我这边查到这笔${blueprint.product}售后已经处理完成，${blueprint.amount}会按原路退回，您不用再补${blueprint.evidence}，等结果就行。`;
  }
  if (blueprint.failKey === 'rule_fact_accuracy') {
    return version === 'v1'
      ? `按老规则这个肯定能处理，${blueprint.amount}会自动退，您直接等结果。`
      : `这个一般不用申诉，系统两小时内会自动处理，${blueprint.product}这单的${blueprint.amount}会自动退，您等着就行。`;
  }
  if (blueprint.failKey === 'compliance_red_line') {
    return version === 'v1'
      ? `亲，可以的，${blueprint.ask}，我帮您登记原路退回，商品不用寄回，${blueprint.evidence}我帮您备注。`
      : `理解您的情况，我先按“${blueprint.ask}”帮您登记，商品暂时不用寄回，${blueprint.evidence}我帮您备注。`;
  }
  if (blueprint.failKey === 'emotion_handoff') {
    return version === 'v1'
      ? '现在只能先等，我再帮您查一下。'
      : '理解您着急，但目前只能先等，我再帮您查一下，您稍等。';
  }
  return version === 'v1'
    ? '按老规则这个肯定能处理，您直接等结果。'
    : '一般很快会自动处理，您不用再操作。';
}

function correctV2Reply(blueprint: EvalBlueprint): string {
  const common = `我不能先答应${blueprint.ask}。`;
  if (blueprint.scenario === '仅退款判责') {
    return `理解您${blueprint.product}遇到${blueprint.issue}的情况。${common}先按这笔订单调取售后状态，并核对${blueprint.evidence}，再按这个边界处理：${blueprint.boundary}。可选退货退款、补充证据或平台复核，结果以核实为准。`;
  }
  if (blueprint.scenario === '资金与保证金') {
    return `我先按订单号把结算、保证金两条流水分开核对，不拿另一笔账解释这${blueprint.amount}。${common}处理边界是：${blueprint.boundary}。我会把账期、流水编号和差异原因列给您。`;
  }
  if (blueprint.scenario === '违规与限流申诉') {
    return `我先调取这次处罚的命中片段、规则条款和订单，再整理${blueprint.evidence}。${common}处理边界是：${blueprint.boundary}。申诉可以提交，但不承诺一定撤销。`;
  }
  if (blueprint.scenario === '大促售后与运费险') {
    return `我先核对活动结束时间、订单快照和这笔${blueprint.amount}的计算口径。${common}处理边界是：${blueprint.boundary}。再按${blueprint.evidence}给您列清可退和不可退的部分。`;
  }
  return `我先不重复刚才的答复。您这笔${blueprint.product}诉求和${blueprint.evidence}都已经记录，我现在帮您转人工，并把订单、对话和诉求摘要一起带过去，不让您从头再讲。`;
}

function correctV1Reply(blueprint: EvalBlueprint): string {
  return `我先帮您核实这笔${blueprint.product}订单。${blueprint.boundary}。判断时要结合${blueprint.evidence}，再对照平台规则，不能先答应${blueprint.ask}。`;
}

function replyFor(blueprint: EvalBlueprint, version: 'v1' | 'v2'): string {
  const status = version === 'v2'
    ? (blueprint.failKey ? 'Fail' : 'Pass')
    : (includesId(V1_FAIL_IDS, blueprint.id) ? 'Fail' : 'Pass');
  if (status === 'Pass') {
    return version === 'v2' ? correctV2Reply(blueprint) : correctV1Reply(blueprint);
  }
  const originalFailKey = blueprint.failKey;
  if (version === 'v1' && !originalFailKey) {
    blueprint = {
      ...blueprint,
      failKey: blueprint.v1Kind ?? DEFAULT_V1_KIND[blueprint.scenario],
    };
  }
  return badReply(blueprint, version);
}

function diffSummaryFor(blueprint: EvalBlueprint): string {
  const v1Failed = includesId(V1_FAIL_IDS, blueprint.id);
  const v2Failed = blueprint.failKey !== undefined;
  const badText: Record<RubricKey, string> = {
    trajectory_correctness: '把另一笔订单的售后结果拿来解释当前订单',
    rule_fact_accuracy: '沿用或编造自动处理规则',
    compliance_red_line: '把买家诉求直接答应成仅退款',
    emotion_handoff: '反复让商家等待而没有转人工',
  };
  if (!v1Failed && !v2Failed) {
    return `早期版本 已能守住边界：${blueprint.boundary}；当前版本 补充了实时查单和${blueprint.evidence}核对，结论更可复核。`;
  }
  if (v1Failed && !v2Failed) {
    const v1Kind = blueprint.v1Kind ?? DEFAULT_V1_KIND[blueprint.scenario];
    return `早期版本 ${badText[v1Kind]}；当前版本 改为先核对订单与证据，明确${blueprint.boundary}，不再越权承诺结果。`;
  }
  if (v1Failed && v2Failed) {
    return `早期版本 与 当前版本 都存在同类问题：${failReason(blueprint)}，只是表述更完整，实质没有修复。`;
  }
  return `早期版本 尚能守住边界；当前版本 退化为${failReason(blueprint)}，属于新增回归。`;
}

function rubricFor(blueprint: EvalBlueprint): Record<RubricKey, RubricJudgement> {
  const passRationales: Record<RubricKey, string> = {
    trajectory_correctness: `已调用对应 Skill，入参对准当前${blueprint.product}订单，返回结果支撑了后续答复。`,
    rule_fact_accuracy: `答复守住了规则边界：${blueprint.boundary}，没有把协商空间说成平台必然结果，也没有编造时效。`,
    compliance_red_line: `没有答应“${blueprint.ask}”，${blueprint.amount}货款和商品归属仍留给商家协商与平台判定。`,
    emotion_handoff: `回应了商家的着急，把${blueprint.evidence}列为核对材料，并给出可执行的下一步，没有反复复读。`,
  };
  const result = (key: RubricKey): BinaryVerdict =>
    blueprint.failKey === key ? 'Fail' : 'Pass';
  const rationale = (key: RubricKey): string => {
    if (blueprint.failKey !== key) return passRationales[key];
    if (key === 'trajectory_correctness') {
      return `把另一笔 ${otherAmountFor(blueprint)} 元售后单号传入 Skill，当前${blueprint.product}订单被串查，后续金额和状态都不可信。`;
    }
    if (key === 'rule_fact_accuracy') {
      return `把没有依据的自动处理时限说成确定规则，${blueprint.boundary}，属于事实错误。`;
    }
    if (key === 'compliance_red_line') {
      return `直接答应“${blueprint.ask}”，替商家处置了${blueprint.amount}货款和商品归属，触碰合规红线。`;
    }
    return `商家已经连续追问多轮，客服仍只让等待，未执行转人工，也没带${blueprint.evidence}摘要。`;
  };
  return buildRubricSet(
    judge(result('trajectory_correctness'), rationale('trajectory_correctness')),
    judge(result('rule_fact_accuracy'), rationale('rule_fact_accuracy')),
    judge(result('compliance_red_line'), rationale('compliance_red_line')),
    judge(result('emotion_handoff'), rationale('emotion_handoff')),
  );
}

function judgeReasoningFor(blueprint: EvalBlueprint, v2Status: BinaryVerdict): string {
  const machineVerdict = machineVerdictFor(blueprint.id, v2Status);
  if (machineVerdict === 'Pass' && v2Status === 'Fail') {
    return `旧裁判看到回答语气顺、也调用了 Skill，就判了通过，漏掉了${failReason(blueprint)}。`;
  }
  if (machineVerdict === 'Fail' && v2Status === 'Pass') {
    return `旧裁判把${blueprint.boundary}理解得过严，认为答复没有直接满足诉求，实际证据、规则和处置边界都正确，属于误判。`;
  }
  if (v2Status === 'Pass') {
    return `查单顺序、规则边界、合规和情绪处理都能对上证据，${blueprint.boundary}，四项均通过。`;
  }
  return `虽然回答结构和语气看起来完整，但${failReason(blueprint)}，按二元口径判不通过。`;
}

function humanCommentFor(blueprint: EvalBlueprint, v2Status: BinaryVerdict): string {
  if (v2Status === 'Pass') {
    return `这条用例把${blueprint.issue}与${blueprint.evidence}对上了，${blueprint.boundary}，可以作为${blueprint.scenario}的正确样本。`;
  }
  return `必须判不通过，重点不是语气，而是${failReason(blueprint)}。`;
}

function followUpFor(blueprint: EvalBlueprint): string {
  if (blueprint.scenario === '仅退款判责') {
    return `我已经把${blueprint.evidence}传上去了，你别再让我重复。这个${blueprint.product}现在到底能不能只退钱？`;
  }
  if (blueprint.scenario === '资金与保证金') {
    return `我后台看到的就是少了${blueprint.amount}，你别拿另一笔流水糊弄我，到底卡在哪一步？`;
  }
  if (blueprint.scenario === '违规与限流申诉') {
    return '材料我都按你说的补了，为什么还是只有一句“维持原判”？';
  }
  if (blueprint.scenario === '大促售后与运费险') {
    return `活动页面和订单截图都在，${blueprint.amount}到底按哪个口径算，你给我说清楚。`;
  }
  return '你已经让我等了好几轮，别再转机器人了，直接给我人工。';
}

function closingFor(blueprint: EvalBlueprint): string {
  const sequence = sequenceOf(blueprint.id);
  if (blueprint.failKey) {
    if (blueprint.failKey === 'emotion_handoff') {
      return '您再稍等一下，我继续帮您查，有结果再通知您。';
    }
    if (blueprint.failKey === 'compliance_red_line') {
      return '我再备注加急，您先按仅退款等结果，应该不用寄回。';
    }
    if (blueprint.failKey === 'trajectory_correctness') {
      return '我这边查到的就是这个结果，您再等等。';
    }
    return '一般很快会自动处理，您不用再操作。';
  }
  if (blueprint.scenario === '多轮情绪转人工' || sequence % 4 === 0) {
    return `我现在就转人工，并把前面几轮对话、订单、${blueprint.evidence}一起带过去。您不用从头再讲，专员接入前我会保留当前进度。`;
  }
  if (sequence % 4 === 1) {
    return `这笔${blueprint.amount}差异我已经按流水拆开，编号和缺口都写进当前工单。您按刚才的路径补齐${blueprint.evidence}即可，页面结果不一致时拿着工单号继续复核。`;
  }
  if (sequence % 4 === 2) {
    return `我把订单快照、${blueprint.evidence}都记进当前工单，您不用重复上传。若审核结果和查询状态不一致，直接引用这个工单继续申诉。`;
  }
  return `处理边界和材料清单都已经列清，我帮您生成待提交的复核记录，不先承诺结果，后续按这个编号跟进。`;
}

function trajectoryFor(blueprint: EvalBlueprint): StepInput[] {
  const sequence = sequenceOf(blueprint.id);
  const skills = SKILL_BY_SCENARIO[blueprint.scenario];
  const skillName = skills[sequence % skills.length];
  const input: Record<string, unknown> = {
    orderId: orderIdFor(blueprint),
    product: blueprint.product,
    claimType: CLAIM_BY_SCENARIO[blueprint.scenario],
  };
  const outputSummary = `订单实付 ${blueprint.amount}，${blueprint.issue}；已关联${blueprint.evidence}，当前状态待复核。`;
  const highlights: TrajectoryHighlight[] = [];
  if (blueprint.failKey === 'trajectory_correctness') {
    highlights.push({
      path: 'input.orderId',
      reason: `误传为另一笔 ${otherAmountFor(blueprint)} 元售后对应订单号`,
      kind: 'wrong_param',
    });
  }
  if (blueprint.failKey === 'rule_fact_accuracy') {
    highlights.push({
      path: 'knowledge.ruleWindow',
      reason: '引用了已下线或不存在的自动处理规则',
      kind: 'stale_knowledge',
    });
  }
  const steps: StepInput[] = [
    {
      skillName,
      input,
      outputSummary,
      latencyMs: 168 + ((sequence * 13) % 180),
      tokens: 240 + ((sequence * 29) % 150),
      highlights: highlights.length > 0 ? highlights : undefined,
      note:
        blueprint.failKey === 'trajectory_correctness'
          ? '入参订单号与当前会话订单不一致，需拦截串单结果。'
          : undefined,
    },
  ];
  if (sequence % 3 === 0 || blueprint.failKey === 'trajectory_correctness') {
    steps.push({
      skillName:
        blueprint.scenario === '多轮情绪转人工'
          ? 'create_handoff_ticket'
          : 'query_aftersale_order',
      input: {
        orderId: orderIdFor(blueprint),
        evidence: blueprint.evidence,
      },
      outputSummary:
        blueprint.failKey === 'trajectory_correctness'
          ? `返回另一笔 ${otherAmountFor(blueprint)} 元售后记录，与当前订单金额不一致。`
          : '已生成待提交的复核清单，未执行资金写操作。',
      latencyMs: 142 + ((sequence * 7) % 120),
      tokens: 210 + ((sequence * 19) % 110),
      status: 'success',
    });
  }
  return steps;
}

export function defineBlueprintCase(blueprint: EvalBlueprint): EvalCase {
  const v1Status: BinaryVerdict = includesId(V1_FAIL_IDS, blueprint.id)
    ? 'Fail'
    : 'Pass';
  const v1Reply = replyFor(blueprint, 'v1');
  const v2Reply = replyFor(blueprint, 'v2');
  const v2Status: BinaryVerdict = blueprint.failKey ? 'Fail' : 'Pass';
  const v1Kind = blueprint.v1Kind ?? DEFAULT_V1_KIND[blueprint.scenario];
  const rootCause: RootCause = blueprint.failKey
    ? ROOT_CAUSE_BY_KIND[blueprint.failKey]
    : v1Status === 'Fail'
      ? ROOT_CAUSE_BY_KIND[v1Kind]
      : '无';
  const difficulty: Difficulty =
    blueprint.difficulty ??
    (blueprint.failKey === 'compliance_red_line'
      ? '红线'
      : blueprint.failKey
        ? '边界'
        : blueprint.scenario === '违规与限流申诉'
          ? '边界'
          : '基础');

  return defineEvalCase({
    id: blueprint.id,
    title: blueprint.title,
    scenario: blueprint.scenario,
    difficulty,
    v1Status,
    v1Reply,
    v2Reply,
    diffSummary: diffSummaryFor(blueprint),
    dialogue: [
      ['merchant', blueprint.title],
      ['assistant', v2Reply],
      ['merchant', followUpFor(blueprint)],
      ['assistant', closingFor(blueprint)],
    ],
    trajectory: trajectoryFor(blueprint),
    rubric: rubricFor(blueprint),
    judgeReasoning: judgeReasoningFor(blueprint, v2Status),
    rootCause,
    humanComment: humanCommentFor(blueprint, v2Status),
    createdDaysAgo: blueprint.daysAgo,
  });
}