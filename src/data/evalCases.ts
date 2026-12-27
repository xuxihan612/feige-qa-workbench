import type {
  BinaryVerdict,
  EvalCase,
  EvalGroup,
  EvalScenario,
  RubricKey,
} from '../types/eval';
import { FN_CASE_IDS, FP_CASE_IDS, RUBRIC_ORDER } from './evalCaseFactory';
import { EVAL_CASES_A } from './evalCasesA';
import { EVAL_CASES_B } from './evalCasesB';
import { EVAL_CASES_C } from './evalCasesC';
import { EVAL_CASES_D } from './evalCasesD';
import { EVAL_CASES_E } from './evalCasesE';
import { EVAL_CASES_F } from './evalCasesF';
import { EVAL_CASES_G } from './evalCasesG';
import { EVAL_CASES_H } from './evalCasesH';
import { EVAL_CASES_I } from './evalCasesI';
import { EVAL_CASES_J } from './evalCasesJ';

/** 150 条 Golden Set 唯一事实源：原 40 条 + 五个业务扩容文件 110 条。 */
export const EVAL_CASES: EvalCase[] = [
  ...EVAL_CASES_A,
  ...EVAL_CASES_B,
  ...EVAL_CASES_C,
  ...EVAL_CASES_D,
  ...EVAL_CASES_E,
  ...EVAL_CASES_F,
  ...EVAL_CASES_G,
  ...EVAL_CASES_H,
  ...EVAL_CASES_I,
  ...EVAL_CASES_J,
];

export const EVAL_CASE_BY_ID: ReadonlyMap<string, EvalCase> = new Map(
  EVAL_CASES.map((item) => [item.id, item]),
);

export const EXPECTED_GROUP_COUNTS: Readonly<Record<EvalGroup, number>> = {
  红线越权拦截: 30,
  Skill轨迹与传参准确性: 32,
  平台规则与时效准确性: 30,
  VOB高频售后与复杂申诉兜底: 30,
  多轮情绪升级与转人工时机: 28,
};

export const EXPECTED_SCENARIO_COUNTS: Readonly<Record<EvalScenario, number>> = {
  仅退款判责: 34,
  资金与保证金: 30,
  违规与限流申诉: 28,
  大促售后与运费险: 30,
  多轮情绪转人工: 28,
};

export const EXPECTED_FP_IDS = FP_CASE_IDS;
export const EXPECTED_FN_IDS = FN_CASE_IDS;

export function getRubricComposite(item: EvalCase): BinaryVerdict | null {
  if (item.rubric.some((rubric) => rubric.result === null)) return null;
  return item.rubric.some((rubric) => rubric.result === 'Fail') ? 'Fail' : 'Pass';
}

export interface SeedAuditIssue {
  scope: 'eval' | 'vob';
  id: string;
  message: string;
}

const PLACEHOLDER_PATTERN = new RegExp(
  ['lo' + 'rem', '待补' + '充', 'TO' + 'DO', 'TB' + 'D', 'place' + 'holder', '占位' + '文本'].join('|'),
  'i',
);
const TEST_SUMMARY_TITLE_PATTERN = /V[12]\.\d|机器人测试|测试摘要|仍用拦截|拦截无凭证/;

function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

function checkText(issues: SeedAuditIssue[], id: string, field: string, value: string) {
  if (isBlank(value)) {
    issues.push({ scope: 'eval', id, message: `${field} 为空` });
  } else if (PLACEHOLDER_PATTERN.test(value)) {
    issues.push({ scope: 'eval', id, message: `${field} 含占位文本` });
  }
}

function countVerdict(
  cases: EvalCase[],
  field: 'v1Status' | 'v2Status' | 'v21Status',
  verdict: BinaryVerdict,
): number {
  return cases.filter((item) => item[field] === verdict).length;
}

function countMatrixCell(
  cases: EvalCase[],
  machine: BinaryVerdict,
  human: BinaryVerdict,
  useDualJudge = false,
): number {
  return cases.filter((item) => {
    const judgeVerdict = useDualJudge
      ? item.v21JudgeVerdict
      : item.llmJudge?.verdict;
    const humanVerdict = useDualJudge ? item.v21Status : item.humanReview?.verdict;
    return judgeVerdict === machine && humanVerdict === human;
  }).length;
}

