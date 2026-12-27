import type { L1Tag, MerchantTier, VobSample } from '../types/vob';
import { L1_TAG_ORDER, MERCHANT_TIERS } from '../types/vob';
import type { SeedAuditIssue } from './evalCases';
import { EVAL_CASE_BY_ID } from './evalCases';
import { VOB_AFTERSALE } from './vobAftersale';
import { VOB_AFTERSALE_EXTRA } from './vobAftersaleExtra';
import { VOB_FEIGE } from './vobFeige';
import { VOB_FEIGE_EXTRA } from './vobFeigeExtra';
import { VOB_FUNDS } from './vobFunds';
import { VOB_FUNDS_EXTRA } from './vobFundsExtra';
import { VOB_LOGISTICS } from './vobLogistics';
import { VOB_LOGISTICS_EXTRA } from './vobLogisticsExtra';
import { VOB_VIOLATION } from './vobViolation';
import { VOB_VIOLATION_EXTRA } from './vobViolationExtra';

/** 260 条 VOB 原声唯一事实源：原 60 条 + 五个业务扩容文件 200 条。 */
export const VOB_SAMPLES: VobSample[] = [
  ...VOB_AFTERSALE,
  ...VOB_FEIGE,
  ...VOB_FUNDS,
  ...VOB_VIOLATION,
  ...VOB_LOGISTICS,
  ...VOB_AFTERSALE_EXTRA,
  ...VOB_FEIGE_EXTRA,
  ...VOB_FUNDS_EXTRA,
  ...VOB_VIOLATION_EXTRA,
  ...VOB_LOGISTICS_EXTRA,
];

export const VOB_SAMPLE_BY_ID: ReadonlyMap<string, VobSample> = new Map(
  VOB_SAMPLES.map((item) => [item.id, item]),
);

export const EXPECTED_VOB_COUNTS: Readonly<Record<L1Tag, number>> = {
  售后仅退款与判责: 80,
  飞鸽AI客服体验与乱承诺: 55,
  资金结算与保证金冻结: 50,
  违规判罚限流与体验分: 40,
  物流与运费险倒挂: 35,
};

const PLACEHOLDER_PATTERN = new RegExp(
  ['lo' + 'rem', '待补' + '充', 'TO' + 'DO', 'TB' + 'D', 'place' + 'holder', '占位' + '文本'].join('|'),
  'i',
);
const VALID_CHANNELS = new Set(['抖店工单', '飞鸽转人工日志', '商家社区与投诉']);
const VALID_TIERS = new Set(['KA重点大商', '腰部商家', '中小新商']);
const VALID_CATEGORIES = new Set([
  '服饰',
  '美妆个护',
  '生鲜食品',
  '生鲜水果',
  '鲜花绿植',
  '3C数码',
  '鞋靴箱包',
  '母婴用品',
  '食品饮料',
  '珠宝配饰',
  '家居百货',
]);
const VALID_SENTIMENTS = new Set(['愤怒', '焦虑', '困惑', '中性']);
const VALID_SEVERITIES = new Set(['P0', 'P1', 'P2']);
const VALID_OWNERS = new Set(['规则策略', '产品交互', 'AI算法与Skill', '知识库运营', '基础设施']);

function checkEnum(
  issues: SeedAuditIssue[],
  sample: VobSample,
  field: string,
  value: string,
  allowed: Set<string>,
) {
  if (!allowed.has(value)) {
    issues.push({ scope: 'vob', id: sample.id, message: `${field} 枚举非法：${value}` });
  }
}

/** 返回全部数据问题；空数组表示 260 条 VOB 原声通过完整性与分层分布审计。 */
export function auditVobSamples(samples: VobSample[] = VOB_SAMPLES): SeedAuditIssue[] {
  const issues: SeedAuditIssue[] = [];
  const idSet = new Set<string>();

  if (samples.length !== 260) {
    issues.push({ scope: 'vob', id: 'ALL', message: `原声总数应为 260，实际 ${samples.length}` });
  }

  for (const sample of samples) {
    if (idSet.has(sample.id)) {
      issues.push({ scope: 'vob', id: sample.id, message: 'ID 重复' });
    }
    idSet.add(sample.id);

    if (sample.quote.trim().length === 0) {
      issues.push({ scope: 'vob', id: sample.id, message: '原声为空' });
    } else if (PLACEHOLDER_PATTERN.test(sample.quote)) {
      issues.push({ scope: 'vob', id: sample.id, message: '原声含占位文本' });
    } else if ([...sample.quote].length < 20) {
      issues.push({ scope: 'vob', id: sample.id, message: '原声过短，缺少具体细节' });
    }
    if (sample.l2Tag.trim().length === 0) {
      issues.push({ scope: 'vob', id: sample.id, message: '二级标签为空' });
    }

    checkEnum(issues, sample, '渠道', sample.channel, VALID_CHANNELS);
    checkEnum(issues, sample, '商家分层', sample.merchantTier, VALID_TIERS);
    checkEnum(issues, sample, '类目', sample.category, VALID_CATEGORIES);
    checkEnum(issues, sample, '情绪', sample.sentiment, VALID_SENTIMENTS);
    checkEnum(issues, sample, '严重度', sample.severity, VALID_SEVERITIES);
    checkEnum(issues, sample, '责任部门', sample.ownerDept, VALID_OWNERS);

    if (sample.aiConfidence < 0.78 || sample.aiConfidence > 0.98) {
      issues.push({
        scope: 'vob',
        id: sample.id,
        message: `置信度超出 0.78～0.98：${sample.aiConfidence}`,
      });
    }

    const createdAt = new Date(sample.createdAt).getTime();
    if (Number.isNaN(createdAt)) {
      issues.push({ scope: 'vob', id: sample.id, message: '创建日期非法' });
    } else {
      const ageInDays = (Date.now() - createdAt) / 86_400_000;
      if (ageInDays < -1 || ageInDays > 30) {
        issues.push({
          scope: 'vob',
          id: sample.id,
          message: `创建日期不在最近 30 天窗口：${ageInDays.toFixed(1)} 天前`,
        });
      }
    }

    if (sample.linkedEvalId !== null && !EVAL_CASE_BY_ID.has(sample.linkedEvalId)) {
      issues.push({
        scope: 'vob',
        id: sample.id,
        message: `关联了不存在的评测用例：${sample.linkedEvalId}`,
      });
    }
  }

  for (let index = 1; index <= 260; index += 1) {
    const expectedId = `VOB-${`${index}`.padStart(3, '0')}`;
    if (!idSet.has(expectedId)) {
      issues.push({ scope: 'vob', id: expectedId, message: '缺少规定 ID' });
    }
  }

  L1_TAG_ORDER.forEach((tag) => {
    const actual = samples.filter((sample) => sample.l1Tag === tag).length;
    const expected = EXPECTED_VOB_COUNTS[tag];
    if (actual !== expected) {
      issues.push({
        scope: 'vob',
        id: tag,
        message: `一级域数量应为 ${expected}，实际 ${actual}`,
      });
    }
  });

  MERCHANT_TIERS.forEach((tier: MerchantTier) => {
    const count = samples.filter((sample) => sample.merchantTier === tier).length;
    if (count === 0) {
      issues.push({ scope: 'vob', id: tier, message: '商家分层缺少样本' });
    }
  });

  const linkedCount = samples.filter((sample) => sample.linkedEvalId !== null).length;
  if (linkedCount < 25 || linkedCount > 30) {
    issues.push({
      scope: 'vob',
      id: 'ALL',
      message: `已关联评测用例应为 25～30 条，实际 ${linkedCount}`,
    });
  }

  return issues;
}