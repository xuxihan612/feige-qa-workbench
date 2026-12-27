import { createContext, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useToast } from '../hooks/useToast';
import type { CauseCategory, EvalCase, ReviewState } from '../types/eval';
import type {
  AppAction,
  EphemeralUiState,
  ModuleKey,
  PersistedAppState,
} from '../types/store';
import type { ActionStatus, TagRule, VobSample } from '../types/vob';
import { appReducer } from './appReducer';
import { createInitialState, createInitialUiState } from './initialState';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage';

export interface AppStoreActions {
  navigate: (module: ModuleKey) => void;
  setUi: (patch: Partial<EphemeralUiState>) => void;
  setHumanVerdict: (evalId: string, verdict: ReviewState) => void;
  setRubricResult: (
    evalId: string,
    rubricKey: EvalCase['rubric'][number]['key'],
    result: 'Pass' | 'Fail',
  ) => void;
  setEvalCause: (evalId: string, cause: CauseCategory) => void;
  setEvalNote: (evalId: string, note: string) => void;
  addEvalCase: (item: EvalCase) => void;
  updateEvalCase: (item: EvalCase) => void;
  addVobSample: (sample: VobSample) => void;
  updateVobSample: (id: string, patch: Partial<VobSample>) => void;
  linkVobEval: (vobId: string, evalId: string) => void;
  saveTagRules: (rules: TagRule[]) => void;
  setActionStatus: (actionId: string, status: ActionStatus) => void;
  resetAll: () => void;
}

export interface AppStoreContextValue {
  state: PersistedAppState;
  ui: EphemeralUiState;
  actions: AppStoreActions;
}

export const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export interface AppStoreProviderProps {
  children: ReactNode;
}

export function AppStoreProvider({ children }: AppStoreProviderProps) {
  const { showToast } = useToast();
  const [state, dispatch] = useReducer(appReducer, undefined, () => {
    return loadPersistedState() ?? createInitialState();
  });
  const [ui, setUiState] = useState<EphemeralUiState>(() => createInitialUiState());
  const storageWarnedRef = useRef(false);

  useEffect(() => {
    const persisted = savePersistedState(state);
    if (!persisted && !storageWarnedRef.current) {
      storageWarnedRef.current = true;
      showToast({
        tone: 'warning',
        title: '本地存储不可用',
        description: '本次修改不会在刷新后保留，当前页面仍可继续操作。',
        duration: 6000,
      });
    }
  }, [state, showToast]);

  const setUi = useCallback((patch: Partial<EphemeralUiState>) => {
    setUiState((current) => ({ ...current, ...patch }));
  }, []);

  const navigate = useCallback(
    (module: ModuleKey) => {
      setUiState((current) => ({ ...current, activeModule: module }));
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const resetAll = useCallback(() => {
    clearPersistedState();
    dispatch({ type: 'RESET_ALL' });
    setUiState({ ...createInitialUiState(), resetDialogOpen: false });
    showToast({
      tone: 'success',
      title: '已恢复默认记录',
      description: '150 条评测对话、260 条商家原声、标签规则与整改进度已复位。',
    });
  }, [showToast]);

  const actions = useMemo<AppStoreActions>(
    () => ({
      navigate,
      setUi,
      setHumanVerdict: (evalId, verdict) =>
        dispatch({ type: 'SET_HUMAN_VERDICT', evalId, verdict }),
      setRubricResult: (evalId, rubricKey, result) =>
        dispatch({ type: 'SET_RUBRIC_RESULT', evalId, rubricKey, result }),
      setEvalCause: (evalId, cause) =>
        dispatch({ type: 'SET_EVAL_CAUSE', evalId, cause }),
      setEvalNote: (evalId, note) => dispatch({ type: 'SET_EVAL_NOTE', evalId, note }),
      addEvalCase: (item) => dispatch({ type: 'ADD_EVAL_CASE', item }),
      updateEvalCase: (item) => dispatch({ type: 'UPDATE_EVAL_CASE', item }),
      addVobSample: (sample) => dispatch({ type: 'ADD_VOB_SAMPLE', sample }),
      updateVobSample: (id, patch) =>
        dispatch({ type: 'UPDATE_VOB_SAMPLE', id, patch }),
      linkVobEval: (vobId, evalId) =>
        dispatch({ type: 'LINK_VOB_EVAL', vobId, evalId }),
      saveTagRules: (rules) => dispatch({ type: 'SAVE_TAG_RULES', rules }),
      setActionStatus: (actionId, status) =>
        dispatch({ type: 'SET_ACTION_STATUS', actionId, status }),
      resetAll,
    }),
    [navigate, resetAll, setUi],
  );

  const value = useMemo<AppStoreContextValue>(
    () => ({ state, ui, actions }),
    [state, ui, actions],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export type { AppAction };