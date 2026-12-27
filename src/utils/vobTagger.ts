import { EMOTION_LEXICON, INTENSIFIER_WORDS, P0_HIGH_RISK_KEYWORDS } from '../data/tagRules';
import type {
  L1Tag,
  OwnerDept,
  Sentiment,
  Severity,
  TagHit,
  TagRule,
  TaggingResult,
} from '../types/vob';
import { L1_TAG_ORDER, OWNER_DEPT_ORDER } from '../types/vob';

interface AggregatedTag {
  l1Tag: L1Tag;
  l2Tag: string;
  totalWeight: number;
  hits: TagHit[];
}

const SENTIMENT_ORDER: readonly Sentiment[] = ['愤怒', '焦虑', '困惑', '中性'];

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function countOccurrences(input: string, keyword: string): number {
  if (keyword.length === 0) return 0;
  let count = 0;
  let fromIndex = 0;
  while (fromIndex <= input.length - keyword.length) {
    const index = input.indexOf(keyword, fromIndex);
    if (index === -1) break;
    count += 1;
    fromIndex = index + keyword.length;
  }
  return count;
}

function detectSentiment(input: string): Sentiment {
  const angerHits = EMOTION_LEXICON.愤怒.reduce(
    (sum, keyword) => sum + countOccurrences(input, keyword),
    0,
  );
  const anxietyHits = EMOTION_LEXICON.焦虑.reduce(
    (sum, keyword) => sum + countOccurrences(input, keyword),
    0,
  );
  const confusionHits = EMOTION_LEXICON.困惑.reduce(
    (sum, keyword) => sum + countOccurrences(input, keyword),
    0,
  );
  const exclamationCount = (input.match(/[!！]/g) ?? []).length;
  const questionCount = (input.match(/[?？]/g) ?? []).length;
  const intensifierCount = INTENSIFIER_WORDS.reduce(
    (sum, keyword) => sum + countOccurrences(input, keyword),
    0,
  );

  const scores: Record<Sentiment, number> = {
    愤怒: angerHits * 2 + exclamationCount * 2 + (angerHits > 0 ? intensifierCount : 0),
    焦虑: anxietyHits * 2,
    困惑: confusionHits * 2 + questionCount,
    中性: 0,
  };

  let best: Sentiment = '中性';
  for (const sentiment of SENTIMENT_ORDER) {
    if (scores[sentiment] > scores[best]) {
      best = sentiment;
    }
  }
  return best;
}

function aggregateHits(hits: TagHit[]): AggregatedTag[] {
  const groups = new Map<string, AggregatedTag>();
  for (const hit of hits) {
    const key = `${hit.l1Tag}||${hit.l2Tag}`;
    const existing = groups.get(key);
    if (existing) {
      existing.totalWeight += hit.weight;
      existing.hits.push(hit);
    } else {
      groups.set(key, {
        l1Tag: hit.l1Tag,
        l2Tag: hit.l2Tag,
        totalWeight: hit.weight,
        hits: [hit],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) => {
    if (b.totalWeight !== a.totalWeight) return b.totalWeight - a.totalWeight;
    const l1Order = L1_TAG_ORDER.indexOf(a.l1Tag) - L1_TAG_ORDER.indexOf(b.l1Tag);
    if (l1Order !== 0) return l1Order;
    const l2Order = compareText(a.l2Tag, b.l2Tag);
    if (l2Order !== 0) return l2Order;
    const aKeyword = [...a.hits].sort((x, y) => compareText(x.keyword, y.keyword))[0]?.keyword ?? '';
    const bKeyword = [...b.hits].sort((x, y) => compareText(x.keyword, y.keyword))[0]?.keyword ?? '';
    return compareText(aKeyword, bKeyword);
  });
}

function selectOwner(hits: TagHit[], ruleById: ReadonlyMap<string, TagRule>): OwnerDept {
  const sorted = [...hits].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    const aOwner = ruleById.get(a.ruleId)?.ownerDept;
    const bOwner = ruleById.get(b.ruleId)?.ownerDept;
    if (aOwner !== undefined && bOwner !== undefined && aOwner !== bOwner) {
      return OWNER_DEPT_ORDER.indexOf(aOwner) - OWNER_DEPT_ORDER.indexOf(bOwner);
    }
    return compareText(a.keyword, b.keyword);
  });
  const owner = ruleById.get(sorted[0]?.ruleId ?? '')?.ownerDept;
  return owner ?? '规则策略';
}

