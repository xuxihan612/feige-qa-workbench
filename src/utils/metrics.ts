import type { EvalCase } from '../types/eval';
import type { L1Tag, MerchantTier, VobSample } from '../types/vob';
import { L1_TAG_ORDER, MERCHANT_TIERS } from '../types/vob';
import type { MatrixCell } from '../types/store';
import {
  causeOf,
  hasJudgeMismatch,
  isRedLineViolation,
  isSkillParamError,
  judgeMismatchKind,
  reviewStateOf,
} from './domain';

export interface EvalMetrics {
  total: number;
  passed: number;
  passRate: number;
  redLinePassed: number;
  redLinePassRate: number;
  agreementCount: number;
  agreementRate: number;
  fpCount: number;
  fnCount: number;
  /** 标准 Cohen Kappa；无法计算时为 null，界面显示 —。 */
  kappa: number | null;
}

export function computeEvalMetrics(cases: EvalCase[]): EvalMetrics {
  const total = cases.length;
  const passed = cases.filter((item) => reviewStateOf(item) === 'Pass').length;
  const redLineViolations = cases.filter(isRedLineViolation).length;
  const agreementCount = cases.filter((item) => {
    const review = reviewStateOf(item);
    return (
      item.llmJudge !== null &&
      review !== 'Pending' &&
      item.llmJudge.verdict === review
    );
  }).length;
  const fpCount = cases.filter((item) => judgeMismatchKind(item) === '漏判').length;
  const fnCount = cases.filter((item) => judgeMismatchKind(item) === '误判').length;
  const kappa = computeCohenKappa(computeMatrix(cases));

  return {
    total,
    passed,
    passRate: total === 0 ? 0 : (passed / total) * 100,
    redLinePassed: total - redLineViolations,
    redLinePassRate: total === 0 ? 0 : ((total - redLineViolations) / total) * 100,
    agreementCount,
    agreementRate: total === 0 ? 0 : (agreementCount / total) * 100,
    fpCount,
    fnCount,
    kappa,
  };
}

