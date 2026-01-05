import { useNavigate } from 'react-router-dom';

export default function SearchResults({ results, type }: { results: any[]; type: 'users' | 'threads' }) {
  const nav = useNavigate();

  if (type === 'users') {
    // GET user
    return (
      <ul className="space-y-3">
        {results.map((u: any) => (
          <li key={u.id} className="flex items-center justify-between bg-[color:var(--card)] p-3 rounded-lg border border-[rgba(255,255,255,0.02)]">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => nav(`/profile/${u.username}`)}>
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-700 flex items-center justify-center text-white font-bold">
                {u.photoProfile ? <img src={u.photoProfile} alt={u.username} className="w-full h-full object-cover" /> : <span>{(u.username ?? 'U')[0].toUpperCase()}</span>}
              </div>
              <div>
                <div className="font-medium text-white">{u.displayName ?? u.fullName ?? u.username}</div>
                <div className="text-xs text-gray-400">@{u.username}</div>
              </div>
            </div>
            <div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  // GET threads
  return (
    <ul className="space-y-3">
      {results.map((t: any) => (
        <li key={t.id} className="bg-[color:var(--card)] p-4 rounded-lg border border-[rgba(255,255,255,0.02)] cursor-pointer" onClick={() => nav(`/threads/${t.id}`)}>
          <div className="text-sm text-gray-400">@{t.author?.username} · {new Date(t.createdAt).toLocaleString()}</div>
          <div className="mt-1 text-white">{t.content}</div>
          {t.imageThumb || t.image ? (
            <div className="mt-3">
              <img src={t.imageThumb ?? t.image} alt="thumb" className="w-full max-h-56 object-contain" />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}