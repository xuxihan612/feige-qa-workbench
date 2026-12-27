import { useState } from 'react';
import { VOB_SAMPLES } from '../../data/vobSamples';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import type { TaggingResult, VobSample } from '../../types/vob';
import { nextVobNewId } from '../../utils/ids';
import {
  autoTagWithLlm,
  getLlmErrorMessage,
  providerShortNameOf,
} from '../../utils/llmApi';
import { runTagging } from '../../utils/vobTagger';
import { SeverityTag, Tag } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

const EXAMPLE_IDS = ['VOB-001', 'VOB-013', 'VOB-022'];

interface PreviewMeta {
  source: 'llm' | 'rule';
  providerName?: string;
  model?: string;
  latencyMs?: number;
  reason?: string;
}

export function VobEntryDialog() {
  const { state, ui, actions } = useAppStore();
  const { config, isConfigured } = useApiSettings();
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<TaggingResult | null>(null);
  const [previewMeta, setPreviewMeta] = useState<PreviewMeta | null>(null);
  const [detecting, setDetecting] = useState(false);

  const examples = EXAMPLE_IDS.map((id) => VOB_SAMPLES.find((item) => item.id === id)).filter(
    (item): item is VobSample => item !== undefined,
  );

  const close = () => {
    if (detecting) return;
    actions.setUi({ vobEntryOpen: false });
    setPreview(null);
    setPreviewMeta(null);
  };

  const useLocalTagging = (note: string) => {
    const result = runTagging(text, state.tagRules);
    setPreview(result);
    setPreviewMeta({ source: 'rule', reason: note });
    return result;
  };

  const detect = async () => {
    if (text.trim().length === 0) {
      showToast({ tone: 'warning', title: '请先粘贴商家原话' });
      return;
    }
    if (!isConfigured) {
      useLocalTagging('未配置模型 API，这次使用内置关键词规则。');
      showToast({
        tone: 'info',
        title: '已用内置规则完成归类',
        description: '配置模型 API 后，再点“自动归类”就会调用真实大模型。',
      });
      return;
    }

    setDetecting(true);
    try {
      const result = await autoTagWithLlm(config, text, state.tagRules);
      setPreview({
        l1Tag: result.l1Tag,
        l2Tag: result.l2Tag,
        sentiment: result.sentiment,
        severity: result.severity,
        ownerDept: result.ownerDept,
        confidence: result.confidence,
        redLineAlert: result.redLineAlert,
        hits: [],
      });
      setPreviewMeta({
        source: 'llm',
        providerName: result.providerName,
        model: result.model,
        latencyMs: result.latencyMs,
        reason: result.reason,
      });
      showToast({
        tone: 'success',
        title: `${result.providerName} 已完成归类`,
        description: `耗时 ${result.latencyMs} ms · ${result.l1Tag} / ${result.l2Tag} · ${result.severity}`,
      });
    } catch (error) {
      useLocalTagging('大模型调用失败，已改用内置关键词规则。');
      showToast({
        tone: 'warning',
        title: '大模型归类失败，已改用内置规则',
        description: getLlmErrorMessage(error),
        duration: 7000,
      });
    } finally {
      setDetecting(false);
    }
  };

  const confirm = () => {
    if (preview === null) {
      void detect();
      return;
    }
    const id = nextVobNewId(state.vobSamples);
    const sample: VobSample = {
      id,
      createdAt: new Date().toISOString(),
      channel: '抖店工单',
      merchantTier: '中小新商',
      category: '服饰',
      quote: text.trim(),
      l1Tag: preview.l1Tag,
      l2Tag: preview.l2Tag,
      sentiment: preview.sentiment,
      severity: preview.severity,
      ownerDept: preview.ownerDept,
      aiConfidence: preview.confidence,
      linkedEvalId: null,
      redLineAlert: preview.redLineAlert,
      source: 'manual',
      tagLocked: false,
    };
    actions.addVobSample(sample);
    actions.setUi({
      vobEntryOpen: false,
      vobView: 'all',
      selectedVobId: id,
      vobSelected: [],
      vobSearch: '',
      vobL1: '全部',
      vobTier: '全部',
      vobChannel: '全部',
    });
    setText('');
    setPreview(null);
    setPreviewMeta(null);
    showToast({
      tone: 'success',
      title: `${id} 已入表`,
      description: `${preview.l1Tag} / ${preview.l2Tag} · ${preview.severity} · ${preview.ownerDept}`,
    });
  };

  return (
    <Dialog
      open={ui.vobEntryOpen}
      title="录入原声"
      onClose={close}
      size="wide"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={detecting}>
            取消
          </Button>
          <Button
            variant="primary"
            onClick={confirm}
            loading={detecting}
            disabled={detecting}
          >
            {detecting
              ? '大模型正在归类…'
              : preview === null
                ? '自动归类'
                : '确认入表'}
          </Button>
        </>
      }
    >
      <div className="entry-form">
        <div className="entry-form__examples">
          <span>一键填入</span>
          {examples.map((example) => (
            <button
              key={example.id}
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={detecting}
              onClick={() => {
                setText(example.quote);
                setPreview(null);
                setPreviewMeta(null);
              }}
            >
              {example.id} · {example.l2Tag}
            </button>
          ))}
        </div>
        <p className="entry-method">
          当前归类方式：
          {isConfigured
            ? `${providerShortNameOf(config)} · ${config.model}`
            : '未配置模型 API，将使用内置关键词规则'}
        </p>
        <textarea
          rows={9}
          value={text}
          disabled={detecting}
          onChange={(event) => {
            setText(event.target.value);
            setPreview(null);
            setPreviewMeta(null);
          }}
          placeholder="粘贴商家原话，自动识别一二级标签、紧急度、红线预警与负责团队"
          aria-label="商家原话"
        />
        {detecting ? (
          <p className="entry-loading" role="status">
            正在等待 {providerShortNameOf(config)} 返回归类结果；如果接口失败，会自动改用内置规则。
          </p>
        ) : null}
        {preview !== null && previewMeta !== null ? (
          <div className="tag-preview-wrap">
            <p className="tag-preview__source">
              {previewMeta.source === 'llm'
                ? `${previewMeta.providerName} · ${previewMeta.model} · ${previewMeta.latencyMs} ms`
                : '内置规则归类'}
              {previewMeta.reason !== undefined ? ` · ${previewMeta.reason}` : ''}
            </p>
            <dl className="tag-preview">
              <div>
                <dt>一级标签</dt>
                <dd>{preview.l1Tag}</dd>
              </div>
              <div>
                <dt>二级标签</dt>
                <dd>{preview.l2Tag}</dd>
              </div>
              <div>
                <dt>紧急度</dt>
                <dd>
                  <SeverityTag severity={preview.severity} />
                </dd>
              </div>
              <div>
                <dt>红线预警</dt>
                <dd>
                  {preview.redLineAlert ? <Tag tone="red">命中红线</Tag> : '未命中'}
                </dd>
              </div>
              <div>
                <dt>负责团队</dt>
                <dd>{preview.ownerDept}</dd>
              </div>
              <div>
                <dt>AI 归类把握</dt>
                <dd>{preview.confidence.toFixed(2)}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}