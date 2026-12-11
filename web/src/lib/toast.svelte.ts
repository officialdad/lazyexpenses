// Minimal toast stack. Auto-dismisses. No library — add svelte-sonner only if we ever
// need stacking limits or swipe-to-dismiss.
export type ToastKind = 'info' | 'error';
export interface ToastAction {
  label: string;
  run: () => void;
}
export interface Toast {
  id: number;
  msg: string;
  kind: ToastKind;
  /** A second line, e.g. the digits that went on the clipboard, so the user can read what they got. */
  detail?: string;
  action?: ToastAction;
}

let _id = 0;
export const toasts = $state<Toast[]>([]);

export function dismiss(id: number): void {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}

export function toast(
  msg: string,
  kind: ToastKind = 'info',
  ms = 2500,
  extra: { detail?: string; action?: ToastAction } = {}
): number {
  const id = ++_id;
  toasts.push({ id, msg, kind, ...extra });
  setTimeout(() => dismiss(id), ms);
  return id;
}
