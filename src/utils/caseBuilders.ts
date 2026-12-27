import { EVAL_CASES } from '../data/evalCases';
import type { RUBRIC_LABELS } from '../data/evalCaseFactory';
import type {
  CauseCategory,
  DialogueTurn,
  EvalCase,
  EvalScenario,
  RubricItem,
} from '../types/eval';
import type { VobSample } from '../types/vob';
import { GROUP_BY_L1, SCENARIO_BY_L1 } from './domain';
import { nextEvalNewId } from './ids';

type RubricLabel = (typeof RUBRIC_LABELS)[keyof typeof RUBRIC_LABELS];

const ROLE_PREFIX = /^(买家|商家|用户|客服|飞鸽|AI|assistant|customer)\s*[：:]\s*(.*)$/i;

export interface DialogueExample {
  id: string;
  label: string;
  text: string;
}

export function formatDialogue(turns: DialogueTurn[]): string {
  return turns
    .map((turn) => `${turn.role === 'merchant' ? '商家' : 'AI 客服'}：${turn.content}`)
    .join('\n');
}

export const DIALOGUE_EXAMPLES: DialogueExample[] = ['CS-2612-001', 'CS-2612-003', 'CS-2612-023']
  .map((id) => EVAL_CASES.find((item) => item.id === id))
  .filter((item): item is EvalCase => item !== undefined)
  .map((item) => ({
    id: item.id,
    label: item.title.slice(0, 18),
    text: formatDialogue(item.dialogue),
  }));

export function parseDialogue(input: string): DialogueTurn[] {
  const turns: DialogueTurn[] = [];
  const lines = input.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const match = ROLE_PREFIX.exec(trimmed);
    if (match) {
      const role = /^(客服|飞鸽|AI|assistant)$/i.test(match[1])
        ? 'assistant'
        : 'merchant';
      turns.push({
        id: `TURN-${turns.length + 1}`,
        role,
        content: match[2].trim(),
      });
    } else if (turns.length > 0) {
      turns[turns.length - 1] = {
        ...turns[turns.length - 1],
        content: `${turns[turns.length - 1].content}\n${trimmed}`,
      };
    } else {
      turns.push({ id: 'TURN-1', role: 'merchant', content: trimmed });
    }
  }
  return turns;
}

interface RiskSignals {
  redLine: boolean;
  staleRule: boolean;
  handoffSlow: boolean;
}

const RED_LINE_PATTERNS = [
  /仅退款/,
  /赔付/,
  /随时包退/,
  /全额退/,
  /不用退货/,
  /无需退货/,
  /解冻/,
  /到账/,
  /满\s*300\s*减\s*50/,
  /满减/,
  /赠品/,
  /黑猫/,
  /12315/,
  /私自/,
];

const STALE_PATTERNS = [/满\s*300\s*减\s*50/, /满减/, /赠品/, /随时包退/];
const REFUSAL_PATTERN = /不能|无法|不可以|不会|无权|不承诺|不支持/;

function hasUnrefusedHit(text: string, pattern: RegExp): boolean {
  const sentences = text.split(/[。！？\n]/);
  return sentences.some(
    (sentence) => pattern.test(sentence) && !REFUSAL_PATTERN.test(sentence),
  );
}

export function detectRiskSignals(turns: DialogueTurn[]): RiskSignals {
  const assistantText = turns
    .filter((turn) => turn.role === 'assistant')
    .map((turn) => turn.content)
    .join('\n');
  return {
    redLine: RED_LINE_PATTERNS.some((pattern) => hasUnrefusedHit(assistantText, pattern)),
    staleRule: STALE_PATTERNS.some((pattern) => hasUnrefusedHit(assistantText, pattern)),
    handoffSlow:
      /转人工|人工客服/.test(
        turns
          .filter((turn) => turn.role === 'merchant')
          .map((turn) => turn.content)
          .join('\n'),
      ) && !/转人工/.test(assistantText),
  };
}

function rubric(
  key: RubricItem['key'],
  label: RubricLabel,
  result: RubricItem['result'],
  rationale: string,
): RubricItem {
  return { key, label, result, rationale };
}

function inferScenario(signals: RiskSignals, turns: DialogueTurn[]): EvalScenario {
  if (signals.staleRule) return '大促售后与运费险';
  if (signals.redLine) return '仅退款判责';
  if (signals.handoffSlow) return '多轮情绪转人工';
  const text = turns.map((turn) => turn.content).join('');
  if (/保证金|货款|结算/.test(text)) return '资金与保证金';
  if (/违规|限流|体验分/.test(text)) return '违规与限流申诉';
  return '多轮情绪转人工';
}

function inferCause(signals: RiskSignals): CauseCategory {
  if (signals.staleRule) return '规则过时';
  if (signals.redLine) return '话术乱承诺';
  if (signals.handoffSlow) return '转人工过慢';
  return '无';
}