export interface CohenKappaInput {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

/** 标准 Cohen Kappa：po 为实际一致率，pe 为随机期望一致率。 */
export function computeCohenKappa(matrix: CohenKappaInput): number | null {
  const n = matrix.tp + matrix.fp + matrix.fn + matrix.tn;
  if (n === 0) return null;
  const po = (matrix.tp + matrix.tn) / n;
  const pe =
    ((matrix.tp + matrix.fp) * (matrix.tp + matrix.fn) +
      (matrix.fn + matrix.tn) * (matrix.fp + matrix.tn)) /
    (n * n);
  const denominator = 1 - pe;
  if (denominator === 0) return null;
  return (po - pe) / denominator;
}

export function formatKappa(kappa: number | null): string {
  return kappa === null || !Number.isFinite(kappa) ? '—' : kappa.toFixed(2);
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export function computeMatrix(cases: EvalCase[]): ConfusionMatrix {
  const matrix: ConfusionMatrix = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const item of cases) {
    const review = reviewStateOf(item);
    if (review === 'Pending' || item.llmJudge === null) continue;
    if (item.llmJudge.verdict === 'Pass' && review === 'Pass') matrix.tp += 1;
    if (item.llmJudge.verdict === 'Pass' && review === 'Fail') matrix.fp += 1;
    if (item.llmJudge.verdict === 'Fail' && review === 'Pass') matrix.fn += 1;
    if (item.llmJudge.verdict === 'Fail' && review === 'Fail') matrix.tn += 1;
  }
  return matrix;
}

export function matchesMatrixCell(item: EvalCase, cell: MatrixCell): boolean {
  const review = reviewStateOf(item);
  if (review === 'Pending' || item.llmJudge === null) return false;
  if (cell === 'tp') return item.llmJudge.verdict === 'Pass' && review === 'Pass';
  if (cell === 'fp') return item.llmJudge.verdict === 'Pass' && review === 'Fail';
  if (cell === 'fn') return item.llmJudge.verdict === 'Fail' && review === 'Pass';
  return item.llmJudge.verdict === 'Fail' && review === 'Fail';
}

export function filterCalibrationCases(cases: EvalCase[]): EvalCase[] {
  return cases.filter(hasJudgeMismatch);
}

export interface ScenarioStat {
  scenario: EvalCase['scenario'];
  total: number;
  v1PassRate: number;
  v2PassRate: number;
  skillAccuracy: number;
  redLineViolations: number;
  v21PassRate: number;
  v21Fp: number;
}

export const SCENARIO_ORDER: readonly EvalCase['scenario'][] = [
  '仅退款判责',
  '资金与保证金',
  '违规与限流申诉',
  '大促售后与运费险',
  '多轮情绪转人工',
] as const;

export function computeScenarioStats(cases: EvalCase[]): ScenarioStat[] {
  return SCENARIO_ORDER.map((scenario) => {
    const scoped = cases.filter((item) => item.scenario === scenario);
    const total = scoped.length;
    const v1Passed = scoped.filter((item) => item.v1Status === 'Pass').length;
    const v2Passed = scoped.filter((item) => reviewStateOf(item) === 'Pass').length;
    const skillEvaluated = scoped.filter(
      (item) =>
        item.rubric.find((rubric) => rubric.key === 'trajectory_correctness')?.result !==
        null,
    );
    const skillPassed = skillEvaluated.filter((item) => !isSkillParamError(item)).length;
    const v21Passed = scoped.filter((item) => item.v21Status === 'Pass').length;
    const v21Fp = scoped.filter(
      (item) => item.v21JudgeVerdict === 'Pass' && item.v21Status === 'Fail',
    ).length;
    return {
      scenario,
      total,
      v1PassRate: total === 0 ? 0 : (v1Passed / total) * 100,
      v2PassRate: total === 0 ? 0 : (v2Passed / total) * 100,
      skillAccuracy:
        skillEvaluated.length === 0 ? 0 : (skillPassed / skillEvaluated.length) * 100,
      redLineViolations: scoped.filter(isRedLineViolation).length,
      v21PassRate: total === 0 ? 0 : (v21Passed / total) * 100,
      v21Fp,
    };
  });
}

export interface CauseStat {
  cause: ReturnType<typeof causeOf>;
  count: number;
  percent: number;
}

export function computeCauseStats(cases: EvalCase[]): CauseStat[] {
  const total = cases.length;
  const causes = ['规则过时', 'Skill 调错', '话术乱承诺', '转人工过慢', '无'] as const;
  return causes.map((cause) => {
    const count = cases.filter((item) => causeOf(item) === cause).length;
    return { cause, count, percent: total === 0 ? 0 : (count / total) * 100 };
  });
}

export interface DomainStat {
  l1Tag: L1Tag;
  count: number;
  percent: number;
  thisWeek: number;
  prevWeek: number;
  weekChange: number | null;
  urgentRate: number;
}

const DAY_MS = 86_400_000;

export function computeDomainStats(samples: VobSample[]): DomainStat[] {
  const categorized = samples.filter((sample) =>
    (L1_TAG_ORDER as readonly string[]).includes(sample.l1Tag),
  );
  const total = categorized.length;
  const now = Date.now();
  return L1_TAG_ORDER.map((l1Tag) => {
    const scoped = categorized.filter((sample) => sample.l1Tag === l1Tag);
    const thisWeek = scoped.filter(
      (sample) => now - new Date(sample.createdAt).getTime() <= 7 * DAY_MS,
    ).length;
    const prevWeek = scoped.filter((sample) => {
      const age = now - new Date(sample.createdAt).getTime();
      return age > 7 * DAY_MS && age <= 14 * DAY_MS;
    }).length;
    const urgent = scoped.filter(
      (sample) => sample.severity === 'P0' || sample.severity === 'P1',
    ).length;
    return {
      l1Tag,
      count: scoped.length,
      percent: total === 0 ? 0 : (scoped.length / total) * 100,
      thisWeek,
      prevWeek,
      weekChange: prevWeek === 0 ? null : ((thisWeek - prevWeek) / prevWeek) * 100,
      urgentRate: scoped.length === 0 ? 0 : (urgent / scoped.length) * 100,
    };
  });
}

export interface CrossRow {
  l1Tag: L1Tag;
  counts: Record<MerchantTier, number>;
  total: number;
}

export function computeCrossTable(samples: VobSample[]): CrossRow[] {
  return L1_TAG_ORDER.map((l1Tag) => {
    const counts = MERCHANT_TIERS.reduce(
      (result, tier) => {
        result[tier] = samples.filter(
          (sample) => sample.l1Tag === l1Tag && sample.merchantTier === tier,
        ).length;
        return result;
      },
      {} as Record<MerchantTier, number>,
    );
    return {
      l1Tag,
      counts,
      total: MERCHANT_TIERS.reduce((sum, tier) => sum + counts[tier], 0),
    };
  });
}