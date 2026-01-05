import { create } from 'zustand';
import API from '../services/api';

type SearchType = 'users' | 'threads';

type SearchState = {
  query: string;
  type: SearchType;
  results: any[];
  loading: boolean;
  error: string | null;

  setQuery: (q: string) => void;
  setType: (t: SearchType) => void;
  clear: () => void;
  runSearchImmediate: (q?: string, t?: SearchType) => Promise<void>;
};

let debounceTimer: number | null = null;

export const useSearchStore = create<SearchState>((set, get) => ({
  query: '',
  type: 'users',
  results: [],
  loading: false,
  error: null,

  setQuery: (q: string) => {
    set({ query: q });
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      const { query, type } = get();
      if (!query.trim()) {
        set({ results: [], loading: false, error: null });
        return;
      }
      get().runSearchImmediate(query, type).catch((e) => {
      });
    }, 300);
  },

  setType: (t) => {
    set({ type: t, results: [], error: null });
    const q = get().query;
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      if (!q.trim()) {
        set({ results: [], loading: false, error: null });
        return;
      }
      get().runSearchImmediate(q, t).catch(() => {});
    }, 250);
  },

  clear: () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    set({ query: '', results: [], loading: false, error: null });
  },

  runSearchImmediate: async (q?: string, t?: SearchType) => {
    const query = (q !== undefined ? q : get().query).trim();
    const type = (t !== undefined ? t : get().type) as SearchType;

    if (!query) {
      set({ results: [], loading: false, error: null });
      return;
    }

    set({ loading: true, error: null });

    try {
      const { data } = await API.get(`/search?type=${type}&q=${encodeURIComponent(query)}`);
      const results = data?.results ?? [];
      set({ results, loading: false });
    } catch (err: any) {
      console.error('search failed', err);
      set({ loading: false, error: err?.response?.data?.error ?? String(err) });
    }
  },
}));