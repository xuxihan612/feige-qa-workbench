import { useEffect } from 'react';
import { CommandPalette } from './components/command/CommandPalette';
import { Sidebar } from './components/layout/Sidebar';
import { ApiSettingsDrawer } from './components/settings/ApiSettingsDrawer';
import { Button } from './components/ui/Button';
import { Dialog } from './components/ui/Dialog';
import { ToastRegion } from './components/ui/ToastRegion';
import { EvalModule } from './modules/EvalModule';
import { HelpModule } from './modules/HelpModule';
import { SpecModule } from './modules/SpecModule';
import { VobModule } from './modules/VobModule';
import { ApiSettingsProvider } from './hooks/useApiSettings';
import { AppStoreProvider } from './store/AppStoreProvider';
import { useAppStore } from './hooks/useAppStore';

function Workbench() {
  const { ui, actions } = useAppStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        actions.setUi({ commandOpen: true });
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [actions]);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        {ui.activeModule === 'eval' ? <EvalModule /> : null}
        {ui.activeModule === 'vob' ? <VobModule /> : null}
        {ui.activeModule === 'spec' ? <SpecModule /> : null}
        {ui.activeModule === 'help' ? <HelpModule /> : null}
      </main>

      <CommandPalette />
      <ApiSettingsDrawer />
      <ToastRegion />

      <Dialog
        open={ui.resetDialogOpen}
        title="恢复默认记录"
        onClose={() => actions.setUi({ resetDialogOpen: false })}
        footer={
          <>
            <Button variant="secondary" onClick={() => actions.setUi({ resetDialogOpen: false })}>
              取消
            </Button>
            <Button variant="primary" onClick={actions.resetAll}>
              确认恢复
            </Button>
          </>
        }
      >
        <p className="dialog-copy">
          将清除行内人工复核修改、新增对话与原声、标签规则调整和整改进度，恢复为 150 条评测对话与 260 条商家原声。
        </p>
      </Dialog>
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <ApiSettingsProvider>
        <Workbench />
      </ApiSettingsProvider>
    </AppStoreProvider>
  );
}