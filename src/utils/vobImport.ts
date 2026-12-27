import type {
  MerchantCategory,
  Sentiment,
  TagRule,
  VobChannel,
  VobSample,
} from '../types/vob';
import { L1_TAG_ORDER, MERCHANT_TIERS, OWNER_DEPT_ORDER } from '../types/vob';
import type { MerchantTier } from '../types/vob';
import { nextVobNewId } from './ids';
import { runTagging } from './vobTagger';

const CHANNELS: readonly VobChannel[] = ['抖店工单', '飞鸽转人工日志', '商家社区与投诉'];
const CATEGORIES: readonly MerchantCategory[] = [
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
];

const QUOTE_HEADERS = ['商家原话', '原话', '商家原声', '内容', 'quote', 'feedback'];
const CHANNEL_HEADERS = ['渠道', 'channel'];
const TIER_HEADERS = ['商家分层', '分层', 'tier'];
const CATEGORY_HEADERS = ['类目', 'category'];
const L1_HEADERS = ['一级问题域', '一级标签', '问题域', 'l1'];
const L2_HEADERS = ['二级标签', 'l2'];
const SEVERITY_HEADERS = ['严重度', '紧急度', 'severity'];
const OWNER_HEADERS = ['负责团队', '责任部门', 'ownerDept', 'owner'];
const SENTIMENT_HEADERS = ['情绪', 'sentiment'];
const RED_LINE_HEADERS = ['红线预警', 'redLineAlert', 'redLine'];

function findIndex(header: string[], aliases: string[]): number {
  return header.findIndex((cell) =>
    aliases.some((alias) => cell.toLowerCase() === alias.toLowerCase()),
  );
}

function pick<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function buildVobSamplesFromRows(
  rows: string[][],
  existing: VobSample[],
  rules: TagRule[],
): VobSample[] {
  if (rows.length === 0) return [];
  const header = rows[0].map((cell) => cell.trim());
  const hasHeader = header.some(
    (cell) =>
      QUOTE_HEADERS.includes(cell) ||
      L1_HEADERS.includes(cell) ||
      cell === 'ID' ||
      cell === 'id',
  );
  const dataRows = hasHeader ? rows.slice(1) : rows;

  let quoteIndex = hasHeader ? findIndex(header, QUOTE_HEADERS) : -1;
  if (quoteIndex < 0) {
    quoteIndex = !hasHeader && /^VOB-/.test(rows[0][0] ?? '') ? 1 : 0;
  }
  const channelIndex = hasHeader ? findIndex(header, CHANNEL_HEADERS) : -1;
  const tierIndex = hasHeader ? findIndex(header, TIER_HEADERS) : -1;
  const categoryIndex = hasHeader ? findIndex(header, CATEGORY_HEADERS) : -1;
  const l1Index = hasHeader ? findIndex(header, L1_HEADERS) : -1;
  const l2Index = hasHeader ? findIndex(header, L2_HEADERS) : -1;
  const severityIndex = hasHeader ? findIndex(header, SEVERITY_HEADERS) : -1;
  const ownerIndex = hasHeader ? findIndex(header, OWNER_HEADERS) : -1;
  const sentimentIndex = hasHeader ? findIndex(header, SENTIMENT_HEADERS) : -1;
  const redLineIndex = hasHeader ? findIndex(header, RED_LINE_HEADERS) : -1;

  const created: VobSample[] = [];
  for (const row of dataRows) {
    const quote = (row[quoteIndex] ?? '').trim();
    if (quote.length === 0) continue;
    const tagged = runTagging(quote, rules);
    const providedL1 = l1Index >= 0 ? (row[l1Index] ?? '').trim() : '';
    const hasValidProvidedL1 =
      providedL1 === '待人工确认' ||
      L1_TAG_ORDER.includes(providedL1 as (typeof L1_TAG_ORDER)[number]);
    const l1Tag =
      providedL1 === '待人工确认'
        ? '待人工确认'
        : L1_TAG_ORDER.includes(providedL1 as (typeof L1_TAG_ORDER)[number])
          ? (providedL1 as (typeof L1_TAG_ORDER)[number])
          : tagged.l1Tag;
    const providedSeverity = severityIndex >= 0 ? (row[severityIndex] ?? '').trim() : '';
    const providedOwner = ownerIndex >= 0 ? (row[ownerIndex] ?? '').trim() : '';
    const providedSentiment = sentimentIndex >= 0 ? (row[sentimentIndex] ?? '').trim() : '';
    const providedRedLine = redLineIndex >= 0 ? (row[redLineIndex] ?? '').trim() : '';
    const id = nextVobNewId([...existing, ...created]);
    created.push({
      id,
      createdAt: new Date().toISOString(),
      channel:
        channelIndex >= 0
          ? pick((row[channelIndex] ?? '').trim(), CHANNELS, '抖店工单')
          : '抖店工单',
      merchantTier:
        tierIndex >= 0
          ? pick((row[tierIndex] ?? '').trim(), MERCHANT_TIERS, '中小新商')
          : ('中小新商' as MerchantTier),
      category:
        categoryIndex >= 0
          ? pick((row[categoryIndex] ?? '').trim(), CATEGORIES, '服饰')
          : '服饰',
      quote,
      l1Tag,
      l2Tag:
        l2Index >= 0 && (row[l2Index] ?? '').trim().length > 0
          ? (row[l2Index] ?? '').trim()
          : tagged.l2Tag,
      sentiment:
        providedSentiment === '愤怒' ||
        providedSentiment === '焦虑' ||
        providedSentiment === '困惑' ||
        providedSentiment === '中性'
          ? (providedSentiment as Sentiment)
          : tagged.sentiment,
      severity:
        providedSeverity === 'P0' || providedSeverity === 'P1' || providedSeverity === 'P2'
          ? providedSeverity
          : tagged.severity,
      ownerDept:
        providedOwner === '待人工确认'
          ? '待人工确认'
          : OWNER_DEPT_ORDER.includes(providedOwner as (typeof OWNER_DEPT_ORDER)[number])
            ? (providedOwner as (typeof OWNER_DEPT_ORDER)[number])
            : tagged.ownerDept,
      aiConfidence: tagged.confidence,
      linkedEvalId: null,
      redLineAlert:
        providedRedLine.length > 0
          ? ['是', 'true', '1', '命中'].includes(providedRedLine.toLowerCase())
          : tagged.redLineAlert,
      source: 'manual',
      tagLocked: hasValidProvidedL1,
    });
  }
  return created;
}