import { useState, useEffect } from 'react';
import API from '../../services/api';
import Avatar from '../../components/Avatars';
import { Thread } from '../../services/types';
import { useDebouncedValue } from '../../services/hooks';
import ProfileModal from '../../components/ProfileModal';
import { useNavigate } from 'react-router-dom';

export default function SearchPage() {
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q, 400);

  const [tab, setTab] = useState<'all' | 'users' | 'threads'>('all');
  const [users, setUsers] = useState<any[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalUser, setModalUser] = useState<any | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    if (!debouncedQ || debouncedQ.trim().length === 0) {
      setUsers([]);
      setThreads([]);
      setError(null);
      return;
    }

    let canceled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await API.get(`/search?q=${encodeURIComponent(debouncedQ)}&limit=20`);
        if (canceled) return;
        setUsers(data.users ?? []);
        setThreads(data.threads ?? []);
      } catch (err: any) {
        if (canceled) return;
        console.warn('search failed', err);
        const msg = err?.response?.data?.error ?? err?.message ?? 'Search failed';
        setError(String(msg));
        setUsers([]);
        setThreads([]);
      } finally {
        if (!canceled) setLoading(false);
      }
    })();

    return () => {
      canceled = true;
    };
  }, [debouncedQ]);

  function openUserModal(u: any) {
    setModalUser(u);
    setModalOpen(true);
  }

  function onModalClose(updated?: any) {
    setModalOpen(false);
    setModalUser(null);

    if (updated) {
      setUsers((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    }
  }

  return (
    <div>
      <div className="mt-6">
        <div className="bg-[color:var(--card)] rounded-2xl p-4 w-full max-w-2xl">
          <div className="flex items-center gap-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search users or threads..."
              className="flex-1 p-3 rounded bg-[rgba(255,255,255,0.02)] text-white"
              autoFocus
            />
            <button onClick={() => { setQ(''); setUsers([]); setThreads([]); }} className="text-sm text-gray-400">Clear</button>
          </div>

          <div className="mt-3 flex gap-3">
            <button onClick={() => setTab('all')} className={`px-3 py-1 rounded ${tab === 'all' ? 'bg-[rgba(255,255,255,0.03)]' : ''}`}>All</button>
            <button onClick={() => setTab('users')} className={`px-3 py-1 rounded ${tab === 'users' ? 'bg-[rgba(255,255,255,0.03)]' : ''}`}>Users</button>
            <button onClick={() => setTab('threads')} className={`px-3 py-1 rounded ${tab === 'threads' ? 'bg-[rgba(255,255,255,0.03)]' : ''}`}>Threads</button>
          </div>

          <div className="mt-4">
            {loading && <div className="text-gray-400">Searching…</div>}
            {error && <div className="text-red-400">Error: {error}</div>}

            {!loading && !error && debouncedQ && (
              <>
                {tab !== 'threads' && (
                  <section className="mb-6">
                    <h4 className="text-white font-semibold mb-2">Users</h4>
                    {users.length === 0 ? <div className="text-gray-400">No users</div> : (
                      <ul className="space-y-3">
                        {users.map(u => (
                          <li
                            key={u.id}
                            className="flex items-center gap-3 p-3 rounded hover:bg-[rgba(255,255,255,0.01)] cursor-pointer"
                            onClick={() => openUserModal(u)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter') openUserModal(u); }}
                          >
                            <Avatar src={u.photoProfile ?? null} name={u.username} size={48} />
                            <div>
                              <div className="font-medium text-white">{u.fullName ?? u.username}</div>
                              <div className="text-xs text-gray-400">@{u.username} · {u.followersCount ?? 0} followers</div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}

                {tab !== 'users' && (
                  <section>
                    <h4 className="text-white font-semibold mb-2">Threads</h4>
                    {threads.length === 0 ? <div className="text-gray-400">No threads</div> : (
                      <ul className="space-y-3">
                        {threads.map(t => (
                          <li
                            key={t.id}
                            className="bg-[color:var(--card)] rounded-2xl p-3 cursor-pointer hover:shadow-md"
                            onClick={() => navigate(`/threads/${t.id}`)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/threads/${t.id}`); }}
                          >
                            <div className="text-sm text-gray-400">@{t.author?.username} · {new Date(t.createdAt).toLocaleString()}</div>
                            <div className="mt-2 text-white">{t.content}</div>
                            {(t.imageThumb || t.image) && (
                              <div className="mt-2">
                                <img src={(t.imageThumb ?? t.image) ?? undefined} alt="thumb" className="w-full max-h-72 object-contain" />
                              </div>
                            )}
                            <div className="mt-2 text-xs text-gray-400">{t.likesCount ?? 0} likes · {t.repliesCount ?? 0} replies</div>
                            <hr />
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
              </>
            )}

            {!debouncedQ && <div className="text-gray-400">Start typing to search users & threads.</div>}
          </div>
        </div>
      </div>

      <ProfileModal open={modalOpen} mode="view" user={modalUser ?? undefined} onClose={onModalClose} />
    </div>
  );
}