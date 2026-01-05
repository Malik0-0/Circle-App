import React, { useState } from 'react';
import { useAuthStore } from '../../store/auth.store';
import { useNavigate, createSearchParams, useSearchParams } from 'react-router-dom';
import Modal from '../../components/ThreadModal';
import ThreadForm from '../../components/ThreadForm';
import { CgProfile } from "react-icons/cg";
import { IoHomeOutline } from "react-icons/io5";
import { MdOutlineSearch } from "react-icons/md";
import { BsFillPeopleFill } from "react-icons/bs";
import { RiLogoutBoxLine } from "react-icons/ri";
import Avatar from '../../components/Avatars';

export default function SidebarMain() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const nav = useNavigate();
  const [openCreate, setOpenCreate] = useState(false);

  const onLogout = () => {
    logout();
    nav('/login');
  };

  const openCreateModal = () => setOpenCreate(true);
  const closeCreateModal = () => setOpenCreate(false);

  function goView(view?: string) {
    if (!view) {
      nav('/');
      return;
    }
    nav({
      pathname: '/',
      search: `?${createSearchParams({ view })}`,
    });
  }

  const [searchParams] = useSearchParams();
  const view = searchParams.get("view") ?? "home";

  return (
    <aside className="hidden md:flex md:flex-col md:col-span-3 h-[calc(100vh-4rem)] sticky top-16"> 
      <div className="flex-1 flex flex-col justify-between pr-4">
        <div>
          <div className="px-6 py-6">
            <div
              className="text-6xl font-extrabold"
              style={{ color: 'var(--brand-500, #00a83a)', letterSpacing: '-1px' }}
            >
              circle
            </div>
          </div>

          <nav className="mt-6 space-y-2 px-6">
            <NavItem label="Home" onClick={() => goView(undefined)} icon={<IoHomeOutline />} active={view === "home"}/>
            <NavItem label="Search" onClick={() => goView("search")} icon={<MdOutlineSearch />} active={view === "search"}/>
            <NavItem label="Follows" onClick={() => goView("follows")} icon={<BsFillPeopleFill />} active={view === "follows"}/>
            <NavItem label="Profile" onClick={() => goView("profile")} icon={<CgProfile />} active={view === "profile"}/>
          </nav>

          <div className="px-6 mt-8">
            <button
              onClick={openCreateModal}
              className="w-full py-3 rounded-pill bg-gradient-to-b from-brand-500 to-brand-600 text-white font-bold text-lg shadow-sm hover:brightness-105"
              style={{ borderRadius: 999 }}
            >
              Create Post
            </button>
          </div>
        </div>

        <div className="px-6 pb-6">
          <div className="pt-6 border-t border-[rgba(255,255,255,0.02)]">
            <div className="flex items-center justify-between mt-4">
              <div className="flex items-center gap-3">
                <Avatar src={user?.photoProfile ?? null} name={user?.username} size={40} className="shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-white leading-none">{user?.fullName ?? user?.username ?? 'You'}</div>
                  <div className="text-xs text-gray-400">@{user?.username ?? 'username'}</div>
                </div>
              </div>

              <button
                onClick={onLogout}
                className="p-2 rounded-full border border-[rgba(255,255,255,0.04)] text-sm hover:bg-[rgba(255,255,255,0.02)]"
                title="Log out"
              >
                <RiLogoutBoxLine />
              </button>
            </div>
          </div>
        </div>
      </div>
      <Modal open={openCreate} onClose={closeCreateModal} title="Create post">
        <ThreadForm onClose={closeCreateModal} />
      </Modal>
    </aside>
  );
}

function NavItem({ label, onClick, icon, active }: { label: string; onClick?: () => void; icon?: React.ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition ${
        active ? 'bg-[rgba(255,255,255,0.02)]' : 'hover:bg-[rgba(255,255,255,0.01)]'
      }`}
    >
      <div className="w-8 h-8 flex items-center justify-center text-white text-lg">{icon}</div>
      <div className={`text-lg ${active ? 'font-semibold text-white' : 'text-gray-300'}`}>{label}</div>
    </button>
  );
}