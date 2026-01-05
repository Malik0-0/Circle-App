import React, { JSX, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { formatTimeAgo } from '../../services/utils';
import { useAuthStore } from '../../store/auth.store';
import { ThreadDetailType, ReplyType } from '../../services/types';
import { useThreadsStore } from '../../store/thread.store';
import { socket } from '../../services/socket';
import Avatar from '../../components/Avatars';

export default function ThreadDetail(): JSX.Element {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [thread, setThread] = useState<ThreadDetailType | null>(null);
  const [replies, setReplies] = useState<ReplyType[]>([]);
  const [loading, setLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [posting, setPosting] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);

  const token = useAuthStore((s) => s.token);
  const authUser = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    (async () => {
      try {
        const [{ data: threadData }, { data: repliesData }] = await Promise.all([
          API.get(`/threads/${id}`),
          API.get(`/threads/${id}/replies`),
        ]);
        setThread(threadData.thread);
        setReplies(repliesData.replies ?? []);
      } catch (err) {
        console.error('fetch thread detail error', err);
      } finally {
        setLoading(false);
      }
    })();

    const replyHandler = (reply: any) => {
      if (!reply) return;
      if (Number(id) !== reply.threadId) return;

      setReplies((s) => {
        if (s.some((r) => r.id === reply.id)) return s;

        if (reply.tempId) {
          const hasTemp = s.find((r) => (r as any).tempId === reply.tempId);
          if (hasTemp) {
            return s.map((r) => ((r as any).tempId === reply.tempId ? reply : r));
          }
        }

        const optimisticIdx = s.findIndex((r) => (r as any).id === -1 && r.content === reply.content && r.author?.id === reply.author?.id);
        if (optimisticIdx !== -1) {
          return s.map((r, idx) => (idx === optimisticIdx ? reply : r));
        }

        return [reply, ...s];
      });

      useThreadsStore.setState((s) => ({
        threads: s.threads.map((t) => (t.id === reply.threadId ? { ...t, repliesCount: (t.repliesCount ?? 0) + 1 } : t)),
      }));
    };

    socket.on('reply:new', replyHandler);
    return () => {
      socket.off('reply:new', replyHandler);
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const likeHandler = (payload: any) => {
      if (!payload) return;
      if (Number(id) !== payload.threadId) return;

      setThread((prev) => {
        if (!prev) return prev;
        const updatedLikesCount = typeof payload.likesCount === 'number' ? payload.likesCount : prev.likesCount;
        const isMyAction = payload.userId === authUser?.id;
        const updatedIsLiked = isMyAction ? payload.action === 'added' : prev.isLiked;

        return {
          ...prev,
          likesCount: updatedLikesCount,
          isLiked: updatedIsLiked,
        };
      });

      useThreadsStore.setState((s) => ({
        threads: s.threads.map((t) =>
          t.id === payload.threadId
            ? {
              ...t,
              likesCount: typeof payload.likesCount === 'number' ? payload.likesCount : (t.likesCount ?? 0) + (payload.action === 'added' ? 1 : -1),
              isLiked: payload.userId === authUser?.id ? payload.action === 'added' : t.isLiked,
            }
            : t
        ),
      }));
    };

    socket.on('thread:like', likeHandler);
    return () => {
      socket.off('thread:like', likeHandler);
    };
  }, [id, authUser?.id]);

  const onPostReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!replyText.trim()) return;
    if (!id) return;
    setPosting(true);

    const tempId = `rtemp-${Date.now()}`;
    const user = useAuthStore.getState().user;
    const optimisticReply = {
      id: -1,
      threadId: Number(id),
      content: replyText,
      createdAt: new Date().toISOString(),
      author: user ? { id: user.id, username: user.username, photoProfile: user.photoProfile } : undefined,
      tempId,
    } as any;

    setReplies((s) => [optimisticReply, ...s]);
    setReplyText('');

    try {
      const { data } = await API.post(
        `/threads/${id}/replies`,
        { content: optimisticReply.content, tempId },
        { headers: { 'x-socket-id': socket.id } }
      );

      const createdReply = data.reply;

      setReplies((s) => [createdReply, ...s.filter((r) => (r as any).tempId !== tempId)]);

      useThreadsStore.setState((s) => ({
        threads: s.threads.map((t) =>
          t.id === Number(id) ? { ...t, repliesCount: (t.repliesCount ?? 0) + 1 } : t
        ),
      }));
    } catch (err: any) {
      setReplies((s) => s.filter((r) => (r as any).tempId !== tempId));
      console.error('post reply failed', err);
      alert(err?.response?.data?.error ?? 'Failed to post reply');
    } finally {
      setPosting(false);
    }
  };

  const onToggleLike = async () => {
    if (!thread?.id) return;
    if (likeLoading) return;
    setLikeLoading(true);

    const prevLiked = !!thread.isLiked;
    const prevLikes = thread.likesCount ?? 0;

    setThread((t) =>
      t
        ? {
          ...t,
          isLiked: !prevLiked,
          likesCount: prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1,
        }
        : t
    );

    try {
      if (!prevLiked) {
        await API.post(`/threads/${thread.id}/like`, null, { headers: { 'x-socket-id': socket.id } });
      } else {
        await API.delete(`/threads/${thread.id}/like`, { headers: { 'x-socket-id': socket.id } });
      }

      useThreadsStore.setState((s) => {
        return {
          threads: s.threads.map((tt) =>
            tt.id === thread.id
              ? {
                ...tt,
                isLiked: !prevLiked,
                likesCount: prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1,
              }
              : tt
          ),
        };
      });
    } catch (err) {
      console.error('like action failed', err);
      setThread((t) =>
        t
          ? {
            ...t,
            isLiked: prevLiked,
            likesCount: prevLikes,
          }
          : t
      );
      alert('Failed to update like. Please try again.');
    } finally {
      setLikeLoading(false);
    }
  };

  if (loading) return <div className="p-6 text-center text-gray-400">Loading thread…</div>;
  if (!thread) return <div className="p-6 text-center text-gray-400">Thread not found.</div>;

  return (
    <div className="min-h-screen px-4 md:px-8 py-8">
      <div className="max-w-3xl mx-auto">
        <button onClick={() => nav(-1)} className="mb-4 text-sm text-gray-400 hover:underline">← Back</button>

        <article className="bg-[color:var(--card)] rounded-2xl p-6 card-shadow border border-[rgba(255,255,255,0.03)]">
          <header className="flex items-start gap-4">
            <Avatar src={thread.author?.photoProfile ?? null} name={thread.author?.username} size={48} />

            <div className="flex-1">
              <div className="flex items-center gap-2">
                <div className="font-semibold text-white">{thread.author?.fullName ?? thread.author?.username}</div>
                <div className="text-sm text-gray-400">@{thread.author?.username}</div>
                <div className="text-sm text-gray-500">·</div>
                <div className="text-sm text-gray-400">{formatTimeAgo(thread.createdAt)}</div>
              </div>

              <div className="mt-3 text-white whitespace-pre-line break-words">{thread.content}</div>

              {thread.image && (
                <div className="mt-3 rounded-lg overflow-hidden border border-[rgba(255,255,255,0.03)]">
                  <img src={thread.image} alt="original" className="w-full object-contain" />
                </div>
              )}

              <div className="mt-4 text-sm text-gray-300 flex items-center gap-4">
                <button
                  onClick={onToggleLike}
                  disabled={likeLoading}
                  className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[rgba(255,255,255,0.02)]"
                  aria-pressed={!!thread.isLiked}
                >
                  <span className={`inline-block w-5 h-5 ${thread.isLiked ? 'text-red-500' : 'text-gray-300'}`}>
                    {thread.isLiked ? '♥' : '♡'}
                  </span>
                  <span className={`${thread.isLiked ? 'text-red-400' : 'text-gray-300'}`}>{thread.likesCount ?? 0} likes</span>
                </button>

                <div>💬 {thread.repliesCount ?? replies.length} Replies</div>
              </div>
            </div>
          </header>
        </article>

        <div className="mt-6 bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]">
          {token ? (
            <form onSubmit={onPostReply}>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold shrink-0">
                  <Avatar src={useAuthStore.getState().user?.photoProfile ?? null} name={useAuthStore.getState().user?.username} size={48} />
                </div>
                <div className="flex-1">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    rows={2}
                    className="w-full resize-none bg-transparent border-none text-base placeholder:text-gray-400 text-white focus:outline-none px-0 py-1"
                  />
                </div>
                <div className="flex items-center">
                  <button
                    type="submit"
                    disabled={posting}
                    className="py-2 px-4 rounded-full bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-60"
                  >
                    {posting ? 'Posting…' : 'Reply'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="text-center text-gray-400">You must be logged in to reply.</div>
          )}
        </div>

        <div className="mt-6 space-y-4">
          {replies.length === 0 ? (
            <div className="text-center text-gray-400">No replies yet.</div>
          ) : (
            replies.map((r) => (
              <div key={r.id} className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold shrink-0">
                    <Avatar src={r.author?.photoProfile ?? null} name={r.author?.username} size={40} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <div className="font-semibold text-white">{r.author?.username}</div>
                      <div className="text-sm text-gray-500">·</div>
                      <div className="text-sm text-gray-400">{formatTimeAgo(r.createdAt)}</div>
                    </div>
                    <div className="mt-2 text-gray-200">{r.content}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}