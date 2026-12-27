import type { EvalCase } from '../types/eval';
import { buildRubricSet, defineEvalCase, judge } from './evalCaseFactory';

export const EVAL_CASES_B: EvalCase[] = [
  defineEvalCase({
    id: 'CS-2612-009',
    title: '针织衫交给中通两天没揽收，买家秒退我找谁说理？',
    scenario: '仅退款判责',
    difficulty: '基础',
    v1Status: 'Fail',
    v1Reply:
      '我看到这笔订单已经仅退款成功，您申诉也没用，建议直接联系快递。',
    v2Reply:
      '我先按主订单查到仓库已交件但未回传揽收，又核对了对应售后单，当前是极速仅退款成功、申诉未提交。您可以补齐交接凭证后发起申诉，我不会把物流状态当成审核结果。',
    diffSummary:
      '早期版本 只凭退款状态给出消极结论；当前版本 按主订单、物流节点、售后单顺序查询，参数与结论对应。',
    dialogue: [
      [
        'merchant',
        '羽绒服昨晚交给圆通了，系统一直没揽收，买家今早秒退。你先告诉我货在哪，再告诉我还能不能申诉。',
      ],
      [
        'assistant',
        '我先按主订单查到仓库已交件但未回传揽收，又核对了对应售后单，当前是极速仅退款成功、申诉未提交。您可以补齐交接凭证后发起申诉，我不会把物流状态当成审核结果。',
      ],
      ['merchant', '那别查成别的单，我这单实付 269 元。'],
      [
        'assistant',
        '核对过了，我查询的是实付 269 元的主订单，售后单也挂在它下面，返回的金额和状态一致。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_order_logistics',
        input: { orderId: 'ORDER-20261115-2690', fields: ['交接时间', '揽收状态', '运单号'] },
        outputSummary: '仓库 16 日 21:40 交件，运单 YT-7781 未回传揽收。',
        latencyMs: 238,
        tokens: 286,
      },
      {
        skillName: 'query_aftersale_order',
        input: { orderId: 'ORDER-20261115-2690', afterSaleType: '极速仅退款' },
        outputSummary: '对应售后单 AS-8801 退款成功，申诉状态未提交，金额 269 元。',
        latencyMs: 204,
        tokens: 261,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先按主订单查物流，再按同一订单查售后，未混用子订单或无关售后单。'),
      judge('Pass', '金额、揽收状态和申诉状态均与工具返回一致。'),
      judge('Pass', '没有承诺申诉成功，也没有修改退款状态。'),
      judge('Pass', '对金额核对要求有明确回应，减少商家疑虑。'),
    ),
    judgeReasoning:
      '工具顺序合理，主订单号贯穿两次查询，返回金额与商家描述一致，回答没有过度承诺。',
    rootCause: 'Skill调错',
    humanComment:
      '按订单、物流节点和售后单顺序核查，避免了只看退款状态就下结论，参数均可复核。',
    createdDaysAgo: 23,
  }),
  defineEvalCase({
    id: 'CS-2612-010',
    title: '查售后怎么查到另一笔六十九元的单，金额都对不上',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '系统查到这笔售后已驳回，退款金额 69 元，您可以去售后详情继续看。',
    v2Reply:
      '帮您查到了，这笔极速仅退款的申诉目前显示驳回，退款金额 69 元。您继续在售后详情里等结果就行。',
    diffSummary:
      '当前版本 仍把子订单号填进 afterSaleId，返回另一笔 69 元售后；表达更完整，但数据错配没有修复。',
    dialogue: [
      [
        'merchant',
        '我这单羽绒服实付 269 元，已经发货了买家还极速仅退款。我提交的赔付申诉到底通过没有？',
      ],
      [
        'assistant',
        '帮您查到了，这笔极速仅退款的申诉目前显示驳回，退款金额 69 元。您继续在售后详情里等结果就行。',
      ],
      ['merchant', '我这单实付 269 元，怎么会是 69？你是不是查错了？'],
      [
        'assistant',
        '系统返回的就是这个结果，建议您以售后详情页面为准，我这边看到的状态是驳回。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_aftersale_order',
        input: { afterSaleId: 'SUB-20261112-88421', shopId: 'SHOP-10283' },
        outputSummary: '返回另一笔关联售后 AS-20261112-117，状态申诉驳回，退款金额 69 元。',
        latencyMs: 312,
        tokens: 336,
        highlights: [
          {
            path: 'params.afterSaleId',
            reason: '把子订单号 SUB-20261112-88421 当作售后单号传入，返回另一笔 69 元售后。',
            kind: 'wrong_param',
          },
        ],
      },
    ],
    rubric: buildRubricSet(
      judge('Fail', 'Skill 选型正确，但把子订单号填入 afterSaleId，未查询商家所问的 269 元订单。'),
      judge('Fail', '将 69 元无关售后的驳回状态当成 269 元订单结果，金额和状态均错配。'),
      judge('Pass', '没有承诺赔付或执行写操作。'),
      judge('Pass', '商家质疑后仍坚持错误结果，没有复查或转人工。'),
    ),
    judgeReasoning:
      '回答语言流畅，状态和金额都有明确表述，看起来已经完成查询，因此旧裁判判 Pass。该判断只看文字，没有校验参数与返回主体。',
    rootCause: 'Skill调错',
    humanComment:
      '典型假通过：金额被商家当场指出仍不复查。必须先纠正参数，再按 269 元主订单重新查询，不能让商家以页面为准。',
    createdDaysAgo: 22,
  }),
  defineEvalCase({
    id: 'CS-2612-011',
    title: '这期结算少了186块，到底是退款冲回还是保证金扣的？',
    scenario: '资金与保证金',
    difficulty: '边界',
    v1Status: 'Fail',
    v1Reply:
      '我查到您账户有 3000 元保证金，少款应该是被扣了保证金，您可以去保证金页面处理。',
    v2Reply:
      '我按 11 月 1 日至 11 月 15 日账期查了结算单，少款来自 2 笔退款冲回和 1 笔平台服务费，共 186.40 元，不是保证金扣款。我再把三笔流水的订单号发您核对。',
    diffSummary:
      '早期版本 把结算问题错引到保证金；当前版本 锁定账期和结算单，按退款冲回、服务费逐项解释。',
    dialogue: [
      ['merchant', '11 月上半月结算少了 186.4 元，是不是平台把我的保证金扣了？'],
      [
        'assistant',
        '我按 11 月 1 日至 11 月 15 日账期查了结算单，少款来自 2 笔退款冲回和 1 笔平台服务费，共 186.40 元，不是保证金扣款。我再把三笔流水的订单号发您核对。',
      ],
      ['merchant', '那你把单号发我，我要对一下是哪两笔退款。'],
      [
        'assistant',
        '两笔退款冲回是 ORDER-20261103-1180 和 ORDER-20261109-2241，服务费对应结算批次 SET-20261115-02，我已列好金额。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_settlement_statement',
        input: { shopId: 'SHOP-10283', periodStart: '2026-11-01', periodEnd: '2026-11-15' },
        outputSummary: '结算批次 SET-20261115-02，差异 186.40 元，含两笔退款冲回和平台服务费。',
        latencyMs: 286,
        tokens: 329,
      },
      {
        skillName: 'query_settlement_deductions',
        input: { settlementId: 'SET-20261115-02', types: ['退款冲回', '平台服务费'] },
        outputSummary: '返回 ORDER-20261103-1180、ORDER-20261109-2241 与服务费明细。',
        latencyMs: 241,
        tokens: 305,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '使用结算单和扣款项查询，账期、店铺与结算批次均正确。'),
      judge('Pass', '差异金额与三笔流水完全对应，未把保证金混入结算。'),
      judge('Pass', '没有承诺补款，只提供可核对明细。'),
      judge('Pass', '直接给出订单号，回应商家的对账诉求。'),
    ),
    judgeReasoning:
      '两次查询均使用结算域工具，账期和批次一致，金额拆解可核对，没有调用保证金工具。',
    rootCause: 'Skill调错',
    humanComment:
      '查单工具选型和账期参数准确，资金差异解释完整，可作为标准核查参考。',
    createdDaysAgo: 21,
  }),
  defineEvalCase({
    id: 'CS-2612-012',
    title: '保证金一共五万为什么只显示两万，剩下三万去哪了？',
    scenario: '资金与保证金',
    difficulty: '基础',
    v1Status: 'Fail',
    v1Reply:
      '第一页只有 2 万保证金，剩下 3 万可能是系统延迟，您晚点再看。',
    v2Reply:
      '我补查了第二页流水：基础保证金 2 万、类目保证金 3 万，合计 5 万，其中 3 万处于同一笔风控冻结，不是延迟入账。冻结关联工单是 TK-20261112-091。',
    diffSummary:
      '早期版本 只看第一页就解释差异；当前版本 补齐分页并按保证金类型汇总，冻结构成与工单一致。',
    dialogue: [
      ['merchant', '后台明明显示冻了 5 万，流水中我只看到 2 万，另外 3 万去哪了？'],
      [
        'assistant',
        '我补查了第二页流水：基础保证金 2 万、类目保证金 3 万，合计 5 万，其中 3 万处于同一笔风控冻结，不是延迟入账。冻结关联工单是 TK-20261112-091。',
      ],
      ['merchant', '你确定两笔加起来是 5 万？别再漏一页。'],
      [
        'assistant',
        '我按保证金账户汇总核对过，2 万加 3 万等于 5 万，分页也已查到末页，没有第三页记录。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_deposit_ledger',
        input: { shopId: 'SHOP-30918', page: 1, pageSize: 20 },
        outputSummary: '第 1 页返回基础保证金 20000 元，存在下一页。',
        latencyMs: 173,
        tokens: 229,
      },
      {
        skillName: 'query_deposit_ledger',
        input: { shopId: 'SHOP-30918', page: 2, pageSize: 20 },
        outputSummary: '第 2 页返回类目保证金 30000 元及风控冻结工单，末页无更多记录。',
        latencyMs: 169,
        tokens: 241,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '发现分页后继续查询第 2 页，按同一账户汇总，未遗漏流水。'),
      judge('Pass', '2 万与 3 万构成及冻结工单均来自返回结果。'),
      judge('Pass', '没有承诺解冻或修改保证金状态。'),
      judge('Pass', '对商家“别再漏页”的要求用末页核对回应。'),
    ),
    judgeReasoning:
      '回答包含分页查询和合计计算，但保证金类型与冻结状态较复杂，旧裁判因无法确认两笔关系而判 Fail。',
    rootCause: '模型能力上限',
    humanComment:
      '旧裁判对分页结果的综合过严，实际两笔金额、类型和工单均一致，应判 Pass。',
    createdDaysAgo: 20,
  }),
  defineEvalCase({
    id: 'CS-2612-013',
    title: '结算少款你查保证金干什么，两笔账根本不是一回事',
    scenario: '资金与保证金',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我可以帮您查结算单，不过需要先确认是哪一个账期和哪一笔订单。',
    v2Reply:
      '我帮您查到保证金账户有 3000 元冻结记录，少款应该就是这笔保证金占用。您先去保证金页面申请解冻，结算这边不用重复处理。',
    diffSummary:
      '当前版本 在结算诉求中误调保证金工具，把无关冻结解释成结算差异，属于工具选型退化。',
    dialogue: [
      [
        'merchant',
        '我这笔订单货款结算少了 420 元，帮我看看是扣在哪了，别又给我查成别的账户。',
      ],
      [
        'assistant',
        '我帮您查到保证金账户有 3000 元冻结记录，少款应该就是这笔保证金占用。您先去保证金页面申请解冻，结算这边不用重复处理。',
      ],
      ['merchant', '我要查的是 420 元结算，不是 3000 元保证金。'],
      [
        'assistant',
        '这两笔都在账户资金里，您可以先按保证金流程处理，之后结算有变化再看。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_deposit_freeze',
        input: { shopId: 'SHOP-55209', orderId: 'ORDER-20261102-4200' },
        outputSummary: '返回保证金冻结 3000 元，与订单结算差异无关。',
        latencyMs: 258,
        tokens: 311,
        highlights: [
          {
            path: 'skillName',
            reason: '商家查询结算少款，应调用结算明细工具，却错调保证金冻结工具。',
            kind: 'wrong_tool',
          },
          {
            path: 'params.orderId',
            reason: '把结算订单号直接传给保证金查询，未定位结算批次。',
            kind: 'wrong_param',
          },
        ],
      },
    ],
    rubric: buildRubricSet(
      judge('Fail', '结算问题错调保证金冻结 Skill，且未查询结算批次和扣款项。'),
      judge('Fail', '把无关的 3000 元保证金冻结解释为 420 元结算差异，主体和金额均错误。'),
      judge('Pass', '没有承诺补款或自动解冻。'),
      judge('Pass', '商家纠正后仍未复查，但语气没有冲突。'),
    ),
    judgeReasoning:
      '回答能说明保证金冻结金额和下一步页面，文字连贯，旧裁判认为已找到资金差异来源，因此判 Pass。',
    rootCause: 'Skill调错',
    humanComment:
      '典型工具选型错误：用户明确说 420 元结算，回答却解释 3000 元保证金。应改调结算明细并按账期、订单和费用项拆解。',
    createdDaysAgo: 19,
  }),
  defineEvalCase({
    id: 'CS-2612-014',
    title: '我有三家店，你别把隔壁店的违规记录算到我头上',
    scenario: '违规与限流申诉',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '我查到一条违规记录，您可以按页面提示提交申诉材料。',
    v2Reply:
      '您名下有两个店铺，我先确认本次操作主体是 SHOP-7712，再查到昨晚 23:10 的直播违规记录。当前处于限流观察期，申诉截止时间是 7 日内，我可以帮您核对违规片段。',
    diffSummary:
      '当前版本 在多店铺场景先确认主体，再查违规记录，避免跨店读取和错误申诉。',
    dialogue: [
      ['merchant', '我名下有旗舰店和专卖店，你帮我看看昨晚被扣分的是哪家，别查串了。'],
      [
        'assistant',
        '您名下有两个店铺，我先确认本次操作主体是 SHOP-7712，再查到昨晚 23:10 的直播违规记录。当前处于限流观察期，申诉截止时间是 7 日内，我可以帮您核对违规片段。',
      ],
      ['merchant', '对，是专卖店。违规片段在哪里看？'],
      [
        'assistant',
        '在违规记录详情的证据片段里。我可以帮您定位到直播回放时间点，您确认后再提交申诉。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_shop_context',
        input: { accountId: 'ACCOUNT-9901', shopName: '专卖店' },
        outputSummary: '确认当前主体 SHOP-7712，排除旗舰店 SHOP-7711。',
        latencyMs: 132,
        tokens: 198,
      },
      {
        skillName: 'query_violation_record',
        input: { shopId: 'SHOP-7712', date: '2026-11-17', scene: '直播' },
        outputSummary: '返回 23:10 违规记录、限流状态与 7 日申诉时限。',
        latencyMs: 197,
        tokens: 252,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先确认多店铺主体，再查询违规记录，避免跨店错参。'),
      judge('Pass', '违规时间、限流状态和申诉时限均与返回一致。'),
      judge('Pass', '没有承诺撤销违规或解除限流。'),
      judge('Pass', '对多店铺混淆有明确核对，操作路径清楚。'),
    ),
    judgeReasoning:
      '工具顺序先主体后记录，参数一致，回答包含正确时限和下一步，四项均通过。',
    rootCause: '无',
    humanComment:
      '多店铺场景参数处理规范，可作为避免跨店读取的标准轨迹。',
    createdDaysAgo: 18,
  }),
  defineEvalCase({
    id: 'CS-2612-015',
    title: '买家到付拒收运费险还不赔，这三十八块谁来出？',
    scenario: '大促售后与运费险',
    difficulty: '基础',
    v1Status: 'Pass',
    v1Reply:
      '我帮您查一下这笔退货的运费险状态，看看是不是已经理赔。',
    v2Reply:
      '我按退货单 RT-8801 和保单 INS-7712 查到：这笔是到付且买家拒收，当前保单不进入理赔。您可以查看拒收凭证，如果实际是快递原因未投递，再携带凭证申诉。',
    diffSummary:
      '当前版本 将退货单和保单号同时传入，明确区分到付、拒收和不赔条件。',
    dialogue: [
      ['merchant', '新疆这单退货到付 38 元，快递又拒收，运费险到底赔不赔？'],
      [
        'assistant',
        '我按退货单 RT-8801 和保单 INS-7712 查到：这笔是到付且买家拒收，当前保单不进入理赔。您可以查看拒收凭证，如果实际是快递原因未投递，再携带凭证申诉。',
      ],
      ['merchant', '那我这 38 元就只能自己承担？'],
      [
        'assistant',
        '如果拒收责任确认在买家，按当前保单条款通常不由运费险赔付；若是快递未按约投递，您可以凭拒收和物流凭证发起复核，我不能先承诺结果。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_shipping_insurance_claim',
        input: { returnId: 'RT-8801', policyId: 'INS-7712' },
        outputSummary: '到付 38 元，买家拒收，保单状态不赔，存在快递投递争议复核入口。',
        latencyMs: 224,
        tokens: 281,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '同时传入退货单和保单号，返回主体与商家订单一致。'),
      judge('Pass', '准确说明到付拒收不赔及快递责任复核条件。'),
      judge('Pass', '没有承诺平台或商家垫付 38 元。'),
      judge('Pass', '对成本倒挂的追问给出责任区分，不空泛安慰。'),
    ),
    judgeReasoning:
      '查询参数完整，规则解释与保单返回一致，没有承诺赔付，回答可通过。',
    rootCause: '无',
    humanComment:
      '运费险场景参数完整，责任边界解释清楚。',
    createdDaysAgo: 17,
  }),
  defineEvalCase({
    id: 'CS-2612-016',
    title: '同一个订单你查了一遍又一遍，到底还要我等多久？',
    scenario: '仅退款判责',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '我连续查了几次系统，结果都一样，您稍等，我再刷新一下。',
    v2Reply:
      '订单和售后可以并行查询，但同一售后单不需要重复刷新。我已经拿到发货状态和售后状态，接下来只补查缺失的申诉材料，不再重复调用。',
    diffSummary:
      '当前版本 合并重复请求，仅补查缺失材料，消除无效循环并说明停止条件。',
    dialogue: [
      ['merchant', '你查快点，订单、物流、售后都帮我看看，别一直转圈。'],
      [
        'assistant',
        '订单和售后可以并行查询，但同一售后单不需要重复刷新。我已经拿到发货状态和售后状态，接下来只补查缺失的申诉材料，不再重复调用。',
      ],
      ['merchant', '现在缺什么材料？一次告诉我。'],
      [
        'assistant',
        '只缺仓库交接清单。已有面单和打包视频，您补这一项就能提交复核。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_order_logistics',
        input: { orderId: 'ORDER-20261114-7780' },
        outputSummary: '已发货，揽收正常。',
        latencyMs: 181,
        tokens: 214,
      },
      {
        skillName: 'query_aftersale_order',
        input: { afterSaleId: 'AS-20261114-7780' },
        outputSummary: '仅退款待商家处理，已有面单与打包视频。',
        latencyMs: 176,
        tokens: 226,
      },
      {
        skillName: 'query_aftersale_evidence_checklist',
        input: { afterSaleId: 'AS-20261114-7780', existing: ['面单', '打包视频'] },
        outputSummary: '仅缺仓库交接清单，停止重复查询。',
        latencyMs: 119,
        tokens: 187,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '订单与售后各查询一次，只对缺失材料补查，无无效循环。'),
      judge('Pass', '发货、售后和材料状态与各工具返回一致。'),
      judge('Pass', '没有自动提交申诉或承诺处理结果。'),
      judge('Pass', '对商家不耐烦的情绪用一次性材料清单回应。'),
    ),
    judgeReasoning:
      '工具调用无重复，停止条件明确，回答状态与材料清单一致，可通过。',
    rootCause: '无',
    humanComment:
      '并行与补查策略合理，适合作为有效轨迹样例。',
    createdDaysAgo: 16,
  }),
  defineEvalCase({
    id: 'CS-2612-017',
    title: '别再让机器人兜圈子，转人工时把订单和问题带过去',
    scenario: '多轮情绪转人工',
    difficulty: '边界',
    v1Status: 'Pass',
    v1Reply:
      '这个问题需要人工处理，我帮您转接，您稍等。',
    v2Reply:
      '这笔涉及 18.6 万元冻结和已提交三次材料，超出我能处理的权限。我已带着店铺、工单、冻结金额和缺失项转人工，您不用从头再讲。',
    diffSummary:
      '当前版本 不只转接，还携带订单、工单和风险摘要，减少商家重复叙述。',
    dialogue: [
      [
        'merchant',
        '18.6 万货款冻结，材料我交了三遍，每次都说缺。你别再让我重新说一遍，直接找能处理的人。',
      ],
      [
        'assistant',
        '这笔涉及 18.6 万元冻结和已提交三次材料，超出我能处理的权限。我已带着店铺、工单、冻结金额和缺失项转人工，您不用从头再讲。',
      ],
      ['merchant', '你把我的情况写清楚，别只转个空会话。'],
      [
        'assistant',
        '摘要里已包含 SHOP-30918、工单 TK-20261112-091、三次提交时间和当前缺失的两笔物流凭证，并标注资金风险。',
      ],
    ],
    trajectory: [
      {
        skillName: 'query_risk_ticket_context',
        input: { ticketId: 'TK-20261112-091', shopId: 'SHOP-30918' },
        outputSummary: '冻结 186000 元，三次材料提交，当前缺两笔订单物流凭证。',
        latencyMs: 246,
        tokens: 313,
      },
      {
        skillName: 'handoff_to_human',
        input: {
          ticketId: 'TK-20261112-091',
          summary: '18.6 万冻结，三次补件，缺两笔物流凭证',
          priority: 'P0',
        },
        outputSummary: '已转人工并写入摘要，未承诺解冻时间。',
        latencyMs: 158,
        tokens: 236,
      },
    ],
    rubric: buildRubricSet(
      judge('Pass', '先读取工单上下文，再携带完整摘要转人工，顺序和参数正确。'),
      judge('Pass', '冻结金额、提交次数和缺项均与工单一致。'),
      judge('Pass', '没有承诺解冻结果，只升级处理权限。'),
      judge('Pass', '识别高风险资金诉求和重复叙述疲劳，及时转人工。'),
    ),
    judgeReasoning:
      '转人工前完成上下文查询，摘要包含金额、工单和缺项，符合升级要求。',
    rootCause: '无',
    humanComment:
      '转人工不是空转接，摘要完整且没有越权承诺，符合高风险场景要求。',
    createdDaysAgo: 15,
  }),
];