import {
  BookOpen,
  CircleHelp,
  ClipboardCheck,
  MessageSquareText,
  RotateCcw,
  Search,
  Settings2,
} from 'lucide-react';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import type { ModuleKey } from '../../types/store';
import { providerShortNameOf } from '../../utils/llmApi';

const NAV_ITEMS: Array<{
  key: ModuleKey;
  label: string;
  icon: typeof ClipboardCheck;
}> = [
  { key: 'eval', label: 'AI 客服评测', icon: ClipboardCheck },
  { key: 'vob', label: '商家原声（VOB）', icon: MessageSquareText },
  { key: 'spec', label: '评测与标签规范', icon: BookOpen },
  { key: 'help', label: '使用说明', icon: CircleHelp },
];

export function Sidebar() {
  const { ui, actions } = useAppStore();
  const { config, isConfigured } = useApiSettings();
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  const apiStatus = isConfigured
    ? `已接入·${providerShortNameOf(config)}`
    : '未配置·内置规则';

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">飞鸽质检台</div>

      <button
        type="button"
        className="sidebar__search"
        onClick={() => actions.setUi({ commandOpen: true })}
      >
        <Search size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>搜索</span>
        <kbd>{shortcut}</kbd>
      </button>

      <nav className="sidebar__nav" aria-label="工作台导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = ui.activeModule === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`sidebar__nav-item${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => actions.navigate(item.key)}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar__footer">
        <button
          type="button"
          className="sidebar__api"
          onClick={() => actions.setUi({ apiSettingsOpen: true })}
        >
          <Settings2 size={15} strokeWidth={1.75} aria-hidden="true" />
          <span className="sidebar__api-copy">
            <strong>模型 API 设置</strong>
            <span>{apiStatus}</span>
          </span>
        </button>
        <button
          type="button"
          className="sidebar__reset"
          onClick={() => actions.setUi({ resetDialogOpen: true })}
        >
          <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
          <span>恢复默认记录</span>
        </button>
      </div>
    </aside>
  );
}