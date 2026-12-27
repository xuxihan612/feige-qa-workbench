import { X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

export function ToastRegion() {
  const { toasts, dismissToast } = useToast();

  return (
    <div className="toast-region" role="region" aria-label="系统通知" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
          <div className="toast__content">
            <p className="toast__title">{toast.title}</p>
            {toast.description !== undefined ? (
              <p className="toast__description">{toast.description}</p>
            ) : null}
          </div>
          {toast.action !== undefined ? (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                toast.action?.onClick();
                dismissToast(toast.id);
              }}
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            className="toast__close"
            aria-label="关闭通知"
            onClick={() => dismissToast(toast.id)}
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}