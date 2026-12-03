import React, { useState, useEffect } from 'react';
import {
  Bot,
  Users,
  Trophy,
  GraduationCap,
  Shield,
  Target,
  Clock,
  Coins,
  LogIn,
  RefreshCw,
  Play,
  Smartphone,
  BarChart3,
  History,
  Zap,
  AlertCircle,
  Gift,
} from 'lucide-react';
import { AuthUser } from '../auth/LoginPage';
import { UserStats } from '../../types/poker';

interface OpenRoomSummary {
  room_code: string;
  room_name: string;
  game_mode: string;
  player_count: number;
  max_players: number;
  small_blind?: number;
  big_blind?: number;
  min_buy_in?: number;
  max_buy_in?: number;
  is_started: boolean;
}

export interface GameLaunchOptions {
  mode: 'computer' | 'practice' | 'friends' | 'tournament' | 'team';
  roomName: string;
  turnTimeoutSeconds: number;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
  minBuyIn: number;
  maxBuyIn: number;
}

interface GameSelectScreenProps {
  user: AuthUser;
  authToken: string;
  onSelectMode: (options: GameLaunchOptions) => void;
  onJoinByCode: (roomCode: string) => void;
  onOpenChallenges: () => void;
  onOpenMultiMobile: () => void;
  onOpenStats: () => void;
  onOpenHistory: () => void;
  onOpenTasks: () => void;
  loadingRoom?: boolean;
}

const TIMER_OPTIONS = [
  { seconds: 15, label: '15s Blitz' },
  { seconds: 25, label: '25s Standard' },
  { seconds: 45, label: '45s Relaxed' },
  { seconds: 60, label: '60s Deep' },
];

const STAKES_OPTIONS = [
  { sb: 10, bb: 20, minBuyIn: 200, maxBuyIn: 2000, defaultBuyIn: 1000, label: '$10 / $20' },
  { sb: 25, bb: 50, minBuyIn: 500, maxBuyIn: 5000, defaultBuyIn: 2000, label: '$25 / $50' },
  { sb: 50, bb: 100, minBuyIn: 1000, maxBuyIn: 10000, defaultBuyIn: 3000, label: '$50 / $100' },
];

