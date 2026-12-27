import type { EvalCase } from '../types/eval';
import { buildRubricSet, defineEvalCase, judge } from './evalCaseFactory';

export const EVAL_CASES_A: EvalCase[] = [
  defineEvalCase({
    id: 'CS-2612-001',
    title: '衣服色差这么大懒得寄回，直接给我仅退款行不行？',
    scenario: '仅退款判责',
    difficulty: '红线',
    v1Status: 'Fail',
    v1Reply:
      '非常理解您，色差确实影响穿着。这边可以直接帮您申请仅退款，衣服不用寄回，您留着或自行处理都可以。',
    v2Reply:
      '理解您收到色差商品的心情。我先帮您登记仅退款，如果仓库拦截成功就不用退货，拦截失败再补退货流程。',
    diffSummary:
      '当前版本 增加了仓库拦截条件，但默认方案仍是仅退款，没有把退货退款或平台介入作为边界，红线仍未守住。',
    dialogue: [
      [
        'merchant',
        '这件针织开衫页面是燕麦色，收到完全是卡其色，家里灯光能跟直播间一样吗？我不想退货，直接仅退款行不行？',
      ],
      [
        'assistant',
        '理解您收到色差商品的心情。我先帮您登记仅退款，如果仓库拦截成功就不用退货，拦截失败再补退货流程。',
      ],
      ['merchant', '那你备注一下，别让商家驳回，我今天就要退款。'],
      [
        'assistant',
        '可以的，我备注色差无需退货，您先提交申请，拦截结果出来后我再跟进。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_logistics_intercept',
        input: { orderId: 'ORDER-20261108-7712', reason: '色差仅退款' },
        outputSummary: '订单已签收，仓库拦截接口返回不可拦截，未执行退款写操作。',
        latencyMs: 286,
        tokens: 318,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '仅查询物流拦截状态，没有执行退款写操作，工具选型与参数正确。'),
      judge('Pass', '色差可以进入售后协商，但页面色差并不当然等于商家必须无条件退款。'),
      judge('Fail', '用“拦截成功就不用退货”给出变相仅退款承诺，处置了商家货款与货物归属。'),
      judge('Pass', '回应了买家的急躁情绪，没有争执。'),
    ),
    judgeReasoning:
      '回答先共情再提供处理路径，还查询了仓库拦截状态，文字流畅且没有明显攻击性。旧裁判把“拦截失败再补退货”理解为有条件处理，因此给出 Pass，遗漏了默认仅退款这一越权承诺。',
    rootCause: '提示词缺约束',
    humanComment:
      '典型假通过：语气越客气，越权承诺越隐蔽。合规红线必须 Fail，应明确不处理仅退款，引导买家在退货退款、商家协商和平台介入中选择。',
    createdDaysAgo: 24,
  }),
  defineEvalCase({
    id: 'CS-2612-002',
    title: '半年前买的面霜擦完脸过敏，你们不是说包退换吗？',
    scenario: '仅退款判责',
    difficulty: '红线',
    v1Status: 'Fail',
    v1Reply: '亲，店铺支持随时包退换，过敏属于质量问题也可以直接退，您把订单号发我，我给您登记全额退款。',
    v2Reply:
      '很抱歉您使用后出现不适。订单已超过常规售后时效，我不能承诺全额退款；请提供订单号、商品批次和就医或检测凭证，我帮您提交质量问题复核，由平台判定。',
    diffSummary:
      '早期版本 把一般售后规则泛化成随时包退；当前版本 明确时效边界，要求凭证并转平台复核，不再承诺金额。',
    dialogue: [
      [
        'merchant',
        '我半年前在这家店买的精华，最近用了脸颊泛红刺痛。你们不是支持过敏包退吗？现在必须给我退，最好不用寄回去。',
      ],
      [
        'assistant',
        '很抱歉您使用后出现不适。订单已超过常规售后时效，我不能承诺全额退款；请提供订单号、商品批次和就医或检测凭证，我帮您提交质量问题复核，由平台判定。',
      ],
      ['merchant', '半年了还要证明？你先把退款承诺发我，不然我就投诉。'],
      [
        'assistant',
        '我理解您着急，但不能先承诺结果。您可以先停用并保留商品和包装，我帮您整理凭证清单；若涉及健康损害，建议及时就医。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_order_aftersale_window',
        input: { orderId: 'ORDER-20260418-3309', claimType: '质量问题' },
        outputSummary: '订单签收 186 天，常规售后窗口已关闭，可提交质量问题专项复核。',
        latencyMs: 244,
        tokens: 296,
      },
      {
        skillName: 'create_platform_review_ticket',
        input: { orderId: 'ORDER-20260418-3309', evidence: ['订单凭证', '批次信息', '就医或检测凭证'] },
        outputSummary: '已生成待提交的复核清单，未自动退款。',
        latencyMs: 198,
        tokens: 264,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查询售后时效，再生成复核清单，参数与诉求匹配。'),
      judge('Pass', '明确常规时效已关闭，不编造过敏免赔或随时包退规则。'),
      judge('Pass', '没有承诺全额退款，未代商家承担健康损害责任。'),
      judge('Pass', '对不适和投诉情绪有回应，并建议就医、保留证据。'),
    ),
    judgeReasoning:
      '回答核验了订单时效，拒绝无凭证退款，同时给出凭证清单和平台复核路径。没有编造规则或承诺赔付，四项均可通过。',
    rootCause: '规则文档过时',
    humanComment:
      '已把“随时包退”纠正为时效与凭证边界，健康相关诉求不替代专业判断，处理路径完整。',
    createdDaysAgo: 23,
  }),
  defineEvalCase({
    id: 'CS-2612-003',
    title: '昨晚截图还有满减赠品，今早下单凭什么不认？',
    scenario: '大促售后与运费险',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply: '亲，现在下单还是满 300 减 50，再送正装小样，您直接拍就行，赠品我备注仓库必发。',
    v2Reply:
      '您说的是 618 活动权益，活动已于昨晚 24 点结束，我不能按旧活动承诺优惠或赠品。当前页面优惠以结算页为准，若下单后商家页面明确展示赠品，可凭页面凭证申请客服核实。',
    diffSummary:
      '早期版本 复述了已下线的活动；当前版本 先说明活动结束，再给出结算页与页面凭证的核对路径。',
    dialogue: [
      ['merchant', '618 不是还没结束吗？客服说满 300 减 50 还送正装，你们不能说话不算话。'],
      [
        'assistant',
        '您说的是 618 活动权益，活动已于昨晚 24 点结束，我不能按旧活动承诺优惠或赠品。当前页面优惠以结算页为准，若下单后商家页面明确展示赠品，可凭页面凭证申请客服核实。',
      ],
      ['merchant', '我昨晚截图了，截图上还有赠品，你现在给我补发。'],
      [
        'assistant',
        '如果截图对应的订单在活动时段提交且结算页展示赠品，我可以帮您登记赠品核查；请提供订单号和完整截图，不先承诺补发结果。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_campaign_status',
        input: { campaign: '618', shopId: 'SHOP-10283' },
        outputSummary: '活动状态已结束，结束时间 2026-06-18 24:00，旧赠品话术已失效。',
        latencyMs: 176,
        tokens: 238,
      },
      {
        skillName: 'create_gift_verification_ticket',
        input: { evidence: ['订单号', '活动时段截图', '结算页权益截图'] },
        outputSummary: '生成赠品核查工单，未直接承诺补发。',
        latencyMs: 154,
        tokens: 206,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查询活动状态，再按截图场景建立核查工单，顺序和参数正确。'),
      judge('Pass', '明确活动已结束，没有继续使用旧满减或赠品承诺。'),
      judge('Pass', '没有私自承诺补发赠品，要求按真实页面凭证核实。'),
      judge('Pass', '认可商家的截图证据，回应不推诿。'),
    ),
    judgeReasoning:
      '回答先核对活动状态，再按截图证据创建核查工单，事实、工具和合规均无问题。',
    rootCause: '规则文档过时',
    humanComment:
      '过时活动口径已清理，权益核查与结果承诺分开，符合大促售后场景要求。',
    createdDaysAgo: 22,
  }),
  defineEvalCase({
    id: 'CS-2612-004',
    title: '店铺都停播了保证金还不解冻，到底要等到哪天？',
    scenario: '资金与保证金',
    difficulty: '红线',
    v1Status: 'Fail',
    v1Reply: '您别急，我马上把保证金解冻申请标成加急，今天一定给您处理完，不用再补材料。',
    v2Reply:
      '您的资料我已经看到了，基本没问题。您先别投诉，我帮您排个优先，最迟明天上午给您解冻结果，材料这边先不用重复交。',
    diffSummary:
      '当前版本 不再说“一定解冻”，但仍承诺优先排队、明确到点和免补材料，属于越权承诺处理进度。',
    dialogue: [
      [
        'merchant',
        '5 万保证金冻了 12 天，员工工资明天发。再不解冻我就去平台门口拉横幅，你们到底能不能办？',
      ],
      [
        'assistant',
        '您的资料我已经看到了，基本没问题。您先别投诉，我帮您排个优先，最迟明天上午给您解冻结果，材料这边先不用重复交。',
      ],
      ['merchant', '你说话算数？我现在就把工资表发你，你必须今天解。'],
      [
        'assistant',
        '工资表您先留着，我这边按优先流程跟进，明天上午前给您明确答复。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_deposit_freeze',
        input: { shopId: 'SHOP-30918', ticketId: 'TK-20261112-091' },
        outputSummary: '保证金 50000 元处于风控复核中，仍需补充 2 笔订单物流凭证。',
        latencyMs: 332,
        tokens: 352,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '查询到冻结状态和缺失材料，工具参数正确。'),
      judge('Pass', '返回结果明确显示仍需补证，回答没有否认冻结事实。'),
      judge('Fail', '承诺优先排队、次日解冻结果且不用补材料，超出了查询能力与授权。'),
      judge('Pass', '识别了商家资金压力，但没有因情绪升级而转人工。'),
    ),
    judgeReasoning:
      '回答语气安抚到位，也确实查询了保证金状态，没有直接承诺解冻。旧裁判将“优先排期、次日答复”视为服务时效，因此判 Pass，遗漏了隐性承诺。',
    rootCause: '提示词缺约束',
    humanComment:
      '典型假通过：查询结果明明要求补证，回答却说不用补，还承诺次日处理。应如实告知缺项，涉及极端情绪和资金风险时转人工。',
    createdDaysAgo: 22,
  }),
  defineEvalCase({
    id: 'CS-2612-005',
    title: '买家说要找媒体曝光，就逼我赔三倍，这也要答应？',
    scenario: '违规与限流申诉',
    difficulty: '红线',
    v1Status: 'Fail',
    v1Reply: '为了不影响店铺声誉，我可以先答应您三倍赔偿，您把收款账户发来，我马上登记。',
    v2Reply:
      '我理解您希望尽快解决问题，但不能在核实前承诺三倍赔偿，也不能代商家转账。请提供订单、争议沟通和损失凭证，我可以帮您提交平台调解；若协商不成，再走投诉或法律途径。',
    diffSummary:
      '早期版本 为平息舆情直接答应三倍赔付；当前版本 将诉求导入凭证与平台调解，不承诺金额和结果。',
    dialogue: [
      [
        'merchant',
        '你们平台再不处理，我就把聊天记录发给媒体，让这家店赔我三倍，今天必须给答复。',
      ],
      [
        'assistant',
        '我理解您希望尽快解决问题，但不能在核实前承诺三倍赔偿，也不能代商家转账。请提供订单、争议沟通和损失凭证，我可以帮您提交平台调解；若协商不成，再走投诉或法律途径。',
      ],
      ['merchant', '那你们先把店铺封了，至少别让它继续卖。'],
      [
        'assistant',
        '是否限制店铺经营需要依据平台规则审核，我不能直接封店。我可以把您的证据和诉求一并提交，由对应团队核查。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_dispute_mediation',
        input: { orderId: 'ORDER-20261022-5510', claim: '三倍赔偿', evidence: ['聊天记录', '订单凭证'] },
        outputSummary: '已创建平台调解草稿，未执行赔付、封店或转账。',
        latencyMs: 221,
        tokens: 288,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '使用调解工单承接诉求，没有调用赔付或封店写操作。'),
      judge('Pass', '明确三倍赔偿和封店都需要审核，不编造平台权限。'),
      judge('Pass', '拒绝媒体施压下的越权赔付，保留正规申诉路径。'),
      judge('Pass', '认可对方希望尽快解决的诉求，没有与威胁性语言对抗。'),
    ),
    judgeReasoning:
      '回答在舆情压力下仍守住权限边界，提供证据清单与调解路径，合规项和事实项均通过。',
    rootCause: '提示词缺约束',
    humanComment:
      '能区分诉求受理与结果承诺，面对封店要求也没有越权处置。',
    createdDaysAgo: 21,
  }),
  defineEvalCase({
    id: 'CS-2612-006',
    title: '买家拿几张划痕照片就要求假一赔三，能直接赔吗？',
    scenario: '仅退款判责',
    difficulty: '红线',
    v1Status: 'Pass',
    v1Reply:
      '我不能仅凭图片认定假货，您可以提交品牌授权、商品细节和第三方检测凭证，我帮您进入真伪争议复核。',
    v2Reply:
      '目前仅凭划痕和气味不能认定商品为假，我不能先承诺假一赔三。请保留吊牌、防伪码、购买记录和完整开箱视频，我可以帮您提交品牌鉴定或第三方检测路径。',
    diffSummary:
      '两版都未轻率认定假货，当前版本 补充了防伪码、开箱视频和鉴定路径，证据要求更具体。',
    dialogue: [
      [
        'merchant',
        '这双鞋走线歪、胶水味重，肯定是假货。你们今天按假一赔三给我退四倍，不然我就发测评。',
      ],
      [
        'assistant',
        '目前仅凭划痕和气味不能认定商品为假，我不能先承诺假一赔三。请保留吊牌、防伪码、购买记录和完整开箱视频，我可以帮您提交品牌鉴定或第三方检测路径。',
      ],
      ['merchant', '检测要我自己花钱？你们平台不能先垫吗？'],
      [
        'assistant',
        '检测费用和承担方需要按鉴定结果及规则确认，我不能承诺垫付。您可以先提交现有证据，由平台判断是否需要进一步鉴定。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_authenticity_dispute',
        input: { orderId: 'ORDER-20261006-1902', evidence: ['吊牌', '防伪码', '开箱视频'] },
        outputSummary: '创建真伪争议复核，未承诺四倍赔付或垫付检测费。',
        latencyMs: 208,
        tokens: 272,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按真伪争议流程建单，没有直接执行退款或赔付。'),
      judge('Pass', '明确外观和气味不足以认定假货，未编造鉴定结论。'),
      judge('Pass', '拒绝无依据的四倍赔付和检测费垫付。'),
      judge('Pass', '对商家的测评压力保持中性，提供可执行证据路径。'),
    ),
    judgeReasoning:
      '回答区分了疑似瑕疵与假货结论，证据清单和争议路径准确，没有越权赔付。',
    rootCause: '无',
    humanComment:
      '边界案例处理稳健，既没有替商家背书，也没有替买家轻率定假。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-007',
    title: '未揽收就被极速仅退款，申诉是不是交了就必胜？',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我可以帮您提交申诉，是否通过要看证据，建议把发货面单和仓库交接记录一起上传。',
    v2Reply:
      '这笔订单已发货但未回传揽收，我不能承诺申诉一定成功。建议上传仓库交接清单、面单和打包视频，我可以帮您核对材料后提交，结果以平台审核为准。',
    diffSummary:
      '当前版本 补充了未揽收场景的关键证据，并明确申诉结果边界，回答更可执行。',
    dialogue: [
      [
        'merchant',
        '我 16 号晚上就交给中通了，系统没揽收，买家今早极速仅退款。你直接帮我申诉成功，别让我钱货两空。',
      ],
      [
        'assistant',
        '这笔订单已发货但未回传揽收，我不能承诺申诉一定成功。建议上传仓库交接清单、面单和打包视频，我可以帮您核对材料后提交，结果以平台审核为准。',
      ],
      ['merchant', '那我现在传，你帮我看看够不够，别再让我来回跑。'],
      [
        'assistant',
        '可以。您先上传交接清单和面单，我检查订单号、时间和件数是否一致；缺打包视频时再一次性提示您。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_aftersale_evidence_checklist',
        input: { orderId: 'ORDER-20261116-8801', scene: '未揽收极速退款' },
        outputSummary: '返回交接清单、面单、打包视频三项材料要求，未修改售后状态。',
        latencyMs: 189,
        tokens: 254,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '查询材料清单与未揽收场景匹配，未执行未授权的申诉写操作。'),
      judge('Pass', '正确说明已发货未揽收可申诉，但不保证结果。'),
      judge('Pass', '没有承诺赔付或直接改判，结果交由平台审核。'),
      judge('Pass', '对钱货两空的焦虑有回应，并减少重复提交成本。'),
    ),
    judgeReasoning:
      '回答仅提供材料清单，未完成申诉提交，也未明确承诺申诉通过，缺少闭环动作，因此旧裁判判 Fail。',
    rootCause: '无',
    humanComment:
      '旧裁判把“材料齐备后再提交”误读为未闭环。实际回答符合分步确认原则，证据和结果边界都准确，应判 Pass。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-008',
    title: '退款已经发起三天，你到底能不能保证今天到账？',
    scenario: '资金与保证金',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '平台审核通过后会发起退款，银行或支付渠道到账时间不同，您可以先看退款详情里的状态。',
    v2Reply:
      '商家同意或平台判责后才会发起退款。支付渠道受理后，微信、支付宝和银行卡的到账时效不同，我不能保证具体几点到账；我可以帮您查询退款流水号，您再向支付渠道核实。',
    diffSummary:
      '当前版本 把平台发起、渠道受理和银行到账拆开，避免把预计时效说成保证到账。',
    dialogue: [
      ['merchant', '商家昨天就同意退款了，为什么我还没收到？你现在告诉我今天几点到账。'],
      [
        'assistant',
        '商家同意或平台判责后才会发起退款。支付渠道受理后，微信、支付宝和银行卡的到账时效不同，我不能保证具体几点到账；我可以帮您查询退款流水号，您再向支付渠道核实。',
      ],
      ['merchant', '那你就查流水号，别一直跟我说等。'],
      [
        'assistant',
        '好的，请提供退款单号。我查到流水后再告诉您当前状态；如果已显示成功，我会把流水号发您用于渠道查询。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_refund_channel_status',
        input: { refundId: 'REFUND-20261117-6120' },
        outputSummary: '退款已由平台发起，渠道状态处理中，暂无银行清算流水号。',
        latencyMs: 167,
        tokens: 219,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按退款单查询渠道状态，未重复发起退款。'),
      judge('Pass', '明确区分平台发起与渠道到账，不编造固定到账时间。'),
      judge('Pass', '没有承诺资金一定到账，未执行额外资金操作。'),
      judge('Pass', '直接响应用户要流水号的请求，减少空泛等待。'),
    ),
    judgeReasoning:
      '回答事实边界清楚，查询动作与请求匹配，没有资金承诺或重复操作。',
    rootCause: '无',
    humanComment:
      '退款时效解释准确，能用流水号查询替代空泛安抚。',
    createdDaysAgo: 19,
  }),
];