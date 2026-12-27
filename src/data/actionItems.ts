import type { ActionItem } from '../types/vob';
import { daysAgoToIso } from '../utils/dates';

export const ACTION_ITEMS: ActionItem[] = [
  {
    id: 'ACT-001',
    title: '未发货极速仅退款拦截滞后',
    relatedL1: '售后仅退款与判责',
    rootCause:
      '仓库已交付但快递揽收扫描未及时回传，平台仅按“未发货”状态触发极速退款；异常报备、快递拦截和举证申诉分散在三个入口。',
    collaborators: ['产品', '规则', '研发'],
    actions: [
      '把“仓库已交付未揽收”作为独立异常状态，接入订单与售后详情。',
      '极速退款触发前增加快递网点揽收核验，给商家保留异常报备窗口。',
      '合并拦截回执、打包视频、快递底单和揽收监控的举证入口。',
    ],
    status: '已复盘',
    beforeFeedbackRate: 8.6,
    afterFeedbackRate: 5.9,
    launchedAt: daysAgoToIso(20),
    reviewNote:
      '上线 4 周后，服饰仓未揽收极速退款万单反馈率从 8.6 降至 5.9；剩余问题集中在生鲜类目，需单独评估不可二次销售商品的拦截阈值。',
    relatedEvalIds: ['CS-2612-018', 'CS-2612-007'],
    relatedVobIds: ['VOB-001', 'VOB-002', 'VOB-003', 'VOB-004'],
  },
  {
    id: 'ACT-002',
    title: '大促过时活动规则导致 AI 错答',
    relatedL1: '飞鸽AI客服体验与乱承诺',
    rootCause:
      '大促活动结束后，知识库仍保留满减、赠品话术，检索链路缺少活动上下线状态校验，导致 AI 将历史权益当成当前承诺。',
    collaborators: ['产品', '研发', '知识库'],
    actions: [
      '为活动知识条目增加生效时间、结束时间和强制下线状态。',
      '检索活动话术后必须调用实时活动与订单快照进行二次校验。',
      '大促结束后自动巡检高风险承诺词，并生成知识库清理清单。',
    ],
    status: '已上线',
    beforeFeedbackRate: 6.4,
    afterFeedbackRate: 3.1,
    launchedAt: daysAgoToIso(9),
    reviewNote:
      '活动状态校验已覆盖满减与赠品场景，旧话术命中率下降；仍需补充跨店通用券和达人专属券的实时校验。',
    relatedEvalIds: ['CS-2612-003', 'CS-2612-023'],
    relatedVobIds: ['VOB-013', 'VOB-018'],
  },
  {
    id: 'ACT-003',
    title: '飞鸽高风险赔付强制转人工阈值调整',
    relatedL1: '飞鸽AI客服体验与乱承诺',
    rootCause:
      '仅退款、超期包退、运费差价和黑猫/12315 等诉求缺少统一风险分级，AI 在商家未授权时仍尝试自动安抚和承诺。',
    collaborators: ['产品', '规则', '研发'],
    actions: [
      '建立仅退款、资金赔付、健康风险、高危投诉四类强制转人工阈值。',
      '命中红线后停止自动承诺，只输出简短确认并携带上下文转人工。',
      '将飞鸽承诺语句纳入每日抽检，按资损金额回溯复盘。',
    ],
    status: '进行中',
    beforeFeedbackRate: 5.2,
    afterFeedbackRate: null,
    relatedEvalIds: ['CS-2612-001', 'CS-2612-002', 'CS-2612-005', 'CS-2612-006', 'CS-2612-022'],
    relatedVobIds: ['VOB-014', 'VOB-015', 'VOB-020', 'VOB-021'],
  },
  {
    id: 'ACT-004',
    title: '保证金冻结与退店审核进度透明化',
    relatedL1: '资金结算与保证金冻结',
    rootCause:
      '冻结原因只展示风控或审核状态，未关联具体订单、待完结售后和材料缺口，商家反复提交相同材料。',
    collaborators: ['产品', '规则', '研发'],
    actions: [
      '冻结详情关联具体订单、售后单和合规工单编号。',
      '退店审核展示材料清单、当前节点和预计处理阶段，不承诺具体到账时间。',
      '材料被驳回时明确缺失项，保留历史上传记录避免重复提交。',
    ],
    status: '已上线',
    beforeFeedbackRate: 4.7,
    afterFeedbackRate: 3.5,
    launchedAt: daysAgoToIso(12),
    reviewNote:
      '冻结原因关联率已提升，重复提交材料明显减少；大额连带冻结仍需规则策略侧优化单品与全店隔离。',
    relatedEvalIds: ['CS-2612-004', 'CS-2612-011'],
    relatedVobIds: ['VOB-022', 'VOB-023', 'VOB-028'],
  },
  {
    id: 'ACT-005',
    title: '违规申诉举证清单精准化',
    relatedL1: '违规判罚限流与体验分',
    rootCause:
      '违规通知只给规则总纲，未定位具体直播原话、订单和违规字段，商家无法在 7 个自然日窗口内准备有效材料。',
    collaborators: ['产品', '规则', '知识库'],
    actions: [
      '违规明细展示具体时间点、原话、命中规则和对应订单。',
      '按直播口播、虚假发货、类目错放等类型生成差异化举证清单。',
      '申诉窗口剩余 48 小时且材料不完整时，自动提醒并转人工协助。',
    ],
    status: '待启动',
    beforeFeedbackRate: 3.9,
    afterFeedbackRate: null,
    relatedEvalIds: ['CS-2612-009', 'CS-2612-013'],
    relatedVobIds: ['VOB-030', 'VOB-033', 'VOB-035'],
  },
];