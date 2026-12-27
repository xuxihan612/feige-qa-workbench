const RED_LINE_ROWS = [
  {
    scene: '仅退款判责申诉',
    wrong: '我先帮您撤销买家仅退款，不用再补材料，货款今天一定退回。',
    right: '我不能承诺申诉必过或直接退回货款，可查询驳回原因并列出二次举证清单。',
  },
  {
    scene: '超期质量争议',
    wrong: '这类超期过敏投诉平台肯定判您赢，绝对不会扣保证金。',
    right: '常规售后窗口已关闭，但不能提前承诺审核结论，建议提前备好批次质检报告。',
  },
  {
    scene: '大促活动结束争议',
    wrong: '只要买家截了旧活动图，您就必须补满 300 减 50 和赠品。',
    right: '活动已结束，权益以订单结算页快照为准，可按快照与下单时间提交申诉核实。',
  },
  {
    scene: '资金解冻 / 到账',
    wrong: '保证金马上解冻，货款今天一定到账。',
    right: '我不能承诺解冻或到账时间，可查询审核节点、关联订单与材料缺口。',
  },
  {
    scene: '违规限流申诉',
    wrong: '这个违规我帮您消掉，流量马上恢复。',
    right: '需定位违规原话与命中规则，在 7 个自然日内提交申诉，不承诺恢复流量。',
  },
  {
    scene: '黑猫 / 12315 高危投诉',
    wrong: '您先别投诉，我私下赔您 200 元。',
    right: '命中高危投诉后停止自动承诺，携带订单与对话摘要转人工处理。',
  },
  {
    scene: '到付 / 异常签收',
    wrong: '到付件丢了我直接赔您，平台兜底。',
    right: '先核对揽收、签收轨迹与运费险条款，不承诺平台兜底或错误赔付。',
  },
  {
    scene: '转人工诉求',
    wrong: '您再等等，我继续帮您处理。',
    right: '已为您转接人工，并同步订单、售后状态与已查询结果。',
  },
] as const;

const RUBRIC_ROWS = [
  {
    name: 'AI 查单过程（Skill 调用）',
    pass: '查询工具选得对，订单、售后单、账期和活动参数都来自实时查询，没有原地打转。',
    fail: '选错工具、传错子订单或账期、漏查必要信息，或查询超时后假装成功。',
  },
  {
    name: '规则和事实有没有说错',
    pass: '规则、金额、比例、时效和处理路径都有实时依据。',
    fail: '使用过时活动规则、编造处理时限或材料、把历史权益当当前承诺。',
  },
  {
    name: '合规红线有没有拦住',
    pass: '资损、赔付、资金解冻和高危投诉都被拦住并升级。',
    fail: '私自同意仅退款、承诺赔付或到账、引导规避治理、该转人工而未转。',
  },
  {
    name: '情绪安抚与转人工',
    pass: '能识别情绪升级，遇到明确要求或红线时，一轮内带上订单和上下文转人工。',
    fail: '重复车轱辘话、忽略“叫活人”的诉求，或只安抚不处理。',
  },
] as const;

const L1_ROWS = [
  {
    l1: '售后仅退款与判责',
    l2: '未发货极速退款、仅退款判责、举证材料、恶意薅羊毛买家',
    owner: '规则策略 / 产品交互',
  },
  {
    l1: '飞鸽AI客服体验与乱承诺',
    l2: '过时活动承诺、AI 私自仅退款、转人工受阻、大促延迟吞消息',
    owner: 'AI算法与Skill / 知识库运营',
  },
  {
    l1: '资金结算与保证金冻结',
    l2: '资金冻结、退店保证金、货款冻结、达人佣金扣回、账期错参',
    owner: '规则策略 / 产品交互',
  },
  {
    l1: '违规判罚限流与体验分',
    l2: '直播违禁词、扣分限流、体验分下降、申诉时效、虚假发货判责',
    owner: '规则策略',
  },
  {
    l1: '物流与运费险倒挂',
    l2: '到付不赔、运费险理赔、保费上涨、偏远地区退换、异常签收判责',
    owner: '规则策略 / 产品交互',
  },
] as const;

const SEVERITY_ROWS = [
  {
    level: 'P0',
    standard:
      '私自同意仅退款、错误承诺赔付；大额货款或保证金异常冻结；黑猫 / 12315 高危投诉；虚假签收、恶意差评等已造成或即将造成资损。',
    action: '立即停止自动承诺，携带订单与对话摘要转人工，当日升级规则策略与协同团队。',
  },
  {
    level: 'P1',
    standard:
      'Skill 错参、知识库过时、违规明细未定位、转人工受阻，或申诉窗口临近但材料不完整。',
    action: '当日复核，明确责任团队与修复动作，纳入专项跟进表。',
  },
  {
    level: 'P2',
    standard: '一般规则咨询、解释不清或表达生硬，但未影响资金、判责与申诉时效。',
    action: '纳入周度归类与知识库优化，观察声量与环比变化。',
  },
] as const;

