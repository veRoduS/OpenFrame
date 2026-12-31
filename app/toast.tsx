import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

// A small app-wide toast queue. Any component can call toast(); the single
// <Toaster /> in the workspace shell renders the stack.
export type ToastTone = 'success' | 'error';
type Toast = { id: number; message: string; tone: ToastTone };
let nextId = 1;
let toasts: Toast[] = [];
const listeners = new Set<(items: Toast[]) => void>();
const emit = () => listeners.forEach((listener) => listener(toasts));

export function dismissToast(id: number) {
  toasts = toasts.filter((item) => item.id !== id);
  emit();
}

export function toast(message: string, tone: ToastTone = 'success') {
  if (!message) return;
  const id = nextId++;
  // Keep at most three visible so a burst of saves never covers the page.
  toasts = [
    ...toasts.filter((item) => item.message !== message),
    {
      id,
      message,
      tone,
    },
  ].slice(-3);
  emit();
  setTimeout(() => dismissToast(id), tone === 'error' ? 8000 : 4500);
}

// "Delete slide" -> "Slide deleted", "Revoke screen" -> "Screen revoked".
export function completedLabel(actionLabel: string) {
  const [verb, ...rest] = actionLabel.trim().split(/\s+/);
  const noun = rest.join(' ');
  if (!verb || !noun) return 'Done';
  const past = /e$/i.test(verb) ? `${verb}d` : `${verb}ed`;
  return `${noun[0].toUpperCase()}${noun.slice(1)} ${past.toLowerCase()}`;
}

export function Toaster() {
  const [items, setItems] = useState(toasts);
  useEffect(() => {
    listeners.add(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);
  if (!items.length) return null;
  return (
    <div className="toast-stack" aria-live="polite">
      {items.map((item) => (
        <output
          key={item.id}
          className={`toast ${item.tone}`}
          role={item.tone === 'error' ? 'alert' : 'status'}
        >
          {item.tone === 'error' ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{item.message}</span>
          <button
            type="button"
            className="toast-dismiss"
            aria-label="Dismiss"
            onClick={() => dismissToast(item.id)}
          >
            <X size={16} />
          </button>
        </output>
      ))}
    </div>
  );
}
