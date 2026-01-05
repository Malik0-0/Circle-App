import { useEffect, useState, useCallback } from 'react';
import API from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import ProfileModal from '../../components/ProfileModal';
import { socket } from '../../services/socket';
import { FollowUser } from '../../services/types';

export default function FollowsPage() {
  const authUser = useAuthStore((s) => s.user);
  const [type, setType] = useState<'followers' | 'following'>('followers');
  const [list, setList] = useState<FollowUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalUser, setModalUser] = useState<FollowUser | null>(null);
  const [inFlightFollow, setInFlightFollow] = useState<Record<number, boolean>>({});

  const fetchList = useCallback(async () => {
    if (!authUser) return;
    setLoading(true);
    try {
      const { data } = await API.get(`/follows?type=${type}&limit=200`);
      setList(data || []);
    } catch (err) {
      console.error('fetch follows failed', err);
    } finally {
      setLoading(false);
    }
  }, [type, authUser]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!authUser) return;
    const handler = (payload: any) => {
      const { action, followerId, targetUserId, followersCount, followingCount } = payload;

      setList((prev) =>
        prev.map((u) => {
          if (u.id !== targetUserId && u.id !== followerId) return u;

          if (u.id === targetUserId) {
            return {
              ...u,
              followersCount: typeof followersCount === 'number' ? followersCount : u.followersCount,
              isFollowing: action === 'followed' ? true : action === 'unfollowed' ? false : u.isFollowing,
            };
          }
          if (u.id === followerId) {
            return {
              ...u,
              followingCount: typeof followingCount === 'number' ? followingCount : u.followingCount,
            };
          }
          return u;
        })
      );

      setModalUser((m) => {
        if (!m) return m;
        if (m.id === targetUserId) {
          return {
            ...m,
            followersCount: typeof followersCount === 'number' ? followersCount : m.followersCount,
            isFollowing: action === 'followed' ? true : action === 'unfollowed' ? false : m.isFollowing,
          };
        }
        return m;
      });
    };

    socket.on('user:follow', handler);
    return () => {
      socket.off('user:follow', handler);
    };
  }, [authUser]);

  const openModalFor = async (u: FollowUser) => {
    try {
      const { data } = await API.get(`/profile/${u.username}`);
      const enhanced = { ...(data as any), isFollowing: (u.isFollowing ?? data.isFollowing ?? false) };
      setModalUser(enhanced);
      setModalOpen(true);
    } catch (err) {
      console.warn('failed to fetch profile for modal', err);
      setModalUser(u);
      setModalOpen(true);
    }
  };

  const onModalClose = (updated?: any) => {
    setModalOpen(false);
    setModalUser(null);
    if (updated) {
      setList((prev) =>
        prev.map((p) =>
          p.id === updated.id
            ? {
              ...p,
              isFollowing: updated.isFollowing ?? p.isFollowing,
              followersCount: updated.followersCount ?? p.followersCount,
            }
            : p
        )
      );
    }
  };

  const follow = async (targetId: number) => {
    if (!authUser) return;
    const prev = list;

    setInFlightFollow((s) => ({ ...s, [targetId]: true }));
    setList((l) =>
      l.map((u) =>
        u.id === targetId
          ? { ...u, isFollowing: true, followersCount: (u.followersCount ?? 0) + 1 }
          : u
      )
    );

    if (modalUser?.id === targetId) {
      setModalUser((m) =>
        m ? { ...m, isFollowing: true, followersCount: (m.followersCount ?? 0) + 1 } : m
      );
    }

    try {
      await API.post('/follows', { targetUserId: targetId });
    } catch (err) {
      console.warn('follow failed', err);
      setList(prev);
      if (modalUser?.id === targetId) {
        setModalUser((m) => (m ? { ...m, isFollowing: false, followersCount: Math.max((m.followersCount ?? 1) - 1, 0) } : m));
      }
      alert('Failed to follow');
    } finally {
      setInFlightFollow((s) => ({ ...s, [targetId]: false }));
    }
  };

  const unfollow = async (targetId: number) => {
    if (!authUser) return;
    const prev = list;

    setInFlightFollow((s) => ({ ...s, [targetId]: true }));
    setList((l) =>
      l.map((u) =>
        u.id === targetId
          ? { ...u, isFollowing: false, followersCount: Math.max((u.followersCount ?? 1) - 1, 0) }
          : u
      )
    );

    if (modalUser?.id === targetId) {
      setModalUser((m) =>
        m ? { ...m, isFollowing: false, followersCount: Math.max((m.followersCount ?? 1) - 1, 0) } : m
      );
    }

    try {
      await API.delete(`/follows/${targetId}`);
    } catch (err) {
      console.warn('unfollow failed', err);
      setList(prev);
      if (modalUser?.id === targetId) {
        setModalUser((m) => (m ? { ...m, isFollowing: true, followersCount: (m.followersCount ?? 0) + 1 } : m));
      }
      alert('Failed to unfollow');
    } finally {
      setInFlightFollow((s) => ({ ...s, [targetId]: false }));
    }
  };

  return (
    <div className="p-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">Follows</h1>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setType('followers')}
            className={`px-4 py-2 rounded ${type === 'followers' ? 'bg-[rgba(255,255,255,0.03)]' : ''}`}
          >
            Followers
          </button>
          <button
            onClick={() => setType('following')}
            className={`px-4 py-2 rounded ${type === 'following' ? 'bg-[rgba(255,255,255,0.03)]' : ''}`}
          >
            Following
          </button>
        </div>

        <div className="bg-[color:var(--card)] rounded-2xl p-4">
          {loading ? (
            <div className="text-gray-400">Loading…</div>
          ) : list.length === 0 ? (
            <div className="text-gray-400">No users</div>
          ) : (
            <ul className="space-y-3">
              {list.map((u) => (
                <li key={u.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => openModalFor(u)}>
                    <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold overflow-hidden">
                      {u.photoProfile ? <img src={u.photoProfile} alt={u.username} className="w-full h-full object-cover" /> : <span>{(u.username ?? 'U')[0].toUpperCase()}</span>}
                    </div>
                    <div>
                      <div className="font-medium text-white">
                        {u.fullName ?? `${u.username}#${String(u.username ? Number(String(u.username).length ? (u.username.charCodeAt(0) + u.username.charCodeAt(u.username.length - 1)) : 0) : 0)}`}
                      </div>
                      <div className="text-xs text-gray-400">@{u.username}</div>
                    </div>
                  </div>

                  <div>
                    <button
                      onClick={() => (u.isFollowing ? unfollow(u.id) : follow(u.id))}
                      disabled={!!inFlightFollow[u.id]}
                      className={`px-3 py-1 rounded-full transition ${u.isFollowing ? 'bg-transparent text-gray-200 border border-[rgba(255,255,255,0.08)]' : 'bg-transparent text-white border border-[rgba(255,255,255,0.06)] hover:brightness-105'} ${!!inFlightFollow[u.id] ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      {u.isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ProfileModal open={modalOpen} mode="view" user={modalUser ?? undefined} onClose={onModalClose} />
    </div>
  );
}
