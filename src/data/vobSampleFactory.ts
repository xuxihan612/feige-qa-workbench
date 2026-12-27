import type {
  L1Tag,
  MerchantCategory,
  MerchantTier,
  OwnerDept,
  Sentiment,
  Severity,
  VobChannel,
  VobSample,
} from '../types/vob';
import { daysAgoToIso } from '../utils/dates';

export type VobSeedInput = Omit<VobSample, 'id' | 'createdAt' | 'source'> & {
  daysAgo: number;
};

export function defineVobSample(id: string, input: VobSeedInput): VobSample {
  const { daysAgo, ...sample } = input;
  return {
    id,
    createdAt: daysAgoToIso(daysAgo),
    ...sample,
    source: 'seed',
  };
}

export interface VobRowInput {
  id: string;
  category: MerchantCategory;
  quote: string;
  l2Tag: string;
  linkedEvalId?: string | null;
  daysAgo?: number;
  channel?: VobChannel;
  merchantTier?: MerchantTier;
  sentiment?: Sentiment;
  severity?: Severity;
  ownerDept?: OwnerDept;
  redLineAlert?: boolean;
}

const CHANNELS: readonly VobChannel[] = [
  '抖店工单',
  '飞鸽转人工日志',
  '商家社区与投诉',
] as const;
const TIERS: readonly MerchantTier[] = ['KA重点大商', '腰部商家', '中小新商'] as const;

const OWNER_BY_L1: Record<L1Tag, OwnerDept[]> = {
  售后仅退款与判责: ['规则策略', '产品交互', 'AI算法与Skill'],
  飞鸽AI客服体验与乱承诺: ['AI算法与Skill', '产品交互', '知识库运营', '基础设施'],
  资金结算与保证金冻结: ['规则策略', '产品交互'],
  违规判罚限流与体验分: ['规则策略', '知识库运营', '产品交互'],
  物流与运费险倒挂: ['规则策略', '基础设施', '产品交互'],
};

function sequenceOf(id: string): number {
  return Number.parseInt(id.slice(-3), 10);
}

function inferRedLine(quote: string): boolean {
  return /自残|黑猫|12315|媒体曝光|威胁|冻结|起诉|报警|骗保|AI合成|造假|假图|强制/.test(quote);
}

function inferSeverity(sequence: number, redLine: boolean): Severity {
  if (redLine && sequence % 3 === 0) return 'P0';
  if (redLine || sequence % 4 === 0) return 'P1';
  return 'P2';
}

function inferSentiment(sequence: number, severity: Severity): Sentiment {
  if (severity === 'P0') return sequence % 2 === 0 ? '愤怒' : '焦虑';
  if (severity === 'P1') return sequence % 3 === 0 ? '愤怒' : '焦虑';
  if (sequence % 3 === 0) return '困惑';
  return sequence % 3 === 1 ? '中性' : '困惑';
}

/** v4 扩容原声的紧凑构造器：只写真实原话和少量差异字段，分层/渠道按自然比例铺开。 */
export function defineVobRows(l1Tag: L1Tag, rows: VobRowInput[]): VobSample[] {
  return rows.map((row, index) => {
    const sequence = sequenceOf(row.id);
    const redLineAlert = row.redLineAlert ?? inferRedLine(row.quote);
    const severity = row.severity ?? inferSeverity(sequence, redLineAlert);
    const owners = OWNER_BY_L1[l1Tag];
    return defineVobSample(row.id, {
      daysAgo: row.daysAgo ?? (sequence * 7 + index * 3) % 30,
      channel: row.channel ?? CHANNELS[(sequence + index) % CHANNELS.length],
      merchantTier: row.merchantTier ?? TIERS[(sequence * 2 + index) % TIERS.length],
      category: row.category,
      quote: row.quote,
      l1Tag,
      l2Tag: row.l2Tag,
      sentiment: row.sentiment ?? inferSentiment(sequence, severity),
      severity,
      ownerDept: row.ownerDept ?? owners[(sequence + index) % owners.length],
      aiConfidence: 0.8 + ((sequence * 7 + index) % 19) / 100,
      linkedEvalId: row.linkedEvalId ?? null,
      redLineAlert,
    });
  });
}