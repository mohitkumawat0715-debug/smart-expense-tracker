import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types/api';

type ThemeMode = 'light' | 'dark';

interface AuthState {
  user: User | null;
  token: string | null;
  displayCurrency: string;
  theme: ThemeMode;
  autoCategorizedIds: string[];
  login: (user: User, token: string) => void;
  setToken: (token: string | null) => void;
  logout: () => void;
  setDisplayCurrency: (currency: string) => void;
  toggleTheme: () => void;
  markAutoCategorized: (transactionId: string) => void;
}

function applyThemeClass(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      displayCurrency: 'INR',
      theme: 'light',
      autoCategorizedIds: [],

      login: (user, token) =>
        set({
          user,
          token,
          displayCurrency: user.baseCurrency || 'INR',
        }),

      setToken: (token) => set({ token }),

      logout: () =>
        set({
          user: null,
          token: null,
          autoCategorizedIds: [],
        }),

      setDisplayCurrency: (displayCurrency) => set({ displayCurrency }),

      toggleTheme: () => {
        const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
        applyThemeClass(next);
        set({ theme: next });
      },

      markAutoCategorized: (transactionId) =>
        set((state) => ({
          autoCategorizedIds: state.autoCategorizedIds.includes(transactionId)
            ? state.autoCategorizedIds
            : [...state.autoCategorizedIds, transactionId],
        })),
    }),
    {
      name: 'smart-expense-auth',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyThemeClass(state.theme);
        }
      },
    }
  )
);
