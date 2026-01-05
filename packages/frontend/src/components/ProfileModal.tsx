// packages/frontend/src/components/ProfileModal.tsx
import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { useAuthStore } from '../store/auth.store';
import { Props } from '../services/types';

export default function ProfileModal({ open, mode, user, onClose }: Props) {
  const authUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [editing, setEditing] = useState({
    username: '',
    fullName: '',
    bio: '',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [otherUser, setOtherUser] = useState<any | null>(null);

  useEffect(() => {
    if (open) {
      setOtherUser(user ?? null);

      if (mode === 'edit' && user) {
        setEditing({
          username: user.username ?? '',
          fullName: user.fullName ?? '',
          bio: user.bio ?? '',
        });
      }
    } else {
      setOtherUser(null);
      setAvatarFile(null);
      setBannerFile(null);
    }
  }, [open, user, mode]);

  if (!open) return null;

  const isEdit = mode === 'edit';
  const display = otherUser ?? {};

  const usernameForDisplay = display.username ?? '';
  const fallbackNumber = usernameForDisplay
    ? Math.floor(100000 + (usernameForDisplay.length % 900000))
    : Math.floor(100000 + Math.random() * 900000);

  const displayFullName =
    display.fullName && display.fullName.trim().length > 0
      ? display.fullName
      : `${usernameForDisplay || 'user'}#${fallbackNumber}`;

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setAvatarFile(f);
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setBannerFile(f);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (!isEdit) return;
    e?.preventDefault();
    setSaving(true);

    try {
      const form = new FormData();
      form.append('username', editing.username);
      form.append('fullName', editing.fullName);
      form.append('bio', editing.bio ?? '');
      if (avatarFile) form.append('avatar', avatarFile);
      if (bannerFile) form.append('banner', bannerFile);

      const { data } = await API.put('/profile', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // Update auth store and include banner
      setUser({
        id: data.id ?? authUser?.id ?? 0,
        username: data.username,
        email: authUser?.email ?? undefined,
        fullName: data.fullName ?? null,
        photoProfile: data.photoProfile ?? null,
        banner: data.banner ?? null,
        bio: data.bio ?? null,
        displayName: data.displayName ?? undefined,
      });

      // Broadcast event so pages (ProfilePage, RightSideBar, etc.) can react immediately
      try {
        window.dispatchEvent(new CustomEvent('profile:updated', { detail: data }));
      } catch (_) { }

      onClose && onClose(data);
    } catch (err: any) {
      console.error('update profile failed', err);
      const msg = err?.response?.data?.error ?? 'Failed to update profile';
      alert(msg);
    } finally {
      setSaving(false);
      // reset file inputs after save
      setAvatarFile(null);
      setBannerFile(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={() => onClose && onClose()}
      />

      <div className="relative w-full max-w-md bg-[color:var(--card)] rounded-2xl p-4 z-10 border border-[rgba(255,255,255,0.04)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-white">
            {isEdit ? 'Edit profile' : display.username ?? 'Profile'}
          </h3>
          <button
            className="text-sm text-gray-400"
            onClick={() => onClose && onClose()}
          >
            Close
          </button>
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-700 flex items-center justify-center text-white font-bold">
            {display.photoProfile ? (
              <img
                src={display.photoProfile}
                alt={display.username}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{(display.username ?? 'U')[0]?.toUpperCase()}</span>
            )}
          </div>

          <div>
            <div className="text-sm text-gray-300">
              {isEdit ? 'You can update your profile here' : displayFullName}
            </div>
            <div className="text-xs text-gray-400">
              @{display.username ?? 'username'}
            </div>
          </div>
        </div>

        <div className="mb-4 text-sm text-gray-300 flex gap-4">
          <div>
            <span className="font-semibold text-white">
              {display.followingCount ?? 0}
            </span>{' '}
            <span className="text-gray-400">Following</span>
          </div>
          <div>
            <span className="font-semibold text-white">
              {display.followersCount ?? 0}
            </span>{' '}
            <span className="text-gray-400">Followers</span>
          </div>
        </div>

        {isEdit ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-xs text-gray-400">Username</label>
              <input
                value={editing.username}
                onChange={(e) =>
                  setEditing((s) => ({ ...s, username: e.target.value }))
                }
                className="w-full mt-1 p-2 rounded bg-[rgba(255,255,255,0.02)] text-white text-sm"
              />
            </div>

            <div>
              <label className="text-xs text-gray-400">Full name</label>
              <input
                value={editing.fullName}
                onChange={(e) =>
                  setEditing((s) => ({ ...s, fullName: e.target.value }))
                }
                className="w-full mt-1 p-2 rounded bg-[rgba(255,255,255,0.02)] text-white text-sm"
              />
            </div>

            <div>
              <label className="text-xs text-gray-400">Bio</label>
              <textarea
                value={editing.bio}
                onChange={(e) =>
                  setEditing((s) => ({ ...s, bio: e.target.value }))
                }
                className="w-full mt-1 p-2 rounded bg-[rgba(255,255,255,0.02)] text-white text-sm"
              />
            </div>

            <div>
              <label className="text-xs text-gray-400">Profile photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="w-full mt-1 text-sm text-gray-300"
              />
            </div>

            <div>
              <label className="text-xs text-gray-400">Banner (cover)</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleBannerChange}
                className="w-full mt-1 text-sm text-gray-300"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onClose && onClose()}
                className="px-3 py-1 rounded border text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving}
                className="px-3 py-1 rounded bg-blue-600 text-white text-sm"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="text-sm text-gray-300">
              {display.bio ?? 'No bio'}
            </div>

            <div className="flex items-center justify-end">
              {/* view mode follow button handled elsewhere */}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}