import React, { JSX, useState, useEffect } from 'react';
import API from '../services/api';
import { useAuthStore } from '../store/auth.store';
import { useThreadsStore } from '../store/thread.store';
import { HiOutlinePhoto } from 'react-icons/hi2';
import Avatar from './Avatars';

type ThreadFormProps = {
  onClose?: () => void;
};

export default function ThreadForm({ onClose }: ThreadFormProps): JSX.Element {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const token = useAuthStore((s) => s.token);
  const createThread = useThreadsStore((s) => s.createThread);
  const setThreadsState = useThreadsStore.setState;

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() && !file) return;

    setLoading(true);
    try {
      if (file) {
        const form = new FormData();
        form.append('content', text);
        form.append('image', file);

        const { data } = await API.post('/threads', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });

        if (data?.thread) {
          setThreadsState((s: any) => ({ threads: [data.thread, ...s.threads] }));
        }

      } else {
        await createThread(text);
      }

      setText('');
      setFile(null);

      onClose?.();
    } catch (err: any) {
      console.error(err);
      const msg = err?.response?.data?.error ?? 'Failed to post';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const avatarInitial =
    useAuthStore.getState().user?.username?.[0]?.toUpperCase() ?? 'U';

  if (!token) {
    return (
      <div className="bg-[color:var(--card)] rounded-2xl p-4 mb-4 text-center text-gray-300">
        You must be logged in to post.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl p-4">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-full bg-gray-700 flex items-center justify-center text-white font-bold shrink-0">
          <Avatar src={useAuthStore.getState().user?.photoProfile ?? null} name={useAuthStore.getState().user?.username} size={48} />
        </div>

        <div className="flex-1">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What is happening?!"
            rows={1}
            className="w-full resize-none bg-transparent border-none text-2xl leading-tight placeholder:text-gray-400 text-white focus:outline-none px-0 py-1 whitespace-pre-line break-words"
            style={{ minHeight: 48 }}
          />

          {preview && (
            <div className="mt-3 rounded-lg overflow-hidden border border-[rgba(255,255,255,0.03)]">
              <img
                src={preview}
                className="w-full max-h-72 object-contain"
                alt="preview"
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-3">
          <div className="flex items-center gap-3">
            <label className="p-2 rounded-lg hover:bg-[rgba(255,255,255,0.02)] cursor-pointer">
              <HiOutlinePhoto className="w-7 h-7 text-green-500" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="py-2 px-4 rounded-full bg-green-600 hover:bg-green-700 text-white font-semibold disabled:opacity-60"
            >
              {loading ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}