function calculateConfidence(hits: TagHit[], groups: AggregatedTag[]): number {
  if (hits.length === 0 || groups.length === 0) return 0.32;
  const topScore = groups[0].totalWeight;
  const secondScore = groups[1]?.totalWeight ?? 0;
  const margin = topScore - secondScore;
  const raw = 0.5 + topScore * 0.02 + hits.length * 0.015 + margin * 0.01;
  const clamped = Math.min(0.98, Math.max(0.51, raw));
  return Math.round(clamped * 100) / 100;
}

function hasHighRiskKeyword(input: string): boolean {
  return P0_HIGH_RISK_KEYWORDS.some((keyword) => input.includes(keyword));
}

function calculateSeverity(
  input: string,
  hits: TagHit[],
  ruleById: ReadonlyMap<string, TagRule>,
  sentiment: Sentiment,
  topWeight: number,
): Severity {
  const redLineHit = hits.some((hit) => ruleById.get(hit.ruleId)?.redLine === true);

  if (hasHighRiskKeyword(input)) return 'P0';
  if (redLineHit) return 'P1';
  if (sentiment === '愤怒' && topWeight >= 12) return 'P1';
  return 'P2';
}

export function isBlankTaggingInput(input: string): boolean {
  return input.trim().length === 0;
}

/**
 * 确定性打标纯函数：相同输入 + 相同规则必定得到相同输出。
 * 不使用随机数、当前时间或外部请求。
 */
export function runTagging(input: string, rules: TagRule[]): TaggingResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return {
      l1Tag: '待人工确认',
      l2Tag: '空白原声',
      sentiment: '中性',
      severity: 'P2',
      ownerDept: '待人工确认',
      confidence: 0,
      redLineAlert: false,
      hits: [],
    };
  }

  const normalizedInput = trimmed.toLocaleLowerCase('zh-CN');
  const ruleById = new Map(rules.map((item) => [item.id, item]));
  const hits: TagHit[] = [];

  for (const item of rules) {
    const keyword = item.keyword.trim();
    if (!item.enabled || keyword.length === 0) continue;
    if (normalizedInput.includes(keyword.toLocaleLowerCase('zh-CN'))) {
      hits.push({
        ruleId: item.id,
        keyword: item.keyword,
        weight: item.weight,
        l1Tag: item.l1Tag,
        l2Tag: item.l2Tag,
      });
    }
  }

  const groups = aggregateHits(hits);
  const sentiment = detectSentiment(trimmed);

  if (groups.length === 0) {
    const highRisk = hasHighRiskKeyword(trimmed);
    return {
      l1Tag: '待人工确认',
      l2Tag: '未命中规则',
      sentiment,
      severity: highRisk ? 'P0' : 'P2',
      ownerDept: '待人工确认',
      confidence: 0.32,
      redLineAlert: highRisk,
      hits: [],
    };
  }

  const primary = groups[0];
  const redLineAlert = hits.some((hit) => ruleById.get(hit.ruleId)?.redLine === true);

  return {
    l1Tag: primary.l1Tag,
    l2Tag: primary.l2Tag,
    sentiment,
    severity: calculateSeverity(trimmed, hits, ruleById, sentiment, primary.totalWeight),
    ownerDept: selectOwner(hits, ruleById),
    confidence: calculateConfidence(hits, groups),
    redLineAlert,
    hits,
  };
}