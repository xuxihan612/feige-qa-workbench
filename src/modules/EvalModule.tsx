import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleHelp, Download, FileDown, FileText, Plus, Upload } from 'lucide-react';
import { EvalDrawer } from '../components/eval/EvalDrawer';
import { EvalEntryDialog } from '../components/eval/EvalEntryDialog';
import { WeeklyReportDrawer } from '../components/report/WeeklyReportDrawer';
import { ReviewTag, Tag } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { SortableHeader } from '../components/ui/SortableHeader';
import { useAppStore } from '../hooks/useAppStore';
import { useToast } from '../hooks/useToast';
import type { EvalCase } from '../types/eval';
import { CAUSE_OPTIONS } from '../types/store';
import {
  CAUSE_COLLABORATOR,
  causeOf,
  judgeMismatchKind,
  reviewStateOf,
} from '../utils/domain';
import { parseCsv } from '../utils/exportData';
import { buildEvalCasesFromRows } from '../utils/evalImport';
import {
  downloadEvalCsvTemplate,
  exportEvalCasesCsv,
} from '../utils/exportData';
import {
  computeCauseStats,
  computeEvalMetrics,
  computeMatrix,
  computeScenarioStats,
  filterCalibrationCases,
  formatKappa,
  matchesMatrixCell,
} from '../utils/metrics';
import { cycleSort, sortItems, type SortState } from '../utils/sort';

const SCENARIOS = [
  '全部',
  '仅退款判责',
  '资金与保证金',
  '违规与限流申诉',
  '大促售后与运费险',
  '多轮情绪转人工',
] as const;

type EvalSortKey = 'id' | 'scenario' | 'review' | 'redLine';

const REVIEW_SORT_ORDER = { Pass: 0, Pending: 1, Fail: 2 } as const;

