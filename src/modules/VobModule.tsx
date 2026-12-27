import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleHelp,
  Download,
  FileDown,
  FileText,
  Plus,
  Tags,
  Upload,
} from 'lucide-react';
import { WeeklyReportDrawer } from '../components/report/WeeklyReportDrawer';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { SortableHeader } from '../components/ui/SortableHeader';
import { TagRulesDrawer } from '../components/vob/TagRulesDrawer';
import { VobDrawer } from '../components/vob/VobDrawer';
import { VobEntryDialog } from '../components/vob/VobEntryDialog';
import { useAppStore } from '../hooks/useAppStore';
import { useToast } from '../hooks/useToast';
import type { L1Tag, OwnerDept, Severity, VobSample } from '../types/vob';
import {
  L1_TAG_ORDER,
  MERCHANT_CATEGORIES,
  MERCHANT_TIERS,
  OWNER_DEPT_ORDER,
} from '../types/vob';
import { buildEvalFromVob } from '../utils/caseBuilders';
import { formatShortDate } from '../utils/domain';
import {
  downloadVobCsvTemplate,
  exportVobSamplesCsv,
  parseCsv,
} from '../utils/exportData';
import { nextEvalNewId } from '../utils/ids';
import { computeCrossTable, computeDomainStats } from '../utils/metrics';
import { cycleSort, sortItems, type SortState } from '../utils/sort';
import { buildVobSamplesFromRows } from '../utils/vobImport';

const CHANNELS = ['全部', '抖店工单', '飞鸽转人工日志', '商家社区与投诉'] as const;

type VobSortKey = 'id' | 'severity' | 'tier' | 'date';

const SEVERITY_SORT_ORDER = { P0: 0, P1: 1, P2: 2 } as const;

