import { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Sparkles, X } from 'lucide-react';
import { useApiSettings } from '../../hooks/useApiSettings';
import { useAppStore } from '../../hooks/useAppStore';
import { useToast } from '../../hooks/useToast';
import { downloadTextFile } from '../../utils/exportData';
import {
  getLlmErrorMessage,
  providerShortNameOf,
  summarizeWeeklyReport,
} from '../../utils/llmApi';
import {
  buildWeeklyReport,
  type ExecutiveSummary,
} from '../../utils/reportBuilder';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';

export interface WeeklyReportDrawerProps {
  open: boolean;
  onClose: () => void;
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 继续使用页面内复制兜底。
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

export function WeeklyReportDrawer({ open, onClose }: WeeklyReportDrawerProps) {
  const { state, actions } = useAppStore();
  const { config, isConfigured } = useApiSettings();
  const { showToast } = useToast();
  const [executiveSummary, setExecutiveSummary] =
    useState<ExecutiveSummary | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    if (open) setExecutiveSummary(null);
  }, [open]);

  const markdown = useMemo(
    () => buildWeeklyReport(state, { executiveSummary }),
    [state, executiveSummary, open],
  );

  const copyReport = async () => {
    const copied = await copyText(markdown);
    showToast({
      tone: copied ? 'success' : 'danger',
      title: copied ? '周报已复制，可直接粘贴到飞书文档' : '复制失败',
      description: copied ? 'Markdown 结构已保留，飞书会自动识别标题和列表。' : '请手动全选预览内容复制。',
    });
  };

  const downloadReport = () => {
    const date = new Date().toISOString().slice(0, 10);
    const ok = downloadTextFile(
      `飞鸽复盘周报-${date}.md`,
      markdown,
      'text/markdown',
    );
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? '已下载 Markdown 周报' : '下载失败',
    });
  };

  const summarize = async () => {
    if (!isConfigured) {
      actions.setUi({ apiSettingsOpen: true });
      showToast({
        tone: 'info',
        title: '先配置模型 API',
        description: '保存并启用后，再点一次即可提炼高管摘要。',
      });
      return;
    }
    if (summarizing) return;
    setSummarizing(true);
    try {
      const result = await summarizeWeeklyReport(config, markdown);
      setExecutiveSummary({
        summary: result.summary,
        priorities: result.priorities,
        providerName: result.providerName,
        model: result.model,
      });
      showToast({
        tone: 'success',
        title: '高管摘要已插入周报最顶部',
        description: `${providerShortNameOf(config)} · 耗时 ${result.latencyMs} ms，已生成核心结论和 3 条优先级建议。`,
      });
    } catch (error) {
      showToast({
        tone: 'danger',
        title: '大模型提炼失败',
        description: getLlmErrorMessage(error),
        duration: 7000,
      });
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} width={720} ariaLabel="飞书复盘周报">
      <header className="drawer__header">
        <div className="drawer__heading">
          <span className="drawer__id">实时数据 · Markdown</span>
          <h2>一键生成飞书复盘周报</h2>
        </div>
        <button type="button" className="icon-button" aria-label="关闭抽屉" onClick={onClose}>
          <X size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      <div className="drawer__body report-drawer__body">
        <p className="report-hint">
          预览已按当前通过率、红线、错因、Kappa、商家原声和整改进度实时生成。复制后直接粘贴进飞书文档。
        </p>
        <pre className="report-preview">{markdown}</pre>
      </div>

      <footer className="drawer__footer report-drawer__footer">
        <Button variant="secondary" onClick={copyReport}>
          <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
          复制周报（贴飞书）
        </Button>
        <Button variant="secondary" onClick={downloadReport}>
          <Download size={14} strokeWidth={1.75} aria-hidden="true" />
          下载 .md 文件
        </Button>
        <Button variant="primary" loading={summarizing} onClick={summarize}>
          <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
          {summarizing ? '大模型提炼中…' : '用大模型提炼高管摘要'}
        </Button>
      </footer>
    </Drawer>
  );
}