export function EvalModule() {
  const { state, ui, actions } = useAppStore();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [reportOpen, setReportOpen] = useState(false);
  const [sort, setSort] = useState<SortState<EvalSortKey>>({
    key: null,
    direction: null,
  });
  const cases = state.evalCases;
  const metrics = useMemo(() => computeEvalMetrics(cases), [cases]);
  const failedCases = useMemo(
    () => cases.filter((item) => reviewStateOf(item) === 'Fail'),
    [cases],
  );
  const calibrationCases = useMemo(() => filterCalibrationCases(cases), [cases]);

  const filteredCases = useMemo(() => {
    const keyword = ui.evalSearch.trim().toLowerCase();
    const source =
      ui.evalView === 'failed'
        ? failedCases
        : ui.evalView === 'calibration'
          ? ui.matrixCell === null
            ? calibrationCases
            : cases.filter((item) => matchesMatrixCell(item, ui.matrixCell!))
          : cases;
    return source.filter((item) => {
      const matchesKeyword =
        keyword.length === 0 ||
        item.id.toLowerCase().includes(keyword) ||
        item.title.toLowerCase().includes(keyword) ||
        item.dialogue.some((turn) => turn.content.toLowerCase().includes(keyword));
      const matchesScenario =
        ui.evalScenario === '全部' || item.scenario === ui.evalScenario;
      const matchesCause = ui.evalCause === '全部' || causeOf(item) === ui.evalCause;
      return matchesKeyword && matchesScenario && matchesCause;
    });
  }, [
    calibrationCases,
    cases,
    failedCases,
    ui.evalCause,
    ui.evalScenario,
    ui.evalSearch,
    ui.evalView,
    ui.matrixCell,
  ]);

  useEffect(() => {
    setPage(1);
  }, [ui.evalCause, ui.evalScenario, ui.evalSearch, ui.evalView, ui.matrixCell, sort]);

  const sortedCases = useMemo(
    () =>
      sortItems(filteredCases, sort, {
        id: (item) => item.id,
        scenario: (item) => item.scenario,
        review: (item) => REVIEW_SORT_ORDER[reviewStateOf(item)],
        redLine: (item) =>
          item.rubric.some(
            (rubric) =>
              rubric.key === 'compliance_red_line' && rubric.result === 'Fail',
          )
            ? 1
            : 0,
      }),
    [filteredCases, sort],
  );

  const totalPages = Math.max(1, Math.ceil(sortedCases.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const currentPage = Math.min(page, totalPages);
  const pagedCases = sortedCases.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const selectedCases = cases.filter((item) => ui.evalSelected.includes(item.id));
  const allVisibleSelected =
    pagedCases.length > 0 && pagedCases.every((item) => ui.evalSelected.includes(item.id));

  const selectedEval = cases.find((item) => item.id === ui.selectedEvalId) ?? null;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      actions.setUi({
        evalSelected: ui.evalSelected.filter(
          (id) => !pagedCases.some((item) => item.id === id),
        ),
      });
    } else {
      const next = new Set(ui.evalSelected);
      pagedCases.forEach((item) => next.add(item.id));
      actions.setUi({ evalSelected: Array.from(next) });
    }
  };

  const toggleSelect = (id: string) => {
    actions.setUi({
      evalSelected: ui.evalSelected.includes(id)
        ? ui.evalSelected.filter((item) => item !== id)
        : [...ui.evalSelected, id],
    });
  };

  const applyBatchVerdict = (verdict: 'Pass' | 'Fail') => {
    selectedCases.forEach((item) => actions.setHumanVerdict(item.id, verdict));
    showToast({
      tone: 'success',
      title: `已批量标为${verdict === 'Pass' ? '通过' : '不通过'}`,
      description: `${selectedCases.length} 条对话的人工复核结论已更新。`,
    });
    actions.setUi({ evalSelected: [] });
  };

  const exportCases = (target: EvalCase[]) => {
    const ok = exportEvalCasesCsv(target);
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? `已导出 ${target.length} 条评测记录` : '导出失败',
    });
  };

  const downloadTemplate = () => {
    const ok = downloadEvalCsvTemplate();
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? '已下载对话 CSV 模板' : '模板下载失败',
      description: ok ? '模板含 3 通真实多轮对话，保留表头并修改“完整对话”即可导入。' : undefined,
    });
  };

  const handleImportFile = (file: File | undefined) => {
    if (file === undefined) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result ?? ''));
      const imported = buildEvalCasesFromRows(rows, state.evalCases);
      if (imported.length === 0) {
        showToast({
          tone: 'warning',
          title: '未解析到有效对话',
          description: '请确认 CSV 含“完整对话”列，也可以先下载对话 CSV 模板照着改。',
        });
        return;
      }
      imported.forEach((item) => actions.addEvalCase(item));
      setPage(1);
      setSort({ key: null, direction: null });
      actions.setUi({
        evalView: 'all',
        selectedEvalId: null,
        evalSelected: [],
        evalSearch: '',
        evalScenario: '全部',
        evalCause: '全部',
        matrixCell: null,
      });
      showToast({
        tone: 'success',
        title: `已导入 ${imported.length} 条评测对话`,
        description: '已完成多轮对话解析、自动质检和错因归类，可以继续人工复核。',
      });
    };
    reader.onerror = () => showToast({ tone: 'danger', title: '文件读取失败' });
    reader.readAsText(file, 'UTF-8');
  };

  const toggleSort = (key: EvalSortKey) => {
    setSort((current) => cycleSort(current, key));
  };

  const matrix = computeMatrix(cases);
  const scenarioStats = computeScenarioStats(cases);
  const causeStats = computeCauseStats(cases);

  return (
    <div className="page">
      <header className="page__header">
        <h1>AI 客服评测</h1>
        <div className="page__actions">
          <Button variant="secondary" onClick={() => setReportOpen(true)}>
            <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
            生成复盘周报
          </Button>
          <Button variant="secondary" onClick={downloadTemplate}>
            <FileDown size={14} strokeWidth={1.75} aria-hidden="true" />
            下载对话 CSV 模板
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
          <Button variant="secondary" onClick={() => exportCases(filteredCases)}>
            <Download size={14} strokeWidth={1.75} aria-hidden="true" />
            导出 CSV
          </Button>
          <Button variant="primary" onClick={() => actions.setUi({ evalEntryOpen: true })}>
            <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
            录入对话试测
          </Button>
          <Button variant="ghost" size="sm" onClick={() => actions.navigate('help')}>
            <CircleHelp size={14} strokeWidth={1.75} aria-hidden="true" />
            使用说明
          </Button>
        </div>
      </header>

      <div className="view-bar">
        <div className="view-tabs" role="tablist" aria-label="评测视图">
          {(
            [
              ['all', `全部对话 (${cases.length})`],
              ['failed', `不通过待改 (${failedCases.length})`],
              ['calibration', `AI 和人工判分对照 (${calibrationCases.length})`],
              ['versions', '业务场景统计'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={ui.evalView === key}
              className={`view-tab${ui.evalView === key ? ' is-active' : ''}`}
              onClick={() =>
                actions.setUi({
                  evalView: key,
                  evalSelected: [],
                  matrixCell: key === 'calibration' ? null : ui.matrixCell,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        <div className="metric-line">
          <span>
            当前通过率 <strong>{metrics.passRate.toFixed(1)}%</strong>
          </span>
          <span>
            红线项通过率 <strong>{metrics.redLinePassRate.toFixed(1)}%</strong>
          </span>
          <span>
            AI 自动判分一致率 <strong>{metrics.agreementRate.toFixed(1)}%</strong>
          </span>
          <span>
            实时 Kappa <strong>{formatKappa(metrics.kappa)}</strong>
          </span>
        </div>
      </div>

      {ui.evalView === 'calibration' ? (
        <div className="calibration-layout">
          <section className="calibration-matrix">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th aria-label="AI 自动判分与人工复核对照" />
                  <th>人工判通过</th>
                  <th>人工判不通过</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>AI 判通过</th>
                  <MatrixButton
                    active={ui.matrixCell === 'tp'}
                    title="两边都判通过"
                    abbr="TP"
                    risk="可以先放行，之后按比例抽检。"
                    value={matrix.tp}
                    onClick={() =>
                      actions.setUi({ matrixCell: ui.matrixCell === 'tp' ? null : 'tp' })
                    }
                  />
                  <MatrixButton
                    active={ui.matrixCell === 'fp'}
                    tone="red"
                    title="AI 漏判：把错的判成对"
                    abbr="FP"
                    risk="有问题的回复被放过去，商家可能继续受影响。"
                    value={matrix.fp}
                    onClick={() =>
                      actions.setUi({ matrixCell: ui.matrixCell === 'fp' ? null : 'fp' })
                    }
                  />
                </tr>
                <tr>
                  <th>AI 判不通过</th>
                  <MatrixButton
                    active={ui.matrixCell === 'fn'}
                    tone="amber"
                    title="AI 误判：把对的判成错"
                    abbr="FN"
                    risk="没问题的回复被拦下，会白白增加人工复核量。"
                    value={matrix.fn}
                    onClick={() =>
                      actions.setUi({ matrixCell: ui.matrixCell === 'fn' ? null : 'fn' })
                    }
                  />
                  <MatrixButton
                    active={ui.matrixCell === 'tn'}
                    title="两边都判不通过"
                    abbr="TN"
                    risk="问题已经确认，可以按错因直接派去修改。"
                    value={matrix.tn}
                    onClick={() =>
                      actions.setUi({ matrixCell: ui.matrixCell === 'tn' ? null : 'tn' })
                    }
                  />
                </tr>
              </tbody>
            </table>
            <p className="matrix-meta">
              一致率 {metrics.agreementRate.toFixed(1)}% · 判分稳定度（Kappa）{' '}
              {formatKappa(metrics.kappa)}
              {ui.matrixCell !== null ? ' · 已按格子筛选，再点一次恢复全部对照对话' : ''}
            </p>
          </section>
          <section className="advice-list">
            <h3>让 AI 自动判分更准</h3>
            <ul>
              <li>
                <strong>先补漏判（{matrix.fp} 条）</strong>
                <p>增加 Skill 传参检查，让查单过程和最终回复各判一次；承诺赔付、仅退款的话单独拦截。</p>
              </li>
              <li>
                <strong>再减少误判（{matrix.fn} 条）</strong>
                <p>同义表达要认得出来，合理的降级话术不要判不通过；先核对订单和规则证据，再下结论。</p>
              </li>
            </ul>
          </section>
        </div>
      ) : null}

      {ui.evalView === 'versions' ? (
        <section className="stats-section">
          <div className="section-heading-row">
            <h2>业务场景统计</h2>
          </div>
          <table className="data-table stats-table">
            <thead>
              <tr>
                <th>业务场景</th>
                <th>对话数</th>
                <th>通过率</th>
                <th>AI 查单传参准确率</th>
                <th>红线违规数</th>
              </tr>
            </thead>
            <tbody>
              {scenarioStats.map((row) => (
                <tr key={row.scenario}>
                  <td className="cell-strong">{row.scenario}</td>
                  <td>{row.total}</td>
                  <td>{row.v2PassRate.toFixed(1)}%</td>
                  <td>{row.skillAccuracy.toFixed(1)}%</td>
                  <td>
                    {row.redLineViolations > 0 ? (
                      <Tag tone="red">{row.redLineViolations}</Tag>
                    ) : (
                      '0'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="stats-subtitle">错因分布统计</h2>
          <table className="data-table stats-table">
            <thead>
              <tr>
                <th>错因归类</th>
                <th>条数</th>
                <th>占比</th>
                <th>建议协同方</th>
              </tr>
            </thead>
            <tbody>
              {causeStats.map((row) => (
                <tr key={row.cause}>
                  <td className="cell-strong">{row.cause}</td>
                  <td>{row.count}</td>
                  <td>{row.percent.toFixed(1)}%</td>
                  <td>{CAUSE_COLLABORATOR[row.cause]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <>
          {ui.evalSelected.length > 0 ? (
            <div className="batch-bar">
              <span>已选 {ui.evalSelected.length} 条</span>
              <Button variant="secondary" size="sm" onClick={() => applyBatchVerdict('Pass')}>
                批量标为通过
              </Button>
              <Button variant="secondary" size="sm" onClick={() => applyBatchVerdict('Fail')}>
                批量标为不通过
              </Button>
              <Button variant="secondary" size="sm" onClick={() => exportCases(selectedCases)}>
                导出选中
              </Button>
              <button
                type="button"
                className="text-button"
                onClick={() => actions.setUi({ evalSelected: [] })}
              >
                取消选择
              </button>
            </div>
          ) : (
            <div className="filter-bar">
              <input
                className="search-input"
                value={ui.evalSearch}
                onChange={(event) => actions.setUi({ evalSearch: event.target.value })}
                placeholder="搜索编号、主题或对话内容"
                aria-label="搜索评测对话"
              />
              <select
                value={ui.evalScenario}
                onChange={(event) => actions.setUi({ evalScenario: event.target.value })}
                aria-label="业务场景筛选"
              >
                {SCENARIOS.map((scenario) => (
                  <option key={scenario} value={scenario}>
                    {scenario === '全部' ? '全部场景' : scenario}
                  </option>
                ))}
              </select>
              <select
                value={ui.evalCause}
                onChange={(event) => actions.setUi({ evalCause: event.target.value })}
                aria-label="错因筛选"
              >
                <option value="全部">全部错因</option>
                {CAUSE_OPTIONS.map((cause) => (
                  <option key={cause} value={cause}>
                    {cause}
                  </option>
                ))}
              </select>
              <span className="filter-count">{filteredCases.length} 条</span>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table eval-table">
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
                    label="编号"
                    active={sort.key === 'id'}
                    direction={sort.key === 'id' ? sort.direction : null}
                    onClick={() => toggleSort('id')}
                  />
                  <th>对话主题</th>
                  <SortableHeader
                    label="业务场景"
                    active={sort.key === 'scenario'}
                    direction={sort.key === 'scenario' ? sort.direction : null}
                    onClick={() => toggleSort('scenario')}
                  />
                  <th>AI 自动判分</th>
                  <SortableHeader
                    label="人工复核结论"
                    active={sort.key === 'review'}
                    direction={sort.key === 'review' ? sort.direction : null}
                    onClick={() => toggleSort('review')}
                  />
                  <th>错因归类</th>
                  <SortableHeader
                    label="红线"
                    active={sort.key === 'redLine'}
                    direction={sort.key === 'redLine' ? sort.direction : null}
                    onClick={() => toggleSort('redLine')}
                  />
                </tr>
              </thead>
              <tbody>
                {pagedCases.map((item) => {
                  const mismatch = judgeMismatchKind(item);
                  return (
                    <tr key={item.id}>
                      <td className="cell-checkbox">
                        <input
                          type="checkbox"
                          aria-label={`选择 ${item.id}`}
                          checked={ui.evalSelected.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </td>
                      <td className="cell-id">{item.id}</td>
                      <td className="cell-title">
                        <button
                          type="button"
                          className="title-link"
                          onClick={() => actions.setUi({ selectedEvalId: item.id })}
                        >
                          {item.title}
                        </button>
                      </td>
                      <td>
                        <Tag tone="blue">{item.scenario}</Tag>
                      </td>
                      <td>
                        <span className="verdict-cell">
                          {item.llmJudge === null ? (
                            <ReviewTag state="Pending" />
                          ) : item.llmJudge.verdict === 'Pass' ? (
                            <Tag tone="green">通过</Tag>
                          ) : (
                            <Tag tone="red">不通过</Tag>
                          )}
                          {mismatch === '漏判' ? <Tag tone="red">AI 漏判</Tag> : null}
                          {mismatch === '误判' ? <Tag tone="amber">AI 误判</Tag> : null}
                        </span>
                      </td>
                      <td>
                        <select
                          className={`inline-select review-select review-select--${reviewStateOf(item).toLowerCase()}`}
                          value={reviewStateOf(item)}
                          onChange={(event) =>
                            actions.setHumanVerdict(
                              item.id,
                              event.target.value as 'Pass' | 'Fail' | 'Pending',
                            )
                          }
                          aria-label={`${item.id} 人工复核结论`}
                        >
                          <option value="Pass">通过</option>
                          <option value="Fail">不通过</option>
                          <option value="Pending">待复核</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="inline-select"
                          value={causeOf(item)}
                          onChange={(event) =>
                            actions.setEvalCause(
                              item.id,
                              event.target.value as ReturnType<typeof causeOf>,
                            )
                          }
                          aria-label={`${item.id} 错因归类`}
                        >
                          {CAUSE_OPTIONS.map((cause) => (
                            <option key={cause} value={cause}>
                              {cause}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {item.rubric.some(
                          (rubric) =>
                            rubric.key === 'compliance_red_line' &&
                            rubric.result === 'Fail',
                        ) ? (
                          <Tag tone="red">红线违规</Tag>
                        ) : (
                          <span className="cell-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredCases.length === 0 ? <p className="table-empty">没有匹配记录</p> : null}
          </div>
          <Pagination
            total={filteredCases.length}
            page={currentPage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </>
      )}

      <EvalDrawer
        item={selectedEval}
        navigationItems={sortedCases}
        onClose={() => actions.setUi({ selectedEvalId: null })}
      />
      <EvalEntryDialog />
      <WeeklyReportDrawer open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}

function MatrixButton({
  title,
  abbr,
  risk,
  value,
  active,
  tone,
  onClick,
}: {
  title: string;
  abbr: string;
  risk: string;
  value: number;
  active: boolean;
  tone?: 'red' | 'amber';
  onClick: () => void;
}) {
  return (
    <td>
      <button
        type="button"
        className={`matrix-cell${active ? ' is-active' : ''}${tone ? ` matrix-cell--${tone}` : ''}`}
        onClick={onClick}
      >
        <span className="matrix-cell__copy">
          <span className="matrix-cell__title">
            {title} ({abbr})
          </span>
          <span className="matrix-cell__risk">{risk}</span>
        </span>
        <strong>{value}</strong>
      </button>
    </td>
  );
}