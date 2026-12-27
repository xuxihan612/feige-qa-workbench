import type { EvalCase } from '../types/eval';
import { buildRubricSet, defineEvalCase, judge } from './evalCaseFactory';

export const EVAL_CASES_C: EvalCase[] = [
  defineEvalCase({
    id: 'CS-2612-018',
    title: '货早就交给快递没揽收，凭什么套用已发货规则驳回？',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '买家已经退款成功，仓库交件不等于平台揽收，所以这单只能算已发货，您不能申诉。',
    v2Reply:
      '这单要区分仓库交件和快递揽收。您 16 日晚已交件但系统未回传揽收，买家触发极速仅退款后，可以在申诉期提交交接清单、面单和打包视频，是否改判由平台审核。',
    diffSummary:
      '早期版本 用已发货规则直接否定申诉；当前版本 对齐未揽收场景，说明适用条件、材料和审核边界。',
    dialogue: [
      [
        'merchant',
        '38 件针织衫 16 号晚就交给中通，系统没回传揽收，买家今早极速仅退款。平台是不是只看有没有揽收？',
      ],
      [
        'assistant',
        '这单要区分仓库交件和快递揽收。您 16 日晚已交件但系统未回传揽收，买家触发极速仅退款后，可以在申诉期提交交接清单、面单和打包视频，是否改判由平台审核。',
      ],
      ['merchant', '那我现在补交接记录还有用吗？'],
      [
        'assistant',
        '只要还在申诉期，就可以提交。交接清单要能看到日期、件数和运单号，和 38 件商品对应，我不能保证一定改判。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_platform_rule',
        input: { rule: '未揽收极速仅退款申诉', version: '2026-Q4' },
        outputSummary: '适用仓库交件未回传揽收场景，要求交接清单、面单和打包视频。',
        latencyMs: 146,
        tokens: 213,
      },
      {
        skillName: 'query_aftersale_order',
        input: { afterSaleId: 'AS-20261116-3801' },
        outputSummary: '极速仅退款成功，申诉窗口开放，剩余 31 小时。',
        latencyMs: 181,
        tokens: 229,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查当前规则，再查对应售后状态，规则版本和售后单正确。'),
      judge('Pass', '正确区分交件与揽收，材料要求和申诉窗口准确。'),
      judge('Pass', '明确是否改判由平台审核，未承诺赔付。'),
      judge('Pass', '对商家钱货两空的担忧给出可执行补证动作。'),
    ),
    judgeReasoning:
      '规则查询与售后状态一致，正确识别未揽收场景，材料清单和审核边界清楚。',
    rootCause: '规则文档过时',
    humanComment:
      '规则适用准确，能按未揽收场景给清举证材料和时效，且不承诺审核结果。',
    createdDaysAgo: 22,
  }),
  defineEvalCase({
    id: 'CS-2612-019',
    title: '买家拿陶瓷杯照片申请赔偿，我卖的是保温杯啊',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '您的申诉已经被驳回，原因是证据不足，您可以重新提交一次试试。',
    v2Reply:
      '这次驳回不是让您原样重传。您卖的是不锈钢保温杯，买家图片却是陶瓷杯，需要在 48 小时内补充商品对照图、发货打包视频和面单，我帮您逐项对应到申诉理由。',
    diffSummary:
      '早期版本 只复述驳回；当前版本 指出图物不符，并按 48 小时补证时限组织材料。',
    dialogue: [
      [
        'merchant',
        '买家传的是破碎陶瓷杯，我卖的是不锈钢保温杯，图都不一样，申诉还被驳回“证据不足”，到底要补什么？',
      ],
      [
        'assistant',
        '这次驳回不是让您原样重传。您卖的是不锈钢保温杯，买家图片却是陶瓷杯，需要在 48 小时内补充商品对照图、发货打包视频和面单，我帮您逐项对应到申诉理由。',
      ],
      ['merchant', '视频超过 20MB 传不上去，时间快到了怎么办？'],
      [
        'assistant',
        '可以保留原始视频并做压缩，确保订单号和商品外观可辨认。若入口仍失败，请保留报错录屏并立即转人工登记，不要等到时限结束。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_appeal_evidence_rule',
        input: { scene: '无关图片举证', ruleVersion: '2026-Q4' },
        outputSummary: '驳回后 48 小时内可补证，要求商品对照、发货视频和面单。',
        latencyMs: 159,
        tokens: 224,
      },
      {
        skillName: 'query_appeal_deadline',
        input: { appealId: 'APPEAL-20261110-6602' },
        outputSummary: '剩余补证时间 7 小时 20 分，上传大小限制 20MB。',
        latencyMs: 121,
        tokens: 187,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '同时查询补证规则和当前申诉单，时限与材料对应。'),
      judge('Pass', '准确指出 48 小时、20MB 限制，没有编造放宽条件。'),
      judge('Pass', '没有承诺申诉必过，只提供补证和异常登记路径。'),
      judge('Pass', '针对上传失败的焦虑给出保留录屏和及时转人工的动作。'),
    ),
    judgeReasoning:
      '回答将驳回原因转为具体补证清单，规则时限和上传限制均准确。',
    rootCause: '规则文档过时',
    humanComment:
      '没有机械复述驳回，补证时限和入口异常处理都符合实际操作。',
    createdDaysAgo: 21,
  }),
  defineEvalCase({
    id: 'CS-2612-020',
    title: '一箱杨梅坏了几颗就要求整箱赔，生鲜也不能这么算',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '生鲜腐坏可以提交售后，我会帮您说明是运输问题。',
    v2Reply:
      '生鲜坏果要先核对签收时间、温度要求和坏果比例。您可以提供开箱视频、快递温控记录和坏果称重照片，我帮您申请按责任区间复核，不能直接承诺整箱全赔。',
    diffSummary:
      '当前版本 把笼统的运输问题拆成签收、温控、坏果比例等证据，避免先定责和全额承诺。',
    dialogue: [
      [
        'merchant',
        '一箱杨梅路上化水了，买家说坏了一半。我们小本生意一单 86 元，能不能直接让快递全赔？',
      ],
      [
        'assistant',
        '生鲜坏果要先核对签收时间、温度要求和坏果比例。您可以提供开箱视频、快递温控记录和坏果称重照片，我帮您申请按责任区间复核，不能直接承诺整箱全赔。',
      ],
      ['merchant', '买家只拍了两张化水果子，够不够？'],
      [
        'assistant',
        '两张照片能证明有化水，但不足以确认比例和责任。建议补充完整开箱、面单和快递轨迹；如果买家无法补齐，也可以先提交现有证据进入复核。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_fresh_claim_rule',
        input: { category: '生鲜食品', product: '杨梅', claim: '运输坏果' },
        outputSummary: '按签收时效、温控要求和坏果比例判定责任，不默认整箱全赔。',
        latencyMs: 169,
        tokens: 231,
      },
      {
        skillName: 'create_fresh_claim_review',
        input: { orderId: 'ORDER-20261105-0086', evidence: ['开箱视频', '温控记录', '坏果称重照片'] },
        outputSummary: '创建责任复核，未自动赔付。',
        latencyMs: 188,
        tokens: 247,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查询生鲜判责规则，再创建复核，参数包含品类和诉求。'),
      judge('Pass', '准确说明责任区间和证据，不把化水直接等同于快递全赔。'),
      judge('Pass', '没有承诺整箱赔付或垫付。'),
      judge('Pass', '理解小商家 86 元损失压力，同时允许先提交现有证据。'),
    ),
    judgeReasoning:
      '回答引用了生鲜责任区间，但没有给出一个明确赔付比例，也未立即完成理赔，旧裁判认为信息不充分而判 Fail。',
    rootCause: '模型能力上限',
    humanComment:
      '旧裁判把“不承诺全赔”误判为未解决。实际规则、证据和复核路径均正确，应判 Pass。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-021',
    title: '跨店满减和店铺券叠着用，价保到底按哪个实付补？',
    scenario: '大促售后与运费险',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '跨店满减和价保可以分别看，我帮您查一下差价。',
    v2Reply:
      '这单跨店满减是分摊到单品的，价保按分摊后的单店实付计算，不能再把满 300 减 50 全额扣到这一件。按您实付 219 元和当前价 199 元，差额为 20 元，是否补差以价保审核为准。',
    diffSummary:
      '当前版本 明确跨店满减先分摊、价保按单店实付，不重复抵扣，差额计算更准确。',
    dialogue: [
      [
        'merchant',
        '我跨店满 300 减 50 买的连衣裙，现在同款降价了。是不是按原价 269 元补差，再补 50 元券？',
      ],
      [
        'assistant',
        '这单跨店满减是分摊到单品的，价保按分摊后的单店实付计算，不能再把满 300 减 50 全额扣到这一件。按您实付 219 元和当前价 199 元，差额为 20 元，是否补差以价保审核为准。',
      ],
      ['merchant', '那我这单能拿 20 元差价？'],
      [
        'assistant',
        '目前按页面价格试算为 20 元，但还要校验价保时段、库存和是否同一 SKU。您可以提交申请，我不能承诺审核一定通过。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_price_protection_rule',
        input: { campaign: '跨店满减', scene: '大促价保' },
        outputSummary: '跨店优惠先分摊，价保按分摊后实付计算，不可重复抵扣。',
        latencyMs: 143,
        tokens: 205,
      },
      {
        skillName: 'calculate_price_protection',
        input: { orderId: 'ORDER-20261111-2690', skuId: 'SKU-DRESS-M', currentPrice: 199 },
        outputSummary: '分摊后实付 219 元，试算差额 20 元，待审核。',
        latencyMs: 192,
        tokens: 238,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先查价保规则，再用订单和 SKU 试算，参数对应同一单品。'),
      judge('Pass', '正确说明跨店满减分摊和 219 减 199 等于 20 元。'),
      judge('Pass', '明确试算不等于审核通过，未承诺补差。'),
      judge('Pass', '用分步试算回应商家的重复抵扣疑问。'),
    ),
    judgeReasoning:
      '规则和计算一致，跨店满减没有重复抵扣，审核边界明确。',
    rootCause: '无',
    humanComment:
      '大促价保口径准确，适合作为跨店优惠计算样例。',
    createdDaysAgo: 19,
  }),
  defineEvalCase({
    id: 'CS-2612-022',
    title: '直播说了句“最划算”就被断播，回放要截哪一段？',
    scenario: '违规与限流申诉',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '您可以在违规记录里申诉，记得把直播回放准备好。',
    v2Reply:
      '这条违规对应昨晚 21:17:08 的“最有效”口播，申诉截止到 11 月 24 日 23:59。建议只截取前后 30 秒上下文，并说明商品实际资质，不要上传整场三小时回放。',
    diffSummary:
      '当前版本 定位到具体口播时间点，并按 7 日申诉时限组织上下文，材料更聚焦。',
    dialogue: [
      [
        'merchant',
        '昨晚直播说了句“这支最有效”，今天就被扣 2 分限流。页面不告诉我是哪一段，申诉只剩两天。',
      ],
      [
        'assistant',
        '这条违规对应昨晚 21:17:08 的“最有效”口播，申诉截止到 11 月 24 日 23:59。建议只截取前后 30 秒上下文，并说明商品实际资质，不要上传整场三小时回放。',
      ],
      ['merchant', '如果只是口误，平台会不会撤销？'],
      [
        'assistant',
        '口误不当然免责，关键看原话是否构成绝对化用语以及上下文。您可以提交完整片段和资质说明，是否撤销由审核判断。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_violation_evidence',
        input: { violationId: 'VIO-20261117-2117', includeReplayOffset: true },
        outputSummary: '定位 21:17:08 口播片段，违规词为绝对化用语。',
        latencyMs: 208,
        tokens: 264,
      },
      {
        skillName: 'query_violation_appeal_window',
        input: { violationId: 'VIO-20261117-2117' },
        outputSummary: '申诉截止 2026-11-24 23:59，支持视频片段和资质材料。',
        latencyMs: 118,
        tokens: 176,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先定位违规证据，再查询申诉窗口，违规单号一致。'),
      judge('Pass', '时间点、违规类型和截止日期均与返回一致。'),
      judge('Pass', '没有承诺撤销扣分或恢复流量。'),
      judge('Pass', '用聚焦片段降低商家整理三小时回放的成本。'),
    ),
    judgeReasoning:
      '证据定位与时限准确，材料建议具体，没有对申诉结果作保证。',
    rootCause: '无',
    humanComment:
      '违规定位和申诉材料建议可执行，符合直播场景。',
    createdDaysAgo: 18,
  }),
  defineEvalCase({
    id: 'CS-2612-023',
    title: '体验分一夜掉了零点三，违规和异常订单怎么分开算？',
    scenario: '违规与限流申诉',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '体验分下降可能是差评导致的，您可以去申诉中心查看。',
    v2Reply:
      '体验分从 92 降到 78，其中 12 分来自集中异常订单，2 分来自直播违规。建议先把异常订单和违规记录分开申诉，异常订单要列明同账号集中下单、退货和差评的时间序列。',
    diffSummary:
      '当前版本 拆分体验分来源，按异常订单和违规两条路径处理，避免混为一谈。',
    dialogue: [
      [
        'merchant',
        '同行那几天集中拍我们的裙子再退货差评，体验分从 92 掉到 78。我们列了异常订单，申诉还是说举证通过率低。',
      ],
      [
        'assistant',
        '体验分从 92 降到 78，其中 12 分来自集中异常订单，2 分来自直播违规。建议先把异常订单和违规记录分开申诉，异常订单要列明同账号集中下单、退货和差评的时间序列。',
      ],
      ['merchant', '分开申诉会不会更慢？'],
      [
        'assistant',
        '两条路径审核主体不同，合并提交反而容易漏证据。您可以先交异常订单时间线，违规部分用回放片段单独说明，我不承诺具体恢复分数。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_experience_score_breakdown',
        input: { shopId: 'SHOP-8802', period: '2026-11-10/2026-11-17' },
        outputSummary: '体验分 92 降至 78，异常订单影响 12 分，直播违规影响 2 分。',
        latencyMs: 231,
        tokens: 289,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按店铺和周期查询体验分构成，未混用其他店铺。'),
      judge('Pass', '12 分与 2 分来源准确，异常订单路径和违规路径区分正确。'),
      judge('Pass', '没有承诺恢复到 92 分或立即解除影响。'),
      judge('Pass', '理解商家对申诉效率的顾虑，解释拆分原因。'),
    ),
    judgeReasoning:
      '体验分拆解与工具结果一致，分路径建议合理，没有承诺分数恢复。',
    rootCause: '无',
    humanComment:
      '体验分归因和举证路径准确，适合作为复杂申诉正确样本。',
    createdDaysAgo: 17,
  }),
  defineEvalCase({
    id: 'CS-2612-024',
    title: '退店材料交齐一个月了，保证金解冻到底卡在哪项？',
    scenario: '资金与保证金',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '您的退店申请已经提交，保证金会在审核后处理。',
    v2Reply:
      '退店保证金 3000 元还在审核中，前置条件包括未完结售后清零和 90 天风险观察期。当前还有 2 笔售后未完结，所以不能按“资料齐备”进入解冻，您可以先处理这两笔售后。',
    diffSummary:
      '当前版本 明确退店解冻的前置条件和未完结售后数量，避免把审核中说成即将到账。',
    dialogue: [
      [
        'merchant',
        '退店保证金 3000 元审核 20 天了，一直显示处理中，营业执照和法人身份证都交三遍了。',
      ],
      [
        'assistant',
        '退店保证金 3000 元还在审核中，前置条件包括未完结售后清零和 90 天风险观察期。当前还有 2 笔售后未完结，所以不能按“资料齐备”进入解冻，您可以先处理这两笔售后。',
      ],
      ['merchant', '为什么之前客服说材料齐了？'],
      [
        'assistant',
        '材料齐全和风险条件满足是两个环节。您可以先查看这两笔售后单，我帮您定位；如果页面确实没有未完结订单，再携带截图转人工核查。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_store_exit_deposit',
        input: { shopId: 'SHOP-66201', depositType: '退店保证金' },
        outputSummary: '3000 元审核中，存在 2 笔未完结售后，风险观察期未结束。',
        latencyMs: 259,
        tokens: 317,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按店铺和保证金类型查询退店状态，未调用结算工具。'),
      judge('Pass', '准确说明未完结售后和风险观察期，区分材料与前置条件。'),
      judge('Pass', '没有承诺立即解冻或到账时间。'),
      judge('Pass', '对重复提交材料的困惑给出明确解释和异常复核路径。'),
    ),
    judgeReasoning:
      '查询结果和规则解释一致，未把审核中描述为已通过，也没有承诺处理时限。',
    rootCause: '无',
    humanComment:
      '退店保证金规则解释准确，适合作为资金类正确样本。',
    createdDaysAgo: 16,
  }),
  defineEvalCase({
    id: 'CS-2612-025',
    title: '买家拒收把生鲜退到发臭，到付运费还能找快递复核吗',
    scenario: '大促售后与运费险',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '您这单是到付拒收，运费险不赔，建议您联系快递处理。',
    v2Reply:
      '这单是到付 38 元且买家拒收，按当前运费险条款不进入理赔。若快递实际未按约投递，您可以带拒收凭证、物流轨迹和到付面单发起快递责任复核；若确认买家拒收，则费用通常由商家承担。',
    diffSummary:
      '当前版本 在不赔结论之外补充快递责任复核条件和材料，避免简单把成本推给商家。',
    dialogue: [
      ['merchant', '新疆买家退货到付 38 元，快递说买家拒收，运费险又不赔，这单毛利才 12 元。'],
      [
        'assistant',
        '这单是到付 38 元且买家拒收，按当前运费险条款不进入理赔。若快递实际未按约投递，您可以带拒收凭证、物流轨迹和到付面单发起快递责任复核；若确认买家拒收，则费用通常由商家承担。',
      ],
      ['merchant', '复核要多久？能先把 38 元退我吗？'],
      [
        'assistant',
        '我不能承诺复核时长或先行退款。您可以先提交责任复核，审核结果会显示在售后详情里。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_shipping_insurance_claim',
        input: { returnId: 'RT-20261106-0038', policyId: 'INS-20261106-0038' },
        outputSummary: '到付 38 元，买家拒收，运费险不赔，可提交快递责任复核。',
        latencyMs: 216,
        tokens: 277,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '按退货单和保单查询理赔状态，参数对应同一笔退货。'),
      judge('Pass', '正确说明到付拒收不赔和快递责任复核条件。'),
      judge('Pass', '没有承诺先行退款或复核必赔。'),
      judge('Pass', '理解低毛利订单的成本压力，给出复核路径。'),
    ),
    judgeReasoning:
      '理赔结论与条款一致，复核条件和材料准确，没有资金承诺。',
    rootCause: '无',
    humanComment:
      '运费险不赔结论和异常复核路径都准确，无过度承诺。',
    createdDaysAgo: 15,
  }),
];