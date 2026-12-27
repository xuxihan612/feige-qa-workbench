export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  /** 0 表示不自动消失 */
  duration: number;
  action?: ToastAction;
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
  action?: ToastAction;
}

export interface ToastContextValue {
  toasts: ToastMessage[];
  showToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
}