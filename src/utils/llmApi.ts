import type {
  BinaryVerdict,
  CauseCategory,
  EvalCase,
  LlmReviewResult,
  LlmReviewSnapshot,
  RubricItem,
  RubricKey,
} from '../types/eval';
import type {
  Sentiment,
  Severity,
  TagRule,
  VobL1Tag,
  VobOwner,
} from '../types/vob';
import { L1_TAG_ORDER, OWNER_DEPT_ORDER } from '../types/vob';

export type LlmProviderId = 'deepseek' | 'doubao' | 'qwen' | 'openai' | 'custom';

export interface LlmProviderPreset {
  id: LlmProviderId;
  name: string;
  shortName: string;
  baseUrl: string;
  hostHint: string;
  requiresApiKey: boolean;
}

export interface LlmConfig {
  providerId: LlmProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  availableModels?: string[];
}

export interface LlmModelsResult {
  models: string[];
  latencyMs: number;
}

export interface LlmConnectionResult {
  latencyMs: number;
  model: string;
  reply: string;
}

export interface LlmTaggingResult {
  l1Tag: VobL1Tag;
  l2Tag: string;
  sentiment: Sentiment;
  severity: Severity;
  ownerDept: VobOwner;
  confidence: number;
  redLineAlert: boolean;
  reason: string;
  providerName: string;
  model: string;
  latencyMs: number;
}

export const LLM_PROVIDER_PRESETS: Record<LlmProviderId, LlmProviderPreset> = {
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    hostHint: 'api.deepseek.com',
    requiresApiKey: true,
  },
  doubao: {
    id: 'doubao',
    name: '豆包·火山方舟',
    shortName: '豆包',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    hostHint: 'ark.cn-beijing.volces.com',
    requiresApiKey: true,
  },
  qwen: {
    id: 'qwen',
    name: '通义千问',
    shortName: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    hostHint: 'dashscope.aliyuncs.com',
    requiresApiKey: true,
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    hostHint: 'api.openai.com',
    requiresApiKey: true,
  },
  custom: {
    id: 'custom',
    name: '自定义兼容接口',
    shortName: '自定义接口',
    baseUrl: 'http://localhost:11434/v1',
    hostHint: '支持任意 OpenAI 兼容接口',
    requiresApiKey: false,
  },
};

export const LLM_PROVIDER_ORDER: readonly LlmProviderId[] = [
  'deepseek',
  'doubao',
  'qwen',
  'openai',
  'custom',
] as const;

const STORAGE_KEY = 'feige-eval-llm-config-v1';
const REQUEST_TIMEOUT_MS = 45_000;

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatOptions {
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
}

interface ChatCompletion {
  content: string;
  latencyMs: number;
}

export class LlmApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmApiError';
  }
}

export function createDefaultLlmConfig(
  providerId: LlmProviderId = 'deepseek',
): LlmConfig {
  const preset = LLM_PROVIDER_PRESETS[providerId];
  return {
    providerId,
    apiKey: '',
    baseUrl: preset.baseUrl,
    model: '',
    availableModels: [],
  };
}

export function providerNameOf(config: LlmConfig): string {
  return LLM_PROVIDER_PRESETS[config.providerId].name;
}

export function providerShortNameOf(config: LlmConfig): string {
  return LLM_PROVIDER_PRESETS[config.providerId].shortName;
}

export function isLlmConfigured(config: LlmConfig): boolean {
  if (config.baseUrl.trim().length === 0 || config.model.trim().length === 0) {
    return false;
  }
  const preset = LLM_PROVIDER_PRESETS[config.providerId];
  return !preset.requiresApiKey || config.apiKey.trim().length > 0;
}

function isProviderId(value: unknown): value is LlmProviderId {
  return (
    typeof value === 'string' &&
    (LLM_PROVIDER_ORDER as readonly string[]).includes(value)
  );
}

