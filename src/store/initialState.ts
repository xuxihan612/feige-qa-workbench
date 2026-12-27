import { ACTION_ITEMS } from '../data/actionItems';
import { EVAL_CASES } from '../data/evalCases';
import { DEFAULT_TAG_RULES } from '../data/tagRules';
import { VOB_SAMPLES } from '../data/vobSamples';
import type { EphemeralUiState, PersistedAppState } from '../types/store';
import { ROOT_CAUSE_TO_CATEGORY } from '../utils/domain';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** 每次初始化与恢复都从种子深拷贝，避免直接修改 src/data 常量。 */
export function createInitialState(): PersistedAppState {
  const evalCases = clone(EVAL_CASES).map((item) => ({
    ...item,
    cause: item.cause ?? ROOT_CAUSE_TO_CATEGORY[item.rootCause],
    reviewState:
      item.reviewState ??
      (item.humanReview === null ? 'Pending' : item.humanReview.verdict),
  }));

  return {
    schemaVersion: 4,
    evalCases,
    vobSamples: clone(VOB_SAMPLES),
    actionItems: clone(ACTION_ITEMS),
    tagRules: clone(DEFAULT_TAG_RULES),
  };
}

export function createInitialUiState(): EphemeralUiState {
  return {
    activeModule: 'eval',
    evalView: 'all',
    vobView: 'all',
    selectedEvalId: null,
    selectedVobId: null,
    evalSelected: [],
    vobSelected: [],
    matrixCell: null,
    v21Compare: false,
    evalSearch: '',
    evalScenario: '全部',
    evalCause: '全部',
    vobSearch: '',
    vobL1: '全部',
    vobTier: '全部',
    vobChannel: '全部',
    vobCategory: '全部',
    commandOpen: false,
    resetDialogOpen: false,
    evalEntryOpen: false,
    vobEntryOpen: false,
    tagRulesOpen: false,
    apiSettingsOpen: false,
  };
}