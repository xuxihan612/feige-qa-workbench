import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import type { L1Tag, OwnerDept, Severity, VobSample } from '../../types/vob';
import { L1_TAG_ORDER, OWNER_DEPT_ORDER } from '../../types/vob';
import { formatShortDate, sourceLabel } from '../../utils/domain';
import { SeverityTag, Tag } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

export interface VobDrawerProps {
  item: VobSample | null;
  onClose: () => void;
  onSediment: (sample: VobSample) => void;
  navigationItems?: VobSample[];
}

export function VobDrawer({
  item,
  onClose,
  onSediment,
  navigationItems = [],
}: VobDrawerProps) {
  const { actions } = useAppStore();
  if (item === null) return null;
  const currentIndex = navigationItems.findIndex((entry) => entry.id === item.id);
  const previousItem = currentIndex > 0 ? navigationItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < navigationItems.length - 1
      ? navigationItems[currentIndex + 1]
      : null;
  const goTo = (target: VobSample | null) => {
    if (target !== null) actions.setUi({ selectedVobId: target.id });
  };

  const openEval = () => {
    if (item.linkedEvalId === null) return;
    actions.navigate('eval');
    actions.setUi({ selectedEvalId: item.linkedEvalId });
  };

  return (
    <Drawer open onClose={onClose} ariaLabel={`原声详情 ${item.id}`}>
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
        <span className="drawer-quickbar__hint">按当前筛选顺序连续查看</span>
      </div>
      <header className="drawer__header">
        <div className="drawer__heading">
          <span className="drawer__id">{item.id}</span>
          <div className="drawer__heading-tags">
            <SeverityTag severity={item.severity} />
            {item.redLineAlert ? <Tag tone="red">红线预警</Tag> : null}
            {item.tagLocked ? <Tag tone="gray">人工已改标签</Tag> : null}
          </div>
        </div>
        <button type="button" className="icon-button" aria-label="关闭抽屉" onClick={onClose}>
          <X size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      <div className="drawer__body">
        <section className="drawer__section">
          <h3>商家原话</h3>
          <blockquote className="vob-quote">{item.quote}</blockquote>
          <dl className="meta-grid">
            <div>
              <dt>渠道</dt>
              <dd>{item.channel}</dd>
            </div>
            <div>
              <dt>商家分层</dt>
              <dd>{item.merchantTier}</dd>
            </div>
            <div>
              <dt>类目</dt>
              <dd>{item.category}</dd>
            </div>
            <div>
              <dt>情绪</dt>
              <dd>{item.sentiment}</dd>
            </div>
            <div>
              <dt>创建时间</dt>
              <dd>{formatShortDate(item.createdAt)}</dd>
            </div>
            <div>
              <dt>AI 归类把握</dt>
              <dd>{item.aiConfidence.toFixed(2)}</dd>
            </div>
            <div>
              <dt>来源</dt>
              <dd>{sourceLabel(item)}</dd>
            </div>
            <div>
              <dt>关联评测对话</dt>
              <dd>{item.linkedEvalId ?? '未关联'}</dd>
            </div>
          </dl>
        </section>

        <section className="drawer__section">
          <h3>标签和负责团队</h3>
          <div className="review-form">
            <label>
              <span>一级标签</span>
              <select
                value={item.l1Tag}
                onChange={(event) =>
                  actions.updateVobSample(item.id, {
                    l1Tag: event.target.value as VobSample['l1Tag'],
                    tagLocked: true,
                  })
                }
              >
                {item.l1Tag === '待人工确认' ? <option value="待人工确认">待人工确认</option> : null}
                {L1_TAG_ORDER.map((tag: L1Tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>二级标签</span>
              <input
                key={item.id}
                defaultValue={item.l2Tag}
                onBlur={(event) =>
                  actions.updateVobSample(item.id, {
                    l2Tag: event.target.value,
                    tagLocked: true,
                  })
                }
              />
            </label>
            <label>
              <span>紧急度</span>
              <select
                value={item.severity}
                onChange={(event) =>
                  actions.updateVobSample(item.id, {
                    severity: event.target.value as Severity,
                  })
                }
              >
                <option value="P0">P0 紧急</option>
                <option value="P1">P1 高优</option>
                <option value="P2">P2 普通</option>
              </select>
            </label>
            <label>
              <span>负责团队</span>
              <select
                value={item.ownerDept}
                onChange={(event) =>
                  actions.updateVobSample(item.id, {
                    ownerDept: event.target.value as OwnerDept,
                  })
                }
              >
                {item.ownerDept === '待人工确认' ? (
                  <option value="待人工确认">待人工确认</option>
                ) : null}
                {OWNER_DEPT_ORDER.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="drawer__section">
          <h3>转成评测对话</h3>
          {item.linkedEvalId !== null ? (
            <Button variant="secondary" onClick={openEval}>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              打开 {item.linkedEvalId}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => onSediment(item)}>
              转成评测对话
            </Button>
          )}
        </section>
      </div>
    </Drawer>
  );
}