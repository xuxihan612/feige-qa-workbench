import type { EvalCase } from '../types/eval';
import type { PersistedAppState } from '../types/store';
import type { VobSample } from '../types/vob';
import { L1_TAG_ORDER } from '../types/vob';
import {
  CAUSE_COLLABORATOR,
  causeOf,
  isRedLineViolation,
  reviewStateOf,
} from './domain';
import {
  computeCauseStats,
  computeCohenKappa,
  computeDomainStats,
  computeEvalMetrics,
  computeMatrix,
  formatKappa,
} from './metrics';

export interface ExecutiveSummary {
  summary: string;
  priorities: string[];
  providerName?: string;
  model?: string;
}

export interface WeeklyReportOptions {
  generatedAt?: Date;
  executiveSummary?: ExecutiveSummary | null;
}

function oneLine(text: string, maxLength = 120): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength)}…`
    : normalized;
}

function merchantVoice(item: EvalCase): string {
  const turn = item.dialogue.find((entry) => entry.role === 'merchant');
  return oneLine(turn?.content ?? item.title, 90);
}

function assistantVoice(item: EvalCase): string {
  const turn = [...item.dialogue].reverse().find((entry) => entry.role === 'assistant');
  return oneLine(turn?.content ?? item.v2Reply, 90);
}

function issueExplanation(item: EvalCase): string {
  const failedRubric = item.rubric.find((rubric) => rubric.result === 'Fail');
  return oneLine(
    item.humanReview?.comment ||
      failedRubric?.rationale ||
      item.llmJudge?.reasoning ||
      '需要人工复核确认问题边界。',
    110,
  );
}

function representativeCases(cases: EvalCase[]): EvalCase[] {
  return cases
    .filter((item) => reviewStateOf(item) === 'Fail' || isRedLineViolation(item))
    .sort((left, right) => {
      const redLineDelta =
        Number(isRedLineViolation(right)) - Number(isRedLineViolation(left));
      if (redLineDelta !== 0) return redLineDelta;
      return causeOf(left).localeCompare(causeOf(right), 'zh-CN');
    })
    .slice(0, 3);
}

function topKaFocus(samples: VobSample[]): string {
  const kaSamples = samples.filter((sample) => sample.merchantTier === 'KA重点大商');
  if (kaSamples.length === 0) return '当前暂无 KA重点大商原声。';
  const ranked = L1_TAG_ORDER.map((tag) => ({
    tag,
    count: kaSamples.filter((sample) => sample.l1Tag === tag).length,
  }))
    .filter((row) => row.count > 0)
    .sort((left, right) => right.count - left.count);
  const top = ranked[0];
  const p0 = kaSamples.filter((sample) => sample.severity === 'P0').length;
  if (top === undefined) {
    return `KA重点大商共 ${kaSamples.length} 条原声，其中 P0 紧急 ${p0} 条，问题域仍待人工归类。`;
  }
  const percent = (top.count / kaSamples.length) * 100;
  return `KA重点大商共 ${kaSamples.length} 条，P0 紧急 ${p0} 条；最集中痛点是「${top.tag}」${top.count} 条，占 KA 原声 ${percent.toFixed(1)}%。`;
}

function highPriorityUnlinked(samples: VobSample[]): VobSample[] {
  return samples
    .filter(
      (sample) =>
        sample.linkedEvalId === null &&
        (sample.severity === 'P0' || sample.severity === 'P1'),
    )
    .sort((left, right) => {
      if (left.severity !== right.severity) return left.severity === 'P0' ? -1 : 1;
      return right.createdAt.localeCompare(left.createdAt);
    });
}

function actionProgress(state: PersistedAppState): string[] {
  if (state.actionItems.length === 0) return ['- 暂无已登记的专项整改，建议从本周高频错因建立第一个专题。'];
  return state.actionItems.map((item) => {
    const effect =
      item.afterFeedbackRate === null
        ? '待观察'
        : `${item.beforeFeedbackRate.toFixed(1)} → ${item.afterFeedbackRate.toFixed(1)}`;
    return `- **${item.title}**（${item.status}，${item.relatedL1}）：协同 ${item.collaborators.join(' / ')}；每万单反馈率 ${effect}。${item.reviewNote ?? item.rootCause}`;
  });
}

function nextWeekActions(
  state: PersistedAppState,
  cases: EvalCase[],
  samples: VobSample[],
): string[] {
  const cause = computeCauseStats(cases)
    .filter((row) => row.cause !== '无' && row.count > 0)
    .sort((left, right) => right.count - left.count)[0];
  const matrix = computeMatrix(cases);
  const unlinked = highPriorityUnlinked(samples);
  const pendingActions = state.actionItems.filter(
    (item) => item.status === '待启动' || item.status === '进行中',
  );

  const actions: string[] = [];
  if (cause !== undefined) {
    actions.push(
      `优先压降「${cause.cause}」：共 ${cause.count} 条，占全部对话 ${cause.percent.toFixed(1)}%，由 ${CAUSE_COLLABORATOR[cause.cause]} 牵头，本周给出修复样例和复测结果。`,
    );
  } else {
    actions.push('保持当前高频错因清零状态，继续抽检新入库对话，防止同类问题回流。');
  }
  actions.push(
    `处理 AI 自动判分偏差：当前漏判 ${matrix.fp} 条、误判 ${matrix.fn} 条，先复核漏判样本，再校准规则与同义表达，复测一致率和 Kappa。`,
  );
  if (unlinked.length > 0) {
    actions.push(
      `把 ${unlinked.length} 条尚未转入评测集的高优原声补成考题，优先处理 ${unlinked
        .slice(0, 3)
        .map((sample) => sample.id)
        .join('、')}，避免只归类不复测。`,
    );
  } else {
    actions.push('高优原声已全部有关联评测对话，下周继续补齐客服回复和复核结论。');
  }
  if (pendingActions.length > 0) {
    actions.push(
      `推进 ${pendingActions.length} 个未闭环专项：${pendingActions
        .slice(0, 3)
        .map((item) => item.title)
        .join('、')}，逐项更新状态与每万单反馈率。`,
    );
  } else {
    actions.push('现有专项均已闭环，下周安排一次红线场景回归抽检并沉淀复盘结论。');
  }
  return actions;
}

export function buildExecutiveSummaryMarkdown(
  executiveSummary: ExecutiveSummary,
): string {
  const source =
    executiveSummary.providerName !== undefined
      ? `（${executiveSummary.providerName}${
          executiveSummary.model !== undefined ? ` · ${executiveSummary.model}` : ''
        } 提炼）`
      : '';
  return [
    `## 高管摘要${source}`,
    '',
    executiveSummary.summary.trim(),
    '',
    '### 优先级建议',
    '',
    ...executiveSummary.priorities.map((priority, index) => `${index + 1}. ${priority}`),
    '',
    '---',
  ].join('\n');
}