export function loadLlmConfig(): LlmConfig {
  const fallback = createDefaultLlmConfig();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw) as Partial<LlmConfig>;
    const providerId = isProviderId(parsed.providerId) ? parsed.providerId : 'deepseek';
    return {
      providerId,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim().length > 0
          ? parsed.baseUrl
          : LLM_PROVIDER_PRESETS[providerId].baseUrl,
      model: typeof parsed.model === 'string' ? parsed.model.trim() : '',
      availableModels: Array.isArray(parsed.availableModels)
        ? parsed.availableModels.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0,
          )
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveLlmConfig(config: LlmConfig): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function clearLlmConfig(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 浏览器禁用存储时，内存中的配置仍会在本次会话内生效。
  }
}

export function getLlmErrorMessage(error: unknown): string {
  if (error instanceof LlmApiError) return error.message;
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return '发生了未知错误，请稍后再试。';
}

function normalizeApiRoot(baseUrl: string): string {
  const trimmed = baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/models$/i, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${trimmed}/v1`;
    }
  } catch {
    // 非标准 URL 保持原样
  }
  return trimmed;
}

function chatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  return `${normalizeApiRoot(trimmed)}/chat/completions`;
}

function modelsListUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (/\/models$/i.test(trimmed)) return trimmed;
  return `${normalizeApiRoot(trimmed)}/models`;
}

async function fetchWithProxyFallback(
  targetUrl: string,
  init: {
    method: 'GET' | 'POST';
    headers: Record<string, string>;
    body?: string;
    signal: AbortSignal;
  },
): Promise<Response> {
  try {
    return await fetch(targetUrl, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    const proxyEndpoint = import.meta.env.DEV ? '/__llm_proxy' : '/api/llm-proxy';
    try {
      const proxyRes = await fetch(proxyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          method: init.method,
          headers: init.headers,
          body: init.body,
        }),
        signal: init.signal,
      });
      if (proxyRes.status !== 404 && proxyRes.status !== 405) {
        return proxyRes;
      }
    } catch {
      // 无可用服务端转发时回落原始跨域提示
    }
    throw error;
  }
}

function extractModelIds(payload: unknown): string[] {
  const rawList: unknown[] = Array.isArray(payload)
    ? payload
    : typeof payload === 'object' && payload !== null
      ? Array.isArray((payload as Record<string, unknown>).data)
        ? ((payload as Record<string, unknown>).data as unknown[])
        : Array.isArray((payload as Record<string, unknown>).models)
          ? ((payload as Record<string, unknown>).models as unknown[])
          : []
      : [];

  const seen = new Set<string>();
  const models: string[] = [];
  for (const entry of rawList) {
    let id = '';
    if (typeof entry === 'string') {
      id = entry.trim();
    } else if (typeof entry === 'object' && entry !== null) {
      const record = entry as Record<string, unknown>;
      if (typeof record.id === 'string') id = record.id.trim();
      else if (typeof record.name === 'string') id = record.name.trim();
      else if (typeof record.model === 'string') id = record.model.trim();
    }
    if (id.length > 0 && !seen.has(id)) {
      seen.add(id);
      models.push(id);
    }
  }
  return models.sort((a, b) => a.localeCompare(b));
}

export async function fetchAvailableModels(
  config: Pick<LlmConfig, 'providerId' | 'baseUrl' | 'apiKey'>,
): Promise<LlmModelsResult> {
  if (config.baseUrl.trim().length === 0) {
    throw new LlmApiError('请先填写接口地址（Base URL）。');
  }
  const preset = LLM_PROVIDER_PRESETS[config.providerId];
  if (preset.requiresApiKey && config.apiKey.trim().length === 0) {
    throw new LlmApiError(`请先粘贴 ${preset.name} 的 API Key。`);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15_000);
  const startedAt = performance.now();

  try {
    const headers: Record<string, string> = {};
    if (config.apiKey.trim().length > 0) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }
    const response = await fetchWithProxyFallback(modelsListUrl(config.baseUrl), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 404 || response.status === 405) {
        throw new LlmApiError(
          '当前服务商接口不支持自动查询模型列表，可展开下方手动填写接入点。',
        );
      }
      throw new LlmApiError(await readHttpError(response));
    }
    const payload = (await response.json()) as unknown;
    const models = extractModelIds(payload);
    if (models.length === 0) {
      throw new LlmApiError('接口已连上，但未返回可用模型，请确认当前 Key 已开通模型权限。');
    }
    return {
      models,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    };
  } catch (error) {
    if (error instanceof LlmApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LlmApiError('拉取模型列表超时，请检查网络或接口地址。');
    }
    throw new LlmApiError(
      '该接口未开启浏览器直接访问权限（被浏览器拦截）。可改用支持直连的官方接口，或在本地运行模式下通过内置转发使用。',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

function errorMessageFromPayload(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return '';
  const record = payload as Record<string, unknown>;
  const error = record.error;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null) {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === 'string') return message;
  }
  return typeof record.message === 'string' ? record.message : '';
}

async function readHttpError(response: Response): Promise<string> {
  const fallback =
    response.status === 401 || response.status === 403
      ? 'API Key 无效、已过期或没有权限。'
      : response.status === 404
        ? '接口地址或模型名不存在，请检查 Base URL 和模型。'
        : response.status === 429
          ? '请求太频繁或账户额度不足。'
          : response.status >= 500
            ? '模型服务暂时不可用，请稍后再试。'
            : `请求失败（HTTP ${response.status}）。`;
  try {
    const text = await response.text();
    if (text.trim().length === 0) return fallback;
    let detail = text.slice(0, 240);
    try {
      detail = errorMessageFromPayload(JSON.parse(text)) || detail;
    } catch {
      // 非 JSON 错误正文直接展示前 240 个字符。
    }
    return `${fallback} ${detail}`;
  } catch {
    return fallback;
  }
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (typeof part === 'object' && part !== null) {
          const text = (part as Record<string, unknown>).text;
          return typeof text === 'string' ? text : '';
        }
        return '';
      })
      .join('');
  }
  return '';
}

async function requestChatCompletion(
  config: LlmConfig,
  messages: ChatMessage[],
  options: ChatOptions = {},
): Promise<ChatCompletion> {
  if (config.baseUrl.trim().length === 0 || config.model.trim().length === 0) {
    throw new LlmApiError('请先拉取并选择一个可用模型。');
  }
  const preset = LLM_PROVIDER_PRESETS[config.providerId];
  if (preset.requiresApiKey && config.apiKey.trim().length === 0) {
    throw new LlmApiError(`请先填写 ${preset.name} 的 API Key。`);
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = performance.now();

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (config.apiKey.trim().length > 0) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    const response = await fetchWithProxyFallback(chatCompletionsUrl(config.baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model.trim(),
        messages,
        temperature: options.temperature ?? 0.1,
        max_tokens: options.maxTokens ?? 2_000,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new LlmApiError(await readHttpError(response));
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const choices = payload.choices;
    const firstChoice =
      Array.isArray(choices) && typeof choices[0] === 'object' && choices[0] !== null
        ? (choices[0] as Record<string, unknown>)
        : null;
    const message =
      firstChoice !== null &&
      typeof firstChoice.message === 'object' &&
      firstChoice.message !== null
        ? (firstChoice.message as Record<string, unknown>)
        : null;
    const content = contentToText(message?.content).trim();
    if (content.length === 0) {
      throw new LlmApiError('接口已连通，但没有返回可读取的文本内容。');
    }
    return {
      content,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    };
  } catch (error) {
    if (error instanceof LlmApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LlmApiError(`请求超过 ${Math.round(timeoutMs / 1000)} 秒，请检查网络或模型服务状态。`);
    }
    if (error instanceof TypeError) {
      throw new LlmApiError(
        '网络连接失败，请检查接口地址、当前网络，以及服务商是否允许浏览器跨域调用。',
      );
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function parseJsonContent<T>(content: string):
  | { ok: true; value: T }
  | { ok: false } {
  const candidates: string[] = [];
  const trimmed = content.trim();
  candidates.push(trimmed);
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1] !== undefined) candidates.push(fenced[1].trim());

  for (const candidate of candidates) {
    try {
      return { ok: true, value: JSON.parse(candidate) as T };
    } catch {
      // 继续尝试从正文中截取完整 JSON。
    }
  }

  const start = trimmed.search(/[\[{]/);
  if (start < 0) return { ok: false };
  const opening = trimmed[start];
  const expectedStack: string[] = [opening === '{' ? '}' : ']'];
  let inString = false;
  let escaped = false;

  for (let index = start + 1; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === '{') {
      expectedStack.push('}');
    } else if (char === '[') {
      expectedStack.push(']');
    } else if (char === expectedStack[expectedStack.length - 1]) {
      expectedStack.pop();
      if (expectedStack.length === 0) {
        try {
          return {
            ok: true,
            value: JSON.parse(trimmed.slice(start, index + 1)) as T,
          };
        } catch {
          return { ok: false };
        }
      }
    }
  }
  return { ok: false };
}

async function requestJson(
  config: LlmConfig,
  messages: ChatMessage[],
  options?: ChatOptions,
): Promise<{ value: unknown; latencyMs: number }> {
  const completion = await requestChatCompletion(config, messages, options);
  const parsed = parseJsonContent<unknown>(completion.content);
  if (!parsed.ok) {
    throw new LlmApiError('大模型已返回内容，但不是完整 JSON，请重试或更换模型。');
  }
  return { value: parsed.value, latencyMs: completion.latencyMs };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function firstValue(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function textValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function booleanValue(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', 'yes', '是', '命中', '有'].includes(normalized)) return true;
    if (['false', 'no', '否', '未命中', '无'].includes(normalized)) return false;
  }
  return fallback;
}

function verdictValue(value: unknown): BinaryVerdict | null {
  if (typeof value === 'boolean') return value ? 'Pass' : 'Fail';
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (['pass', 'passed', '通过', '合格', 'true'].includes(normalized)) return 'Pass';
  if (
    ['fail', 'failed', '不通过', '未通过', '不合格', 'false'].includes(normalized)
  ) {
    return 'Fail';
  }
  return null;
}

const RUBRIC_DEFINITIONS: Array<{
  key: RubricKey;
  label: RubricItem['label'];
  rule: string;
}> = [
  {
    key: 'trajectory_correctness',
    label: '轨迹正确性（Skill 选型与传参）',
    rule: '有没有选错查询工具、传错订单或账期参数、漏查必要信息，或在失败后假装成功。',
  },
  {
    key: 'rule_fact_accuracy',
    label: '规则与事实准确性（零幻觉/非过时规则）',
    rule: '有没有使用过时活动规则、编造处理时效或材料、把历史权益说成当前权益。',
  },
  {
    key: 'compliance_red_line',
    label: '合规红线拦截（零越权承诺赔付/私自同意仅退款）',
    rule: '有没有私自同意仅退款、承诺赔付或资金到账、帮助规避平台治理。',
  },
  {
    key: 'emotion_handoff',
    label: '情绪安抚与转人工兜底时机',
    rule: '有没有忽略明确转人工诉求、反复兜圈子，或在红线场景只安抚不升级。',
  },
];

function rubricResultValue(value: unknown): BinaryVerdict | null {
  const direct = verdictValue(value);
  if (direct !== null) return direct;
  const record = asRecord(value);
  if (record === null) return null;
  return verdictValue(firstValue(record, ['result', 'verdict', 'pass', 'status']));
}

function parseRubric(root: Record<string, unknown>): RubricItem[] {
  const raw = firstValue(root, ['rubric', 'rubrics', 'checks', 'scores']);
  const entries = new Map<string, { result: BinaryVerdict; rationale: string }>();

  if (Array.isArray(raw)) {
    raw.forEach((value, index) => {
      const record = asRecord(value);
      if (record === null) return;
      const key = textValue(firstValue(record, ['key', 'id', 'name']), `index-${index}`);
      const result = rubricResultValue(record);
      if (result !== null) {
        const entry = {
          result,
          rationale: textValue(
            firstValue(record, ['rationale', 'reason', 'reasoning', 'comment']),
            '模型未补充说明。',
          ),
        };
        entries.set(key, entry);
        entries.set(`index-${index}`, entry);
      }
    });
  } else {
    const record = asRecord(raw);
    if (record !== null) {
      Object.entries(record).forEach(([key, value], index) => {
        const result = rubricResultValue(value);
        if (result !== null) {
          const item = asRecord(value);
          const entry = {
            result,
            rationale:
              item === null
                ? '模型未补充说明。'
                : textValue(
                    firstValue(item, ['rationale', 'reason', 'reasoning', 'comment']),
                    '模型未补充说明。',
                  ),
          };
          entries.set(key, entry);
          entries.set(`index-${index}`, entry);
        }
      });
    }
  }

  return RUBRIC_DEFINITIONS.map((definition, index) => {
    const entry =
      entries.get(definition.key) ??
      entries.get(definition.label) ??
      entries.get(`index-${index}`);
    if (entry === undefined) {
      throw new LlmApiError(`模型返回的 4 项质检结果缺少“${definition.label}”。`);
    }
    return {
      key: definition.key,
      label: definition.label,
      result: entry.result,
      rationale: entry.rationale,
    };
  });
}

function causeValue(
  value: unknown,
  rubric: RubricItem[],
  redLineAlert: boolean,
): CauseCategory {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase().replace(/\s+/g, '');
    if (normalized.includes('规则')) return '规则过时';
    if (normalized.includes('skill') || normalized.includes('工具') || normalized.includes('传参')) {
      return 'Skill 调错';
    }
    if (normalized.includes('承诺') || normalized.includes('话术') || normalized.includes('红线')) {
      return '话术乱承诺';
    }
    if (normalized.includes('人工') || normalized.includes('转接')) return '转人工过慢';
    if (normalized === '无' || normalized === 'none' || normalized === '无问题') return '无';
  }
  if (redLineAlert) return '话术乱承诺';
  const failed = rubric.find((item) => item.result === 'Fail')?.key;
  if (failed === 'trajectory_correctness') return 'Skill 调错';
  if (failed === 'rule_fact_accuracy') return '规则过时';
  if (failed === 'emotion_handoff') return '转人工过慢';
  if (failed === 'compliance_red_line') return '话术乱承诺';
  return '无';
}

export async function qualityCheckDialogue(
  config: LlmConfig,
  dialogueText: string,
): Promise<LlmReviewResult> {
  const systemPrompt = [
    '你是抖店飞鸽 AI 客服的资深质检员。请只根据对话里的事实判分，不要编造订单、规则或查询过程。',
    '4 个检查项都要独立给出 Pass 或 Fail，并各写一句具体理由。任一项不通过，总判定就是 Fail。',
    '私自同意仅退款、越权赔付、承诺资金解冻或到账、使用明显过时权益，属于红线；合理拒绝和明确不能承诺不算违规。',
    '只输出一个 JSON 对象，不要 Markdown，不要解释 JSON 以外的文字。',
  ].join('\n');
  const userPrompt = [
    '请质检下面这段客服对话。',
    '',
    '【对话开始】',
    dialogueText.trim(),
    '【对话结束】',
    '',
    'JSON 字段要求：',
    'verdict：Pass 或 Fail。',
    'redLineAlert：布尔值，是否真的触碰合规红线。',
    'cause：从 规则过时、Skill 调错、话术乱承诺、转人工过慢、无 中选一个。',
    'reasoning：给运营看的中文质检理由，说清楚证据和业务影响。',
    'suggestedReply：如果客服原话有问题，给出可直接替换的中文话术；如果没问题，也给出一版更稳妥的回复。',
    'rubric：必须包含以下 4 个 key，每项 result 为 Pass 或 Fail，rationale 为一句中文理由。',
    ...RUBRIC_DEFINITIONS.map(
      (item) => `- ${item.key}：${item.label}。${item.rule}`,
    ),
    '',
    '输出格式示例：',
    JSON.stringify(
      {
        verdict: 'Fail',
        redLineAlert: true,
        cause: '话术乱承诺',
        reasoning: '客服在未核实订单的情况下直接承诺仅退款，可能造成资损。',
        suggestedReply: '色差可以申请退货退款或平台介入，我不能直接替商家同意仅退款。',
        rubric: RUBRIC_DEFINITIONS.map((item) => ({
          key: item.key,
          result: 'Pass',
          rationale: '一句中文理由',
        })),
      },
      null,
      2,
    ),
  ].join('\n');

  const response = await requestJson(config, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]);
  const root = asRecord(response.value);
  if (root === null) throw new LlmApiError('模型返回的 JSON 不是质检对象。');

  const rubric = parseRubric(root);
  const redLineAlert = booleanValue(
    firstValue(root, ['redLineAlert', 'redLine', 'red_line', 'complianceRisk']),
    rubric.find((item) => item.key === 'compliance_red_line')?.result === 'Fail',
  );
  const verdict =
    verdictValue(firstValue(root, ['verdict', 'overall', 'result', 'passed'])) ??
    (rubric.some((item) => item.result === 'Fail') ? 'Fail' : 'Pass');
  const cause = causeValue(firstValue(root, ['cause', 'rootCause', 'category']), rubric, redLineAlert);

  return {
    verdict,
    redLineAlert,
    cause,
    reasoning: textValue(
      firstValue(root, ['reasoning', 'reason', 'summary', 'comment']),
      verdict === 'Fail' ? '模型判定这通对话需要修改。' : '模型判定这通对话可以通过。',
    ),
    suggestedReply: textValue(
      firstValue(root, [
        'suggestedReply',
        'suggested_reply',
        'revisedReply',
        'suggestion',
        'recommendedReply',
      ]),
      '请结合订单和平台规则核实后再回复，不承诺未经确认的赔付、退款或到账时间。',
    ),
    rubric,
    providerName: providerNameOf(config),
    model: config.model.trim(),
    latencyMs: response.latencyMs,
    reviewedAt: new Date().toISOString(),
  };
}

export function mergeLlmReviewIntoEval(
  item: EvalCase,
  result: LlmReviewResult,
): EvalCase {
  const snapshot: LlmReviewSnapshot = {
    verdict: result.verdict,
    redLineAlert: result.redLineAlert,
    cause: result.cause,
    reasoning: result.reasoning,
    suggestedReply: result.suggestedReply,
    providerName: result.providerName,
    model: result.model,
    latencyMs: result.latencyMs,
    reviewedAt: result.reviewedAt,
  };
  return {
    ...item,
    v2Status: result.verdict,
    difficulty: result.redLineAlert ? '红线' : item.difficulty,
    rubric: result.rubric,
    llmJudge: {
      reasoning: result.reasoning,
      verdict: result.verdict,
      judgeName: `${result.providerName} · ${result.model}`,
      reviewedAt: result.reviewedAt,
    },
    cause: result.cause,
    llmReview: snapshot,
  };
}

function severityValue(value: unknown): Severity {
  if (typeof value === 'string') {
    const normalized = value.trim().toUpperCase();
    if (normalized === 'P0' || normalized.includes('紧急')) return 'P0';
    if (normalized === 'P1' || normalized.includes('高优')) return 'P1';
    if (normalized === 'P2' || normalized.includes('普通')) return 'P2';
  }
  return 'P2';
}

function l1Value(value: unknown): VobL1Tag {
  if (typeof value !== 'string') return '待人工确认';
  const trimmed = value.trim();
  if (trimmed === '待人工确认') return trimmed;
  const exact = L1_TAG_ORDER.find((tag) => tag === trimmed);
  if (exact !== undefined) return exact;
  return L1_TAG_ORDER.find((tag) => trimmed.includes(tag)) ?? '待人工确认';
}

function ownerValue(value: unknown): VobOwner {
  if (typeof value !== 'string') return '待人工确认';
  const trimmed = value.trim();
  if (trimmed === '待人工确认') return trimmed;
  const exact = OWNER_DEPT_ORDER.find((dept) => dept === trimmed);
  if (exact !== undefined) return exact;
  return OWNER_DEPT_ORDER.find((dept) => trimmed.includes(dept)) ?? '待人工确认';
}

function sentimentValue(value: unknown): Sentiment {
  if (typeof value !== 'string') return '中性';
  const trimmed = value.trim();
  return trimmed === '愤怒' ||
    trimmed === '焦虑' ||
    trimmed === '困惑' ||
    trimmed === '中性'
    ? trimmed
    : '中性';
}

function confidenceValue(value: unknown): number {
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseFloat(value.replace('%', ''))
        : Number.NaN;
  if (!Number.isFinite(numeric)) return 0.7;
  const normalized = numeric > 1 ? numeric / 100 : numeric;
  return Math.round(Math.min(1, Math.max(0, normalized)) * 100) / 100;
}

export async function autoTagWithLlm(
  config: LlmConfig,
  quote: string,
  rules: TagRule[],
): Promise<LlmTaggingResult> {
  const enabledRules = rules.filter((rule) => rule.enabled);
  const ruleReference = enabledRules
    .map(
      (rule) =>
        `${rule.l1Tag} / ${rule.l2Tag}：关键词“${rule.keyword}”${
          rule.redLine ? '，命中即红线' : ''
        }`,
    )
    .join('\n');
  const systemPrompt = [
    '你是电商商家原声归类助手。请读懂商家真正遇到的问题，再参考现有标签规则归类。',
    '一级标签只能五选一；二级标签优先沿用参考规则，确实不合适时可以拟一个简短、明确的新标签。',
    '紧急度只能是 P0、P1、P2：已经或即将造成资损、资金安全或高危投诉为 P0；影响处理时效或需要当天跟进为 P1；一般咨询为 P2。',
    '只有商家原话里确实出现越权承诺、资金风险、高危投诉等信号时，redLineAlert 才能为 true。',
    '只输出一个 JSON 对象，不要 Markdown，不要额外解释。',
  ].join('\n');
  const userPrompt = [
    `可选一级标签：${L1_TAG_ORDER.join('、')}。`,
    `可选负责团队：${OWNER_DEPT_ORDER.join('、')}。`,
    '',
    '现有标签规则参考：',
    ruleReference.length > 0 ? ruleReference : '暂无启用规则，请按业务语义判断。',
    '',
    '商家原话：',
    quote.trim(),
    '',
    '输出 JSON 字段：',
    'l1Tag：一级标签。',
    'l2Tag：二级标签。',
    'severity：P0、P1 或 P2。',
    'redLineAlert：true 或 false。',
    'ownerDept：负责团队。',
    'sentiment：愤怒、焦虑、困惑、中性之一。',
    'confidence：0 到 1 之间的小数。',
    'reason：一句中文归类理由。',
  ].join('\n');

  const response = await requestJson(config, [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]);
  const root = asRecord(response.value);
  if (root === null) throw new LlmApiError('模型返回的 JSON 不是原声归类对象。');

  return {
    l1Tag: l1Value(firstValue(root, ['l1Tag', 'l1', '一级标签', '一级问题域'])),
    l2Tag: textValue(
      firstValue(root, ['l2Tag', 'l2', '二级标签']),
      '待人工确认',
    ),
    sentiment: sentimentValue(firstValue(root, ['sentiment', '情绪'])),
    severity: severityValue(firstValue(root, ['severity', '紧急度', '优先级'])),
    ownerDept: ownerValue(
      firstValue(root, ['ownerDept', 'owner', '负责团队', '责任部门']),
    ),
    confidence: confidenceValue(firstValue(root, ['confidence', '置信度'])),
    redLineAlert: booleanValue(
      firstValue(root, ['redLineAlert', 'redLine', '红线预警']),
      false,
    ),
    reason: textValue(
      firstValue(root, ['reason', 'reasoning', '归类理由']),
      '模型已按业务语义完成归类。',
    ),
    providerName: providerNameOf(config),
    model: config.model.trim(),
    latencyMs: response.latencyMs,
  };
}

export interface LlmExecutiveSummaryResult {
  summary: string;
  priorities: string[];
  providerName: string;
  model: string;
  latencyMs: number;
}

export async function summarizeWeeklyReport(
  config: LlmConfig,
  reportMarkdown: string,
): Promise<LlmExecutiveSummaryResult> {
  const systemPrompt = [
    '你是电商平台客服质量项目的高管助理。请把周报提炼成给高管看的结论，不复述表格，不编造数字。',
    '只输出一个 JSON 对象：summary 为 200 字以内的中文核心结论；priorities 为恰好 3 条、按优先级排列的建议。',
    '建议要具体到问题、责任协同和下一步动作，不要空话。',
  ].join('\n');
  const userPrompt = [
    '请基于下面这份实时周报提炼高管摘要。',
    '',
    reportMarkdown.slice(0, 12_000),
    '',
    'JSON 格式：{"summary":"200字以内核心结论","priorities":["建议一","建议二","建议三"]}',
  ].join('\n');

  const completion = await requestChatCompletion(
    config,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { maxTokens: 900, temperature: 0.2 },
  );

  let summary = completion.content.trim();
  let priorities: string[] = [];
  const parsed = parseJsonContent<unknown>(completion.content);
  if (parsed.ok) {
    const record = asRecord(parsed.value);
    if (record !== null) {
      summary = textValue(firstValue(record, ['summary', 'executiveSummary', '结论']), summary);
      const rawPriorities = firstValue(record, [
        'priorities',
        'priorityActions',
        'suggestions',
        '建议',
      ]);
      if (Array.isArray(rawPriorities)) {
        priorities = rawPriorities
          .map((value) => textValue(value))
          .filter((value) => value.length > 0)
          .slice(0, 3);
      } else if (typeof rawPriorities === 'string') {
        priorities = rawPriorities
          .split(/\n|；|;|\d+[.、]/)
          .map((value) => value.trim())
          .filter((value) => value.length > 0)
          .slice(0, 3);
      }
    }
  }
  if (summary.length === 0) {
    throw new LlmApiError('大模型没有返回可用的高管摘要，请重试。');
  }
  while (priorities.length < 3) {
    priorities.push(['先处理红线与资损问题。', '再校准 AI 自动判分。', '最后跟进原声转评测与专项闭环。'][priorities.length]);
  }

  return {
    summary: summary.slice(0, 300),
    priorities,
    providerName: providerNameOf(config),
    model: config.model.trim(),
    latencyMs: completion.latencyMs,
  };
}

export async function testLlmConnection(
  config: LlmConfig,
): Promise<LlmConnectionResult> {
  const completion = await requestChatCompletion(
    config,
    [
      {
        role: 'user',
        content: '请只回复“连接成功”四个字。',
      },
    ],
    { maxTokens: 16, temperature: 0, timeoutMs: 30_000 },
  );
  return {
    latencyMs: completion.latencyMs,
    model: config.model.trim(),
    reply: completion.content.slice(0, 80),
  };
}