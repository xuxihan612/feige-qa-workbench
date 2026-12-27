import { useState } from 'react';
import { Plus, RefreshCw, X } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import type { L1Tag, OwnerDept, TagRule } from '../../types/vob';
import { L1_TAG_ORDER, OWNER_DEPT_ORDER } from '../../types/vob';
import { nextTagRuleId } from '../../utils/ids';
import { runTagging } from '../../utils/vobTagger';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

export function TagRulesDrawer() {
  const { state, ui, actions } = useAppStore();
  const { showToast } = useToast();
  const [keyword, setKeyword] = useState('');
  const [l1Tag, setL1Tag] = useState<L1Tag>('售后仅退款与判责');
  const [l2Tag, setL2Tag] = useState('');
  const [weight, setWeight] = useState(6);
  const [ownerDept, setOwnerDept] = useState<OwnerDept>('规则策略');
  const [redLine, setRedLine] = useState(false);

  if (!ui.tagRulesOpen) return null;

  const addRule = () => {
    if (keyword.trim().length === 0 || l2Tag.trim().length === 0) {
      showToast({ tone: 'warning', title: '请填写关键词与二级标签' });
      return;
    }
    const rule: TagRule = {
      id: nextTagRuleId(state.tagRules.map((item) => item.id)),
      keyword: keyword.trim(),
      l1Tag,
      l2Tag: l2Tag.trim(),
      weight,
      ownerDept,
      redLine,
      enabled: true,
    };
    actions.saveTagRules([rule, ...state.tagRules]);
    setKeyword('');
    setL2Tag('');
    setRedLine(false);
    showToast({ tone: 'success', title: `${rule.id} 已新增并启用` });
  };

  const toggleRule = (id: string) => {
    actions.saveTagRules(
      state.tagRules.map((rule) =>
        rule.id === id ? { ...rule, enabled: !rule.enabled } : rule,
      ),
    );
  };

  const rerun = () => {
    let updated = 0;
    let locked = 0;
    for (const sample of state.vobSamples) {
      if (sample.tagLocked === true) {
        locked += 1;
        continue;
      }
      const result = runTagging(sample.quote, state.tagRules);
      actions.updateVobSample(sample.id, {
        l1Tag: result.l1Tag,
        l2Tag: result.l2Tag,
        sentiment: result.sentiment,
        severity: result.severity,
        ownerDept: result.ownerDept,
        aiConfidence: result.confidence,
        redLineAlert: result.redLineAlert,
      });
      updated += 1;
    }
    showToast({
      tone: 'success',
      title: '已按最新规则重新分完一遍',
      description: `更新 ${updated} 条，跳过人工改过标签的 ${locked} 条。`,
    });
  };

  return (
    <Drawer
      open={ui.tagRulesOpen}
      onClose={() => actions.setUi({ tagRulesOpen: false })}
      ariaLabel="管理标签规则"
    >
      <header className="drawer__header">
        <div className="drawer__heading">
          <h2>管理标签规则</h2>
        </div>
        <div className="drawer__header-actions">
          <Button variant="secondary" size="sm" onClick={rerun}>
            <RefreshCw size={13} strokeWidth={1.75} aria-hidden="true" />
            按最新规则重新分一遍
          </Button>
          <button
            type="button"
            className="icon-button"
            aria-label="关闭抽屉"
            onClick={() => actions.setUi({ tagRulesOpen: false })}
          >
            <X size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="drawer__body">
        <section className="drawer__section">
          <h3>新增规则</h3>
          <div className="rule-form">
            <label>
              <span>关键词</span>
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="例如：极速退款"
              />
            </label>
            <label>
              <span>一级标签</span>
              <select value={l1Tag} onChange={(event) => setL1Tag(event.target.value as L1Tag)}>
                {L1_TAG_ORDER.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>二级标签</span>
              <input
                value={l2Tag}
                onChange={(event) => setL2Tag(event.target.value)}
                placeholder="例如：未发货极速退款"
              />
            </label>
            <label>
              <span>权重</span>
              <input
                type="number"
                min={1}
                max={10}
                value={weight}
                onChange={(event) => setWeight(Number(event.target.value))}
              />
            </label>
            <label>
              <span>负责团队</span>
              <select
                value={ownerDept}
                onChange={(event) => setOwnerDept(event.target.value as OwnerDept)}
              >
                {OWNER_DEPT_ORDER.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </label>
            <label className="rule-form__checkbox">
              <input
                type="checkbox"
                checked={redLine}
                onChange={(event) => setRedLine(event.target.checked)}
              />
              <span>出现这个词就提醒红线风险</span>
            </label>
            <Button variant="primary" size="sm" onClick={addRule}>
              <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
              新增规则
            </Button>
          </div>
        </section>

        <section className="drawer__section">
          <h3>规则列表（{state.tagRules.length}）</h3>
          <ul className="rule-list">
            {state.tagRules.map((rule) => (
              <li key={rule.id} className={rule.enabled ? '' : 'is-disabled'}>
                <div className="rule-list__main">
                  <strong>{rule.keyword}</strong>
                  <span>
                    {rule.l1Tag} / {rule.l2Tag}
                  </span>
                </div>
                <div className="rule-list__meta">
                  <span>权重 {rule.weight}</span>
                  <span>{rule.ownerDept}</span>
                  {rule.redLine ? <span className="rule-list__red">红线</span> : null}
                  <button
                    type="button"
                    className={`switch${rule.enabled ? ' is-on' : ''}`}
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`${rule.keyword} ${rule.enabled ? '停用' : '启用'}`}
                    onClick={() => toggleRule(rule.id)}
                  >
                    <span />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Drawer>
  );
}