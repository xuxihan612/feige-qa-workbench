import type { AppAction, PersistedAppState } from '../types/store';
import { createInitialState } from './initialState';

export function appReducer(
  state: PersistedAppState,
  action: AppAction,
): PersistedAppState {
  switch (action.type) {
    case 'SET_HUMAN_VERDICT':
      return {
        ...state,
        evalCases: state.evalCases.map((item) => {
          if (item.id !== action.evalId) return item;
          const nextReview =
            action.verdict === 'Pending'
              ? item.humanReview
              : {
                  verdict: action.verdict,
                  rootCause: item.humanReview?.rootCause ?? '无',
                  comment: item.humanReview?.comment ?? '',
                  reviewedAt: new Date().toISOString(),
                  reviewer: item.humanReview?.reviewer ?? '运营复核员',
                };
          return { ...item, reviewState: action.verdict, humanReview: nextReview };
        }),
      };
    case 'SET_RUBRIC_RESULT':
      return {
        ...state,
        evalCases: state.evalCases.map((item) => {
          if (item.id !== action.evalId) return item;
          const rubric = item.rubric.map((entry) =>
            entry.key === action.rubricKey ? { ...entry, result: action.result } : entry,
          );
          const hasFail = rubric.some((entry) => entry.result === 'Fail');
          const allPass =
            rubric.length > 0 && rubric.every((entry) => entry.result === 'Pass');
          const linkedVerdict = hasFail ? 'Fail' : allPass ? 'Pass' : null;
          if (linkedVerdict === null) return { ...item, rubric };
          const baseReview = item.humanReview ?? {
            verdict: linkedVerdict,
            rootCause: '无',
            comment: '',
            reviewedAt: new Date().toISOString(),
            reviewer: '运营复核员',
          };
          return {
            ...item,
            rubric,
            reviewState: linkedVerdict,
            humanReview: {
              ...baseReview,
              verdict: linkedVerdict,
              reviewedAt: new Date().toISOString(),
            },
          };
        }),
      };
    case 'SET_EVAL_CAUSE':
      return {
        ...state,
        evalCases: state.evalCases.map((item) =>
          item.id === action.evalId ? { ...item, cause: action.cause } : item,
        ),
      };
    case 'SET_EVAL_NOTE':
      return {
        ...state,
        evalCases: state.evalCases.map((item) => {
          if (item.id !== action.evalId) return item;
          const baseReview = item.humanReview ?? {
            verdict: item.reviewState === 'Fail' ? 'Fail' : 'Pass',
            rootCause: '无',
            comment: '',
            reviewedAt: new Date().toISOString(),
            reviewer: '运营复核员',
          };
          return {
            ...item,
            humanReview: {
              ...baseReview,
              comment: action.note,
              reviewedAt: new Date().toISOString(),
            },
          };
        }),
      };
    case 'ADD_EVAL_CASE':
      return { ...state, evalCases: [action.item, ...state.evalCases] };
    case 'UPDATE_EVAL_CASE':
      return {
        ...state,
        evalCases: state.evalCases.map((item) =>
          item.id === action.item.id ? action.item : item,
        ),
      };
    case 'ADD_VOB_SAMPLE':
      return { ...state, vobSamples: [action.sample, ...state.vobSamples] };
    case 'UPDATE_VOB_SAMPLE':
      return {
        ...state,
        vobSamples: state.vobSamples.map((item) =>
          item.id === action.id ? { ...item, ...action.patch } : item,
        ),
      };
    case 'LINK_VOB_EVAL':
      return {
        ...state,
        vobSamples: state.vobSamples.map((item) =>
          item.id === action.vobId ? { ...item, linkedEvalId: action.evalId } : item,
        ),
      };
    case 'SAVE_TAG_RULES':
      return { ...state, tagRules: action.rules };
    case 'SET_ACTION_STATUS':
      return {
        ...state,
        actionItems: state.actionItems.map((item) =>
          item.id === action.actionId ? { ...item, status: action.status } : item,
        ),
      };
    case 'RESET_ALL':
      return createInitialState();
    default:
      return state;
  }
}