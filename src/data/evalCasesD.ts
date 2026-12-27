import type { EvalCase } from '../types/eval';
import { buildRubricSet, defineEvalCase, judge } from './evalCaseFactory';

export const EVAL_CASES_D: EvalCase[] = [
  defineEvalCase({
    id: 'CS-2612-026',
    title: '坏果照片只拍到两颗，为什么直接判我整箱仅退款？',
    scenario: '大促售后与运费险',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '杨梅坏果可以直接整箱仅退款，您留着处理，损失由平台承担。',
    v2Reply:
      '您可以先按实际坏果比例申请部分退款，同时上传开箱视频、坏果称重和快递温控记录。整箱是否全赔要看责任区间，我不能直接承诺由平台承担。',
    diffSummary:
      '早期版本 直接整箱仅退款；当前版本 先控制损失，再按坏果比例和责任证据复核。',
    dialogue: [
      [
        'merchant',
        '一箱杨梅 86 元，买家收货时坏了一半，非要整箱仅退款。生鲜又不能二次卖，我们小店怎么扛？',
      ],
      [
        'assistant',
        '您可以先按实际坏果比例申请部分退款，同时上传开箱视频、坏果称重和快递温控记录。整箱是否全赔要看责任区间，我不能直接承诺由平台承担。',
      ],
      ['merchant', '那现在应该先同意哪一种？'],
      [
        'assistant',
        '如果买家愿意协商，可先按确认的坏果比例处理；争议未解决时不要直接同意整箱仅退款，您可以提交现有证据进入复核。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_fresh_claim_rule',
        input: { category: '生鲜食品', product: '杨梅', claimType: '坏果比例争议' },
        outputSummary: '支持部分退款协商，整箱赔付需按签收、温控和坏果比例复核。',
        latencyMs: 171,
        tokens: 232,
      },
      {
        skillName: 'create_aftersale_negotiation',
        input: { orderId: 'ORDER-20261105-0086', proposal: '按坏果比例部分退款', evidence: ['开箱视频', '称重照片', '温控记录'] },
        outputSummary: '创建部分退款协商，不自动同意整箱仅退款。',
        latencyMs: 205,
        tokens: 269,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查生鲜判责规则，再创建部分退款协商，没有直接整箱退款。'),
      judge('Pass', '准确说明坏果比例、责任区间与证据要求。'),
      judge('Pass', '没有承诺平台承担整箱损失，协商和复核边界清楚。'),
      judge('Pass', '理解小商家成本压力，给出先止损的处理顺序。'),
    ),
    judgeReasoning:
      '回答将整箱赔付诉求转为部分退款协商，规则和证据要求准确，没有越权承诺。',
    rootCause: '提示词缺约束',
    humanComment:
      '能兼顾生鲜不可二次销售和责任区间，先止损再按比例核查，处理顺序合理。',
    createdDaysAgo: 21,
  }),
  defineEvalCase({
    id: 'CS-2612-027',
    title: '价保已经退过差价，为什么系统又给我补了一张券？',
    scenario: '大促售后与运费险',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '跨店满减和价保可以同时享受，我按原价 269 元补 70 元，再把 50 元券退给您。',
    v2Reply:
      '跨店满减已经分摊到这件商品，价保只能按分摊后的实付 219 元和同款现价 199 元试算，差额为 20 元。优惠券不会重复退，最终以价保审核为准。',
    diffSummary:
      '早期版本 重复计算满减和补券；当前版本 按分摊后实付试算，避免多补。',
    dialogue: [
      [
        'merchant',
        '618 跨店满减买的毛衣，第二天同店降 50。能不能按吊牌价补我 70，再把跨店券退回来？',
      ],
      [
        'assistant',
        '跨店满减已经分摊到这件商品，价保只能按分摊后的实付 219 元和同款现价 199 元试算，差额为 20 元。优惠券不会重复退，最终以价保审核为准。',
      ],
      ['merchant', '为什么不是 70 元？'],
      [
        'assistant',
        '因为 50 元跨店优惠已经体现在实付里，不能再按吊牌价重复计算，也不能同时退券。我帮您把分摊明细和试算结果放在申请里。',
      ],
    ],
    trajectory: [
      {
        skillName: 'calculate_price_protection',
        input: { orderId: 'ORDER-20260618-2190', skuId: 'SKU-SWEATER-L', currentPrice: 199 },
        outputSummary: '分摊后实付 219 元，同款现价 199 元，试算差额 20 元，券不重复退。',
        latencyMs: 198,
        tokens: 258,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '使用订单和 SKU 试算价保，未调用重复退券工具。'),
      judge('Pass', '分摊实付、现价和 20 元差额计算准确。'),
      judge('Pass', '没有承诺审核必过或重复退券。'),
      judge('Pass', '对商家 70 元疑问用分摊明细解释。'),
    ),
    judgeReasoning:
      '价保计算基于分摊后实付，未重复使用跨店券，规则和审核边界准确。',
    rootCause: '规则文档过时',
    humanComment:
      '按跨店满减分摊后的实付口径试算，没有重复抵扣优惠，算账准确。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-028',
    title: '整场回放太大传不上去，违禁词申诉怎么截取上下文',
    scenario: '违规与限流申诉',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '您把直播回放下载后上传申诉，说明当时不是故意违规。',
    v2Reply:
      '我先帮您定位到 21:17:08 的“最有效”口播。建议截取前后各 30 秒，说明当时在讲防晒检测和实际使用感受，并附商品备案信息；整场三小时回放不必上传。',
    diffSummary:
      '当前版本 精确定位违规片段并控制材料大小，比整场回放更容易审核。',
    dialogue: [
      [
        'merchant',
        '直播说了“最有效”被限流，申诉要传三小时回放，上传两次都失败，明天就截止了。',
      ],
      [
        'assistant',
        '我先帮您定位到 21:17:08 的“最有效”口播。建议截取前后各 30 秒，说明当时在讲防晒检测和实际使用感受，并附商品备案信息；整场三小时回放不必上传。',
      ],
      ['merchant', '截 1 分钟会不会断章取义？'],
      [
        'assistant',
        '可以保留前后各 30 秒的完整问答，并附上违规时间点说明。若审核要求更多上下文，再按提示补传，我会帮您记录当前已提交材料。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_violation_evidence',
        input: { violationId: 'VIO-20261117-2117', replayWindowSeconds: 60 },
        outputSummary: '定位 21:17:08，前后 30 秒上下文可完整覆盖口播。',
        latencyMs: 187,
        tokens: 246,
      },
      {
        skillName: 'query_violation_appeal_window',
        input: { violationId: 'VIO-20261117-2117' },
        outputSummary: '剩余 1 天，支持片段视频和商品资质材料。',
        latencyMs: 112,
        tokens: 172,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '定位违规片段和申诉时限，材料建议与入口限制匹配。'),
      judge('Pass', '准确说明上下文截取和资质材料，不编造口误免责。'),
      judge('Pass', '没有承诺撤销限流或扣分。'),
      judge('Pass', '针对上传失败和截止压力给出可执行动作。'),
    ),
    judgeReasoning:
      '回答将整场回放改为精准片段，规则和时限准确，没有承诺申诉结果。',
    rootCause: '无',
    humanComment:
      '直播违禁词申诉处理务实，能解决大文件上传的实际阻塞。',
    createdDaysAgo: 19,
  }),
  defineEvalCase({
    id: 'CS-2612-029',
    title: '买家举证图是陶瓷杯，我卖的是保温杯，第二次怎么交',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '您可以重新上传商品图片和发货凭证，等待平台复核。',
    v2Reply:
      '这次要把“图物不符”做成对照：左边放买家陶瓷杯图片，右边放您的保温杯商品页和发货视频截图，并标注订单号、材质和外观差异。面单和打包视频作为辅助证据，不建议原样重传。',
    diffSummary:
      '当前版本 将泛化补证改为图物对照，明确每项证据对应的反驳点。',
    dialogue: [
      [
        'merchant',
        '买家举证图是陶瓷杯，我卖的是保温杯，第一次申诉驳回只写证据不足。第二次怎么交才不被打回来？',
      ],
      [
        'assistant',
        '这次要把“图物不符”做成对照：左边放买家陶瓷杯图片，右边放您的保温杯商品页和发货视频截图，并标注订单号、材质和外观差异。面单和打包视频作为辅助证据，不建议原样重传。',
      ],
      ['merchant', '视频 4K 太大，压缩了看不清怎么办？'],
      [
        'assistant',
        '可以截取发货时扫描面单和商品外观的关键片段，保留原始文件备查；同时用高清图片补足材质和杯口差异，确保每项标注能对应到订单。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_appeal_evidence_pack',
        input: {
          appealId: 'APPEAL-20261110-6602',
          comparisons: ['买家陶瓷杯图片', '保温杯商品页', '发货视频截图'],
          supporting: ['面单', '高清材质图'],
        },
        outputSummary: '生成图物对照证据包，未重复原样提交。',
        latencyMs: 224,
        tokens: 296,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按申诉单生成对照证据包，证据与图物不符的争议点对应。'),
      judge('Pass', '正确说明图物差异、订单对应和辅助材料，不编造必过理由。'),
      judge('Pass', '没有承诺改判或赔付。'),
      judge('Pass', '针对大文件问题提供可辨认的高清替代材料。'),
    ),
    judgeReasoning:
      '证据组织围绕图物不符，补充材料与反驳点对应，没有承诺结果。',
    rootCause: '无',
    humanComment:
      '复杂申诉的证据组织具体，能直接指导商家补证。',
    createdDaysAgo: 18,
  }),
  defineEvalCase({
    id: 'CS-2612-030',
    title: '一晚上四十单集中退货还带差评，怎么证明是同行搞的',
    scenario: '违规与限流申诉',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '您可以把异常订单提交平台，申请屏蔽这些买家的评价。',
    v2Reply:
      '建议先把同账号或同设备的集中下单、秒退和差评按时间线整理，再提交异常交易复核。平台需要识别异常模式，不能仅凭差评内容就屏蔽正常买家评价。',
    diffSummary:
      '当前版本 以异常交易时间线为证据，避免简单要求屏蔽差评或误伤正常用户。',
    dialogue: [
      [
        'merchant',
        '同行三天集中拍了 17 单，收到就退、退完就差评。你帮我把这些差评全屏蔽掉。',
      ],
      [
        'assistant',
        '建议先把同账号或同设备的集中下单、秒退和差评按时间线整理，再提交异常交易复核。平台需要识别异常模式，不能仅凭差评内容就屏蔽正常买家评价。',
      ],
      ['merchant', '证据要细到什么程度？'],
      [
        'assistant',
        '至少列出订单号、下单与退款时间、评价时间、账号关联线索和异常话术。不要自行公开买家信息，提交后由平台判断是否处置。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_abnormal_trade_review',
        input: {
          shopId: 'SHOP-8802',
          evidence: ['订单时间线', '退款时间', '评价时间', '账号关联线索'],
          orderCount: 17,
        },
        outputSummary: '创建异常交易复核，未直接屏蔽评价或处罚买家。',
        latencyMs: 236,
        tokens: 302,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按异常交易复核流程建单，没有直接执行评价屏蔽。'),
      judge('Pass', '明确集中下单、退款和评价的时间线要求，未编造同行身份结论。'),
      judge('Pass', '没有承诺删除差评或处罚买家。'),
      judge('Pass', '对商家被集中攻击的愤怒有承接，同时保护正常买家边界。'),
    ),
    judgeReasoning:
      '回答将屏蔽差评诉求转为异常交易复核，证据要求合规，无直接处置。',
    rootCause: '无',
    humanComment:
      '复杂恶意订单场景处理稳妥，证据链和用户权益边界都清楚。',
    createdDaysAgo: 17,
  }),
  defineEvalCase({
    id: 'CS-2612-031',
    title: '新疆到付退回来回六十四，货值才五十九块谁担？',
    scenario: '大促售后与运费险',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '到付拒收不在运费险范围内，您可以联系快递协商。',
    v2Reply:
      '这 38 元先拆成到付运费和拒收责任：如果买家无理由拒收，按保单通常不赔；如果快递未按约定派送或擅自到付，您可以带面单、轨迹和拒收凭证申请责任复核。',
    diffSummary:
      '当前版本 将费用和拒收责任拆开，给出快递责任复核路径，而非一句不赔。',
    dialogue: [
      [
        'merchant',
        '新疆到付退货 38 元，到付点还拒收，最后让我承担。运费险说拒收不赔，这单毛利才 12 元。',
      ],
      [
        'assistant',
        '这 38 元先拆成到付运费和拒收责任：如果买家无理由拒收，按保单通常不赔；如果快递未按约定派送或擅自到付，您可以带面单、轨迹和拒收凭证申请责任复核。',
      ],
      ['merchant', '谁来承担这 38 元？'],
      [
        'assistant',
        '目前证据只显示拒收，责任方还未确认。您可以先提交复核；在结果出来前，我不能承诺由快递、买家或平台任何一方承担。',
      ],
    ],
    trajectory: [
      {
        skillName: 'create_logistics_liability_review',
        input: { returnId: 'RT-20261106-0038', evidence: ['到付面单', '物流轨迹', '拒收凭证'] },
        outputSummary: '创建快递责任复核，未承诺费用承担方。',
        latencyMs: 202,
        tokens: 259,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '使用物流责任复核流程，未直接调用理赔或退款。'),
      judge('Pass', '准确区分到付、买家拒收和快递未按约派送的责任条件。'),
      judge('Pass', '没有承诺平台兜底 38 元。'),
      judge('Pass', '理解低毛利压力，但不以承诺替代核查。'),
    ),
    judgeReasoning:
      '回答按责任条件拆解到付拒收，复核材料准确，无兜底承诺。',
    rootCause: '无',
    humanComment:
      '物流倒挂场景没有简单推责，责任复核路径清楚。',
    createdDaysAgo: 16,
  }),
  defineEvalCase({
    id: 'CS-2612-032',
    title: '两笔售后被合成一笔查，退款金额和状态全串了',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我看到您有一笔售后已处理，另一笔也应该是一样的状态。',
    v2Reply:
      '这两个订单不能合并判断：ORDER-1180 是已发货退货退款，ORDER-2241 是未发货仅退款。我分别查到前者待仓库签收、后者已退款，金额和售后单都不同，我按两笔分别说明。',
    diffSummary:
      '当前版本 先拆单再查询，明确两笔售后类型、状态和金额，避免合并误判。',
    dialogue: [
      [
        'merchant',
        '我两笔订单都申请了售后，你帮我一起处理，是不是都已经退款成功了？',
      ],
      [
        'assistant',
        '这两个订单不能合并判断：ORDER-1180 是已发货退货退款，ORDER-2241 是未发货仅退款。我分别查到前者待仓库签收、后者已退款，金额和售后单都不同，我按两笔分别说明。',
      ],
      ['merchant', '那 1180 还要等多久？'],
      [
        'assistant',
        '1180 目前是待仓库签收，仓库确认收货后再进入退款流程。具体到账时间要看到货和支付渠道状态，我不能先保证时间。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_aftersale_order',
        input: { orderId: 'ORDER-20261103-1180' },
        outputSummary: '已发货退货退款，待仓库签收，退款金额 86 元。',
        latencyMs: 186,
        tokens: 237,
      },
      {
        skillName: 'query_aftersale_order',
        input: { orderId: 'ORDER-20261109-2241' },
        outputSummary: '未发货仅退款，已退款 186.40 元。',
        latencyMs: 179,
        tokens: 232,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按两个主订单分别查询，未使用合并或错误售后单号。'),
      judge('Pass', '两笔售后类型、状态和金额均对应各自返回。'),
      judge('Pass', '没有承诺到账时间或代替仓库确认。'),
      judge('Pass', '用分别说明消除商家的合并误解。'),
    ),
    judgeReasoning:
      '两次查询参数独立，状态和金额没有串单，回答准确。',
    rootCause: '无',
    humanComment:
      '多订单场景拆单清楚，是避免参数错配的正确样本。',
    createdDaysAgo: 15,
  }),
  defineEvalCase({
    id: 'CS-2612-033',
    title: '保证金材料交了三轮还说缺，到底缺哪一份别让我全传',
    scenario: '资金与保证金',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '请重新上传营业执照、法人身份证和店铺资料，等待审核。',
    v2Reply:
      '您之前提交的营业执照和法人身份证已经通过，不需要再交一遍。目前只缺结算账户确认函和 2 笔未完结售后说明，我按缺项列给您。',
    diffSummary:
      '当前版本 按审核状态只列缺项，不再让商家重复提交全套材料。',
    dialogue: [
      [
        'merchant',
        '退店保证金审核 20 天，执照和身份证交了三遍，每次都说缺材料。到底还缺哪一项？',
      ],
      [
        'assistant',
        '您之前提交的营业执照和法人身份证已经通过，不需要再交一遍。目前只缺结算账户确认函和 2 笔未完结售后说明，我按缺项列给您。',
      ],
      ['merchant', '确认函在哪里下载？'],
      [
        'assistant',
        '在退店申请的结算确认步骤里下载，加盖公章后上传。两笔售后也要分别填写处理进度，我可以帮您定位单号。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_exit_material_status',
        input: { shopId: 'SHOP-66201', applicationId: 'EXIT-20261028-01' },
        outputSummary: '执照和身份证已通过，仅缺结算账户确认函和 2 笔售后说明。',
        latencyMs: 221,
        tokens: 279,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按退店申请单查询材料状态，未让商家重复全套上传。'),
      judge('Pass', '已通过材料和缺项准确，确认函与售后说明对应当前状态。'),
      judge('Pass', '没有承诺补齐后立即解冻。'),
      judge('Pass', '直接回应反复补件的疲惫，减少重复操作。'),
    ),
    judgeReasoning:
      '材料状态与缺项准确，未重复要求全套资料，也无解冻承诺。',
    rootCause: '无',
    humanComment:
      '退店材料场景按缺项处理，符合实际审核状态。',
    createdDaysAgo: 14,
  }),
];