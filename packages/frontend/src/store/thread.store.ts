import { create } from 'zustand';
import API from '../services/api';
import type { Thread, ThreadsState } from '../services/types';
import { useAuthStore } from './auth.store';
import { socket } from '../services/socket';

export const useThreadsStore = create<ThreadsState>((set, get) => {
  if (typeof window !== 'undefined') {
    socket.off('thread:new');
    socket.off('thread:thumbUpdated');
    socket.off('thread:like');
    socket.off('reply:new');

    socket.on('thread:new', (thread: Thread) => {
      set((s) => {
        if (s.threads.find((t) => t.id === thread.id)) return s;
        return { threads: [thread, ...s.threads] };
      });
    });

    socket.on('thread:thumbUpdated', ({ threadId, imageThumb }: { threadId: number; imageThumb: string; }) => {
      set((s) => ({
        threads: s.threads.map((t) =>
          t.id === threadId ? { ...t, imageThumb } : t
        ),
      }));
    });

    socket.off('thread:like');
    socket.on('thread:like', ({ threadId, likesCount, userId, action }: { threadId: number; likesCount: number; userId?: number; action?: 'added' | 'removed' }) => {
      set((s) => {
        const currentUserId = useAuthStore.getState().user?.id;
        return {
          threads: s.threads.map((t) => {
            if (t.id !== threadId) return t;
            let newIsLiked = t.isLiked;
            if (userId && currentUserId && userId === currentUserId) {
              newIsLiked = action === 'added';
            }
            return { ...t, likesCount, isLiked: newIsLiked };
          }),
        };
      });
    });

    socket.off('reply:new');
    socket.on('reply:new', (reply: any) => {
      useThreadsStore.setState((s) => {
        if (s.threads.some((t) => (t as any).id === reply.threadId && false)) {
        }

        const alreadyHasThread = s.threads.some((t) => t.id === reply.threadId);
        const newThreads = s.threads.map((t) =>
          t.id === reply.threadId ? { ...t, repliesCount: (t.repliesCount ?? 0) + 1 } : t
        );

        return { threads: newThreads };
      });
    });
  }

  return {
    threads: [],
    loading: false,
    error: null,
    lastFetch: 0,
    inFlight: false,

    fetchThreads: async (opts?: { following?: boolean }) => {
      const MIN_INTERVAL = 2000;
      const now = Date.now();

      if (now - get().lastFetch < MIN_INTERVAL) return;
      if (get().inFlight) return;

      set({ inFlight: true, loading: true, error: null });

      try {
        const url = opts?.following ? `/threads?following=true` : `/threads`;
        const { data } = await API.get(url);
        const newThreads: Thread[] = data.threads ?? [];

        const cur = get().threads;
        try {
          if (JSON.stringify(cur) !== JSON.stringify(newThreads)) {
            set({ threads: newThreads });
          }
        } catch {
          set({ threads: newThreads });
        }
        set({ lastFetch: Date.now() });
      } catch (err: any) {
        set({ error: err?.response?.data?.error || err?.message || String(err) });
      } finally {
        set({ loading: false, inFlight: false });
      }
    },

    createThread: async (content: string) => {
      const auth = useAuthStore.getState();
      const tempId = `temp-${Date.now()}`;

      const optimistic = {
        id: -1,
        content,
        repliesCount: 0,
        createdAt: new Date().toISOString(),
        author: auth.user ? { id: auth.user.id, username: auth.user.username } : undefined,
        tempId,
      } as any;

      set((s) => ({ threads: [optimistic as Thread, ...s.threads] }));

      try {
        const { data } = await API.post(
          '/threads',
          { content, tempId },
          { headers: { 'x-socket-id': socket.id } }
        );

        const created: Thread = data.thread;

        set((s) => ({
          threads: [created, ...s.threads.filter((t: any) => t.tempId !== tempId)],
        }));
      } catch (err: any) {
        set((s) => ({
          threads: s.threads.filter((t: any) => t.tempId !== tempId),
          error: err?.response?.data?.error || err?.message || String(err),
        }));
        throw err;
      }
    }
  };
});