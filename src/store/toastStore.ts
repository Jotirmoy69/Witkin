import { create } from 'zustand';

export type ToastTone = 'error' | 'info';

interface ToastState {
  message: string | null;
  tone: ToastTone;
  show: (message: string, tone?: ToastTone) => void;
  dismiss: () => void;
}

let dismissTimer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  tone: 'info',
  show: (message, tone = 'info') => {
    if (dismissTimer) clearTimeout(dismissTimer);
    set({ message, tone });
    dismissTimer = setTimeout(() => set({ message: null }), 5_000);
  },
  dismiss: () => {
    if (dismissTimer) clearTimeout(dismissTimer);
    dismissTimer = null;
    set({ message: null });
  },
}));

export const toast = {
  error: (message: string) => useToastStore.getState().show(message, 'error'),
  info: (message: string) => useToastStore.getState().show(message, 'info'),
  dismiss: () => useToastStore.getState().dismiss(),
};