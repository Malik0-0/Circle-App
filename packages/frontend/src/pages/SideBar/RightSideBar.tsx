import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../../store/auth.store';
import API from '../../services/api';
import { FaTwitter, FaInstagram, FaLinkedin } from "react-icons/fa";
import { Suggestion, FollowPayload, ProfilePayload } from '../../services/types';
import ProfileModal from '../../components/ProfileModal';
import { socket } from '../../services/socket';
import Avatar from '../../components/Avatars';
import { useSearchParams } from 'react-router-dom';

function FollowButton({
  following,
  onClick,
  disabled,
}: {
  following?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-3 py-1 rounded-full text-sm font-medium transition
        ${following ? 'bg-transparent text-gray-200 border border-[rgba(255,255,255,0.08)]' : 'bg-transparent text-white border border-[rgba(255,255,255,0.06)] hover:brightness-105'}
        ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
    >
      {following ? 'Following' : 'Follow'}
    </button>
  );
}

export default function RightSideBar() {
  const authUser = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [searchParams] = useSearchParams();
  const view = searchParams.get('view') ?? 'home';

  const [profile, setProfile] = useState<any | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [, setLoadingProfile] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [inFlightFollow, setInFlightFollow] = useState<Record<number, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'edit' | 'view'>('view');
  const [modalUser, setModalUser] = useState<any | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!authUser) return;
    setLoadingProfile(true);
    try {
      const { data } = await API.get('/profile/me');
      setProfile(data);

      const needsUpdate =
        !authUser ||
        authUser.username !== data.username ||
        (authUser.fullName ?? null) !== (data.fullName ?? null) ||
        (authUser.photoProfile ?? null) !== (data.photoProfile ?? null) ||
        (authUser.bio ?? null) !== (data.bio ?? null) ||
        (authUser.displayName ?? null) !== (data.displayName ?? null);

      if (needsUpdate) {
        setUser({
          id: data.id,
          username: data.username,
          email: authUser?.email ?? undefined,
          fullName: data.fullName ?? null,
          photoProfile: data.photoProfile ?? null,
          banner: data.banner ?? null,
          bio: data.bio ?? null,
          displayName: data.displayName ?? undefined,
        });
      }
    } catch (err) {
      console.warn('fetchProfile failed', err);
    } finally {
      setLoadingProfile(false);
    }
  }, [authUser, setUser]);

  const fetchSuggestions = useCallback(async () => {
    if (!authUser) return;
    setLoadingSuggestions(true);
    try {
      const { data } = await API.get('/suggestions?limit=5');
      const normalized: Suggestion[] = (data || []).map((s: any) => ({
        id: s.id,
        name: s.displayName ?? s.name ?? s.handle,
        handle: s.handle,
        photoProfile: s.photoProfile ?? null,
        followersCount: s.followersCount ?? 0,
        following: !!s.following,
        displayName: s.displayName ?? (s.name ?? undefined),
      }));
      setSuggestions(normalized);
    } catch (err) {
      console.warn('fetchSuggestions failed', err);
    } finally {
      setLoadingSuggestions(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (authUser) {
      fetchProfile();
      fetchSuggestions();
    } else {
      setProfile(null);
      setSuggestions([]);
    }
  }, [authUser, fetchProfile, fetchSuggestions]);

  useEffect(() => {
    if (!authUser) return;

    const onUserFollow = (payload: FollowPayload) => {
      const { action, followerId, targetUserId, followersCount, followingCount } = payload;
      const bannerUrl = (payload as any).banner ?? null;

      if (targetUserId === authUser.id) {
        setProfile((p: any) => p ? { ...p, followersCount: typeof followersCount === 'number' ? followersCount : p.followersCount } : p);
      }

      if (followerId === authUser.id) {
        setProfile((p: any) => p ? { ...p, followingCount: typeof followingCount === 'number' ? followingCount : p.followingCount } : p);

        setUser({
          id: authUser.id,
          username: authUser.username,
          email: authUser?.email ?? undefined,
          fullName: authUser?.fullName ?? null,
          photoProfile: authUser?.photoProfile ?? null,
          banner: bannerUrl ?? authUser.banner ?? null,
          bio: authUser?.bio ?? null,
          displayName: authUser?.displayName ?? undefined,
        });
      }

      setSuggestions((prev: Suggestion[]) =>
        prev.map((s: Suggestion) => {
          if (s.id !== targetUserId) return s;
          const isFollowingNow = action === 'followed';
          return {
            ...s,
            following: isFollowingNow,
            followersCount:
              typeof followersCount === 'number'
                ? followersCount
                : Math.max((s.followersCount ?? 0) + (isFollowingNow ? 1 : -1), 0),
          };
        })
      );

      setModalUser((m: any) => {
        if (!m || m.id !== targetUserId) return m;
        return {
          ...m,
          followersCount:
            typeof followersCount === 'number' ? followersCount : Math.max((m.followersCount ?? 0) + (action === 'followed' ? 1 : -1), 0),
          isFollowing: action === 'followed',
        };
      });
    };

    const onProfileUpdated = (payload: ProfilePayload) => {
      // keep the known fields destructured...
      const { userId, username, fullName, bio, photoProfile, followersCount, followingCount, displayName } = payload;
      // ...but read banner explicitly from payload to avoid TS shorthand/name issues
      const bannerUrl = (payload as any).banner ?? null;

      // If current user updated -> update auth store + profile view
      if (userId === authUser.id) {
        setUser({
          id: authUser.id,
          username: username ?? authUser.username,
          email: authUser?.email ?? undefined,
          fullName: fullName ?? authUser.fullName ?? null,
          photoProfile: photoProfile ?? authUser.photoProfile ?? null,
          banner: bannerUrl ?? authUser.banner ?? null,   // <- explicit
          bio: bio ?? authUser.bio ?? null,
          displayName: displayName ?? authUser.displayName ?? undefined,
        });

        setProfile((p: any) =>
          p ? { ...p, username, fullName, bio, photoProfile, banner: bannerUrl, followersCount, followingCount, displayName } : p
        );
      }

      // Update suggestion list if affected
      setSuggestions((prev: Suggestion[]) =>
        prev.map((s: Suggestion) => {
          if (s.id !== userId) return s;
          return {
            ...s,
            name: displayName ?? (fullName ?? s.name),
            handle: username ?? s.handle,
            photoProfile: photoProfile ?? s.photoProfile,
            followersCount: typeof followersCount === 'number' ? followersCount : s.followersCount,
            displayName: displayName ?? (fullName ?? s.name),
          };
        })
      );

      // Update modal if open for that user
      setModalUser((m: any) =>
        m && m.id === userId
          ? { ...m, username, fullName, bio, photoProfile, followersCount, followingCount, displayName, banner: bannerUrl }
          : m
      );
    };

    const onUserCreated = (payload: any) => {
      if (!payload || payload.userId === authUser.id) return;

      setSuggestions((prev) => {
        if (prev.some((s) => s.id === payload.userId)) return prev;
        const newItem: Suggestion = {
          id: payload.userId,
          name: payload.displayName ?? (payload.fullName ?? payload.username),
          handle: payload.username,
          photoProfile: payload.photoProfile ?? null,
          followersCount: 0,
          following: false,
          displayName: payload.displayName ?? (payload.fullName ?? payload.username),
        };
        return [newItem, ...prev].slice(0, 5);
      });
    };

    socket.on('user:follow', onUserFollow);
    socket.on('user:profileUpdated', onProfileUpdated);
    socket.on('user:created', onUserCreated);

    return () => {
      socket.off('user:follow', onUserFollow);
      socket.off('user:profileUpdated', onProfileUpdated);
      socket.off('user:created', onUserCreated);
    };
  }, [authUser, setUser]);

  const follow = async (targetId: number) => {
    setInFlightFollow(s => ({ ...s, [targetId]: true }));

    const prevSuggestions = suggestions;
    const newSuggestions = suggestions.map(s => s.id === targetId ? { ...s, following: true, followersCount: (s.followersCount ?? 0) + 1 } : s);
    setSuggestions(newSuggestions);

    if (modalUser?.id === targetId) {
      setModalUser((m: any) => ({ ...m, followersCount: (m.followersCount ?? 0) + 1, isFollowing: true }));
    }

    try {
      await API.post('/follows', { targetUserId: targetId });
      await fetchProfile();
    } catch (err: any) {
      console.warn('follow failed', err);
      setSuggestions(prevSuggestions);
    } finally {
      setInFlightFollow(s => ({ ...s, [targetId]: false }));
    }
  };

  const unfollow = async (targetId: number) => {
    setInFlightFollow(s => ({ ...s, [targetId]: true }));
    const prevSuggestions = suggestions;
    const newSuggestions = suggestions.map(s => s.id === targetId ? { ...s, following: false, followersCount: Math.max((s.followersCount ?? 1) - 1, 0) } : s);
    setSuggestions(newSuggestions);

    if (modalUser?.id === targetId) {
      setModalUser((m: any) => ({ ...m, followersCount: Math.max((m.followersCount ?? 1) - 1, 0), isFollowing: false }));
    }

    try {
      await API.delete(`/follows/${targetId}`);
      await fetchProfile();
    } catch (err) {
      console.warn('unfollow failed', err);
      setSuggestions(prevSuggestions);
    } finally {
      setInFlightFollow(s => ({ ...s, [targetId]: false }));
    }
  };

  const handleSuggestionClick = async (s: Suggestion) => {
    try {
      const { data } = await API.get(`/profile/${s.handle}`);
      const merged = { ...(data as any), isFollowing: s.following ?? false };
      setModalUser(merged);
      setModalMode('view');
      setModalOpen(true);
    } catch (err) {
      console.warn('fetch other profile failed', err);
    }
  };

  const openEditModal = () => {
    if (!profile) return;
    setModalUser(profile);
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleModalClose = (updatedUser?: any) => {
    setModalOpen(false);
    setModalUser(null);
    if (updatedUser) {
      const authIdSafe = authUser?.id ?? 0;
      setUser({
        id: updatedUser.id ?? authIdSafe,
        username: updatedUser.username,
        email: authUser?.email ?? undefined,
        fullName: updatedUser.fullName ?? null,
        photoProfile: updatedUser.photoProfile ?? null,
        bio: updatedUser.bio ?? null,
        displayName: updatedUser.displayName ?? undefined,
      });
      fetchProfile();
      fetchSuggestions();
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile card */}
      {view !== 'profile' && (
      <div className="bg-[color:var(--card)] rounded-2xl overflow-hidden card-shadow border border-[rgba(255,255,255,0.03)]">
        <div className="p-4">
          <div className="w-full h-20 rounded-lg overflow-hidden mb-4 bg-gradient-to-r from-emerald-300 via-yellow-300 to-cyan-200" />

          <div className="flex items-center gap-3">
            <Avatar src={authUser?.photoProfile ?? null} name={authUser?.username} size={50} className="shrink-0" />

            <div className="flex-1">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xl font-extrabold text-white leading-none">{profile?.displayName ?? profile?.fullName ?? profile?.username ?? authUser?.username ?? 'Your name'}</div>
                  <div className="text-xs text-gray-400">@{profile?.username ?? authUser?.username ?? 'username'}</div>
                </div>
                <button
                  onClick={openEditModal}
                  className="px-3 py-1 rounded-full border border-[rgba(255,255,255,0.06)] text-sm"
                >
                  Edit Profile
                </button>
              </div>

              <p className="mt-3 text-sm text-gray-300">{profile?.bio ?? authUser?.bio ?? 'Write a short bio...'}</p>

              <div className="mt-4 text-sm text-gray-300 flex items-center gap-4">
                <div>
                  <span className="font-semibold text-white">{profile?.followingCount ?? 0}</span>{' '}
                  <span className="text-gray-400">Following</span>
                </div>
                <div>
                  <span className="font-semibold text-white">{profile?.followersCount ?? 0}</span>{' '}
                  <span className="text-gray-400">Followers</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Suggestions card */}
      <div className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]">
        <h4 className="font-semibold text-white">Suggested for you</h4>
        <ul className="mt-4 space-y-3 text-sm">
          {loadingSuggestions ? (
            <li className="text-gray-400">Loading...</li>
          ) : suggestions.length === 0 ? (
            <li className="text-gray-400">No suggestions</li>
          ) : (
            suggestions.map((s) => (
              <li key={s.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3 cursor-pointer" onClick={() => handleSuggestionClick(s)}>
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-700 to-gray-600 flex items-center justify-center text-white font-bold overflow-hidden">
                    {s.photoProfile ? (
                      <img src={s.photoProfile} alt={s.name} className="w-full h-full object-cover" />
                    ) : (
                      <span>{(s.displayName ?? s.name ?? s.handle)?.[0]}</span>
                    )}
                  </div>
                  <div>
                    <div className="font-medium text-white">{s.displayName ?? s.name}</div>
                    <div className="text-xs text-gray-400">@{s.handle}</div>
                  </div>
                </div>
                <FollowButton
                  following={s.following}
                  onClick={() => (s.following ? unfollow(s.id) : follow(s.id))}
                  disabled={!!inFlightFollow[s.id]}
                />
              </li>
            ))
          )}
        </ul>
      </div>

      {/* Footer card */}
      <div className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]">
        <div className="text-xs text-gray-400">
          Developed by <span className="text-white font-semibold">Lik</span>
        </div>

        <div className="mt-3 text-xs text-gray-500">
          <span className="mr-1">Powered by</span>
          <span className="inline-block rounded bg-[rgba(255,255,255,0.02)] text-white">DumbWays</span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button className="w-8 h-8 rounded-full border border-[rgba(255,255,255,0.04)] flex items-center justify-center text-sm"><FaTwitter /></button>
          <button className="w-8 h-8 rounded-full border border-[rgba(255,255,255,0.04)] flex items-center justify-center text-sm"><FaInstagram /></button>
          <button className="w-8 h-8 rounded-full border border-[rgba(255,255,255,0.04)] flex items-center justify-center text-sm"><FaLinkedin /></button>
        </div>
      </div>

      <ProfileModal
        open={modalOpen}
        mode={modalMode}
        user={modalUser}
        onClose={handleModalClose}
      />
    </div>
  );
}