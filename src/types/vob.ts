export type VobChannel = '抖店工单' | '飞鸽转人工日志' | '商家社区与投诉';
export type MerchantTier = 'KA重点大商' | '腰部商家' | '中小新商';
export type MerchantCategory =
  | '服饰'
  | '美妆个护'
  | '生鲜食品'
  | '生鲜水果'
  | '鲜花绿植'
  | '3C数码'
  | '鞋靴箱包'
  | '母婴用品'
  | '食品饮料'
  | '珠宝配饰'
  | '家居百货';
export type Sentiment = '愤怒' | '焦虑' | '困惑' | '中性';
export type Severity = 'P0' | 'P1' | 'P2';

export type L1Tag =
  | '售后仅退款与判责'
  | '飞鸽AI客服体验与乱承诺'
  | '资金结算与保证金冻结'
  | '违规判罚限流与体验分'
  | '物流与运费险倒挂';

export type VobL1Tag = L1Tag | '待人工确认';

export type OwnerDept =
  | '规则策略'
  | '产品交互'
  | 'AI算法与Skill'
  | '知识库运营'
  | '基础设施';

export type VobOwner = OwnerDept | '待人工确认';

export interface VobSample {
  id: string;
  createdAt: string;
  channel: VobChannel;
  merchantTier: MerchantTier;
  category: MerchantCategory;
  quote: string;
  l1Tag: VobL1Tag;
  l2Tag: string;
  sentiment: Sentiment;
  severity: Severity;
  ownerDept: VobOwner;
  aiConfidence: number;
  linkedEvalId: string | null;
  redLineAlert: boolean;
  source: 'seed' | 'manual';
  /** 人工改过标签后锁定，重跑归类时跳过。 */
  tagLocked?: boolean;
}

export type ActionStatus = '待启动' | '进行中' | '已上线' | '已复盘';
export type Collaborator = '产品' | '规则' | '研发' | '知识库';

export interface ActionItem {
  id: string;
  title: string;
  relatedL1: L1Tag;
  rootCause: string;
  collaborators: Collaborator[];
  actions: string[];
  status: ActionStatus;
  beforeFeedbackRate: number;
  afterFeedbackRate: number | null;
  launchedAt?: string;
  reviewNote?: string;
  relatedEvalIds: string[];
  relatedVobIds: string[];
}

export interface TagRule {
  id: string;
  keyword: string;
  l1Tag: L1Tag;
  l2Tag: string;
  weight: number;
  ownerDept: OwnerDept;
  redLine: boolean;
  enabled: boolean;
}

export interface TagHit {
  ruleId: string;
  keyword: string;
  weight: number;
  l1Tag: L1Tag;
  l2Tag: string;
}

export interface TaggingResult {
  l1Tag: VobL1Tag;
  l2Tag: string;
  sentiment: Sentiment;
  severity: Severity;
  ownerDept: VobOwner;
  confidence: number;
  redLineAlert: boolean;
  hits: TagHit[];
}

export const L1_TAG_ORDER: readonly L1Tag[] = [
  '售后仅退款与判责',
  '飞鸽AI客服体验与乱承诺',
  '资金结算与保证金冻结',
  '违规判罚限流与体验分',
  '物流与运费险倒挂',
] as const;

export const OWNER_DEPT_ORDER: readonly OwnerDept[] = [
  '规则策略',
  '产品交互',
  'AI算法与Skill',
  '知识库运营',
  '基础设施',
] as const;

export const MERCHANT_TIERS: readonly MerchantTier[] = [
  'KA重点大商',
  '腰部商家',
  '中小新商',
] as const;

export const MERCHANT_CATEGORIES: readonly MerchantCategory[] = [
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
] as const;