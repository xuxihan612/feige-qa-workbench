import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, PlugZap, RefreshCw, Trash2, X } from 'lucide-react';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import type { LlmConfig, LlmProviderId } from '../../utils/llmApi';
import {
  LLM_PROVIDER_ORDER,
  LLM_PROVIDER_PRESETS,
  createDefaultLlmConfig,
  fetchAvailableModels,
  getLlmErrorMessage,
  isLlmConfigured,
  providerNameOf,
  testLlmConnection,
} from '../../utils/llmApi';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

type TestResult =
  | { ok: true; latencyMs: number; model: string; reply: string }
  | { ok: false; message: string }
  | null;

type FetchModelsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; count: number; latencyMs: number }
  | { status: 'error'; message: string };

export function ApiSettingsDrawer() {
  const { ui, actions } = useAppStore();
  const { config, saveConfig, clearConfig } = useApiSettings();
  const { showToast } = useToast();
  const [draft, setDraft] = useState<LlmConfig>(() => ({ ...config }));
  const [availableModels, setAvailableModels] = useState<string[]>(
    () => config.availableModels ?? [],
  );
  const [modelFilter, setModelFilter] = useState('');
  const [manualFallbackOpen, setManualFallbackOpen] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [fetchState, setFetchState] = useState<FetchModelsState>({ status: 'idle' });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult>(null);

  useEffect(() => {
    if (!ui.apiSettingsOpen) return;
    setDraft({ ...config });
    setAvailableModels(config.availableModels ?? []);
    setModelFilter('');
    setManualFallbackOpen(false);
    setShowApiKey(false);
    setFetchState({ status: 'idle' });
    setTestResult(null);
    setTesting(false);
  }, [config, ui.apiSettingsOpen]);

  const close = () => actions.setUi({ apiSettingsOpen: false });

  const patchDraft = (patch: Partial<LlmConfig>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setTestResult(null);
  };

  const selectProvider = (providerId: LlmProviderId) => {
    const preset = LLM_PROVIDER_PRESETS[providerId];
    setDraft((current) => ({
      providerId,
      apiKey: current.apiKey,
      baseUrl: preset.baseUrl,
      model: '',
      availableModels: [],
    }));
    setAvailableModels([]);
    setModelFilter('');
    setManualFallbackOpen(false);
    setFetchState({ status: 'idle' });
    setTestResult(null);
  };

  const runFetchModels = async (target: Pick<LlmConfig, 'providerId' | 'baseUrl' | 'apiKey'>) => {
    setFetchState({ status: 'loading' });
    setTestResult(null);
    try {
      const result = await fetchAvailableModels(target);
      setAvailableModels(result.models);
      setModelFilter('');
      setManualFallbackOpen(false);
      setDraft((current) => ({
        ...current,
        model: result.models.includes(current.model) ? current.model : result.models[0] ?? '',
        availableModels: result.models,
      }));
      setFetchState({
        status: 'success',
        count: result.models.length,
        latencyMs: result.latencyMs,
      });
    } catch (error) {
      setFetchState({ status: 'error', message: getLlmErrorMessage(error) });
    }
  };

  const handleApiKeyPaste = (pasted: string) => {
    const cleaned = pasted.trim();
    if (cleaned.length < 8 || draft.baseUrl.trim().length === 0) return;
    const nextTarget = {
      providerId: draft.providerId,
      baseUrl: draft.baseUrl,
      apiKey: cleaned,
    };
    window.setTimeout(() => {
      void runFetchModels(nextTarget);
    }, 60);
  };

  const save = () => {
    if (draft.baseUrl.trim().length === 0) {
      showToast({ tone: 'warning', title: '请先填写接口地址' });
      return;
    }
    if (draft.model.trim().length === 0) {
      showToast({
        tone: 'warning',
        title: '请先获取并选择一个可用模型',
        description: '粘贴 API Key 后点击「获取可用模型」即可选择。',
      });
      return;
    }
    const nextConfig: LlmConfig = {
      ...draft,
      availableModels,
    };
    const persisted = saveConfig(nextConfig);
    if (!persisted) {
      showToast({
        tone: 'warning',
        title: '本次已生效，但浏览器没能保存',
        description: '请检查浏览器是否禁用了本地存储。',
      });
      return;
    }
    if (isLlmConfigured(nextConfig)) {
      showToast({
        tone: 'success',
        title: `已接入 ${providerNameOf(nextConfig)}`,
        description: `${nextConfig.model.trim()} · 配置只保存在当前浏览器。`,
      });
    } else {
      showToast({
        tone: 'warning',
        title: '已保存，但还没有填 API Key',
        description: '三个自动质检入口暂时仍会使用内置规则。',
      });
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testLlmConnection(draft);
      setTestResult({ ok: true, ...result });
    } catch (error) {
      setTestResult({ ok: false, message: getLlmErrorMessage(error) });
    } finally {
      setTesting(false);
    }
  };

  const clear = () => {
    clearConfig();
    const next = createDefaultLlmConfig();
    setDraft(next);
    setAvailableModels([]);
    setModelFilter('');
    setManualFallbackOpen(false);
    setFetchState({ status: 'idle' });
    setTestResult(null);
    showToast({
      tone: 'info',
      title: '模型 API 配置已清除',
      description: '接下来会使用内置规则完成质检和归类。',
    });
  };

  const filteredModels =
    modelFilter.trim().length === 0
      ? availableModels
      : availableModels.filter((id) =>
          id.toLowerCase().includes(modelFilter.trim().toLowerCase()),
        );

  return (
    <Drawer
      open={ui.apiSettingsOpen}
      onClose={close}
      width={560}
      ariaLabel="模型 API 设置"
    >
      <header className="drawer__header">
        <div className="drawer__heading">
          <span className="drawer__id">真实大模型接入</span>
          <h2>模型 API 设置</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="关闭模型 API 设置"
          onClick={close}
        >
          <X size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      <div className="drawer__body api-settings">
        <section className="drawer__section">
          <h3>选择服务商</h3>
          <div className="provider-grid">
            {LLM_PROVIDER_ORDER.map((providerId) => {
              const preset = LLM_PROVIDER_PRESETS[providerId];
              const active = draft.providerId === providerId;
              return (
                <button
                  key={providerId}
                  type="button"
                  className={`provider-option${active ? ' is-active' : ''}`}
                  onClick={() => selectProvider(providerId)}
                  aria-pressed={active}
                >
                  <strong>{preset.name}</strong>
                  <span>{preset.hostHint}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="drawer__section">
          <h3>连接信息</h3>
          <div className="api-form">
            <label className="api-field">
              <span>接口地址（Base URL）</span>
              <input
                value={draft.baseUrl}
                onChange={(event) => patchDraft({ baseUrl: event.target.value })}
                placeholder="https://example.com/v1"
                spellCheck={false}
              />
            </label>
            <div className="api-field">
              <div className="api-field__label-row">
                <span>API Key</span>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={fetchState.status === 'loading'}
                  onClick={() => void runFetchModels(draft)}
                >
                  <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
                  {fetchState.status === 'loading' ? '正在获取…' : '获取可用模型'}
                </Button>
              </div>
              <span className="api-key-input">
                <KeyRound size={14} strokeWidth={1.75} aria-hidden="true" />
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={draft.apiKey}
                  onChange={(event) => patchDraft({ apiKey: event.target.value })}
                  onPaste={(event) =>
                    handleApiKeyPaste(event.clipboardData.getData('text'))
                  }
                  placeholder={
                    LLM_PROVIDER_PRESETS[draft.providerId].requiresApiKey
                      ? '粘贴 API Key，会自动拉取可用模型列表'
                      : '本地接口通常可留空，直接点右侧获取模型'
                  }
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="api-key-input__toggle"
                  onClick={() => setShowApiKey((current) => !current)}
                  aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                >
                  {showApiKey ? (
                    <EyeOff size={15} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </span>
            </div>

            <div className="api-field">
              <div className="api-field__label-row">
                <span>可用模型</span>
                {fetchState.status === 'success' ? (
                  <span className="api-model-meta">
                    已获取 {fetchState.count} 个 · {fetchState.latencyMs} ms
                  </span>
                ) : availableModels.length > 0 ? (
                  <span className="api-model-meta">
                    已缓存 {availableModels.length} 个可用模型
                  </span>
                ) : null}
              </div>

              {availableModels.length > 0 ? (
                <div className="api-model-picker">
                  {availableModels.length > 8 ? (
                    <input
                      value={modelFilter}
                      onChange={(event) => setModelFilter(event.target.value)}
                      placeholder="按关键词筛选模型…"
                      spellCheck={false}
                    />
                  ) : null}
                  <select
                    aria-label="选择可用模型"
                    value={draft.model}
                    onChange={(event) => patchDraft({ model: event.target.value })}
                  >
                    {filteredModels.length === 0 ? (
                      <option value={draft.model}>没有匹配的模型</option>
                    ) : (
                      filteredModels.map((modelId) => (
                        <option key={modelId} value={modelId}>
                          {modelId}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : (
                <div className="api-model-empty">
                  粘贴 API Key 后会自动拉取当前 Key 可用的模型，也可点击上方「获取可用模型」。
                </div>
              )}

              {fetchState.status === 'error' ? (
                <div className="api-test-result is-error" role="status">
                  <strong>拉取模型列表失败</strong>
                  <p>{fetchState.message}</p>
                  <button
                    type="button"
                    className="api-fallback-toggle"
                    onClick={() => setManualFallbackOpen((open) => !open)}
                  >
                    {manualFallbackOpen ? '收起手动填写' : '接口不支持拉取列表？手动填接入点'}
                  </button>
                </div>
              ) : null}

              {manualFallbackOpen ? (
                <input
                  value={draft.model}
                  onChange={(event) => patchDraft({ model: event.target.value })}
                  placeholder="输入服务商提供的接入点或模型标识"
                  spellCheck={false}
                />
              ) : null}
            </div>

            <p className="api-note">
              配置只保存在你当前浏览器本地，不会写进评测数据，也不会出现在导出的表格里。
            </p>
          </div>
        </section>

        <section className="drawer__section">
          <div className="section-heading-row">
            <h3>测试连通性</h3>
            <Button
              variant="secondary"
              size="sm"
              loading={testing}
              onClick={testConnection}
            >
              <PlugZap size={13} strokeWidth={1.75} aria-hidden="true" />
              {testing ? '正在连接…' : '发送测试请求'}
            </Button>
          </div>
          <p className="api-note">
            会真实调用一次对话接口，通常只消耗极少量额度。
          </p>
          {testResult !== null ? (
            <div
              className={`api-test-result${testResult.ok ? ' is-success' : ' is-error'}`}
              role="status"
            >
              {testResult.ok ? (
                <>
                  <strong>连接成功 · {testResult.latencyMs} ms</strong>
                  <p>
                    {testResult.model} 已返回：{testResult.reply}
                  </p>
                </>
              ) : (
                <>
                  <strong>连接失败</strong>
                  <p>{testResult.message}</p>
                </>
              )}
            </div>
          ) : null}
        </section>
      </div>

      <footer className="drawer__footer">
        <Button variant="ghost" onClick={clear}>
          <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
          清除配置
        </Button>
        <Button variant="primary" onClick={save}>
          保存并启用
        </Button>
      </footer>
    </Drawer>
  );
}