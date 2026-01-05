import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import API from '../services/api';
import type { UserSafe, AuthState } from '../services/types';

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      loading: false,
      error: null,

      setToken: (token: string | null) => {
        set({ token });
        if (token) {
          API.defaults.headers.common.Authorization = `Bearer ${token}`;
        } else {
          delete API.defaults.headers.common.Authorization;
        }
      },

      setUser: (u: UserSafe | null) => set({ user: u }),

      login: async (identifier: string, password: string) => {
        set({ loading: true, error: null });
        try {
          const { data } = await API.post('/auth/login', { identifier, password });
          set({ token: data.token, user: data.user, loading: false });
          API.defaults.headers.common.Authorization = `Bearer ${data.token}`;
        } catch (err: any) {
          set({ error: err?.response?.data?.error || err.message, loading: false });
          throw err;
        }
      },

      register: async (username: string, email: string, password: string) => {
        set({ loading: true, error: null });
        try {
          const { data } = await API.post('/auth/register', { username, email, password });
          set({ token: data.token, user: data.user, loading: false });
          API.defaults.headers.common.Authorization = `Bearer ${data.token}`;
        } catch (err: any) {
          set({ error: err?.response?.data?.error || err.message, loading: false });
          throw err;
        }
      },

      logout: () => {
        set({ token: null, user: null, error: null });
        delete API.defaults.headers.common.Authorization;
      
        try {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          localStorage.removeItem('auth-storage');
          localStorage.removeItem('zustand:auth-storage');
        } catch (e) {
          console.warn('logout: failed to remove localStorage keys', e);
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);