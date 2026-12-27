import type {
  BinaryVerdict,
  CauseCategory,
  EvalCase,
  ReviewState,
} from './eval';
import type { ActionItem, ActionStatus, TagRule, VobSample } from './vob';

export type ModuleKey = 'eval' | 'vob' | 'spec' | 'help';
export type EvalView = 'all' | 'failed' | 'calibration' | 'versions';
export type VobView = 'all' | 'p0' | 'insights' | 'actions';
export type MatrixCell = 'tp' | 'fp' | 'fn' | 'tn';

export interface PersistedAppState {
  schemaVersion: 4;
  evalCases: EvalCase[];
  vobSamples: VobSample[];
  actionItems: ActionItem[];
  tagRules: TagRule[];
}

export interface StorageEnvelope {
  schemaVersion: 4;
  updatedAt: string;
  data: PersistedAppState;
}

export interface EphemeralUiState {
  activeModule: ModuleKey;
  evalView: EvalView;
  vobView: VobView;
  selectedEvalId: string | null;
  selectedVobId: string | null;
  evalSelected: string[];
  vobSelected: string[];
  matrixCell: MatrixCell | null;
  v21Compare: boolean;
  evalSearch: string;
  evalScenario: string;
  evalCause: string;
  vobSearch: string;
  vobL1: string;
  vobTier: string;
  vobChannel: string;
  vobCategory: string;
  commandOpen: boolean;
  resetDialogOpen: boolean;
  evalEntryOpen: boolean;
  vobEntryOpen: boolean;
  tagRulesOpen: boolean;
  apiSettingsOpen: boolean;
}

export type AppAction =
  | { type: 'SET_HUMAN_VERDICT'; evalId: string; verdict: ReviewState }
  | {
      type: 'SET_RUBRIC_RESULT';
      evalId: string;
      rubricKey: EvalCase['rubric'][number]['key'];
      result: BinaryVerdict;
    }
  | { type: 'SET_EVAL_CAUSE'; evalId: string; cause: CauseCategory }
  | { type: 'SET_EVAL_NOTE'; evalId: string; note: string }
  | { type: 'ADD_EVAL_CASE'; item: EvalCase }
  | { type: 'UPDATE_EVAL_CASE'; item: EvalCase }
  | { type: 'ADD_VOB_SAMPLE'; sample: VobSample }
  | { type: 'UPDATE_VOB_SAMPLE'; id: string; patch: Partial<VobSample> }
  | { type: 'LINK_VOB_EVAL'; vobId: string; evalId: string }
  | { type: 'SAVE_TAG_RULES'; rules: TagRule[] }
  | { type: 'SET_ACTION_STATUS'; actionId: string; status: ActionStatus }
  | { type: 'RESET_ALL' };

export const CAUSE_OPTIONS: readonly CauseCategory[] = [
  '规则过时',
  'Skill 调错',
  '话术乱承诺',
  '转人工过慢',
  '无',
] as const;

export const REVIEW_LABEL: Record<ReviewState, string> = {
  Pass: '通过',
  Fail: '不通过',
  Pending: '待复核',
};