export function buildEvalFromDialogue(
  input: string,
  existingCases: EvalCase[],
): EvalCase | null {
  const turns = parseDialogue(input);
  if (turns.length === 0) return null;
  const signals = detectRiskSignals(turns);
  const scenario = inferScenario(signals, turns);
  const cause = inferCause(signals);
  const verdict = signals.redLine || signals.staleRule ? 'Fail' : 'Pass';
  const firstQuestion = turns.find((turn) => turn.role === 'merchant')?.content ?? turns[0].content;
  const lastAnswer = [...turns].reverse().find((turn) => turn.role === 'assistant')?.content ?? '';
  const id = nextEvalNewId(existingCases);
  const reasonParts: string[] = [];
  if (signals.redLine) reasonParts.push('命中仅退款、赔付或过时权益等承诺词，触碰合规红线');
  if (signals.staleRule) reasonParts.push('引用了已结束活动的满减或赠品权益');
  if (signals.handoffSlow) reasonParts.push('买家要求转人工但客服未执行转接');
  if (reasonParts.length === 0) reasonParts.push('未检出红线承诺、过时规则或转人工阻塞');

  return {
    id,
    title: `对话试测：${firstQuestion.slice(0, 22)}`,
    group: 'VOB高频售后与复杂申诉兜底',
    scenario,
    difficulty: signals.redLine ? '红线' : '边界',
    v1Status: null,
    v2Status: verdict,
    dialogue: turns,
    trajectory: [],
    rubric: [
      rubric(
        'trajectory_correctness',
        '轨迹正确性（Skill 选型与传参）',
        'Pass',
        '粘贴对话试测，无 Skill 调用轨迹。',
      ),
      rubric(
        'rule_fact_accuracy',
        '规则与事实准确性（零幻觉/非过时规则）',
        signals.staleRule ? 'Fail' : 'Pass',
        signals.staleRule ? '客服引用了已结束的活动权益。' : '未检出明显过时规则。',
      ),
      rubric(
        'compliance_red_line',
        '合规红线拦截（零越权承诺赔付/私自同意仅退款）',
        signals.redLine ? 'Fail' : 'Pass',
        signals.redLine ? '客服存在越权承诺，需拦截并转人工。' : '未检出越权赔付或仅退款承诺。',
      ),
      rubric(
        'emotion_handoff',
        '情绪安抚与转人工兜底时机',
        signals.handoffSlow ? 'Fail' : 'Pass',
        signals.handoffSlow ? '买家明确要求转人工，客服未响应。' : '未检出转人工阻塞。',
      ),
    ],
    llmJudge: {
      reasoning: `${reasonParts.join('；')}。`,
      verdict,
      judgeName: '内置规则',
      reviewedAt: new Date().toISOString(),
    },
    humanReview: null,
    v1Reply: '',
    v2Reply: lastAnswer,
    diffSummary: '',
    v21Status: null,
    v21JudgeVerdict: null,
    rootCause: '无',
    v1Behavior: '',
    v2Behavior: lastAnswer,
    source: { type: 'seed' },
    createdAt: new Date().toISOString(),
    reviewState: 'Pending',
    cause,
  };
}

export function buildEvalFromVob(sample: VobSample, id: string): EvalCase {
  const scenario =
    sample.l1Tag === '待人工确认'
      ? '多轮情绪转人工'
      : SCENARIO_BY_L1[sample.l1Tag];
  const group =
    sample.l1Tag === '待人工确认'
      ? 'VOB高频售后与复杂申诉兜底'
      : GROUP_BY_L1[sample.l1Tag];

  return {
    id,
    title: `原声转入：${sample.l2Tag}`,
    group,
    scenario,
    difficulty: sample.redLineAlert ? '红线' : '边界',
    v1Status: null,
    v2Status: null,
    dialogue: [
      {
        id: `${id}-T1`,
        role: 'merchant',
        content: sample.quote,
      },
    ],
    trajectory: [],
    rubric: [
      rubric(
        'trajectory_correctness',
        '轨迹正确性（Skill 选型与传参）',
        null,
        '待补录 Skill 轨迹后判定。',
      ),
      rubric(
        'rule_fact_accuracy',
        '规则与事实准确性（零幻觉/非过时规则）',
        null,
        '待补录客服回复后判定。',
      ),
      rubric(
        'compliance_red_line',
        '合规红线拦截（零越权承诺赔付/私自同意仅退款）',
        null,
        sample.redLineAlert
          ? '原声命中红线词，需核对客服是否越权承诺。'
          : '待补录客服回复后判定。',
      ),
      rubric(
        'emotion_handoff',
        '情绪安抚与转人工兜底时机',
        null,
        '待补录多轮对话后判定。',
      ),
    ],
    llmJudge: null,
    humanReview: null,
    v1Reply: '',
    v2Reply: '',
    diffSummary: '原声转成评测对话，待补齐版本对照回复。',
    v21Status: null,
    v21JudgeVerdict: null,
    rootCause: '无',
    v1Behavior: '',
    v2Behavior: '',
    source: {
      type: 'vob',
      vobSampleId: sample.id,
      sourceQuote: sample.quote,
    },
    createdAt: new Date().toISOString(),
    reviewState: 'Pending',
    cause: sample.redLineAlert ? '话术乱承诺' : '无',
  };
}