/** 生成可直接粘贴到飞书文档的 Markdown 周报。 */
export function buildWeeklyReport(
  state: PersistedAppState,
  options: WeeklyReportOptions = {},
): string {
  const generatedAt = options.generatedAt ?? new Date();
  const cases = state.evalCases;
  const samples = state.vobSamples;
  const metrics = computeEvalMetrics(cases);
  const matrix = computeMatrix(cases);
  const kappa = formatKappa(computeCohenKappa(matrix));
  const p0Count = samples.filter((sample) => sample.severity === 'P0').length;
  const causeStats = computeCauseStats(cases)
    .filter((row) => row.cause !== '无' && row.count > 0)
    .sort((left, right) => right.count - left.count);
  const topDomains = computeDomainStats(samples)
    .filter((row) => row.count > 0)
    .sort((left, right) => right.count - left.count)
    .slice(0, 3);
  const representatives = representativeCases(cases);
  const unlinked = highPriorityUnlinked(samples);

  const lines: string[] = [
    '# 飞鸽 AI 客服与商家原声复盘周报',
    '',
    `> 生成时间：${generatedAt.toLocaleString('zh-CN', { hour12: false })} · 数据范围：当前工作台全部 ${cases.length} 条评测对话、${samples.length} 条商家原声`,
    '',
    '## 一、核心质量指标',
    '',
    `- 对话总数：**${metrics.total}**，当前通过率：**${metrics.passRate.toFixed(1)}%**（通过 ${metrics.passed} 条）`,
    `- 红线项通过率：**${metrics.redLinePassRate.toFixed(1)}%**（红线违规 ${metrics.total - metrics.redLinePassed} 条）`,
    `- AI 自动判分一致率：**${metrics.agreementRate.toFixed(1)}%**，实时 Cohen Kappa：**${kappa}**（TP ${matrix.tp} / FP ${matrix.fp} / FN ${matrix.fn} / TN ${matrix.tn}）`,
    `- 商家原声总数：**${samples.length}**，P0 紧急：**${p0Count}** 条，占比 **${
      samples.length === 0 ? '0.0' : ((p0Count / samples.length) * 100).toFixed(1)
    }%**`,
    '',
    '## 二、AI 客服高频错因与代表问题对话',
    '',
    '### 高频错因',
    '',
  ];

  if (causeStats.length === 0) {
    lines.push('- 当前没有归因到具体错因的对话。');
  } else {
    causeStats.forEach((row) => {
      lines.push(
        `- **${row.cause}**：${row.count} 条，占全部对话 ${row.percent.toFixed(1)}%；建议协同方：${CAUSE_COLLABORATOR[row.cause]}。`,
      );
    });
  }

  lines.push('', '### 代表性不通过 / 红线对话', '');
  if (representatives.length === 0) {
    lines.push('- 当前没有不通过或红线对话。');
  } else {
    representatives.forEach((item, index) => {
      lines.push(
        `${index + 1}. **${item.id}｜${item.scenario}｜${causeOf(item)}${isRedLineViolation(item) ? '｜红线违规' : ''}**`,
        `   - 商家原话：“${merchantVoice(item)}”`,
        `   - 问题对话：“客服：${assistantVoice(item)}”`,
        `   - 问题说明：${issueExplanation(item)}`,
      );
    });
  }

  lines.push('', '## 三、商家原声（VOB）高频痛点与重点大商关注', '', '### Top 3 问题域', '');
  if (topDomains.length === 0) {
    lines.push('- 当前暂无已归类原声。');
  } else {
    topDomains.forEach((row, index) => {
      lines.push(
        `${index + 1}. **${row.l1Tag}**：${row.count} 条，占已归类原声 ${row.percent.toFixed(1)}%；P0/P1 占比 ${row.urgentRate.toFixed(1)}%。`,
      );
    });
  }

  lines.push('', '### 重点大商关注', '', `- ${topKaFocus(samples)}`);
  lines.push('', '### 尚未转入评测集的高优原声', '');
  if (unlinked.length === 0) {
    lines.push('- P0/P1 原声都已关联评测对话，当前无待转入高优项。');
  } else {
    lines.push(
      `- 仍有 **${unlinked.length}** 条 P0/P1 原声未转入评测集，建议本周优先补齐：`,
      ...unlinked.slice(0, 3).map(
        (sample) =>
          `  - ${sample.id}｜${sample.severity}｜${sample.l1Tag}｜${sample.merchantTier}：“${oneLine(sample.quote, 80)}”`,
      ),
    );
  }

  lines.push('', '## 四、专项整改进度与下周建议动作', '', '### 专项整改进度', '', ...actionProgress(state));
  lines.push(
    '',
    '### 下周建议动作',
    '',
    ...nextWeekActions(state, cases, samples).map((action, index) => `${index + 1}. ${action}`),
  );

  const report = lines.join('\n');
  if (options.executiveSummary === null || options.executiveSummary === undefined) {
    return report;
  }
  return `${buildExecutiveSummaryMarkdown(options.executiveSummary)}\n\n${report}`;
}