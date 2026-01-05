import { Thread } from '../services/types';
import { useNavigate } from 'react-router-dom';

export default function UserThreads({ threads }: { threads: Thread[] }) {
  const nav = useNavigate();

  if (!threads || threads.length === 0) {
    return <div className="text-gray-400">No posts yet.</div>;
  }

  return (
    <ul className="space-y-4">
      {threads.map((t) => (
        <li key={t.id} className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)] cursor-pointer" onClick={() => nav(`/threads/${t.id}`)}>
            <div className="text-sm text-gray-400">@{t.author?.username} · {new Date(t.createdAt).toLocaleString()}</div>
            <div className="mt-2 text-white whitespace-pre-line break-words">{t.content}</div>
            {(() => {
                const imgSrc = (t.imageThumb ?? t.image) ?? undefined;
                if (!imgSrc) return null;
                return (
                    <div className="mt-3 rounded overflow-hidden">
                        <img src={imgSrc} alt="thumb" className="w-full max-h-72 object-contain" />
                    </div>
                );
            })()}
        </li>
      ))}
    </ul>
  );
}