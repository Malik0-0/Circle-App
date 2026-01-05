import { useAuthStore } from '../../store/auth.store';
import React, {JSX, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function RegisterPage(): JSX.Element {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const register = useAuthStore((state) => state.register);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    if (!username.trim() || username.trim().length < 3) {
      setErr('Username must be at least 3 characters.');
      return;
    }
    if (!email.trim()) {
      setErr('Email is required.');
      return;
    }
    if (!password || password.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      await register(username.trim(), email.trim().toLowerCase(), password);
      nav('/');
    } catch (err: any) {
      const serverMsg = err?.response?.data?.error || err?.message;
      setErr(serverMsg ?? 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-start justify-center pt-24">
      <div className="w-full max-w-md px-6">
        <div className="mb-6">
          <h2 className="text-3xl font-extrabold text-brand-500">circle</h2>
          <p className="mt-2 text-xl text-white font-semibold">Create account Circle</p>
        </div>

        <div className="bg-[color:var(--card)] rounded-2xl p-6 card-shadow border border-transparent">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-300">Username <span className="text-brand-500">*</span></label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-2 w-full bg-transparent border border-gray-700 px-4 py-3 rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-300"
                placeholder="choose a username (min 3 chars)"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300">Email <span className="text-brand-500">*</span></label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 w-full bg-transparent border border-gray-700 px-4 py-3 rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-300"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300">Password <span className="text-brand-500">*</span></label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full bg-transparent border border-gray-700 px-4 py-3 rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-300"
                placeholder="Create a password (min 6 chars)"
                autoComplete="new-password"
              />
            </div>

            {err && <div className="text-sm text-red-400">{err}</div>}

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-pill bg-gradient-to-b from-brand-500 to-brand-600 text-white font-bold text-lg shadow-sm hover:brightness-105 disabled:opacity-60"
                style={{ borderRadius: '999px' }}
              >
                {loading ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>

          <div className="mt-4 text-center text-sm text-gray-300">
            Already have account? <Link to="/login" className="text-brand-500 font-semibold hover:underline">Login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}