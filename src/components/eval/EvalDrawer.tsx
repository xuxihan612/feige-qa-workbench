import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
} from 'lucide-react';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import type { BinaryVerdict, EvalCase, LlmReviewResult } from '../../types/eval';
import { CAUSE_OPTIONS } from '../../types/store';
import { formatDialogue } from '../../utils/caseBuilders';
import {
  causeOf,
  formatShortDate,
  isSkillParamError,
  reviewStateOf,
  rubricResult,
  RUBRIC_DISPLAY_LABEL,
} from '../../utils/domain';
import {
  getLlmErrorMessage,
  mergeLlmReviewIntoEval,
  providerShortNameOf,
  qualityCheckDialogue,
} from '../../utils/llmApi';
import { Tag } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

export interface EvalDrawerProps {
  item: EvalCase | null;
  onClose: () => void;
  /** 当前筛选/分页列表顺序，用于连续切单。 */
  navigationItems?: EvalCase[];
}

export function EvalDrawer({
  item,
  onClose,
  navigationItems = [],
}: EvalDrawerProps) {
  const { actions } = useAppStore();
  const { config, isConfigured } = useApiSettings();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);
  const [llmResult, setLlmResult] = useState<LlmReviewResult | null>(null);

  useEffect(() => {
    setChecking(false);
    setLlmResult(
      item?.llmReview === undefined
        ? null
        : {
            ...item.llmReview,
            rubric: item.rubric,
          },
    );
  }, [item?.id]);

  useEffect(() => {
    if (item === null) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      const currentIndex = navigationItems.findIndex(
        (entry) => entry.id === item.id,
      );
      const move = (delta: number) => {
        const next = navigationItems[currentIndex + delta];
        if (next !== undefined) actions.setUi({ selectedEvalId: next.id });
      };
      if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'k') {
        event.preventDefault();
        move(-1);
      } else if (event.key === 'ArrowDown' || event.key.toLowerCase() === 'j') {
        event.preventDefault();
        move(1);
      } else if (event.key === '1') {
        event.preventDefault();
        actions.setHumanVerdict(item.id, 'Pass');
      } else if (event.key === '2') {
        event.preventDefault();
        actions.setHumanVerdict(item.id, 'Fail');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [actions, item, navigationItems]);

  if (item === null) return null;
  const review = reviewStateOf(item);
  const cause = causeOf(item);
  const trajectoryFailed = isSkillParamError(item);
  const trajectoryRationale = item.rubric.find(
    (rubric) => rubric.key === 'trajectory_correctness',
  )?.rationale;
  const currentIndex = navigationItems.findIndex((entry) => entry.id === item.id);
  const previousItem = currentIndex > 0 ? navigationItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < navigationItems.length - 1
      ? navigationItems[currentIndex + 1]
      : null;
  const goTo = (target: EvalCase | null) => {
    if (target !== null) actions.setUi({ selectedEvalId: target.id });
  };
  const setRubricResult = (key: EvalCase['rubric'][number]['key'], result: BinaryVerdict) => {
    actions.setRubricResult(item.id, key, result);
  };

  const recheckWithLlm = async () => {
    if (!isConfigured) {
      actions.setUi({ apiSettingsOpen: true });
      return;
    }
    setChecking(true);
    try {
      const result = await qualityCheckDialogue(config, formatDialogue(item.dialogue));
      setLlmResult(result);
      showToast({
        tone: 'success',
        title: `${providerShortNameOf(config)} 已完成重新质检`,
        description: `耗时 ${result.latencyMs} ms，新意见和建议回复已放在“4 项质检打分”下面。`,
      });
    } catch (error) {
      showToast({
        tone: 'danger',
        title: '大模型重新质检失败',
        description: getLlmErrorMessage(error),
        duration: 7000,
      });
    } finally {
      setChecking(false);
    }
  };

  const applyLlmResult = () => {
    if (llmResult === null) return;
    actions.updateEvalCase(mergeLlmReviewIntoEval(item, llmResult));
    showToast({
      tone: 'success',
      title: '已写入当前对话',
      description: 'AI 自动判分、4 项打分和建议回复已更新，人工复核结论保持不变。',
    });
  };

  return (
    <Drawer open onClose={onClose} ariaLabel={`评测详情 ${item.id}`}>
      <div className="drawer-quickbar">
        <div className="drawer-quickbar__pager">
          <button
            type="button"
            className="drawer-quickbar__button"
            disabled={previousItem === null}
            onClick={() => goTo(previousItem)}
          >
            <ChevronLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            上一条
          </button>
          <span className="drawer-quickbar__position">
            {currentIndex >= 0 ? currentIndex + 1 : '—'} / {navigationItems.length}
          </span>
          <button
            type="button"
            className="drawer-quickbar__button"
            disabled={nextItem === null}
            onClick={() => goTo(nextItem)}
          >
            下一条
            <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <span className="drawer-quickbar__hint">快捷键 1 通过 · 2 不通过 · ↑↓ 切单</span>
      </div>
      <header className="drawer__header">
        <div className="drawer__heading">
          <span className="drawer__id">{item.id}</span>
          <h2>{item.title}</h2>
        </div>
        <div className="drawer__header-actions">
          <div className="segmented" aria-label="人工复核结论">
            <button
              type="button"
              className={review === 'Pass' ? 'is-active' : ''}
              onClick={() => actions.setHumanVerdict(item.id, 'Pass')}
            >
              判为通过
            </button>
            <button
              type="button"
              className={review === 'Fail' ? 'is-active' : ''}
              onClick={() => actions.setHumanVerdict(item.id, 'Fail')}
            >
              判为不通过
            </button>
          </div>
          <button type="button" className="icon-button" aria-label="关闭抽屉" onClick={onClose}>
            <X size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="drawer__body">
        {item.source.type === 'vob' ? (
          <button
            type="button"
            className="source-link"
            onClick={() => {
              actions.navigate('vob');
              actions.setUi({
                selectedVobId:
                  item.source.type === 'vob' ? item.source.vobSampleId : null,
              });
            }}
          >
            来自商家原声 {item.source.vobSampleId} · 查看完整原话
          </button>
        ) : null}

        <section className="drawer__section">
          <h3>聊天记录</h3>
          <div className="dialogue">
            {item.dialogue.map((turn) => (
              <div key={turn.id} className={`dialogue__turn dialogue__turn--${turn.role}`}>
                <span className="dialogue__role">
                  {turn.role === 'merchant' ? '商家' : 'AI 客服'}
                </span>
                <p className="dialogue__bubble">{turn.content}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="drawer__section">
          <h3>AI 查单过程（Skill 调用）</h3>
          {item.trajectory.length === 0 ? (
            <p className="empty-line">这段对话没有记录 AI 查单过程。</p>
          ) : (
            <ol className="trace-list">
              {item.trajectory.map((step, index) => {
                const hasError =
                  (step.highlights?.length ?? 0) > 0 ||
                  step.status !== 'success' ||
                  step.invalidLoop ||
                  (trajectoryFailed && index === 0);
                const errorText = hasError
                  ? step.highlights?.map((highlight) => highlight.reason).join('；') ||
                    step.note ||
                    trajectoryRationale ||
                    '这一步有错参或知识库命中异常。'
                  : null;
                return (
                  <li key={step.id} className={`trace-step${hasError ? ' is-error' : ''}`}>
                    <details open={hasError}>
                      <summary>
                        {hasError ? (
                          <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <span className="trace-step__name">{step.skillName}</span>
                        <span className="trace-step__meta">
                          {step.durationMs} ms · 用了 {step.tokens} 个词元
                        </span>
                        {hasError ? <Tag tone="red">出错步骤</Tag> : null}
                      </summary>
                      <div className="trace-step__body">
                        <dl className="kv-list">
                          {Object.entries(step.input).map(([key, value]) => (
                            <div key={key}>
                              <dt>{key}</dt>
                              <dd>{typeof value === 'string' ? value : JSON.stringify(value)}</dd>
                            </div>
                          ))}
                        </dl>
                        <p className="trace-step__output">{step.outputSummary}</p>
                        {errorText !== null ? (
                          <p className="trace-step__error">{errorText}</p>
                        ) : null}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className="drawer__section">
          <div className="section-heading-row">
            <h3>4 项质检打分</h3>
            <Button
              variant="secondary"
              size="sm"
              loading={checking}
              onClick={recheckWithLlm}
            >
              <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
              {checking ? '正在重新质检…' : '用大模型重新质检'}
            </Button>
          </div>
          <ul className="rubric-list">
            {item.rubric.map((rubric) => (
              <li key={rubric.key}>
                <div className="rubric-list__head">
                  <span>{RUBRIC_DISPLAY_LABEL[rubric.key]}</span>
                  <div
                    className="rubric-toggle"
                    role="group"
                    aria-label={`${RUBRIC_DISPLAY_LABEL[rubric.key]}打分`}
                  >
                    <button
                      type="button"
                      className={rubric.result === 'Pass' ? 'is-pass' : ''}
                      aria-pressed={rubric.result === 'Pass'}
                      onClick={() => setRubricResult(rubric.key, 'Pass')}
                    >
                      通过
                    </button>
                    <button
                      type="button"
                      className={rubric.result === 'Fail' ? 'is-fail' : ''}
                      aria-pressed={rubric.result === 'Fail'}
                      onClick={() => setRubricResult(rubric.key, 'Fail')}
                    >
                      不通过
                    </button>
                  </div>
                </div>
                <p>
                  {rubric.result === null ? '待质检 · ' : ''}
                  {rubric.rationale}
                </p>
              </li>
            ))}
          </ul>
          <div className="judge-reason">
            <div className="judge-reason__head">
              <span>AI 判分理由</span>
              <span>
                {item.llmJudge === null
                  ? '等待质检'
                  : item.llmJudge.judgeName.startsWith('rule-judge') ||
                      item.llmJudge.judgeName === '内置规则'
                    ? '内置规则'
                    : item.llmJudge.judgeName}
              </span>
            </div>
            <p>{item.llmJudge?.reasoning ?? '这段对话还没有自动质检结论。'}</p>
          </div>

          {llmResult !== null ? (
            <div className="llm-review-card">
              <div className="llm-review-card__head">
                <div>
                  <strong>大模型重新质检</strong>
                  <span>
                    {llmResult.providerName} · {llmResult.model} · {llmResult.latencyMs} ms
                  </span>
                </div>
                <div className="llm-review-card__tags">
                  <Tag tone={llmResult.verdict === 'Pass' ? 'green' : 'red'}>
                    {llmResult.verdict === 'Pass' ? '通过' : '不通过'}
                  </Tag>
                  {llmResult.redLineAlert ? <Tag tone="red">红线预警</Tag> : null}
                </div>
              </div>
              <p className="llm-review-card__reason">{llmResult.reasoning}</p>
              <ul className="llm-review-card__rubric">
                {llmResult.rubric.map((rubric) => (
                  <li key={rubric.key}>
                    <span>{RUBRIC_DISPLAY_LABEL[rubric.key]}</span>
                    <Tag tone={rubric.result === 'Pass' ? 'green' : 'red'}>
                      {rubric.result === 'Pass' ? '通过' : '不通过'}
                    </Tag>
                    <p>{rubric.rationale}</p>
                  </li>
                ))}
              </ul>
              <div className="llm-review-card__suggestion">
                <strong>建议替换话术</strong>
                <p>{llmResult.suggestedReply}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={applyLlmResult}>
                写入当前对话
              </Button>
            </div>
          ) : null}
        </section>

        <section className="drawer__section">
          <h3>人工复核备注</h3>
          <div className="review-form">
            <label>
              <span>错因归类</span>
              <select
                value={cause}
                onChange={(event) =>
                  actions.setEvalCause(item.id, event.target.value as typeof cause)
                }
              >
                {CAUSE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>复核备注</span>
              <textarea
                key={item.id}
                rows={4}
                defaultValue={item.humanReview?.comment ?? ''}
                placeholder="记录判定依据、争议点与下一步动作"
                onChange={(event) => actions.setEvalNote(item.id, event.target.value)}
              />
            </label>
            <p className="review-form__meta">
              {item.humanReview?.reviewer ?? '运营复核员'} ·{' '}
              {item.humanReview?.reviewedAt
                ? formatShortDate(item.humanReview.reviewedAt)
                : '尚未复核'}
              {' · '}红线项：
              {rubricResult(item, 'compliance_red_line') === 'Fail' ? '违规' : '通过'}
            </p>
          </div>
        </section>
      </div>
    </Drawer>
  );
}