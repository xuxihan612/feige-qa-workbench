import { useState } from 'react';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import type { EvalCase } from '../../types/eval';
import { DIALOGUE_EXAMPLES, buildEvalFromDialogue } from '../../utils/caseBuilders';
import {
  getLlmErrorMessage,
  mergeLlmReviewIntoEval,
  providerShortNameOf,
  qualityCheckDialogue,
} from '../../utils/llmApi';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';

export function EvalEntryDialog() {
  const { state, ui, actions } = useAppStore();
  const { config, isConfigured } = useApiSettings();
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const close = () => {
    if (submitting) return;
    actions.setUi({ evalEntryOpen: false });
  };

  const commit = (item: EvalCase, toast: Parameters<typeof showToast>[0]) => {
    actions.addEvalCase(item);
    actions.setUi({
      evalEntryOpen: false,
      evalView: 'all',
      selectedEvalId: item.id,
      evalSelected: [],
      evalSearch: '',
      evalScenario: '全部',
      evalCause: '全部',
    });
    setText('');
    showToast(toast);
  };

  const submit = async () => {
    if (submitting) return;
    const fallbackItem = buildEvalFromDialogue(text, state.evalCases);
    if (fallbackItem === null) {
      showToast({ tone: 'warning', title: '请先粘贴至少一轮对话' });
      return;
    }

    if (!isConfigured) {
      commit(fallbackItem, {
        tone: fallbackItem.v2Status === 'Fail' ? 'warning' : 'info',
        title: `${fallbackItem.id} 已入表`,
        description: '未配置模型 API，已用内置规则完成质检，可以在详情里继续复核。',
        duration: 5000,
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await qualityCheckDialogue(config, text);
      const item = mergeLlmReviewIntoEval(fallbackItem, result);
      commit(item, {
        tone: result.verdict === 'Fail' ? 'warning' : 'success',
        title: `${item.id} 已由 ${result.providerName} 完成质检`,
        description: `耗时 ${result.latencyMs} ms · ${
          result.verdict === 'Fail' ? '不通过' : '通过'
        } · ${result.reasoning}`,
        duration: 6500,
      });
    } catch (error) {
      const message = getLlmErrorMessage(error);
      commit(fallbackItem, {
        tone: 'warning',
        title: `${fallbackItem.id} 已改用内置规则入表`,
        description: `大模型调用失败：${message}`,
        duration: 7000,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={ui.evalEntryOpen}
      title="录入对话试测"
      onClose={close}
      size="wide"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={submitting}>
            取消
          </Button>
          <Button variant="primary" onClick={submit} loading={submitting}>
            {submitting ? '大模型正在质检…' : '自动质检并入表'}
          </Button>
        </>
      }
    >
      <div className="entry-form">
        <div className="entry-form__examples">
          <span>一键填入</span>
          {DIALOGUE_EXAMPLES.map((example) => (
            <button
              key={example.id}
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={submitting}
              onClick={() => setText(example.text)}
            >
              {example.id} · {example.label}
            </button>
          ))}
        </div>
        <p className="entry-method">
          当前质检方式：
          {isConfigured
            ? `${providerShortNameOf(config)} · ${config.model}`
            : '未配置模型 API，将使用内置规则'}
        </p>
        <textarea
          rows={12}
          value={text}
          disabled={submitting}
          onChange={(event) => setText(event.target.value)}
          placeholder={'按行粘贴对话，例如：\n买家：这件衣服有色差，直接仅退款行不行？\n客服：可以的，我直接帮您申请仅退款，不用退货。'}
          aria-label="多轮对话"
        />
        {submitting ? (
          <p className="entry-loading" role="status">
            正在调用 {providerShortNameOf(config)}，返回后会显示实际耗时；如果接口失败，会自动改用内置规则。
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}