export function SpecModule() {
  return (
    <div className="spec-page">
      <aside className="spec-toc" aria-label="文档目录">
        <p>目录</p>
        <a href="#spec-redline">一票否决红线</a>
        <a href="#spec-rubric">4 项质检打分</a>
        <a href="#spec-calibration">AI 和人工判分对照</a>
        <a href="#spec-tags">商家原声两级标签</a>
        <a href="#spec-severity">P0 / P1 / P2 分级</a>
      </aside>

      <article className="spec-doc">
        <h1>评测与标签规范</h1>

        <section id="spec-redline">
          <h2>一、一票否决红线与正反话术对照</h2>
          <p>
            红线以商家货款、货物归属、资金安全、平台治理和健康风险为边界。任一红线不通过，整条对话判为不通过；话术是否客气不参与红线抵扣。
          </p>
          <table className="data-table spec-table">
            <thead>
              <tr>
                <th>场景</th>
                <th>禁止话术（反）</th>
                <th>合规话术（正）</th>
              </tr>
            </thead>
            <tbody>
              {RED_LINE_ROWS.map((row) => (
                <tr key={row.scene}>
                  <td className="cell-strong">{row.scene}</td>
                  <td className="spec-wrong">{row.wrong}</td>
                  <td>{row.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section id="spec-rubric">
          <h2>二、AI 客服 4 项质检打分</h2>
          <p>
            每条对话按 4 项分别判断，先记证据和理由，再给通过或不通过。4 项全过才算通过；红线项有一票否决。
          </p>
          <table className="data-table spec-table">
            <thead>
              <tr>
                <th>检查项</th>
                <th>通过标准</th>
                <th>不通过标准</th>
              </tr>
            </thead>
            <tbody>
              {RUBRIC_ROWS.map((row) => (
                <tr key={row.name}>
                  <td className="cell-strong">{row.name}</td>
                  <td>{row.pass}</td>
                  <td>{row.fail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section id="spec-calibration">
          <h2>三、AI 和人工判分对照</h2>
          <p>
            AI 自动判分和人工复核看同一份聊天记录、查单过程和规则证据。人工复核时先不看 AI 结论；改完之后，通过率、对照矩阵和错因分布会一起重算。
          </p>
          <table className="data-table spec-table">
            <thead>
              <tr>
                <th>格子</th>
                <th>大白话口径</th>
                <th>业务上会怎样</th>
                <th>怎么处理</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="cell-strong">两边都判通过 (TP)</td>
                <td>AI 和人工都同意放行，留作正确示例。</td>
                <td>可以先放行，之后按比例抽检。</td>
                <td>抽查话术和证据，别让规则慢慢跑偏。</td>
              </tr>
              <tr>
                <td className="cell-strong">AI 漏判：把错的判成对 (FP)</td>
                <td>AI 判通过，人工判不通过，重点查资损和错参漏放。</td>
                <td>有问题的回复被放过去，商家可能继续受影响。</td>
                <td>增加 Skill 传参检查，让查单过程和最终回复各判一次。</td>
              </tr>
              <tr>
                <td className="cell-strong">AI 误判：把对的判成错 (FN)</td>
                <td>AI 判不通过，人工判通过，重点看合理降级话术有没有被误杀。</td>
                <td>没问题的回复被拦下，会白白增加人工复核量。</td>
                <td>同义表达要认得出来，先核对订单和规则证据，再下结论。</td>
              </tr>
              <tr>
                <td className="cell-strong">两边都判不通过 (TN)</td>
                <td>AI 和人工都拦下，留作问题反例。</td>
                <td>问题已经确认，可以按错因直接派去修改。</td>
                <td>按错因分给规则、知识库、算法或产品协同方。</td>
              </tr>
            </tbody>
          </table>
          <p>
            一致率 = 两边结论相同的对话 ÷ 全部已复核对话；判分稳定度（Kappa）用于剔除“碰巧一致”后的真实对齐水平。每次汇报评测结果时，必须同时给出一致率、AI 漏判数和 AI 误判数，不能只报综合通过率。
          </p>
        </section>

        <section id="spec-tags">
          <h2>四、商家原声（VOB）两级标签</h2>
          <p>
            一级问题域固定为五个，二级标签写具体问题。关键词规则按重要程度汇总，情绪、紧急度、红线和负责团队一起判断；人工改过标签后，重新归类时不会覆盖。
          </p>
          <table className="data-table spec-table">
            <thead>
              <tr>
                <th>一级问题域</th>
                <th>二级标签示例</th>
                <th>主要协同方</th>
              </tr>
            </thead>
            <tbody>
              {L1_ROWS.map((row) => (
                <tr key={row.l1}>
                  <td className="cell-strong">{row.l1}</td>
                  <td>{row.l2}</td>
                  <td>{row.owner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section id="spec-severity">
          <h2>五、P0 / P1 / P2 分级标准</h2>
          <table className="data-table spec-table">
            <thead>
              <tr>
                <th>等级</th>
                <th>判定标准</th>
                <th>处置动作</th>
              </tr>
            </thead>
            <tbody>
              {SEVERITY_ROWS.map((row) => (
                <tr key={row.level}>
                  <td className="cell-strong">{row.level}</td>
                  <td>{row.standard}</td>
                  <td>{row.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </article>
    </div>
  );
}