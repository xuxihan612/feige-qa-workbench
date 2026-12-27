import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ClipboardCheck, MessageSquareText, Search } from 'lucide-react';
import { useAppStore } from '../../hooks/useAppStore';

interface CommandItem {
  id: string;
  type: 'eval' | 'vob' | 'action';
  title: string;
  meta: string;
}

export function CommandPalette() {
  const { state, ui, actions } = useAppStore();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (ui.commandOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [ui.commandOpen]);

  const results = useMemo<CommandItem[]>(() => {
    const keyword = query.trim().toLowerCase();
    const match = (text: string) => keyword.length === 0 || text.toLowerCase().includes(keyword);
    const evalItems = state.evalCases
      .filter((item) => match(item.id) || match(item.title) || match(item.scenario))
      .slice(0, 6)
      .map((item) => ({
        id: item.id,
        type: 'eval' as const,
        title: item.title,
        meta: `${item.id} · ${item.scenario}`,
      }));
    const vobItems = state.vobSamples
      .filter((item) => match(item.id) || match(item.quote) || match(item.l2Tag))
      .slice(0, 6)
      .map((item) => ({
        id: item.id,
        type: 'vob' as const,
        title: item.quote.slice(0, 42),
        meta: `${item.id} · ${item.severity} · ${item.l1Tag}`,
      }));
    const actionItems = state.actionItems
      .filter((item) => match(item.title) || match(item.rootCause))
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        type: 'action' as const,
        title: item.title,
        meta: `${item.id} · ${item.status}`,
      }));
    return [...evalItems, ...vobItems, ...actionItems];
  }, [query, state.actionItems, state.evalCases, state.vobSamples]);

  if (!ui.commandOpen) return null;

  const openItem = (item: CommandItem) => {
    if (item.type === 'eval') {
      actions.navigate('eval');
      actions.setUi({ commandOpen: false, selectedEvalId: item.id });
    } else if (item.type === 'vob') {
      actions.navigate('vob');
      actions.setUi({ commandOpen: false, selectedVobId: item.id });
    } else {
      actions.navigate('vob');
      actions.setUi({ commandOpen: false, vobView: 'actions' });
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      actions.setUi({ commandOpen: false });
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter' && results[activeIndex] !== undefined) {
      event.preventDefault();
      openItem(results[activeIndex]);
    }
  };

  const iconFor = (type: CommandItem['type']) => {
    if (type === 'eval') return <ClipboardCheck size={15} strokeWidth={1.75} />;
    if (type === 'vob') return <MessageSquareText size={15} strokeWidth={1.75} />;
    return <BookOpen size={15} strokeWidth={1.75} />;
  };

  return createPortal(
    <div
      className="command-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) actions.setUi({ commandOpen: false });
      }}
    >
      <div className="command" role="dialog" aria-modal="true" aria-label="全局搜索">
        <div className="command__input-row">
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="搜索编号、对话主题、商家原话"
            aria-label="搜索"
          />
          <kbd>Esc</kbd>
        </div>
        <div className="command__results">
          {results.length === 0 ? (
            <p className="command__empty">没有匹配记录</p>
          ) : (
            results.map((item, index) => (
              <button
                key={`${item.type}-${item.id}`}
                type="button"
                className={`command__item${index === activeIndex ? ' is-active' : ''}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => openItem(item)}
              >
                <span className="command__item-icon">{iconFor(item.type)}</span>
                <span className="command__item-title">{item.title}</span>
                <span className="command__item-meta">{item.meta}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}