import React, { useState } from 'react';
import { Crown, User, Lock, Sparkles, ShieldCheck, AlertCircle, ArrowRight, Users, Coins } from 'lucide-react';

export interface AuthUser {
  id: string;
  username: string;
  avatar: string;
  chips: number;
}

interface LoginPageProps {
  onSuccess: (user: AuthUser, token: string) => void;
  savedUser?: AuthUser | null;
  savedToken?: string | null;
  invitedRoomCode?: string | null;
}

const AVATARS = [
  { id: 'avatar_king', label: 'King', emoji: '👑' },
  { id: 'avatar_queen', label: 'Queen', emoji: '👸' },
  { id: 'avatar_shark', label: 'Shark', emoji: '🦈' },
  { id: 'avatar_wizard', label: 'Wizard', emoji: '🧙' },
  { id: 'avatar_tiger', label: 'Tiger', emoji: '🐯' },
  { id: 'avatar_diamond', label: 'Diamond', emoji: '💎' },
];

export const LoginPage: React.FC<LoginPageProps> = ({
  onSuccess,
  savedUser,
  savedToken,
  invitedRoomCode,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('avatar_shark');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getAvatarEmoji = (av?: string) => {
    return AVATARS.find((a) => a.id === av)?.emoji || '🦈';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'register') {
        if (username.trim().length < 3) {
          setError('Username must be at least 3 characters.');
          setLoading(false);
          return;
        }
        if (password.length < 4) {
          setError('Password must be at least 4 characters.');
          setLoading(false);
          return;
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim(),
            password,
            avatar: selectedAvatar,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Registration failed');
        onSuccess(data.user, data.token);
      } else {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim(),
            password,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Login failed');
        onSuccess(data.user, data.token);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-md z-10 flex flex-col gap-5 animate-fade-in">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center shadow-lg border-2 border-yellow-300">
            <Crown className="w-9 h-9 text-slate-950" />
          </div>
          <h1 className="text-3xl font-black tracking-wider bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-500 bg-clip-text text-transparent font-serif uppercase">
            Royal Hold'em
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium">
            Login Required • Register now and receive <strong className="text-amber-300">10,000 Coins</strong>
          </p>
        </div>

        {/* Invite Banner if opened via ?room=CODE */}
        {invitedRoomCode && (
          <div className="bg-emerald-950/80 border border-emerald-500/50 rounded-2xl p-3 flex items-center gap-3 text-emerald-100 text-xs shadow-lg">
            <Users className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <div className="font-black text-emerald-300">Table Invite Detected: {invitedRoomCode}</div>
              <div className="text-emerald-200/80">Sign in or register an account to join your friend's table.</div>
            </div>
          </div>
        )}

        {/* Quick Resume Card for Authenticated Returning Players */}
        {savedUser && savedToken && (
          <div className="bg-slate-900/95 border border-amber-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl">{getAvatarEmoji(savedUser.avatar)}</span>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400 font-semibold">Saved Account</div>
                <div className="text-sm font-black text-white truncate">
                  {savedUser.username}{' '}
                  <span className="text-amber-400 font-mono text-xs ml-1">
                    {savedUser.chips.toLocaleString()} coins
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSuccess(savedUser, savedToken)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shrink-0 transition shadow cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Login / Register Card */}
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 backdrop-blur-md">
          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); }}
              className={`flex-1 py-2.5 rounded-lg transition cursor-pointer ${
                mode === 'login' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); }}
              className={`flex-1 py-2.5 rounded-lg transition cursor-pointer ${
                mode === 'register' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Register (+10,000 Coins)
            </button>
          </div>

          {error && (
            <div className="bg-red-950/80 border border-red-500/50 rounded-xl p-3 flex items-center gap-2 text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {mode === 'register' && (
              <div>
                <label className="text-xs text-slate-400 font-semibold mb-1.5 block">Choose Your Avatar:</label>
                <div className="grid grid-cols-6 gap-2">
                  {AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av.id)}
                      className={`h-11 rounded-xl text-xl flex items-center justify-center transition border cursor-pointer ${
                        selectedAvatar === av.id
                          ? 'bg-amber-500/20 border-amber-400 scale-105'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {av.emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs text-slate-400 font-semibold mb-1 block">Username:</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 font-semibold mb-1 block">Password:</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-300 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
              {mode === 'register' ? (
                <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>
                {mode === 'register'
                  ? 'Every new registered player gets 10,000 basic coins + Tasks & Rewards access!'
                  : 'Sign in required before entering the lobby or joining any table.'}
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm uppercase tracking-wider shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 mt-1 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In & Enter Game'
                : 'Register (+10,000 Coins)'}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-slate-500">
          Virtual Coins Only • Strict Account Authentication • Real-Time Poker
        </p>
      </div>
    </div>
  );
};
