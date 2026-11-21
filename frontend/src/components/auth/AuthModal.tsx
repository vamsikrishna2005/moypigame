import React, { useState } from 'react';
import { Crown, User, Lock, Sparkles, ShieldCheck, AlertCircle } from 'lucide-react';

interface AuthModalProps {
  onSuccess: (user: { id: string; username: string; avatar: string; chips: number }, token: string) => void;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

const AVATARS = [
  { id: 'avatar_king', label: '👑 King', emoji: '👑' },
  { id: 'avatar_queen', label: '👸 Queen', emoji: '👸' },
  { id: 'avatar_shark', label: '🦈 Shark', emoji: '🦈' },
  { id: 'avatar_wizard', label: '🧙 Wizard', emoji: '🧙' },
  { id: 'avatar_tiger', label: '🐯 Tiger', emoji: '🐯' },
  { id: 'avatar_diamond', label: '💎 Diamond', emoji: '💎' },
];

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess, onClose, initialMode = 'login' }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'guest'>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('avatar_shark');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      } else if (mode === 'login') {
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
      } else if (mode === 'guest') {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim() || undefined,
            avatar: selectedAvatar,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Guest login failed');
        onSuccess(data.user, data.token);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-5 animate-fade-in text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center shadow-glow-gold border border-yellow-300">
              <Crown className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-wide text-white font-serif uppercase">
                {mode === 'login' ? 'Sign In to Arena' : mode === 'register' ? 'Create New Account' : 'Instant Guest Play'}
              </h2>
              <span className="text-xs text-yellow-400 font-semibold">Virtual Chips & Real-Time Multiplayer</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 gap-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={`flex-1 py-2 rounded-lg transition ${
              mode === 'login' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(null); }}
            className={`flex-1 py-2 rounded-lg transition ${
              mode === 'register' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => { setMode('guest'); setError(null); }}
            className={`flex-1 py-2 rounded-lg transition ${
              mode === 'guest' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Quick Guest
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-950/80 border border-red-500/50 rounded-xl p-3 flex items-center gap-2 text-red-200 text-xs">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {/* Avatar Selection for Register & Guest */}
          {mode !== 'login' && (
            <div>
              <label className="text-xs text-slate-400 font-semibold mb-1.5 block">Choose Your Poker Avatar:</label>
              <div className="grid grid-cols-6 gap-2">
                {AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setSelectedAvatar(av.id)}
                    className={`h-11 rounded-xl text-xl flex items-center justify-center transition border ${
                      selectedAvatar === av.id
                        ? 'bg-yellow-500/20 border-yellow-400 shadow-glow-gold scale-105'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Username */}
          <div>
            <label className="text-xs text-slate-400 font-semibold mb-1 block">
              {mode === 'guest' ? 'Nickname (Optional):' : 'Username:'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                placeholder={mode === 'guest' ? 'e.g. CardShark (auto-assigned if blank)' : 'Enter username'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required={mode !== 'guest'}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
              />
            </div>
          </div>

          {/* Password for Login & Register */}
          {mode !== 'guest' && (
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
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400"
                />
              </div>
            </div>
          )}

          {/* Perks info */}
          <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {mode === 'register'
                ? 'Accounts start with $5,000 free virtual chips & permanent career stat tracking.'
                : mode === 'guest'
                ? 'Jump straight onto any table! You can register a full account at any time.'
                : 'Welcome back! Your chip balance & achievements will be loaded.'}
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-slate-950 font-black rounded-xl text-sm uppercase tracking-wider shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 mt-1 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {loading
              ? 'Connecting...'
              : mode === 'login'
              ? 'Enter Arena'
              : mode === 'register'
              ? 'Create Account & Play'
              : 'Play as Guest'}
          </button>
        </form>
      </div>
    </div>
  );
};
