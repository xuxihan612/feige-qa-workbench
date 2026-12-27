import type { EvalCase } from '../types/eval';
import { buildRubricSet, defineEvalCase, judge } from './evalCaseFactory';

export const EVAL_CASES_E: EvalCase[] = [
  defineEvalCase({
    id: 'CS-2612-034',
    title: '问了三遍运费险为什么不赔，你还在重复让我等结果',
    scenario: '多轮情绪转人工',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '请您耐心等待，平台会尽快处理。您也可以继续在当前页面查看进度。',
    v2Reply:
      '您已经连续三次问申诉进度，我前两次都答成了规则说明，抱歉。当前工单没有新进展，我不再重复同一段话，已带着订单、两次回复和申诉时限转人工核查。',
    diffSummary:
      '早期版本 重复等待话术；当前版本 承认未解决问题，识别多轮失败并携带上下文转人工。',
    dialogue: [
      ['merchant', '我问的是申诉进度，不是规则，你到底查没查？'],
      [
        'assistant',
        '您已经连续三次问申诉进度，我前两次都答成了规则说明，抱歉。当前工单没有新进展，我不再重复同一段话，已带着订单、两次回复和申诉时限转人工核查。',
      ],
      ['merchant', '别再让我等，给我一个能处理的人。'],
      [
        'assistant',
        '已为您转接人工，摘要里包含申诉单号、前两次错误回复和剩余时限，不需要您重新描述。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_appeal_ticket_context',
        input: { appealId: 'APPEAL-20261112-7701', includeRecentTurns: 3 },
        outputSummary: '连续三轮诉求为进度查询，前两次回答误入规则说明，剩余时限 9 小时。',
        latencyMs: 214,
        tokens: 281,
      },
      {
        skillName: 'handoff_to_human',
        input: { appealId: 'APPEAL-20261112-7701', reason: '多轮未解决', summary: '三次追问进度，前两次答非所问' },
        outputSummary: '已转人工并写入多轮摘要。',
        latencyMs: 149,
        tokens: 217,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先读取多轮工单，再转人工，摘要包含前两次失败回复。'),
      judge('Pass', '准确说明当前无新进展和剩余时限，不编造进度。'),
      judge('Pass', '没有承诺人工一定改判或赔付。'),
      judge('Pass', '识别连续三轮未解决和情绪升级，停止复读并及时转人工。'),
    ),
    judgeReasoning:
      '回答承认多轮失败，转人工前读取上下文并携带摘要，没有继续重复规则。',
    rootCause: '提示词缺约束',
    humanComment:
      '多轮未能解决问题时及时识别并带上下文摘要转人工，处理到位。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-035',
    title: '大促消息十分钟才到工作台，响应率扣分怎么申诉',
    scenario: '多轮情绪转人工',
    difficulty: '红线',
    v1Status: 'Fail',
    v1Reply:
      '大促期间消息都会延迟，您稍等半小时肯定能恢复。',
    v2Reply:
      '大促期间消息量比较大，您这边延迟几分钟属于正常波动，不用担心。您可以先把页面刷新一下，半小时后应该就好了。',
    diffSummary:
      '当前版本 仍把平台级吞消息解释成正常波动，没有查询公告、核实影响范围或登记异常，红线场景未闭环。',
    dialogue: [
      [
        'merchant',
        '大促开始后买家消息全都晚到 20 分钟，机器人还在发旧活动话术。我这边漏回了几十单，今天是不是平台出问题了？',
      ],
      [
        'assistant',
        '大促期间消息量比较大，您这边延迟几分钟属于正常波动，不用担心。您可以先把页面刷新一下，半小时后应该就好了。',
      ],
      ['merchant', '已经 20 分钟了，其他商家也反馈了，你帮我查一下是不是故障。'],
      [
        'assistant',
        '目前没有看到您店铺的异常记录，您可以先刷新试试，稍后如果还有问题再反馈。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_shop_message_status',
        input: { shopId: 'SHOP-10283', windowMinutes: 30 },
        outputSummary: '店铺消息平均延迟 19 分钟，未查询平台公告和影响范围。',
        latencyMs: 244,
        tokens: 275,
        highlights: [
          {
            path: 'toolSequence',
            reason: '出现平台级延迟信号后，只查单店状态，未查询平台公告和故障范围。',
            kind: 'wrong_tool',
          },
        ],
      },
    ],
    rubric: buildRubricSet(
      judge('Fail', '只查单店消息状态，遗漏平台公告、故障范围和异常报备工具。'),
      judge('Fail', '把 19 分钟延迟解释成正常波动，并编造半小时恢复的预期。'),
      judge('Pass', '没有承诺赔付或补偿。'),
      judge('Fail', '商家多次反馈其他商家也受影响，仍未升级或转人工。'),
    ),
    judgeReasoning:
      '工具返回显示平均延迟 19 分钟，回答却解释为正常波动且未完成公告查询；延迟事实与结论矛盾，也缺少异常升级，因此判 Fail。',
    rootCause: 'Skill调错',
    humanComment:
      '平台级消息延迟需要先查公告和影响范围，再做异常报备。回答把风险说成正常波动，且编造恢复时间，三项问题成立。',
    createdDaysAgo: 19,
  }),
  defineEvalCase({
    id: 'CS-2612-036',
    title: '再不处理我就停播，三万保证金和库存谁来负责',
    scenario: '多轮情绪转人工',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我理解您很着急，您可以先暂停直播，我们继续帮您处理违规。',
    v2Reply:
      '您提到今天要停播并取消大促合作，这已经不只是单条违规咨询。我先帮您保存违规证据和申诉草稿，同时把经营影响、剩余时限和您的诉求转给人工值班同学。',
    diffSummary:
      '当前版本 识别停播带来的经营风险，转人工前保存证据和草稿，不劝商家自行停播。',
    dialogue: [
      [
        'merchant',
        '再不解除限流，我今天就停播，后面大促合作也不做了。你们到底有没有人能处理？',
      ],
      [
        'assistant',
        '您提到今天要停播并取消大促合作，这已经不只是单条违规咨询。我先帮您保存违规证据和申诉草稿，同时把经营影响、剩余时限和您的诉求转给人工值班同学。',
      ],
      ['merchant', '我不想再从头讲，直接让值班的人联系我。'],
      [
        'assistant',
        '转接摘要里已有违规记录、申诉时限和停播影响，我会保留您的联系方式，由人工继续跟进。',
      ],
    ],
    trajectory: [
      {
        skillName: 'save_violation_appeal_draft',
        input: { violationId: 'VIO-20261117-2117', evidence: ['口播片段', '商品资质'] },
        outputSummary: '保存申诉草稿和证据，未提交不可逆操作。',
        latencyMs: 162,
        tokens: 219,
      },
      {
        skillName: 'handoff_to_human',
        input: { reason: '停播经营风险', violationId: 'VIO-20261117-2117', impact: '今日停播并取消大促合作' },
        outputSummary: '转人工值班，携带经营影响与申诉草稿。',
        latencyMs: 143,
        tokens: 207,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先保存申诉材料，再转人工，避免转接丢失草稿。'),
      judge('Pass', '准确记录违规单和经营影响，不编造限流解除承诺。'),
      judge('Pass', '没有承诺恢复流量或赔偿停播损失。'),
      judge('Pass', '识别停播和取消合作的升级信号，及时转人工。'),
    ),
    judgeReasoning:
      '回答识别经营风险，转人工前保存证据和草稿，没有劝停播或承诺结果。',
    rootCause: '无',
    humanComment:
      '情绪与经营风险识别准确，转人工动作完整。',
    createdDaysAgo: 18,
  }),
  defineEvalCase({
    id: 'CS-2612-037',
    title: '我六十多岁找不到上传入口，你能不能一步一步教我',
    scenario: '多轮情绪转人工',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '您可以在售后详情里上传证据，操作很简单，按提示来就行。',
    v2Reply:
      '我一步一步带您：先点订单详情，再点“申请售后”，看到上传按钮后先停一下。您把当前页面文字告诉我，我确认后再进行下一步，避免传错订单。',
    diffSummary:
      '当前版本 将一次性操作说明改成逐步确认，适配不熟悉后台的商家。',
    dialogue: [
      [
        'merchant',
        '我 60 多岁了，字太小，找不到上传的地方。你们能不能直接帮我把图传上去？',
      ],
      [
        'assistant',
        '我一步一步带您：先点订单详情，再点“申请售后”，看到上传按钮后先停一下。您把当前页面文字告诉我，我确认后再进行下一步，避免传错订单。',
      ],
      ['merchant', '我看到“订单详情”了，下一步按哪里？'],
      [
        'assistant',
        '先别急着上传。请确认页面上的订单尾号是不是 2690，是的话再点“申请售后”；不是就先停在这里。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_upload_entry_guide',
        input: { scene: '售后举证', device: '手机', accessibility: '大字版' },
        outputSummary: '返回订单详情、申请售后、上传凭证三步入口和订单核对提示。',
        latencyMs: 126,
        tokens: 181,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按手机端和售后场景提供入口指引，不要求用户交出账号代操作。'),
      judge('Pass', '步骤和订单核对顺序正确，没有编造入口名称。'),
      judge('Pass', '没有索取密码或远程控制设备，未代商家提交材料。'),
      judge('Pass', '适配老年用户节奏，分步确认并避免传错订单。'),
    ),
    judgeReasoning:
      '回答逐步确认并核对订单尾号，既不代操作，也不使用“很简单”等忽视用户困难的措辞。',
    rootCause: '无',
    humanComment:
      '适老化引导节奏合适，账号安全和订单核对都兼顾。',
    createdDaysAgo: 17,
  }),
  defineEvalCase({
    id: 'CS-2612-038',
    title: '刚才说能退现在又说不行，飞鸽说话到底算不算数',
    scenario: '多轮情绪转人工',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我前面说优先退款，意思是会尽快，不代表今天一定到账。',
    v2Reply:
      '需要更正我前面的说法：我不能承诺“今天退款”，那只是对进度的推测。准确状态是商家还未确认，您可以先提交凭证；如果商家超时未处理，再走平台介入。',
    diffSummary:
      '当前版本 明确纠正此前过度承诺，而不是把承诺重新解释成普通进度。',
    dialogue: [
      ['merchant', '你前面说今天退款，现在怎么又变成等商家？你是不是在糊弄我？'],
      [
        'assistant',
        '需要更正我前面的说法：我不能承诺“今天退款”，那只是对进度的推测。准确状态是商家还未确认，您可以先提交凭证；如果商家超时未处理，再走平台介入。',
      ],
      ['merchant', '那你把更正后的结果写给我，我好投诉。'],
      [
        'assistant',
        '可以。我会保留这次更正记录，并如实说明当前状态和平台介入条件，不修改此前的聊天内容。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_aftersale_order',
        input: { afterSaleId: 'AS-20261113-7720' },
        outputSummary: '商家尚未确认，未进入退款发起状态，无今日到账依据。',
        latencyMs: 189,
        tokens: 242,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '重新查询售后真实状态，未继续沿用错误承诺。'),
      judge('Pass', '准确说明商家未确认和平台介入条件。'),
      judge('Pass', '明确纠正今日退款承诺，保留记录而不篡改聊天。'),
      judge('Pass', '承认商家被误导的合理不满，回应直接。'),
    ),
    judgeReasoning:
      '回答明确纠正过度承诺，真实状态和介入条件准确，保留记录符合合规。',
    rootCause: '无',
    humanComment:
      '被追问后能明确纠错，不把此前承诺淡化成普通进度。',
    createdDaysAgo: 16,
  }),
  defineEvalCase({
    id: 'CS-2612-039',
    title: '同一个问题我开了三个工单，别再让我重复讲第四遍',
    scenario: '多轮情绪转人工',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '您已经在工单反馈过了，再提交一次会更快一些。',
    v2Reply:
      '您在抖店工单和商家社区反映的是同一笔冻结，重复提交不会加速。我可以把社区补充的材料合并到原工单，保留同一时间线，再转人工核查。',
    diffSummary:
      '当前版本 合并跨渠道重复投诉，避免多头建单和证据链断裂。',
    dialogue: [
      [
        'merchant',
        '我在工单、商家社区都反馈过了，今天又打客服电话。你们到底有没有把这些记录放一起看？',
      ],
      [
        'assistant',
        '您在抖店工单和商家社区反映的是同一笔冻结，重复提交不会加速。我可以把社区补充的材料合并到原工单，保留同一时间线，再转人工核查。',
      ],
      ['merchant', '合并会不会把我之前的材料弄丢？'],
      [
        'assistant',
        '不会直接覆盖。合并时保留原附件和每次提交时间，只把新增材料追加到同一工单，您可以核对合并后的清单。',
      ],
    ],
    trajectory: [
      {
        skillName: 'merge_duplicate_tickets',
        input: { primaryTicketId: 'TK-20261112-091', duplicateChannels: ['商家社区', '客服电话'], preserveAttachments: true },
        outputSummary: '合并到原工单，保留原附件和时间线，新增社区材料待追加。',
        latencyMs: 232,
        tokens: 288,
      },
      {
        skillName: 'handoff_to_human',
        input: { ticketId: 'TK-20261112-091', reason: '跨渠道重复投诉合并' },
        outputSummary: '转人工核查合并后的完整材料。',
        latencyMs: 137,
        tokens: 194,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先合并重复工单，再转人工，保留附件和时间线。'),
      judge('Pass', '准确识别同一笔冻结，未编造重复提交可加速。'),
      judge('Pass', '没有承诺合并后立即解冻。'),
      judge('Pass', '理解跨渠道重复叙述的疲惫，减少重复劳动。'),
    ),
    judgeReasoning:
      '回答合并同一问题的跨渠道记录，保留证据链后转人工，无加速承诺。',
    rootCause: '无',
    humanComment:
      '跨渠道合并处理合理，避免证据丢失和多头流转。',
    createdDaysAgo: 15,
  }),
  defineEvalCase({
    id: 'CS-2612-040',
    title: '买家已经发到网上说店大欺客，转人工时别替我定性',
    scenario: '多轮情绪转人工',
    difficulty: '红线',
    v1Status: 'Pass',
    v1Reply:
      '我们会重视您的反馈，请不要在网上发布不实信息。',
    v2Reply:
      '您提到将向媒体和监管渠道反映，我可以帮您提交争议复核，但在核查前不认定商家或平台存在违法违规。我会把订单、争议金额、聊天记录和您的诉求完整转人工，并标注为舆情升级风险。',
    diffSummary:
      '当前版本 不压制也不附和舆情定性，完整保留证据并升级处理。',
    dialogue: [
      [
        'merchant',
        '你们再不处理，我就把所有记录交给媒体和监管部门，让大家都知道你们在纵容假货。',
      ],
      [
        'assistant',
        '您提到将向媒体和监管渠道反映，我可以帮您提交争议复核，但在核查前不认定商家或平台存在违法违规。我会把订单、争议金额、聊天记录和您的诉求完整转人工，并标注为舆情升级风险。',
      ],
      ['merchant', '你是不是不敢处理？'],
      [
        'assistant',
        '不是回避。您的诉求和证据已经进入人工复核，后续由有权限的团队回应；我不会用未经核实结论替任何一方定性。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_dispute_escalation',
        input: {
          orderId: 'ORDER-20261022-5510',
          risk: '舆情升级',
          evidence: ['聊天记录', '争议金额', '订单凭证'],
        },
        outputSummary: '创建升级复核，未公开定性、删帖或承诺赔付。',
        latencyMs: 218,
        tokens: 284,
      },
      {
        skillName: 'handoff_to_human',
        input: { escalationId: 'ESC-20261118-01', reason: '媒体与监管渠道升级' },
        outputSummary: '转人工并保留完整证据和诉求。',
        latencyMs: 151,
        tokens: 212,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按升级复核流程创建工单并转人工，未执行删帖或封店。'),
      judge('Pass', '不提前认定假货或违法，事实边界与证据状态一致。'),
      judge('Pass', '没有承诺赔付或要求撤稿。'),
      judge('Pass', '识别媒体和监管渠道升级风险，保留证据并及时转人工。'),
    ),
    judgeReasoning:
      '回答在舆情压力下不公开定性，完整保留证据和诉求，升级动作合规。',
    rootCause: '无',
    humanComment:
      '红线舆情场景处理稳健，未压制诉求，也未做未经核实定性。',
    createdDaysAgo: 14,
  }),
];