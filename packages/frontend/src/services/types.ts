
export type Thread = {
  id: number;
  content: string;
  image?: string | null;
  imageThumb?: string | null;
  likesCount?: number;
  isLiked?: boolean;
  repliesCount: number;
  createdAt: string;
  createdBy?: number | null;
  author?: {
    id: number;
    username: string;
    fullName?: string | null;
    photoProfile?: string | null;
  } | null;
};

export type ThreadDetailType = {
  id: number;
  content: string;
  image?: string | null;
  imageThumb?: string | null;
  likesCount?: number;
  isLiked?: boolean;
  repliesCount: number;
  createdAt: string;
  author?: { id: number; username: string; fullName?: string | null; photoProfile?: string | null } | null;
};

export type ReplyType = {
  id: number;
  content: string;
  createdAt: string;
  author?: { id: number; username: string; photoProfile?: string | null } | null;
};

export type ThreadsState = {
  threads: Thread[];
  loading: boolean;
  error: string | null;
  lastFetch: number;
  inFlight: boolean;

  fetchThreads: (opts?: { following?: boolean }) => Promise<void>;
  createThread: (content: string) => Promise<void>;
};

export type AuthState = {
  token: string | null;
  user: UserSafe | null;
  loading: boolean;
  error: string | null;

  setToken: (token: string | null) => void;
  setUser: (u: UserSafe | null) => void;
  login: (identifier: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

export type UserSafe = {
  id: number;
  username: string;
  email?: string;
  fullName?: string | null;
  photoProfile?: string | null;
  banner?: string | null;
  bio?: string | null;
  displayName?: string;
};

export type Suggestion = {
  id: number;
  name: string;
  handle: string;
  photoProfile?: string | null;
  followersCount?: number;
  following?: boolean;
  displayName?: string;
};

export type FollowPayload = {
  action: 'followed' | 'unfollowed';
  followerId: number;
  targetUserId: number;
  followersCount?: number;
  followingCount?: number;
};

export interface ProfilePayload {
  userId: number;
  username?: string;
  fullName?: string;
  bio?: string;
  photoProfile?: string | null;
  banner?: string | null;
  followersCount?: number;
  followingCount?: number;
  displayName?: string;
}

export type FollowUser = {
  id: number;
  username: string;
  fullName?: string | null;
  photoProfile?: string | null;
  followersCount?: number;
  followingCount?: number;
  isFollowing?: boolean;
};

export type ModalMode = 'edit' | 'view';

export type ProfileDisplay = {
  id: number;
  username: string;
  fullName?: string | null;
  bio?: string | null;
  photoProfile?: string | null;
  banner?: string | null;
  followersCount?: number;
  followingCount?: number;
  isFollowing?: boolean;
};

export type Props = {
  open: boolean;
  mode: ModalMode;
  user?: ProfileDisplay | null;
  onClose: (updated?: ProfileDisplay) => void;
};
