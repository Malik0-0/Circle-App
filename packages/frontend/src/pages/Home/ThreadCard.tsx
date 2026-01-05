import { useEffect, useState } from 'react';
import { useThreadsStore } from '../../store/thread.store';
import API from '../../services/api';
import { formatTimeAgo } from '../../services/utils';
import { Thread } from '../../services/types';
import { useNavigate } from "react-router-dom";

export default function ThreadCard({ t }: { t: Thread }) {
  const [likeLoading, setLikeLoading] = useState(false);
  const nav = useNavigate();

  const goDetail = () => {
    if (!t.id) return;
    nav(`/threads/${t.id}`);
  };

  const [likes, setLikes] = useState<number>(t.likesCount ?? 0);
  const [replies] = useState<number>(t.repliesCount ?? 0);
  const [liked, setLiked] = useState<boolean>(!!t.isLiked);

  const [showImageUrl, setShowImageUrl] = useState<string | null>(t.imageThumb ?? t.image ?? null);
  const [processing, setProcessing] = useState<boolean>(!!t.image && !t.imageThumb);

  useEffect(() => {
    setShowImageUrl((prev) => {
      if (t.imageThumb) return t.imageThumb;
      if (prev) return prev;
      return t.image ?? null;
    });
    setProcessing(!!t.image && !t.imageThumb);
    setLikes(t.likesCount ?? 0);
    setLiked(!!t.isLiked);
  }, [t.image, t.imageThumb, t.likesCount, t.isLiked]);

  useEffect(() => {
    if (!t.id) return;
    if (!t.image) return;
    if (t.imageThumb) return;

    let canceled = false;
    const interval = setInterval(async () => {
      if (canceled) return;
      try {
        const updated = useThreadsStore.getState().threads.find((x) => x.id === t.id);
        if (updated?.imageThumb) {
          setShowImageUrl(updated.imageThumb);
          setProcessing(false);
          clearInterval(interval);
        }
      } catch (err) {
      }
    }, 3000)

    return () => {
      canceled = true;
      clearInterval(interval);
    };
  }, [t.id, t.image, t.imageThumb]);

  const onToggleLike = async () => {
    if (!t.id) return;
    setLikeLoading(true);
    const prevLiked = liked;
    const prevLikes = likes;

    setLiked(!prevLiked);
    setLikes(prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1);

    try {
      if (!prevLiked) {
        await API.post(`/threads/${t.id}/like`);
      } else {
        await API.delete(`/threads/${t.id}/like`);
      }
    } catch (err) {
      console.error('like action failed', err);
      setLiked(prevLiked);
      setLikes(prevLikes);
    } finally {
      setLikeLoading(false);
    }
  };

  return (
    <article className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]" onClick={goDetail}>
      <header className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-full bg-gray-600 overflow-hidden flex-shrink-0">
          {t.author?.photoProfile ? (
            <img src={t.author.photoProfile} alt={t.author.username} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-gray-700 to-gray-600 flex items-center justify-center text-white font-bold">
              {t.author?.username?.[0]?.toUpperCase() ?? 'U'}
            </div>
          )}
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2">
            <div className="font-semibold text-white">{t.author?.fullName ?? t.author?.username}</div>
            <div className="text-sm text-gray-400">@{t.author?.username}</div>
            <div className="text-sm text-gray-500">·</div>
            <div className="text-sm text-gray-400">{formatTimeAgo(t.createdAt)}</div>
          </div>

          <div className="mt-3 mr-5 text-white whitespace-pre-line break-words break-all">
            {t.content}
          </div>

          {showImageUrl && (
            <div className="mt-3 mr-5 rounded-lg overflow-hidden border border-[rgba(255,255,255,0.03)] relative">
              <img
                src={showImageUrl}
                alt="thread image"
                className="w-full max-h-[540px] object-contain mx-auto"
                style={{ display: 'block' }}
              />
              {processing && (
                <div className="absolute inset-0 flex items-center justify-center bg-[rgba(0,0,0,0.45)]">
                  <div className="text-sm text-gray-200">Processing image…</div>
                </div>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center gap-4 text-sm text-gray-300">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike();
              }}
              disabled={likeLoading}
              className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[rgba(255,255,255,0.02)]"
            >
              <span className={`inline-block w-5 h-5 ${liked ? 'text-red-500' : 'text-gray-300'}`}>
                {liked ? '♥' : '♡'}
              </span>
              <span className={`${liked ? 'text-red-400' : 'text-gray-300'}`}>{likes} likes</span>
            </button>

            <button className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[rgba(255,255,255,0.02)]" onClick={(e) => { e.stopPropagation();  goDetail();}}>
              <span className="inline-block w-5 h-5">💬</span>
              <span>{replies} Replies</span>
            </button>
          </div>
        </div>
      </header>
    </article>
  );
}