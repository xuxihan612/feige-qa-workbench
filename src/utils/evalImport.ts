import type { CauseCategory, EvalCase, EvalScenario } from '../types/eval';
import { CAUSE_OPTIONS } from '../types/store';
import { buildEvalFromDialogue } from './caseBuilders';

const SCENARIOS: readonly EvalScenario[] = [
  '仅退款判责',
  '资金与保证金',
  '违规与限流申诉',
  '大促售后与运费险',
  '多轮情绪转人工',
];

const ID_HEADERS = ['编号', '对话编号', 'id', 'ID'];
const TITLE_HEADERS = ['对话主题', '主题', '标题', 'title'];
const SCENARIO_HEADERS = ['业务场景', '场景', 'scenario'];
const CAUSE_HEADERS = ['错因归类', '错因', 'cause'];
const DIALOGUE_HEADERS = ['完整对话', '对话内容', '聊天记录', '多轮对话', 'dialogue'];
const REASON_HEADERS = ['AI 判分理由', 'AI判分理由', '判分理由', 'reasoning'];

function findIndex(header: string[], aliases: string[]): number {
  return header.findIndex((cell) =>
    aliases.some((alias) => cell.toLowerCase() === alias.toLowerCase()),
  );
}

function cellAt(row: string[], index: number): string {
  return index < 0 ? '' : (row[index] ?? '').trim();
}

/** 把 CSV 行解析成真实评测对话；每行是一通完整多轮对话。 */
export function buildEvalCasesFromRows(
  rows: string[][],
  existing: EvalCase[],
): EvalCase[] {
  if (rows.length === 0) return [];
  const header = rows[0].map((cell) => cell.trim());
  const hasHeader = header.some(
    (cell) =>
      DIALOGUE_HEADERS.includes(cell) ||
      TITLE_HEADERS.includes(cell) ||
      cell === '编号' ||
      cell.toLowerCase() === 'id',
  );
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const idIndex = hasHeader ? findIndex(header, ID_HEADERS) : -1;
  const titleIndex = hasHeader ? findIndex(header, TITLE_HEADERS) : -1;
  const scenarioIndex = hasHeader ? findIndex(header, SCENARIO_HEADERS) : -1;
  const causeIndex = hasHeader ? findIndex(header, CAUSE_HEADERS) : -1;
  const dialogueIndex = hasHeader ? findIndex(header, DIALOGUE_HEADERS) : -1;
  const reasonIndex = hasHeader ? findIndex(header, REASON_HEADERS) : -1;

  const created: EvalCase[] = [];
  for (const row of dataRows) {
    const dialogueText =
      dialogueIndex >= 0 ? cellAt(row, dialogueIndex) : (row[0] ?? '').trim();
    if (dialogueText.length === 0) continue;

    const base = buildEvalFromDialogue(dialogueText, [...existing, ...created]);
    if (base === null) continue;

    const suppliedId = cellAt(row, idIndex);
    const idTaken = [...existing, ...created].some((item) => item.id === suppliedId);
    const suppliedScenario = cellAt(row, scenarioIndex);
    const suppliedCause = cellAt(row, causeIndex);
    const suppliedReason = cellAt(row, reasonIndex);
    const next: EvalCase = {
      ...base,
      id:
        suppliedId.length > 0 && !idTaken
          ? suppliedId
          : base.id,
      title: cellAt(row, titleIndex) || base.title,
      scenario: SCENARIOS.includes(suppliedScenario as EvalScenario)
        ? (suppliedScenario as EvalScenario)
        : base.scenario,
      cause: CAUSE_OPTIONS.includes(suppliedCause as CauseCategory)
        ? (suppliedCause as CauseCategory)
        : base.cause,
      llmJudge:
        suppliedReason.length > 0 && base.llmJudge !== null
          ? { ...base.llmJudge, reasoning: suppliedReason }
          : base.llmJudge,
    };
    created.push(next);
  }
  return created;
}