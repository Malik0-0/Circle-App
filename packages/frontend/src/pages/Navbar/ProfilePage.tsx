import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/auth.store';
import API from '../../services/api';
import Avatar from '../../components/Avatars';
import ThreadCard from '../Home/ThreadCard';
import { useNavigate } from 'react-router-dom';
import ProfileModal from '../../components/ProfileModal';

export default function ProfilePage() {
  const auth = useAuthStore((s) => s.user);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'all' | 'media'>('all');
  const [threads, setThreads] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalUser, setModalUser] = useState<any | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
  
    (async () => {
      if (!auth) {
        setProfile(null);
        return;
      }
      setLoading(true);
      try {
        const { data } = await API.get('/profile/me');
        if (!mounted) return;
        setProfile(data);
        const threadsRes = await API.get(`/threads?userId=${data.id}&limit=50`).catch(() => ({ data: { threads: [] } }));
        setThreads(threadsRes.data.threads ?? []);
      } catch (err) {
        console.warn('fetch profile failed', err);
      } finally {
        setLoading(false);
      }
    })();
  
    const onProfileUpdated = (e: any) => {
      const updated = e?.detail;
      console.log('profile:updated event received', updated);
      if (!updated) return;
  
      const definedEntries = Object.entries(updated).filter(([, v]) => v !== undefined);
      if (definedEntries.length === 0) return;
  
      const definedObj = Object.fromEntries(definedEntries);
      setProfile((p: any) => (p ? { ...p, ...definedObj } : p));
    };
  
    window.addEventListener('profile:updated', onProfileUpdated as EventListener);
    return () => {
      mounted = false;
      window.removeEventListener('profile:updated', onProfileUpdated as EventListener);
    };
  }, [auth]);

  function openEdit() {
    if (!profile) return;
    setModalUser(profile);
    setModalOpen(true);
  }

  async function onModalClose(updated?: any) {
    setModalOpen(false);
    setModalUser(null);
    if (updated) {
      console.log('Profile modal closed with updated:', updated);
  
      // Merge only defined fields so we don't overwrite with undefined:
      const definedEntries = Object.entries(updated).filter(([, v]) => v !== undefined);
      const definedObj = Object.fromEntries(definedEntries);
      setProfile((p: any) => (p ? { ...p, ...definedObj } : p));
  
      // Optional (very reliable): re-fetch canonical profile from server
      try {
        const { data } = await API.get('/profile/me');
        setProfile(data);
      } catch (err) {
        console.warn('Failed to re-fetch profile after update', err);
      }
    }
  }
  

  const visibleThreads = threads.filter((t) => (tab === 'media' ? !!(t.image || t.imageThumb) : true));

  if (loading) return <div className="p-6 text-gray-400">Loading profile…</div>;
  if (!profile) return <div className="p-6 text-gray-400">Profile not found</div>;

  const displayName = profile.displayName ?? profile.fullName ?? `${profile.username}#${String(profile.username?.length ?? 0)}`;
  console.log("display: ", displayName)
  console.log("banner: ", profile.banner )
  console.count('ProfilePage render');
  console.trace('render trace');

  return (
    <div className="w-full">
      {/* Banner */}
      <div className="relative mb-6">
        <div className="w-full h-48 rounded-xl overflow-hidden">
            {profile.banner ? (
                <img
                    src={profile.banner}
                    alt="banner"
                    className="w-full h-full object-cover"
                />
            ) : (
                <div className="w-full h-full bg-gradient-to-r from-emerald-300 via-yellow-300 to-cyan-200" />
            )}
        </div>

        {/* Avatar and edit button overlay */}
        <div className="absolute left-6 -bottom-8 flex items-end gap-4">
          <div className="w-32 h-32 rounded-full ring-4 ring-[rgba(0,0,0,0.5)] overflow-hidden bg-gray-700">
            <Avatar src={profile.photoProfile ?? null} name={profile.username} size={128} className="w-full h-full" />
          </div>
        </div>

        {auth && profile && Number(auth.id) === Number(profile.id) && (
            <div className="absolute right-6 bottom-2 z-30">
                <button
                    onClick={openEdit}
                    className="px-4 py-2 rounded-full border border-[rgba(255,255,255,0.08)] text-sm text-white bg-[rgba(0,0,0,0.25)] backdrop-blur-sm shadow-sm"
                    aria-label="Edit profile"
                >
                    Edit Profile
                </button>
            </div>
        )}
      </div>

      {/* name, handle, bio, counts */}
      <div className="mt-10 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-2xl font-extrabold text-white">{displayName}</div>
            <div className="text-sm text-gray-400">@{profile.username}</div>
            <p className="mt-3 text-gray-300">{profile.bio ?? 'No bio'}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-6 text-sm text-gray-300">
          <div>
            <span className="font-semibold text-white">{profile.followingCount ?? 0}</span>{' '}
            <span className="text-gray-400">Following</span>
          </div>
          <div>
            <span className="font-semibold text-white">{profile.followersCount ?? 0}</span>{' '}
            <span className="text-gray-400">Followers</span>
          </div>
        </div>
      </div>

      {/* tabs */}
      <div className="border-t border-b border-[rgba(255,255,255,0.03)] mb-6">
        <div className="flex gap-4">
          <button
            onClick={() => setTab('all')}
            className={`flex-1 py-3 text-center ${tab === 'all' ? 'text-white border-b-2 border-emerald-400 font-semibold' : 'text-gray-400'}`}
          >
            All Post
          </button>
          <button
            onClick={() => setTab('media')}
            className={`flex-1 py-3 text-center ${tab === 'media' ? 'text-white border-b-2 border-emerald-400 font-semibold' : 'text-gray-400'}`}
          >
            Media
          </button>
        </div>
      </div>

      {/* content */}
      <div className="space-y-4">
        {visibleThreads.length === 0 ? (
          <div className="text-gray-400">No posts yet.</div>
        ) : (
          visibleThreads.map((t) => <ThreadCard key={(t as any).tempId ?? t.id} t={t as any} />)
        )}
      </div>

      <ProfileModal open={modalOpen} mode="edit" user={modalUser ?? undefined} onClose={onModalClose} />
    </div>
  );
}