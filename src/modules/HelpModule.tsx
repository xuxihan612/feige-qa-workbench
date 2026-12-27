import { useState } from 'react';
import { ArrowRight, Download, FileText, KeyRound, RotateCcw } from 'lucide-react';
import { WeeklyReportDrawer } from '../components/report/WeeklyReportDrawer';
import { Button } from '../components/ui/Button';
import { useAppStore } from '../hooks/useAppStore';
import { useToast } from '../hooks/useToast';
import type { EvalView } from '../types/store';
import {
  downloadEvalCsvTemplate,
  downloadVobCsvTemplate,
} from '../utils/exportData';

const API_ROWS = [
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    keyFrom: 'DeepSeek 开放平台 → API keys',
  },
  {
    name: '豆包·火山方舟',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    keyFrom: '火山方舟控制台 → API Key 管理',
  },
  {
    name: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    keyFrom: '阿里云百炼控制台 → API-KEY',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keyFrom: 'OpenAI Platform → API keys',
  },
] as const;

export function HelpModule() {
  const { state, actions } = useAppStore();
  const { showToast } = useToast();
  const [reportOpen, setReportOpen] = useState(false);

  const openEval = (view: EvalView = 'all', selectFirst = false) => {
    actions.navigate('eval');
    actions.setUi({
      evalView: view,
      matrixCell: null,
      evalEntryOpen: false,
      evalSelected: [],
      selectedEvalId: selectFirst ? state.evalCases[0]?.id ?? null : null,
    });
  };

  const openVob = (openRules = false) => {
    actions.navigate('vob');
    actions.setUi({
      vobView: 'all',
      vobEntryOpen: false,
      vobSelected: [],
      tagRulesOpen: openRules,
    });
  };

  const downloadEvalTemplate = () => {
    const ok = downloadEvalCsvTemplate();
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? '对话模板已下载' : '下载失败',
      description: ok ? '保留表头，把里面的示例对话换成你自己的内容。' : undefined,
    });
  };

  const downloadVobTemplate = () => {
    const ok = downloadVobCsvTemplate();
    showToast({
      tone: ok ? 'success' : 'danger',
      title: ok ? '原声模板已下载' : '下载失败',
      description: ok ? '保留表头，把里面的示例原话换成你自己的内容。' : undefined,
    });
  };

  return (
    <div className="help-page">
      <aside className="help-toc" aria-label="使用说明目录">
        <p>目录</p>
        <a href="#help-intro">一、30 秒看懂</a>
        <a href="#help-scenes">二、最常用的 4 个场景</a>
        <a href="#help-api">三、可选进阶：接大模型</a>
        <a href="#help-faq">四、新手常问的 4 个问题</a>
      </aside>

      <article className="help-doc">
        <h1>使用说明</h1>

        <section id="help-intro">
          <h2>一、30 秒看懂：这个网站是干什么的</h2>
          <div className="help-story">
            <p>
              假设一位卖女装的抖店商家遇到买家恶意“仅退款”，打包视频全交了却被驳回，急着在后台找平台 AI 商家客服求助。AI 没核对清楚补证材料，还直接承诺：
              <strong>“我帮您优先撤销仅退款，今天货款就能退回账户。”</strong>
              结果钱没退回来，商家气得去工单和社区投诉，复盘才发现是 AI 客服答错了规则、乱承诺了结果。
            </p>
            <p>
              这个网站就是专门帮商家服务运营处理这类问题的：<strong>查 AI 客服对话、收商家吐槽、出复盘周报</strong>。
            </p>
          </div>
          <div className="help-flow">
            <div>
              <strong>1. 查 AI 对话</strong>
              <p>把每通对话摊开看，哪句答错、有没有乱承诺赔钱，一眼能找到。</p>
            </div>
            <div>
              <strong>2. 收商家吐槽</strong>
              <p>把工单和社区里的原话收进来，自动归类，紧急的先处理。</p>
            </div>
            <div>
              <strong>3. 出复盘周报</strong>
              <p>一键汇总通过率、错因和高优问题，复制到飞书就能开复盘会。</p>
            </div>
          </div>
          <p>
            机器先做一遍，人再花几秒改结论。改完以后，通过率、错因和后面的周报都会跟着变。
          </p>
        </section>

        <section id="help-scenes">
          <h2>二、最常用的 4 个场景：想干什么，照着点就行</h2>

          <article className="help-scene">
            <div className="help-scene__heading">
              <span>场景 1</span>
              <h3>我想快速审完一批 AI 客服回复</h3>
            </div>
            <ol className="help-scene__steps">
              <li>点开一条对话，左边看聊天，右边看 4 项打分。</li>
              <li>哪项有问题就点“不通过”，总评会自动跟着变；也可按 1 通过、2 不通过。</li>
              <li>按 ↑ / ↓ 或 J / K 直接切下一条，不用关抽屉，连续审完一整页。</li>
            </ol>
            <div className="help-step__actions">
              <Button variant="primary" onClick={() => openEval('all', true)}>
                直接打开第一条对话
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </article>

          <article className="help-scene">
            <div className="help-scene__heading">
              <span>场景 2</span>
              <h3>我想抓出 AI 自动判分漏掉的问题</h3>
            </div>
            <ol className="help-scene__steps">
              <li>打开“AI 和人工判分对照”，重点看右上角“AI 漏判”：机器说通过，人判了不通过。</li>
              <li>点任意一个格子，下面的表只留这一类对话，再点一次恢复全部。</li>
              <li>打开对话改 4 项打分，人工结论、红线通过率、一致率和 Kappa 会马上一起变。</li>
            </ol>
            <div className="help-step__actions">
              <Button variant="primary" onClick={() => openEval('calibration')}>
                去看 AI 和人工哪里不一致
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </article>

          <article className="help-scene">
            <div className="help-scene__heading">
              <span>场景 3</span>
              <h3>我想看看商家在吐槽什么，并把它变成考题</h3>
            </div>
            <ol className="help-scene__steps">
              <li>进商家原声，先看 P0 紧急和 KA重点大商，按类目、问题域组合筛选。</li>
              <li>改好标签和负责团队，点“转成评测对话”，这条吐槽就进了考试题库。</li>
              <li>同类问题总分错，就打开“管理标签规则”加关键词；人工改过的标签不会被覆盖。</li>
            </ol>
            <div className="help-step__actions">
              <Button variant="primary" onClick={() => openVob()}>
                去看商家原声
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Button>
              <Button variant="secondary" onClick={() => openVob(true)}>
                直接改标签规则
              </Button>
            </div>
          </article>

          <article className="help-scene">
            <div className="help-scene__heading">
              <span>场景 4</span>
              <h3>我想导入自己的表格，并一键生成飞书周报</h3>
            </div>
            <ol className="help-scene__steps">
              <li>下载下面的对话或原声模板，保留表头，把示例内容换成自己的，保存为 CSV。</li>
              <li>到对应页面点“导入 CSV”：对话会自动质检入表，原声会自动归类。</li>
              <li>点“生成复盘周报”，复制后直接粘贴进飞书；也可以下载文件留档。</li>
            </ol>
            <div className="help-step__actions">
              <Button variant="secondary" onClick={downloadEvalTemplate}>
                <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                下载对话模板
              </Button>
              <Button variant="secondary" onClick={downloadVobTemplate}>
                <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                下载原声模板
              </Button>
              <Button variant="primary" onClick={() => setReportOpen(true)}>
                <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
                现在就生成周报
              </Button>
            </div>
          </article>
        </section>

        <section id="help-api">
          <h2>三、可选进阶：接上你自己的大模型</h2>
          <p>
            <strong>不接也能用全部功能。</strong>
            想让 DeepSeek、豆包、通义千问真帮你审对话、归类吐槽、写周报总结时，再按下面 3 步配置。
          </p>
          <ol className="help-scene__steps">
            <li>点“打开 API 设置”，选一家服务商，接口地址会自动带好。</li>
            <li>去服务商控制台复制 API Key 粘贴进去，系统会自动拉取该 Key 下可用的模型列表（也可点“获取可用模型”），下拉选一个即可。</li>
            <li>点“测试连通性”，看到成功和耗时后点“保存并启用”。</li>
          </ol>
          <div className="help-step__actions">
            <Button variant="primary" onClick={() => actions.setUi({ apiSettingsOpen: true })}>
              <KeyRound size={14} strokeWidth={1.75} aria-hidden="true" />
              打开 API 设置
            </Button>
          </div>

          <h3>常见服务商地址</h3>
          <div className="help-api-table-wrap">
            <table className="data-table help-table help-api-table">
              <thead>
                <tr>
                  <th>服务商</th>
                  <th>接口地址</th>
                  <th>Key 去哪里拿</th>
                </tr>
              </thead>
              <tbody>
                {API_ROWS.map((provider) => (
                  <tr key={provider.name}>
                    <td className="cell-strong">{provider.name}</td>
                    <td>
                      <code>{provider.baseUrl}</code>
                    </td>
                    <td>{provider.keyFrom}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="help-faq">
          <h2>四、新手常问的 4 个小问题</h2>
          <dl className="help-faq">
            <div>
              <dt>数据会不会丢？</dt>
              <dd>
                你改的结论、标签和新增记录会自动留在当前浏览器里，刷新页面不会丢。换浏览器或清理浏览器数据前，记得先导出 CSV 备份。
              </dd>
            </div>
            <div>
              <dt>怎么用 Excel 导入对话或原声表格？</dt>
              <dd>
                先下载对应模板，用 Excel 打开后保留第一行，替换示例内容，再另存为 CSV（逗号分隔）文件。然后到评测页或原声页点“导入 CSV”，空行会自动跳过。
              </dd>
              <div className="help-step__actions">
                <Button variant="secondary" onClick={downloadEvalTemplate}>
                  <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                  下载对话模板
                </Button>
                <Button variant="secondary" onClick={downloadVobTemplate}>
                  <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                  下载原声模板
                </Button>
              </div>
            </div>
            <div>
              <dt>改了标签会不会被覆盖？</dt>
              <dd>
                不会。你手动改过的标签会锁住，之后按最新规则重新分类时自动跳过。只有点“恢复默认记录”才会回到初始数据。
              </dd>
            </div>
            <div>
              <dt>怎么一键恢复初始数据？</dt>
              <dd>
                点左侧底部的“恢复默认记录”。这会清掉本次修改、新增内容、标签规则和整改进度，回到最初的 150 条评测和 260 条原声。
              </dd>
              <div className="help-step__actions">
                <Button variant="secondary" onClick={() => actions.setUi({ resetDialogOpen: true })}>
                  <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  打开恢复确认
                </Button>
              </div>
            </div>
          </dl>
        </section>
      </article>

      <WeeklyReportDrawer open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}