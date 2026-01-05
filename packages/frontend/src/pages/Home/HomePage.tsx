import { JSX, useEffect } from 'react';
import { useThreadsStore } from '../../store/thread.store';
import { useSearchParams } from 'react-router-dom';
import NewThreadForm from './NewThreadForm';
import ThreadCard from './ThreadCard';
import SidebarMain from '../SideBar/LeftSideBar';
import SidebarProfile from '../SideBar/RightSideBar';
import SearchPage from '../Navbar/SearchPage';
import ProfilePage from '../Navbar/ProfilePage';
import FollowsPage from '../Navbar/FollowPage';

export default function HomePage(): JSX.Element {
  const threads = useThreadsStore((s) => s.threads);
  const loading = useThreadsStore((s) => s.loading);
  const error = useThreadsStore((s) => s.error);

  useEffect(() => {
    useThreadsStore.getState().fetchThreads({ following: true });
  }, []);

  const [searchParams] = useSearchParams();
  const view = searchParams.get('view') ?? 'home';

  function renderMainContent() {
    switch (view) {
      case 'search':
        return <SearchPage />;
      case 'profile':
        return <ProfilePage />;
      case 'follows':
        return <FollowsPage />;
      default:
        return (
          <>
            <NewThreadForm />
            {loading && <div className="text-center text-gray-400">Loading threads…</div>}
            {error && <div className="text-center text-red-400">{error}</div>}

            <section className="space-y-4">
              {threads.length === 0 && !loading ? (
                <div className="text-center text-gray-400">No threads yet. Be the first!</div>
              ) : (
                threads.map((t) => <ThreadCard key={(t as any).tempId ?? t.id} t={t as any} />)
              )}
            </section>
          </>
        );
    }
  }

  return (
    <div className="min-h-screen px-4 md:px-8 py-8">
      <div className="w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left sidebar */}
        <aside className="hidden md:block md:col-span-3">
          <SidebarMain />
        </aside>

        {/* Main feed */}
        <main className="md:col-span-6 space-y-6">
          <h2 className="text-4xl font-bold text-white">{view === 'home' ? 'Home' : view === 'search' ? 'Search' : view === 'profile' ? 'Profile' : view === 'follows' ? 'Follows' : 'Home'}</h2>
          {renderMainContent()}
        </main>

        {/* Right sidebar */}
        <aside className="hidden md:block md:col-span-3">
          <SidebarProfile />
        </aside>
      </div>
    </div>
  );
}