export function VobModule() {
  const { state, ui, actions } = useAppStore();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [reportOpen, setReportOpen] = useState(false);
  const [sort, setSort] = useState<SortState<VobSortKey>>({
    key: null,
    direction: null,
  });
  const samples = state.vobSamples;
  const p0Samples = useMemo(
    () => samples.filter((sample) => sample.severity === 'P0'),
    [samples],
  );
  const domainStats = useMemo(() => computeDomainStats(samples), [samples]);
  const crossTable = useMemo(() => computeCrossTable(samples), [samples]);

  const filteredSamples = useMemo(() => {
    const keyword = ui.vobSearch.trim().toLowerCase();
    const source = ui.vobView === 'p0' ? p0Samples : samples;
    return source.filter((sample) => {
      const matchesKeyword =
        keyword.length === 0 ||
        sample.id.toLowerCase().includes(keyword) ||
        sample.quote.toLowerCase().includes(keyword) ||
        sample.l2Tag.toLowerCase().includes(keyword);
      const matchesL1 = ui.vobL1 === '全部' || sample.l1Tag === ui.vobL1;
      const matchesTier = ui.vobTier === '全部' || sample.merchantTier === ui.vobTier;
      const matchesChannel = ui.vobChannel === '全部' || sample.channel === ui.vobChannel;
      const matchesCategory =
        ui.vobCategory === '全部' || sample.category === ui.vobCategory;
      return (
        matchesKeyword &&
        matchesL1 &&
        matchesTier &&
        matchesChannel &&
        matchesCategory
      );
    });
  }, [
    p0Samples,
    samples,
    ui.vobCategory,
    ui.vobChannel,
    ui.vobL1,
    ui.vobSearch,
    ui.vobTier,
    ui.vobView,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    ui.vobCategory,
    ui.vobChannel,
    ui.vobL1,
    ui.vobSearch,
    ui.vobTier,
    ui.vobView,
    sort,
  ]);

  const sortedSamples = useMemo(
    () =>
      sortItems(filteredSamples, sort, {
        id: (sample) => sample.id,
        severity: (sample) => SEVERITY_SORT_ORDER[sample.severity],
        tier: (sample) => MERCHANT_TIERS.indexOf(sample.merchantTier),
        date: (sample) => new Date(sample.createdAt).getTime(),
      }),
    [filteredSamples, sort],
  );

  const totalPages = Math.max(1, Math.ceil(sortedSamples.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const currentPage = Math.min(page, totalPages);
  const pagedSamples = sortedSamples.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const selectedSamples = samples.filter((sample) => ui.vobSelected.includes(sample.id));
  const allVisibleSelected =
    pagedSamples.length > 0 &&
    pagedSamples.every((sample) => ui.vobSelected.includes(sample.id));
  const selectedVob = samples.find((sample) => sample.id === ui.selectedVobId) ?? null;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      actions.setUi({
        vobSelected: ui.vobSelected.filter(
          (id) => !pagedSamples.some((sample) => sample.id === id),
        ),
      });
    } else {
      const next = new Set(ui.vobSelected);
      pagedSamples.forEach((sample) => next.add(sample.id));
      actions.setUi({ vobSelected: Array.from(next) });
    }
  };

  const toggleSelect = (id: string) => {
    actions.setUi({
      vobSelected: ui.vobSelected.includes(id)
        ? ui.vobSelected.filter((item) => item !== id)
        : [...ui.vobSelected, id],
    });
  };

  const exportSamples = (target: VobSample[]) => {
    const ok = exportVobSamplesCsv(target);
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? `已导出 ${target.length} 条原声记录` : '导出失败',
    });
  };

  const downloadTemplate = () => {
    const ok = downloadVobCsvTemplate();
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? '已下载标准 CSV 模板' : '模板下载失败',
      description: ok ? '模板带 3 条示例，修改“商家原话”后即可导入。' : undefined,
    });
  };

  const toggleSort = (key: VobSortKey) => {
    setSort((current) => cycleSort(current, key));
  };

  const sediment = (sample: VobSample) => {
    if (sample.linkedEvalId !== null) return;
    const id = nextEvalNewId(state.evalCases);
    const evalCase = buildEvalFromVob(sample, id);
    actions.addEvalCase(evalCase);
    actions.linkVobEval(sample.id, id);
    showToast({
      tone: 'success',
      title: `已生成 ${id}`,
      description: '已写进 AI 客服评测，可以继续补对话并做人工复核。',
    });
  };

  const openEval = (evalId: string) => {
    actions.navigate('eval');
    actions.setUi({ selectedEvalId: evalId });
  };

  const handleImportFile = (file: File | undefined) => {
    if (file === undefined) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result ?? ''));
      const imported = buildVobSamplesFromRows(rows, state.vobSamples, state.tagRules);
      if (imported.length === 0) {
        showToast({
          tone: 'warning',
          title: '未解析到有效原话',
          description: '请确认 CSV 含“商家原话”列，也可以直接下载标准模板照着改。',
        });
        return;
      }
      imported.forEach((sample) => actions.addVobSample(sample));
      setPage(1);
      actions.setUi({
        vobView: 'all',
        vobSelected: [],
        vobSearch: '',
        vobL1: '全部',
        vobTier: '全部',
        vobChannel: '全部',
        vobCategory: '全部',
      });
      showToast({
        tone: 'success',
        title: `已导入 ${imported.length} 条原声`,
        description: '已按当前标签规则完成归类，可以直接修改标签和负责团队。',
      });
    };
    reader.onerror = () => showToast({ tone: 'danger', title: '文件读取失败' });
    reader.readAsText(file, 'UTF-8');
  };

  return (
    <div className="page">
      <header className="page__header">
        <h1>商家原声（VOB）</h1>
        <div className="page__actions">
          <Button variant="secondary" onClick={() => setReportOpen(true)}>
            <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
            生成复盘周报
          </Button>
          <Button variant="secondary" onClick={() => actions.setUi({ tagRulesOpen: true })}>
            <Tags size={14} strokeWidth={1.75} aria-hidden="true" />
            管理标签规则
          </Button>
          <Button variant="secondary" onClick={downloadTemplate}>
            <FileDown size={14} strokeWidth={1.75} aria-hidden="true" />
            下载 CSV 模板
          </Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
            导入 CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="visually-hidden"
            onChange={(event) => {
              handleImportFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <Button variant="secondary" onClick={() => exportSamples(filteredSamples)}>
            <Download size={14} strokeWidth={1.75} aria-hidden="true" />
            导出 CSV
          </Button>
          <Button variant="primary" onClick={() => actions.setUi({ vobEntryOpen: true })}>
            <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
            录入原声
          </Button>
          <Button variant="ghost" size="sm" onClick={() => actions.navigate('help')}>
            <CircleHelp size={14} strokeWidth={1.75} aria-hidden="true" />
            使用说明
          </Button>
        </div>
      </header>

      <div className="view-bar">
        <div className="view-tabs" role="tablist" aria-label="原声视图">
          {(
            [
              ['all', `全部原声 (${samples.length})`],
              ['p0', `P0 紧急待处理 (${p0Samples.length})`],
              ['insights', '高频与结构分析'],
              ['actions', `专项跟进与复盘 (${state.actionItems.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={ui.vobView === key}
              className={`view-tab${ui.vobView === key ? ' is-active' : ''}`}
              onClick={() => actions.setUi({ vobView: key, vobSelected: [] })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {ui.vobView === 'insights' ? (
        <section className="stats-section">
          <h2>五大问题域高频趋势</h2>
          <table className="data-table stats-table">
            <thead>
              <tr>
                <th>问题域</th>
                <th>原声数</th>
                <th>占比</th>
                <th>本周比上周</th>
                <th>P0/P1 占比</th>
              </tr>
            </thead>
            <tbody>
              {domainStats.map((row) => (
                <tr
                  key={row.l1Tag}
                  className="clickable-row"
                  onClick={() =>
                    actions.setUi({ vobView: 'all', vobL1: row.l1Tag, vobTier: '全部' })
                  }
                >
                  <td className="cell-strong">{row.l1Tag}</td>
                  <td>{row.count}</td>
                  <td>{row.percent.toFixed(1)}%</td>
                  <td>
                    {row.weekChange === null ? (
                      row.thisWeek > 0 ? (
                        '本周新增'
                      ) : (
                        '—'
                      )
                    ) : (
                      <span className={row.weekChange >= 0 ? 'delta-up' : 'delta-down'}>
                        {row.weekChange >= 0 ? '+' : ''}
                        {row.weekChange.toFixed(1)}%
                      </span>
                    )}
                    <span className="cell-submeta">
                      本周 {row.thisWeek} / 上周 {row.prevWeek}
                    </span>
                  </td>
                  <td>{row.urgentRate.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="stats-subtitle">问题域 × 商家分层交叉表</h2>
          <table className="data-table stats-table cross-table">
            <thead>
              <tr>
                <th>问题域</th>
                {MERCHANT_TIERS.map((tier) => (
                  <th key={tier}>{tier}</th>
                ))}
                <th>合计</th>
              </tr>
            </thead>
            <tbody>
              {crossTable.map((row) => (
                <tr key={row.l1Tag}>
                  <td className="cell-strong">{row.l1Tag}</td>
                  {MERCHANT_TIERS.map((tier) => (
                    <td key={tier}>
                      <button
                        type="button"
                        className="number-link"
                        onClick={() =>
                          actions.setUi({
                            vobView: 'all',
                            vobL1: row.l1Tag,
                            vobTier: tier,
                          })
                        }
                      >
                        {row.counts[tier]}
                      </button>
                    </td>
                  ))}
                  <td>{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {ui.vobView === 'actions' ? (
        <section className="stats-section">
          <h2>专项跟进与复盘</h2>
          <div className="table-wrap">
            <table className="data-table action-table">
              <thead>
                <tr>
                  <th>治理专题</th>
                  <th>问题与根因</th>
                  <th>策略与改进动作</th>
                  <th>协同团队</th>
                  <th>当前进度</th>
                  <th>效果复盘（每万单反馈率）</th>
                </tr>
              </thead>
              <tbody>
                {state.actionItems.map((item) => (
                  <tr key={item.id}>
                    <td className="cell-title">
                      <strong>{item.title}</strong>
                      <span className="cell-submeta">{item.relatedL1}</span>
                    </td>
                    <td className="cell-wrap">{item.rootCause}</td>
                    <td>
                      <ol className="action-list">
                        {item.actions.map((action) => (
                          <li key={action}>{action}</li>
                        ))}
                      </ol>
                    </td>
                    <td>{item.collaborators.join(' / ')}</td>
                    <td>
                      <select
                        className="inline-select"
                        value={item.status}
                        onChange={(event) =>
                          actions.setActionStatus(
                            item.id,
                            event.target.value as typeof item.status,
                          )
                        }
                        aria-label={`${item.title} 当前进度`}
                      >
                        {(['待启动', '进行中', '已上线', '已复盘'] as const).map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="cell-wrap">
                      <strong>
                        {item.beforeFeedbackRate.toFixed(1)} →{' '}
                        {item.afterFeedbackRate === null
                          ? '待观察'
                          : item.afterFeedbackRate.toFixed(1)}
                      </strong>
                      {item.reviewNote ? <p>{item.reviewNote}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {ui.vobView === 'all' || ui.vobView === 'p0' ? (
        <>
          {ui.vobSelected.length > 0 ? (
            <div className="batch-bar">
              <span>已选 {ui.vobSelected.length} 条</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  selectedSamples.forEach((sample) =>
                    actions.updateVobSample(sample.id, { severity: 'P0' }),
                  );
                  actions.setUi({ vobSelected: [] });
                  showToast({ tone: 'success', title: '已批量设为 P0 紧急' });
                }}
              >
                批量设为 P0
              </Button>
              <Button variant="secondary" size="sm" onClick={() => exportSamples(selectedSamples)}>
                导出选中
              </Button>
              <button
                type="button"
                className="text-button"
                onClick={() => actions.setUi({ vobSelected: [] })}
              >
                取消选择
              </button>
            </div>
          ) : (
            <div className="filter-bar">
              <input
                className="search-input"
                value={ui.vobSearch}
                onChange={(event) => actions.setUi({ vobSearch: event.target.value })}
                placeholder="搜索单号、原话或二级标签"
                aria-label="搜索商家原声"
              />
              <select
                value={ui.vobL1}
                onChange={(event) => actions.setUi({ vobL1: event.target.value })}
                aria-label="一级问题域筛选"
              >
                <option value="全部">全部问题域</option>
                <option value="待人工确认">待人工确认</option>
                {L1_TAG_ORDER.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
              <select
                value={ui.vobTier}
                onChange={(event) => actions.setUi({ vobTier: event.target.value })}
                aria-label="商家分层筛选"
              >
                <option value="全部">全部分层</option>
                {MERCHANT_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {tier}
                  </option>
                ))}
              </select>
              <select
                value={ui.vobChannel}
                onChange={(event) => actions.setUi({ vobChannel: event.target.value })}
                aria-label="渠道筛选"
              >
                {CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel === '全部' ? '全部渠道' : channel}
                  </option>
                ))}
              </select>
              <select
                value={ui.vobCategory}
                onChange={(event) => actions.setUi({ vobCategory: event.target.value })}
                aria-label="商品类目筛选"
              >
                <option value="全部">全部类目</option>
                {MERCHANT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <span className="filter-count">{filteredSamples.length} 条</span>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table vob-table">
              <thead>
                <tr>
                  <th className="cell-checkbox">
                    <input
                      type="checkbox"
                      aria-label="全选当前页"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <SortableHeader
                    label="单号"
                    active={sort.key === 'id'}
                    direction={sort.key === 'id' ? sort.direction : null}
                    onClick={() => toggleSort('id')}
                  />
                  <th>商家原话</th>
                  <th>一/二级标签</th>
                  <SortableHeader
                    label="紧急度"
                    active={sort.key === 'severity'}
                    direction={sort.key === 'severity' ? sort.direction : null}
                    onClick={() => toggleSort('severity')}
                  />
                  <SortableHeader
                    label="商家分层"
                    active={sort.key === 'tier'}
                    direction={sort.key === 'tier' ? sort.direction : null}
                    onClick={() => toggleSort('tier')}
                  />
                  <th>负责团队</th>
                  <SortableHeader
                    label="日期"
                    active={sort.key === 'date'}
                    direction={sort.key === 'date' ? sort.direction : null}
                    onClick={() => toggleSort('date')}
                  />
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedSamples.map((sample) => (
                  <tr key={sample.id}>
                    <td className="cell-checkbox">
                      <input
                        type="checkbox"
                        aria-label={`选择 ${sample.id}`}
                        checked={ui.vobSelected.includes(sample.id)}
                        onChange={() => toggleSelect(sample.id)}
                      />
                    </td>
                    <td className="cell-id">{sample.id}</td>
                    <td className="cell-title vob-quote-cell">
                      <button
                        type="button"
                        className="title-link"
                        onClick={() => actions.setUi({ selectedVobId: sample.id })}
                      >
                        {sample.quote}
                      </button>
                    </td>
                    <td>
                      <select
                        className="inline-select"
                        value={sample.l1Tag}
                        onChange={(event) =>
                          actions.updateVobSample(sample.id, {
                            l1Tag: event.target.value as L1Tag,
                            tagLocked: true,
                          })
                        }
                        aria-label={`${sample.id} 一级标签`}
                      >
                        {sample.l1Tag === '待人工确认' ? (
                          <option value="待人工确认">待人工确认</option>
                        ) : null}
                        {L1_TAG_ORDER.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                      <span className="cell-submeta">{sample.l2Tag}</span>
                    </td>
                    <td>
                      <select
                        className={`inline-select severity-select severity-select--${sample.severity.toLowerCase()}`}
                        value={sample.severity}
                        onChange={(event) =>
                          actions.updateVobSample(sample.id, {
                            severity: event.target.value as Severity,
                          })
                        }
                        aria-label={`${sample.id} 紧急度`}
                      >
                        <option value="P0">P0 紧急</option>
                        <option value="P1">P1 高优</option>
                        <option value="P2">P2 普通</option>
                      </select>
                    </td>
                    <td className="cell-nowrap">{sample.merchantTier}</td>
                    <td>
                      <select
                        className="inline-select"
                        value={sample.ownerDept}
                        onChange={(event) =>
                          actions.updateVobSample(sample.id, {
                            ownerDept: event.target.value as OwnerDept,
                          })
                        }
                        aria-label={`${sample.id} 负责团队`}
                      >
                        {sample.ownerDept === '待人工确认' ? (
                          <option value="待人工确认">待人工确认</option>
                        ) : null}
                        {OWNER_DEPT_ORDER.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="cell-nowrap">{formatShortDate(sample.createdAt)}</td>
                    <td>
                      {sample.linkedEvalId !== null ? (
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => openEval(sample.linkedEvalId!)}
                        >
                          {sample.linkedEvalId}
                        </button>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => sediment(sample)}>
                          转成评测对话
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredSamples.length === 0 ? <p className="table-empty">没有匹配记录</p> : null}
          </div>
          <Pagination
            total={filteredSamples.length}
            page={currentPage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </>
      ) : null}

      <VobDrawer
        item={selectedVob}
        navigationItems={sortedSamples}
        onClose={() => actions.setUi({ selectedVobId: null })}
        onSediment={sediment}
      />
      <VobEntryDialog />
      <TagRulesDrawer />
      <WeeklyReportDrawer open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}