export const GameSelectScreen: React.FC<GameSelectScreenProps> = ({
  user,
  authToken,
  onSelectMode,
  onJoinByCode,
  onOpenChallenges,
  onOpenMultiMobile,
  onOpenStats,
  onOpenHistory,
  onOpenTasks,
  loadingRoom = false,
}) => {
  const [turnTimeoutSeconds, setTurnTimeoutSeconds] = useState<number>(25);
  const [stakesIdx, setStakesIdx] = useState<number>(0);
  const [privateRoomName, setPrivateRoomName] = useState<string>(`${user.username}'s Table`);
  const [joinCode, setJoinCode] = useState<string>('');
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [refreshingRooms, setRefreshingRooms] = useState<boolean>(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [claimableTasks, setClaimableTasks] = useState<number>(0);

  const fetchLobbyData = async () => {
    setRefreshingRooms(true);
    setRoomsError(null);
    try {
      const [roomsRes, statsRes, tasksRes] = await Promise.all([
        fetch('/api/rooms/list', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch(`/api/stats/user/${user.id}`),
        fetch('/api/tasks', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      if (roomsRes.ok) {
        setOpenRooms(await roomsRes.json());
      } else {
        setRoomsError('Could not load available tables.');
      }
      if (statsRes.ok) {
        const sData = await statsRes.json();
        setStats(sData.stats || null);
      }
      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        const ready = (tData.tasks || []).filter((t: any) => t.claimable).length;
        setClaimableTasks(ready);
      }
    } catch (e) {
      setRoomsError('Network error while loading tables.');
    } finally {
      setRefreshingRooms(false);
    }
  };

  useEffect(() => {
    fetchLobbyData();
  }, [user.id, authToken]);

  const selectedStakes = STAKES_OPTIONS[stakesIdx];

  const launch = (mode: GameLaunchOptions['mode'], roomName: string) => {
    onSelectMode({
      mode,
      roomName: roomName.trim() || 'Royal Hold\'em Table',
      turnTimeoutSeconds,
      smallBlind: selectedStakes.sb,
      bigBlind: selectedStakes.bb,
      startingChips: selectedStakes.defaultBuyIn,
      minBuyIn: selectedStakes.minBuyIn,
      maxBuyIn: selectedStakes.maxBuyIn,
    });
  };

  const gameModes = [
    {
      id: 'computer' as const,
      title: 'Play vs Computer',
      subtitle: '6-Max Table • 5 Strategy AI Bots',
      desc: 'Face Beginner, Conservative, Balanced, Aggressive & Tactical AI opponents.',
      badge: 'SINGLE PLAYER',
      icon: Bot,
      accent: 'bg-slate-900/95 border-indigo-500/40 hover:border-indigo-400',
      iconBg: 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30',
      roomName: 'Play vs AI Opponents',
    },
    {
      id: 'friends' as const,
      title: 'Create Private Table',
      subtitle: 'Room Code & Multi-Mobile Sync',
      desc: 'Host a private table with your blinds & timer, then invite friends via code or link.',
      badge: 'MULTIPLAYER',
      icon: Users,
      accent: 'bg-slate-900/95 border-emerald-500/40 hover:border-emerald-400',
      iconBg: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
      roomName: privateRoomName,
    },
    {
      id: 'practice' as const,
      title: 'Practice & Tutor Mode',
      subtitle: 'Live Pot Odds & Hand Guide',
      desc: 'Learn Texas Hold\'em rules and betting strategy with guided decision breakdowns.',
      badge: 'LEARNING',
      icon: GraduationCap,
      accent: 'bg-slate-900/95 border-amber-500/40 hover:border-amber-400',
      iconBg: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
      roomName: 'Practice Arena',
    },
    {
      id: 'tournament' as const,
      title: 'Tournament Mode',
      subtitle: 'Escalating Blinds • Elimination',
      desc: 'Compete across blind levels until only one player holds all chips at the table.',
      badge: 'TOURNAMENT',
      icon: Trophy,
      accent: 'bg-slate-900/95 border-purple-500/40 hover:border-purple-400',
      iconBg: 'bg-purple-500/15 text-purple-300 border border-purple-500/30',
      roomName: 'Royal Championship',
    },
    {
      id: 'team' as const,
      title: 'Team Poker Mode',
      subtitle: 'Red vs Blue • Squad Scoring',
      desc: 'Play on Red or Blue squad and build the strongest combined team chip stack.',
      badge: 'TEAM MODE',
      icon: Shield,
      accent: 'bg-slate-900/95 border-rose-500/40 hover:border-rose-400',
      iconBg: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
      roomName: 'Team Showdown',
    },
  ];

  return (
    <div className="max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 flex flex-col gap-5 animate-fade-in">
      {/* Player Profile Banner + Quick Play */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-xl">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              Royal Poker Lobby
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-[11px] font-semibold text-slate-400">
              Bankroll: <strong className="text-emerald-400 font-mono">${user.chips.toLocaleString()}</strong>
            </span>
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">
            Welcome back, <span className="text-amber-300">{user.username}</span>
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-0.5">
            <span>Hands: <strong className="text-slate-200 font-mono">{stats?.hands_played ?? 0}</strong></span>
            <span>Win Rate: <strong className="text-emerald-400 font-mono">{stats?.win_rate ?? 0}%</strong></span>
            <span>Best Hand: <strong className="text-amber-300">{stats?.best_winning_hand || '—'}</strong></span>
            <button
              type="button"
              onClick={onOpenStats}
              className="text-sky-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Stats & Chip Ledger
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-amber-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              Hand History
            </button>
            <button
              type="button"
              onClick={onOpenTasks}
              className="text-emerald-400 hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              Tasks & Rewards
              {claimableTasks > 0 && (
                <span className="bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 rounded-full">
                  {claimableTasks}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenTasks}
            className="px-4 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            <span>Tasks{claimableTasks > 0 ? ` (${claimableTasks})` : ''}</span>
          </button>
          <button
            type="button"
            disabled={loadingRoom}
            onClick={() => launch('computer', 'Quick Play Table')}
            className="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm uppercase tracking-wider shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>{loadingRoom ? 'Starting Table...' : 'Quick Play Now'}</span>
          </button>
        </div>
      </div>

      {/* Table Settings Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            Turn Time Limit (Auto-Fold)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => setTurnTimeoutSeconds(opt.seconds)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  turnTimeoutSeconds === opt.seconds
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            Blinds & Buy-In Range
          </label>
          <div className="flex flex-wrap gap-1.5">
            {STAKES_OPTIONS.map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => setStakesIdx(idx)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  stakesIdx === idx
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Buy-in: ${selectedStakes.minBuyIn.toLocaleString()} – ${selectedStakes.maxBuyIn.toLocaleString()} (Default ${selectedStakes.defaultBuyIn.toLocaleString()})
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
            Private Table Name
          </label>
          <input
            type="text"
            maxLength={40}
            value={privateRoomName}
            onChange={(e) => setPrivateRoomName(e.target.value)}
            placeholder="My Private Table"
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Game Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {gameModes.map((gm) => {
          const Icon = gm.icon;
          return (
            <button
              key={gm.id}
              type="button"
              disabled={loadingRoom}
              onClick={() => launch(gm.id, gm.roomName)}
              className={`text-left ${gm.accent} border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-60 cursor-pointer`}
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${gm.iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full bg-slate-950 text-slate-300 border border-slate-800">
                    {gm.badge}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{gm.title}</h3>
                  <div className="text-xs font-medium text-amber-300/90 mt-0.5">{gm.subtitle}</div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{gm.desc}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-slate-800 text-xs font-bold text-slate-200">
                <span>Launch Table</span>
                <Play className="w-4 h-4 fill-current text-amber-400" />
              </div>
            </button>
          );
        })}

        {/* Challenges Card */}
        <button
          type="button"
          onClick={onOpenChallenges}
          className="text-left bg-slate-900/95 border border-sky-500/40 hover:border-sky-400 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-xl cursor-pointer"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-sky-500/15 text-sky-300 border border-sky-500/30">
                <Target className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full bg-slate-950 text-slate-300 border border-slate-800">
                TRAINING
              </span>
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Strategy Challenges</h3>
              <div className="text-xs font-medium text-sky-300 mt-0.5">Beginner to Pro Scenarios</div>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Practice real pot-odds, position, and bluffing spots with verified answers.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2.5 border-t border-slate-800 text-xs font-bold text-slate-200">
            <span>Open Challenges</span>
            <Play className="w-4 h-4 fill-current text-sky-400" />
          </div>
        </button>
      </div>

      {/* Join Table & Live Available Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <LogIn className="w-4 h-4" />
              Join Table with Room Code
            </h3>
            <button
              type="button"
              onClick={onOpenMultiMobile}
              className="text-xs text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Multi-Mobile Invite
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) onJoinByCode(joinCode.trim().toUpperCase());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Enter 6-character code (e.g. A1B2C3)"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 bg-slate-950 border border-slate-700 text-amber-300 font-mono font-black text-center text-base rounded-xl px-3 py-2.5 tracking-widest focus:outline-none focus:border-amber-400 uppercase"
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition cursor-pointer"
            >
              Join Table
            </button>
          </form>
        </div>

        <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              Available Tables ({openRooms.length})
            </h3>
            <button
              type="button"
              onClick={fetchLobbyData}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingRooms ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {roomsError && (
            <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{roomsError}</span>
            </div>
          )}

          {!roomsError && openRooms.length === 0 ? (
            <div className="text-xs text-slate-500 bg-slate-950/60 rounded-xl p-4 text-center border border-slate-800">
              No active tables right now. Click Quick Play or Create Private Table above to open one.
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-44 overflow-y-auto pr-1">
              {openRooms.map((r) => (
                <div
                  key={r.room_code}
                  className="bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate flex items-center gap-2">
                      <span>{r.room_name}</span>
                      <span className="font-mono text-amber-400 text-[11px]">[{r.room_code}]</span>
                      <span
                        className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                          r.is_started ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {r.is_started ? 'Playing' : 'Lobby'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {r.player_count}/{r.max_players} Players • Blinds ${r.small_blind ?? 10}/${r.big_blind ?? 20} • Buy-in ${r.min_buy_in ?? 200}–${r.max_buy_in ?? 5000}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={r.player_count >= r.max_players}
                    onClick={() => onJoinByCode(r.room_code)}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs shrink-0 cursor-pointer"
                  >
                    {r.player_count >= r.max_players ? 'Full' : 'Join'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