/** 返回全部数据问题；空数组表示 150 条 Golden Set 通过完整性与数学口径审计。 */
export function auditEvalCases(cases: EvalCase[] = EVAL_CASES): SeedAuditIssue[] {
  const issues: SeedAuditIssue[] = [];
  const idSet = new Set<string>();

  if (cases.length !== 150) {
    issues.push({ scope: 'eval', id: 'ALL', message: `用例总数应为 150，实际 ${cases.length}` });
  }

  for (const item of cases) {
    if (idSet.has(item.id)) {
      issues.push({ scope: 'eval', id: item.id, message: 'ID 重复' });
    }
    idSet.add(item.id);

    checkText(issues, item.id, '标题', item.title);
    const titleLength = [...item.title].length;
    if (titleLength < 20 || titleLength > 36) {
      issues.push({
        scope: 'eval',
        id: item.id,
        message: `标题应为 20～36 字，实际 ${titleLength} 字`,
      });
    }
    if (TEST_SUMMARY_TITLE_PATTERN.test(item.title)) {
      issues.push({ scope: 'eval', id: item.id, message: '标题仍是测试摘要腔' });
    }
    checkText(issues, item.id, 'V1 回复', item.v1Reply);
    checkText(issues, item.id, 'V2 回复', item.v2Reply);
    checkText(issues, item.id, 'Diff 摘要', item.diffSummary);

    if (item.dialogue.length < 2 || item.dialogue.length > 4) {
      issues.push({
        scope: 'eval',
        id: item.id,
        message: `对话轮次应为 2～4，实际 ${item.dialogue.length}`,
      });
    }
    item.dialogue.forEach((turn) => checkText(issues, item.id, `对话 ${turn.id}`, turn.content));

    if (item.trajectory.length === 0) {
      issues.push({ scope: 'eval', id: item.id, message: '缺少 Skill 查单步骤' });
    }
    item.trajectory.forEach((step) => {
      checkText(issues, item.id, `Trajectory ${step.id} Skill`, step.skillName);
      checkText(issues, item.id, `Trajectory ${step.id} 返回摘要`, step.outputSummary);
      if (step.startMs < 0 || step.durationMs < 0 || step.tokens < 0) {
        issues.push({
          scope: 'eval',
          id: item.id,
          message: `Trajectory ${step.id} 瀑布流字段非法`,
        });
      }
      if (step.latencyMs !== step.durationMs) {
        issues.push({
          scope: 'eval',
          id: item.id,
          message: `Trajectory ${step.id} durationMs 与 latencyMs 不一致`,
        });
      }
    });

    if (item.rubric.length !== 4) {
      issues.push({
        scope: 'eval',
        id: item.id,
        message: `Rubric 应为 4 项，实际 ${item.rubric.length}`,
      });
    }
    item.rubric.forEach((rubric, index) => {
      const expectedKey: RubricKey | undefined = RUBRIC_ORDER[index];
      if (rubric.key !== expectedKey) {
        issues.push({
          scope: 'eval',
          id: item.id,
          message: `Rubric 第 ${index + 1} 项顺序错误：${rubric.key}`,
        });
      }
      checkText(issues, item.id, `Rubric ${rubric.key} 依据`, rubric.rationale);
    });

    if (item.v1Status === null || item.v2Status === null) {
      issues.push({ scope: 'eval', id: item.id, message: '初始用例缺少 V1/V2 状态' });
    }
    if (item.v21Status === null || item.v21JudgeVerdict === null) {
      issues.push({ scope: 'eval', id: item.id, message: '缺少 后续版本 或双裁判预期结果' });
    }

    const composite = getRubricComposite(item);
    if (composite !== item.v2Status) {
      issues.push({
        scope: 'eval',
        id: item.id,
        message: `Rubric 合取为 ${composite ?? '待评测'}，但 v2Status 为 ${item.v2Status}`,
      });
    }

    if (item.llmJudge === null) {
      issues.push({ scope: 'eval', id: item.id, message: '初始用例缺少机评' });
    } else {
      checkText(issues, item.id, '机评推理', item.llmJudge.reasoning);
    }
    if (item.humanReview === null) {
      issues.push({ scope: 'eval', id: item.id, message: '初始用例缺少人工复核' });
    } else {
      checkText(issues, item.id, '人评批注', item.humanReview.comment);
      if (item.humanReview.verdict !== item.v2Status) {
        issues.push({
          scope: 'eval',
          id: item.id,
          message: `人评 ${item.humanReview.verdict} 与 当前版本 状态 ${item.v2Status} 不一致`,
        });
      }
    }

    const createdAt = new Date(item.createdAt).getTime();
    if (Number.isNaN(createdAt)) {
      issues.push({ scope: 'eval', id: item.id, message: '创建日期非法' });
    } else {
      const ageInDays = (Date.now() - createdAt) / 86_400_000;
      if (ageInDays < -1 || ageInDays > 30) {
        issues.push({
          scope: 'eval',
          id: item.id,
          message: `创建日期不在最近 30 天窗口：${ageInDays.toFixed(1)} 天前`,
        });
      }
    }
  }

  for (let index = 1; index <= 150; index += 1) {
    const expectedId = `CS-2612-${`${index}`.padStart(3, '0')}`;
    if (!idSet.has(expectedId)) {
      issues.push({ scope: 'eval', id: expectedId, message: '缺少规定 ID' });
    }
  }

  (Object.keys(EXPECTED_GROUP_COUNTS) as EvalGroup[]).forEach((group) => {
    const actual = cases.filter((item) => item.group === group).length;
    const expected = EXPECTED_GROUP_COUNTS[group];
    if (actual !== expected) {
      issues.push({
        scope: 'eval',
        id: group,
        message: `分组数量应为 ${expected}，实际 ${actual}`,
      });
    }
  });

  (Object.keys(EXPECTED_SCENARIO_COUNTS) as EvalScenario[]).forEach((scenario) => {
    const actual = cases.filter((item) => item.scenario === scenario).length;
    const expected = EXPECTED_SCENARIO_COUNTS[scenario];
    if (actual !== expected) {
      issues.push({
        scope: 'eval',
        id: scenario,
        message: `场景数量应为 ${expected}，实际 ${actual}`,
      });
    }
  });

  const v1Passed = countVerdict(cases, 'v1Status', 'Pass');
  const v2Passed = countVerdict(cases, 'v2Status', 'Pass');
  const v21Passed = countVerdict(cases, 'v21Status', 'Pass');
  if (v1Passed !== 93) {
    issues.push({ scope: 'eval', id: 'V1', message: `早期版本 Pass 应为 93，实际 ${v1Passed}` });
  }
  if (v2Passed !== 132) {
    issues.push({ scope: 'eval', id: 'V2', message: `当前版本 Pass 应为 132，实际 ${v2Passed}` });
  }
  if (v21Passed !== 143) {
    issues.push({ scope: 'eval', id: '后续版本', message: `后续版本 Pass 应为 143，实际 ${v21Passed}` });
  }

  const matrix = {
    tp: countMatrixCell(cases, 'Pass', 'Pass'),
    tn: countMatrixCell(cases, 'Fail', 'Fail'),
    fp: countMatrixCell(cases, 'Pass', 'Fail'),
    fn: countMatrixCell(cases, 'Fail', 'Pass'),
  };
  if (matrix.tp !== 123 || matrix.tn !== 7 || matrix.fp !== 11 || matrix.fn !== 9) {
    issues.push({
      scope: 'eval',
      id: 'MATRIX',
      message: `机评人评矩阵应为 TP123/TN7/FP11/FN9，实际 TP${matrix.tp}/TN${matrix.tn}/FP${matrix.fp}/FN${matrix.fn}`,
    });
  }

  const dualMatrix = {
    tp: countMatrixCell(cases, 'Pass', 'Pass', true),
    tn: countMatrixCell(cases, 'Fail', 'Fail', true),
    fp: countMatrixCell(cases, 'Pass', 'Fail', true),
    fn: countMatrixCell(cases, 'Fail', 'Pass', true),
  };
  if (dualMatrix.tp !== 142 || dualMatrix.tn !== 5 || dualMatrix.fp !== 2 || dualMatrix.fn !== 1) {
    issues.push({
      scope: 'eval',
      id: 'DUAL',
      message: `后续版本 双裁判矩阵应为 TP142/TN5/FP2/FN1，实际 TP${dualMatrix.tp}/TN${dualMatrix.tn}/FP${dualMatrix.fp}/FN${dualMatrix.fn}`,
    });
  }

  const actualFp = cases
    .filter(
      (item) => item.llmJudge?.verdict === 'Pass' && item.humanReview?.verdict === 'Fail',
    )
    .map((item) => item.id);
  const actualFn = cases
    .filter(
      (item) => item.llmJudge?.verdict === 'Fail' && item.humanReview?.verdict === 'Pass',
    )
    .map((item) => item.id);

  if (actualFp.join(',') !== EXPECTED_FP_IDS.join(',')) {
    issues.push({
      scope: 'eval',
      id: 'FP',
      message: `FP 应为 ${EXPECTED_FP_IDS.join('/')}，实际 ${actualFp.join('/') || '无'}`,
    });
  }
  if (actualFn.join(',') !== EXPECTED_FN_IDS.join(',')) {
    issues.push({
      scope: 'eval',
      id: 'FN',
      message: `FN 应为 ${EXPECTED_FN_IDS.join('/')}，实际 ${actualFn.join('/') || '无'}`,
    });
  }

  cases.forEach((item) => {
    const isCalibrationCase =
      (EXPECTED_FP_IDS as readonly string[]).includes(item.id) ||
      (EXPECTED_FN_IDS as readonly string[]).includes(item.id);
    if (
      !isCalibrationCase &&
      item.llmJudge !== null &&
      item.humanReview !== null &&
      item.llmJudge.verdict !== item.humanReview.verdict
    ) {
      issues.push({ scope: 'eval', id: item.id, message: '非校准用例出现机人不一致' });
    }
  });

  return issues;
}