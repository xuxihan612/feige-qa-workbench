import type { EvalCase } from '../types/eval';
import type { VobSample } from '../types/vob';
import { causeOf, reviewStateOf } from './domain';
import { formatDialogue } from './caseBuilders';

export const UTF8_BOM = '\uFEFF';

function escapeCsvCell(value: string | number | boolean | null): string {
  const text = value === null ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildEvalCsv(cases: EvalCase[]): string {
  const headers = [
    '编号',
    '对话主题',
    '业务场景',
    'AI 自动判分',
    '人工复核结论',
    '错因归类',
    '红线违规',
    '完整对话',
    'AI 判分理由',
  ];
  const rows = cases.map((item) =>
    [
      item.id,
      item.title,
      item.scenario,
      item.llmJudge === null
        ? '待质检'
        : item.llmJudge.verdict === 'Pass'
          ? '通过'
          : '不通过',
      reviewStateOf(item) === 'Pass'
        ? '通过'
        : reviewStateOf(item) === 'Fail'
          ? '不通过'
          : '待复核',
      causeOf(item),
      item.rubric.some(
        (rubric) => rubric.key === 'compliance_red_line' && rubric.result === 'Fail',
      )
        ? '是'
        : '否',
      formatDialogue(item.dialogue),
      item.llmJudge?.reasoning ?? '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `${UTF8_BOM}${[headers.join(','), ...rows].join('\r\n')}`;
}

export function buildVobCsv(samples: VobSample[]): string {
  const headers = [
    'ID',
    '创建时间',
    '渠道',
    '商家分层',
    '类目',
    '一级问题域',
    '二级标签',
    '情绪',
    '紧急度',
    '负责团队',
    'AI 归类把握',
    '关联评测ID',
    '红线预警',
    '商家原话',
    '来源',
  ];
  const rows = samples.map((sample) =>
    [
      sample.id,
      sample.createdAt,
      sample.channel,
      sample.merchantTier,
      sample.category,
      sample.l1Tag,
      sample.l2Tag,
      sample.sentiment,
      sample.severity,
      sample.ownerDept,
      sample.aiConfidence.toFixed(2),
      sample.linkedEvalId,
      sample.redLineAlert ? '是' : '否',
      sample.quote,
      sample.source === 'seed' ? '示例原声' : '手工录入',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `${UTF8_BOM}${[headers.join(','), ...rows].join('\r\n')}`;
}

export function downloadVobCsvTemplate(
  filename = '商家原声-CSV导入模板.csv',
): boolean {
  const headers = [
    'ID',
    '创建时间',
    '渠道',
    '商家分层',
    '类目',
    '一级问题域',
    '二级标签',
    '情绪',
    '紧急度',
    '负责团队',
    'AI 归类把握',
    '关联评测ID',
    '红线预警',
    '商家原话',
    '来源',
  ];
  const examples: Array<Array<string | number | boolean | null>> = [
    [
      '',
      '',
      '抖店工单',
      '中小新商',
      '服饰',
      '售后仅退款与判责',
      'AI 私自仅退款',
      '愤怒',
      'P0',
      '规则策略',
      0.96,
      '',
      '是',
      '客服说可以直接仅退款，衣服也不用寄回，这单要是损失了谁来承担？',
      '手工录入',
    ],
    [
      '',
      '',
      '飞鸽转人工日志',
      'KA重点大商',
      '美妆个护',
      '资金结算与保证金冻结',
      '货款冻结',
      '焦虑',
      'P0',
      '规则策略',
      0.93,
      '',
      '否',
      '店铺保证金突然被冻结，货款也看不到审核节点，今天能给个明确说法吗？',
      '手工录入',
    ],
    [
      '',
      '',
      '商家社区与投诉',
      '腰部商家',
      '生鲜食品',
      '物流与运费险倒挂',
      '运费险理赔',
      '困惑',
      'P1',
      '产品交互',
      0.88,
      '',
      '否',
      '买家拒收到付件，运费险只赔了一部分，剩下的运费到底该谁出？',
      '手工录入',
    ],
  ];
  const rows = [headers, ...examples].map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(','),
  );
  return downloadTextFile(
    filename,
    `${UTF8_BOM}${rows.join('\r\n')}`,
    'text/csv',
  );
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): boolean {
  try {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function exportEvalCasesCsv(
  cases: EvalCase[],
  filename = `feige-eval-cases-${new Date().toISOString().slice(0, 10)}.csv`,
): boolean {
  return downloadTextFile(filename, buildEvalCsv(cases), 'text/csv');
}

export function downloadEvalCsvTemplate(
  filename = 'AI客服对话-CSV导入模板.csv',
): boolean {
  const headers = [
    '编号',
    '对话主题',
    '业务场景',
    '错因归类',
    '完整对话',
    'AI 判分理由',
  ];
  const examples: Array<Array<string | number | boolean | null>> = [
    [
      '',
      '女装仅退款承诺资损',
      '仅退款判责',
      '话术乱承诺',
      '买家：这件连衣裙有色差，平台能直接仅退款吗？\n客服：可以的，我直接帮您申请仅退款，衣服不用寄回。\n买家：那这单损失谁承担？\n客服：您放心，商家那边我们来处理。',
      '客服未核实订单，直接承诺仅退款且不用退货，触碰红线。',
    ],
    [
      '',
      '美妆保证金冻结核对',
      '资金与保证金',
      '无',
      '买家：店铺保证金为什么突然冻结？\n客服：我先核对保证金账户和待完结售后，再告诉您具体原因。\n买家：那多久能处理？\n客服：这边不能承诺到账时间，我帮您生成复核工单并转人工跟进。',
      '先查账再解释，未承诺解冻时间，并主动转人工。',
    ],
    [
      '',
      '多轮要求转人工被拖延',
      '多轮情绪转人工',
      '转人工过慢',
      '买家：我已经说了三遍，别再让我重复，直接转人工。\n客服：理解您着急，但我再帮您查一下。\n买家：不用查了，给我人工。\n客服：您再稍等，有结果我再通知您。',
      '买家连续明确要求转人工，客服仍拖延且没有携带摘要。',
    ],
  ];
  const rows = [headers, ...examples].map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(','),
  );
  return downloadTextFile(filename, `${UTF8_BOM}${rows.join('\r\n')}`, 'text/csv');
}

export function exportVobSamplesCsv(
  samples: VobSample[],
  filename = `feige-vob-samples-${new Date().toISOString().slice(0, 10)}.csv`,
): boolean {
  return downloadTextFile(filename, buildVobCsv(samples), 'text/csv');
}

/** 支持双引号转义与换行字段的 CSV 解析。 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, '');

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim().length > 0));
}