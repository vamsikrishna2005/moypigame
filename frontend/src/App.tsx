import React, { useState, useEffect, useRef } from 'react';
import { RoomState, CardData } from './types/poker';
import { PokerTable } from './components/table/PokerTable';
import { ActionControls } from './components/controls/ActionControls';
import { PokerTutor } from './components/tutor/PokerTutor';
import { LobbyModal } from './components/lobby/LobbyModal';
import { GameSelectScreen, GameLaunchOptions } from './components/lobby/GameSelectScreen';
import { ChallengeView } from './components/challenges/ChallengeView';
import { StatsModal } from './components/stats/StatsModal';
import { HandHistoryModal } from './components/history/HandHistoryModal';
import { TournamentClock } from './components/tournament/TournamentClock';
import { TeamScoreboard } from './components/team/TeamScoreboard';
import { AuthModal } from './components/auth/AuthModal';
import { LoginPage, AuthUser } from './components/auth/LoginPage';
import { DeviceInviteModal } from './components/network/DeviceInviteModal';
import { TasksModal } from './components/tasks/TasksModal';
import { sound } from './sound/audioSynth';
import {
  Volume2,
  VolumeX,
  Target,
  BarChart3,
  History,
  Users,
  PlusCircle,
  LogIn,
  Crown,
  Smartphone,
  LogOut,
  Coins,
  MessageSquare,
  ArrowLeft,
  Clock,
  Gift,
} from 'lucide-react';

type ScreenState = 'login' | 'select_game' | 'table' | 'challenges';

export const App: React.FC = () => {
  // Check if room code was passed via URL e.g. ?room=XYZ123
  const [invitedRoomCode] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    return roomParam ? roomParam.trim().toUpperCase() : null;
  });

  // Always show Login Page first on launch!
  const [screen, setScreen] = useState<ScreenState>('login');

  // Saved session from localStorage (optional 1-click resume inside LoginPage)
  const [savedToken, setSavedToken] = useState<string | null>(() => {
    return localStorage.getItem('poker_auth_token') || null;
  });

  const [savedUser, setSavedUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('poker_auth_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  });

  // Active authenticated player
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  // Modals
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showDeviceModal, setShowDeviceModal] = useState<boolean>(false);
  const [showLobbyModal, setShowLobbyModal] = useState<boolean>(false);
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showTasksModal, setShowTasksModal] = useState<boolean>(false);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showJoinModal, setShowJoinModal] = useState<boolean>(false);

  // Sound toggle
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Room & WebSocket
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [newRoomMode, setNewRoomMode] = useState<string>('computer');
  const [creatingRoom, setCreatingRoom] = useState<boolean>(false);
  const creatingRoomRef = useRef<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionResetKey, setActionResetKey] = useState<number>(0);
  const [timeoutToast, setTimeoutToast] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);
  const [chatToast, setChatToast] = useState<{ sender: string; text: string } | null>(null);

  // Live Turn & Next-Hand Countdown state (computed via server clock delta to avoid client clock skew)
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number | null>(null);
  const timerAnchorRef = useRef<{ remainingAtReceipt: number; receivedAtMs: number } | null>(null);
  const [nextHandSecondsLeft, setNextHandSecondsLeft] = useState<number | null>(null);
  const nextHandAnchorRef = useRef<{ remainingAtReceipt: number; receivedAtMs: number } | null>(null);

  // Pending bots & auto-start config when creating a single-player / AI room
  const pendingAutoSetupRef = useRef<{
    bots: string[];
    autoStart: boolean;
    openLobby: boolean;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  // Validate saved token in background so LoginPage quick-resume shows live chip balance
  useEffect(() => {
    if (savedToken) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error('Invalid token');
        })
        .then((data) => {
          if (data.user) {
            setSavedUser(data.user);
            localStorage.setItem('poker_auth_user', JSON.stringify(data.user));
          }
        })
        .catch(() => {
          localStorage.removeItem('poker_auth_token');
          localStorage.removeItem('poker_auth_user');
          setSavedToken(null);
          setSavedUser(null);
        });
    }
  }, [savedToken]);

  // Live 250ms countdown ticker (turn timer + auto next-hand countdown)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      if (!timerAnchorRef.current) {
        setTurnSecondsLeft(null);
      } else {
        const elapsedSec = (now - timerAnchorRef.current.receivedAtMs) / 1000;
        const left = Math.max(0, timerAnchorRef.current.remainingAtReceipt - elapsedSec);
        setTurnSecondsLeft(left);
      }

      if (!nextHandAnchorRef.current) {
        setNextHandSecondsLeft(null);
      } else {
        const nextElapsed = (now - nextHandAnchorRef.current.receivedAtMs) / 1000;
        const nextLeft = Math.max(0, nextHandAnchorRef.current.remainingAtReceipt - nextElapsed);
        setNextHandSecondsLeft(nextLeft);
      }
    }, 250);

    return () => clearInterval(interval);
  }, []);

  // Connect WebSocket when roomCode and currentUser are set
  useEffect(() => {
    if (!roomCode || !currentUser) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const tokenQuery = authToken ? `?token=${encodeURIComponent(authToken)}` : '';
    const wsUrl = `${protocol}//${host}/ws/${roomCode}/${currentUser.id}${tokenQuery}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join_seat',
          name: currentUser.username,
          avatar: currentUser.avatar,
        })
      );

      const pending = pendingAutoSetupRef.current;
      if (pending) {
        pendingAutoSetupRef.current = null;
        pending.bots.forEach((personality) => {
          ws.send(JSON.stringify({ type: 'add_bot', personality }));
        });
        if (pending.autoStart) {
          ws.send(JSON.stringify({ type: 'start_game' }));
        }
        if (pending.openLobby) {
          setShowLobbyModal(true);
        }
      }
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'table_update') {
          const nextState: RoomState = payload.data;
          setRoomState(nextState);

          if (
            nextState.turn_deadline !== null &&
            nextState.turn_deadline !== undefined &&
            nextState.server_time !== undefined &&
            nextState.game_state.current_actor_id
          ) {
            const remaining = Math.max(0, nextState.turn_deadline - nextState.server_time);
            timerAnchorRef.current = {
              remainingAtReceipt: remaining,
              receivedAtMs: Date.now(),
            };
            setTurnSecondsLeft(remaining);
          } else {
            timerAnchorRef.current = null;
            setTurnSecondsLeft(null);
          }

          if (
            nextState.next_hand_deadline !== null &&
            nextState.next_hand_deadline !== undefined &&
            nextState.server_time !== undefined &&
            Boolean(nextState.game_state.hand_summary)
          ) {
            const nextRemaining = Math.max(0, nextState.next_hand_deadline - nextState.server_time);
            nextHandAnchorRef.current = {
              remainingAtReceipt: nextRemaining,
              receivedAtMs: Date.now(),
            };
            setNextHandSecondsLeft(nextRemaining);
          } else {
            nextHandAnchorRef.current = null;
            setNextHandSecondsLeft(null);
          }
        } else if (payload.type === 'showdown_reveal') {
          sound.playWinFanfare();
        } else if (payload.type === 'wallet_sync') {
          setCurrentUser((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, chips: payload.chips };
            setSavedUser(updated);
            localStorage.setItem('poker_auth_user', JSON.stringify(updated));
            return updated;
          });
        } else if (payload.type === 'turn_timeout') {
          sound.playFold();
          setTimeoutToast(payload.message || `${payload.player_name} timed out and auto-folded.`);
          setTimeout(() => setTimeoutToast(null), 4000);
        } else if (payload.type === 'info') {
          setInfoToast(payload.message);
          setTimeout(() => setInfoToast(null), 4000);
        } else if (payload.type === 'table_closed') {
          setErrorMsg(payload.message || 'Table has been closed.');
          timerAnchorRef.current = null;
          nextHandAnchorRef.current = null;
          setTurnSecondsLeft(null);
          setNextHandSecondsLeft(null);
          setRoomCode(null);
          setRoomState(null);
          setShowLobbyModal(false);
          setScreen('select_game');
          setTimeout(() => setErrorMsg(null), 5000);
        } else if (payload.type === 'chat_message') {
          setChatToast({ sender: payload.player_name, text: payload.message });
          setTimeout(() => setChatToast(null), 4000);
        } else if (payload.type === 'error') {
          setActionResetKey((k) => k + 1);
          setErrorMsg(payload.message);
          setTimeout(() => setErrorMsg(null), 4000);
        }
      } catch (e) {
        console.error('WS Parse Error', e);
      }
    };

    ws.onclose = () => {
      // Clean up
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [roomCode, currentUser?.id, authToken]);

  const handleLoginSuccess = (user: AuthUser, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    setSavedUser(user);
    setSavedToken(token);
    localStorage.setItem('poker_auth_user', JSON.stringify(user));
    localStorage.setItem('poker_auth_token', token);
    setShowAuthModal(false);

    if (screen === 'login') {
      if (invitedRoomCode) {
        setRoomCode(invitedRoomCode);
        setScreen('table');
      } else {
        setScreen('select_game');
      }
      return;
    }

    // Refresh seat if switching accounts while in an active room
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'join_seat',
          name: user.username,
          avatar: user.avatar,
          chips: user.chips,
        })
      );
    }
  };

  const handleLogout = async () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'leave_table' }));
      await new Promise((r) => setTimeout(r, 150));
      wsRef.current.close();
      wsRef.current = null;
    }
    if (authToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    timerAnchorRef.current = null;
    setTurnSecondsLeft(null);
    setRoomCode(null);
    setRoomState(null);
    setShowLobbyModal(false);
    localStorage.removeItem('poker_auth_user');
    localStorage.removeItem('poker_auth_token');
    setAuthToken(null);
    setCurrentUser(null);
    setSavedToken(null);
    setSavedUser(null);
    setScreen('login');
  };

  const handleClaimFreeChips = async () => {
    if (!currentUser) return;
    sound.playChip();
    if (authToken) {
      try {
        const res = await fetch('/api/auth/claim-chips', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ amount: 2000 }),
        });
        if (res.ok) {
          const data = await res.json();
          const updated = { ...currentUser, chips: data.total_chips };
          setCurrentUser(updated);
          setSavedUser(updated);
          localStorage.setItem('poker_auth_user', JSON.stringify(updated));
          return;
        }
      } catch (e) {}
    }

    const updated = { ...currentUser, chips: currentUser.chips + 2000 };
    setCurrentUser(updated);
    localStorage.setItem('poker_auth_user', JSON.stringify(updated));
  };

  const handleLaunchGame = async (options: GameLaunchOptions) => {
    if (!currentUser || !authToken || creatingRoomRef.current) return;
    creatingRoomRef.current = true;
    setCreatingRoom(true);
    try {
      const apiGameMode =
        options.mode === 'computer'
          ? 'cash'
          : options.mode === 'friends'
          ? 'cash'
          : options.mode;

      const clientRequestId = `${currentUser.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const res = await fetch('/api/rooms/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          room_name: options.roomName,
          host_id: currentUser.id,
          host_name: currentUser.username,
          game_mode: apiGameMode,
          max_players: 6,
          small_blind: options.smallBlind,
          big_blind: options.bigBlind,
          starting_chips: options.startingChips,
          min_buy_in: options.minBuyIn,
          max_buy_in: options.maxBuyIn,
          turn_timeout_seconds: options.turnTimeoutSeconds,
          client_request_id: clientRequestId,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not create room');
      }
      const data = await res.json();

      if (options.mode === 'computer' || options.mode === 'practice') {
        pendingAutoSetupRef.current = {
          bots: ['tactical', 'aggressive', 'balanced', 'conservative', 'beginner'],
          autoStart: true,
          openLobby: false,
        };
      } else if (options.mode === 'tournament' || options.mode === 'team') {
        pendingAutoSetupRef.current = {
          bots: ['tactical', 'aggressive', 'balanced', 'conservative'],
          autoStart: true,
          openLobby: false,
        };
      } else {
        // Play with Friends: open Lobby modal so host can copy room code & invite friends
        pendingAutoSetupRef.current = {
          bots: [],
          autoStart: false,
          openLobby: true,
        };
      }

      setShowCreateModal(false);
      setRoomCode(data.room_code);
      setScreen('table');
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to launch game');
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      creatingRoomRef.current = false;
      setCreatingRoom(false);
    }
  };

  const handleJoinByCode = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean || !authToken) return;
    try {
      const res = await fetch(`/api/rooms/${clean}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setErrorMsg(`Room "${clean}" not found. Check the 6-character code.`);
        setTimeout(() => setErrorMsg(null), 4000);
        return;
      }
      setShowJoinModal(false);
      setJoinCodeInput('');
      setRoomCode(clean);
      setScreen('table');
    } catch (e) {
      setErrorMsg('Network error joining room.');
      setTimeout(() => setErrorMsg(null), 4000);
    }
  };

  const handleLeaveToGameSelect = async () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'leave_table' }));
      await new Promise((r) => setTimeout(r, 150));
      wsRef.current.close();
      wsRef.current = null;
    } else if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    timerAnchorRef.current = null;
    nextHandAnchorRef.current = null;
    setTurnSecondsLeft(null);
    setNextHandSecondsLeft(null);
    setRoomCode(null);
    setRoomState(null);
    setShowLobbyModal(false);
    setScreen('select_game');
  };

  const handleSitToggle = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !heroPlayer) return;
    if (heroPlayer.status === 'sitting_out') {
      wsRef.current.send(JSON.stringify({ type: 'sit_in' }));
    } else {
      wsRef.current.send(JSON.stringify({ type: 'sit_out' }));
    }
  };

  const handleRebuy = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    sound.playChip();
    wsRef.current.send(JSON.stringify({ type: 'rebuy', amount: 1000 }));
  };

  const handleAction = (action: string, amount: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'action', action, amount }));
  };

  const handleStartGame = () => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'start_game' }));
    setShowLobbyModal(false);
  };

  const handleNextHand = () => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'next_hand' }));
  };

  const handleAddBot = (personality: string) => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'add_bot', personality }));
  };

  const toggleSound = () => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  };

  const getAvatarEmoji = (av?: string) => {
    switch (av) {
      case 'avatar_king': return '👑';
      case 'avatar_queen': return '👸';
      case 'avatar_wizard': return '🧙';
      case 'avatar_tiger': return '🐯';
      case 'avatar_diamond': return '💎';
      default: return '🦈';
    }
  };

  // STEP 1: Strict Login Gate — nobody enters without logging in
  if (screen === 'login' || !currentUser || !authToken) {
    return (
      <LoginPage
        onSuccess={handleLoginSuccess}
        savedUser={savedUser}
        savedToken={savedToken}
        invitedRoomCode={invitedRoomCode}
      />
    );
  }

  const heroPlayer = roomState?.game_state.players.find((p) => p.id === currentUser.id);
  const heroCards: CardData[] = heroPlayer?.cards || [];
  const isMyTurn = roomState?.game_state.current_actor_id === currentUser.id;
  const turnTimeoutSec = roomState?.turn_timeout_seconds ?? 25;
  const isHost = Boolean(roomState && roomState.host_id === currentUser.id);
  const canStart = Boolean(
    roomState &&
      (roomState.can_start ?? roomState.game_state.players.length >= (roomState.min_players ?? 2))
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-yellow-400 selection:text-slate-950 font-sans">
      {/* Top Navigation Bar */}
      <header className="w-full max-w-full bg-slate-900/95 border-b border-slate-800 px-2 sm:px-4 py-1.5 sm:py-2 backdrop-blur-md flex flex-wrap items-center justify-between z-30 sticky top-0 shadow-lg gap-1.5 sm:gap-2">
        {/* Brand & Back to Game Select */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {(screen === 'table' || screen === 'challenges') && (
            <button
              onClick={handleLeaveToGameSelect}
              className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1 border border-slate-700 cursor-pointer"
              title="Back to Game Selection"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Games</span>
            </button>
          )}
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center shadow border border-yellow-300 shrink-0">
            <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-sm sm:text-base font-black tracking-wide bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-500 bg-clip-text text-transparent font-serif uppercase leading-tight">
              Royal Hold'em
            </h1>
            <span className="text-[9px] sm:text-[10px] text-slate-400 font-semibold uppercase tracking-wider hidden sm:block">
              {screen === 'select_game' ? 'Select Game Mode' : 'Multiplayer Arena'}
            </span>
          </div>
        </div>

        {/* Center Navigation Pills */}
        <div className="hidden lg:flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={handleLeaveToGameSelect}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              screen === 'select_game' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Select Game
          </button>
          {roomState && (
            <button
              onClick={() => setScreen('table')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                screen === 'table' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Table ({roomState.room_code})
            </button>
          )}
          <button
            onClick={() => setScreen('challenges')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              screen === 'challenges' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            Challenges
          </button>
        </div>

        {/* Right Nav Utilities */}
        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 min-w-0">
          {/* User Profile Pill */}
          <div className="flex items-center gap-1 bg-slate-950 px-2 py-1 rounded-xl border border-slate-800 text-xs">
            <span className="text-base">{getAvatarEmoji(currentUser.avatar)}</span>
            <span className="font-bold text-slate-200 max-w-[75px] truncate hidden md:inline">
              {currentUser.username}
            </span>
            <span className="font-mono font-black text-yellow-400 ml-1 text-[11px]">
              ${currentUser.chips.toLocaleString()}
            </span>
            <button
              onClick={handleClaimFreeChips}
              className="p-1 hover:text-emerald-400 text-slate-400 transition ml-0.5 cursor-pointer"
              title="Claim +$2,000 Free Virtual Chips"
            >
              <Coins className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tasks & Rewards */}
          <button
            onClick={() => setShowTasksModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-emerald-50 rounded-xl text-xs font-bold transition shadow border border-emerald-500/40 cursor-pointer"
            title="Tasks & Coin Rewards"
          >
            <Gift className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Tasks</span>
          </button>

          {/* Multi-Mobile Button */}
          <button
            onClick={() => setShowDeviceModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-cyan-100 rounded-xl text-xs font-bold transition shadow border border-cyan-500/40 cursor-pointer"
            title="Play from Different Mobiles (Wi-Fi Sync)"
          >
            <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Multi-Mobile</span>
          </button>

          {/* Room Lobby Pill (Mobile + Desktop) */}
          {roomState && screen === 'table' && (
            <button
              onClick={() => setShowLobbyModal(true)}
              className="flex items-center gap-1 bg-slate-800/80 hover:bg-slate-700 px-2 sm:px-2.5 py-1 rounded-xl border border-slate-700 text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0"
              title="Open Table Lobby & Host Controls"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono">{roomState.room_code}</span>
            </button>
          )}

          {/* Sit Out / Sit In Toggle */}
          {roomState && screen === 'table' && heroPlayer && (
            <button
              onClick={handleSitToggle}
              className={`px-2 sm:px-2.5 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer shrink-0 ${
                heroPlayer.status === 'sitting_out'
                  ? 'bg-emerald-700/80 hover:bg-emerald-600 border-emerald-500/40 text-white'
                  : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
              title={heroPlayer.status === 'sitting_out' ? 'Return to Seat Next Hand' : 'Sit Out Next Hand'}
            >
              {heroPlayer.status === 'sitting_out' ? 'Sit In' : 'Sit Out'}
            </button>
          )}

          {/* New / Join Quick Actions on Table */}
          {screen === 'table' && (
            <>
              <button
                onClick={() => setShowCreateModal(true)}
                className="p-1.5 sm:px-2.5 sm:py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-1 cursor-pointer"
                title="Create New Table"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>

              <button
                onClick={() => setShowJoinModal(true)}
                className="p-1.5 sm:px-2.5 sm:py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition border border-slate-700 flex items-center gap-1 cursor-pointer"
                title="Join Table with Code"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Join</span>
              </button>
            </>
          )}

          {/* Career Stats */}
          <button
            onClick={() => setShowStatsModal(true)}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Career Stats & Achievements"
          >
            <BarChart3 className="w-4 h-4" />
          </button>

          {/* Hand History */}
          <button
            onClick={() => setShowHistoryModal(true)}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Hand History"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          {/* Switch Account / Logout */}
          <button
            onClick={handleLogout}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-slate-800 hover:bg-red-950/70 text-slate-300 hover:text-red-300 rounded-xl text-xs font-bold transition border border-slate-700 flex items-center gap-1 cursor-pointer"
            title="Log Out (Return to Login Page)"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {errorMsg && (
        <div className="fixed top-14 left-1/2 transform -translate-x-1/2 z-50 bg-rose-600 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xl border border-rose-400">
          {errorMsg}
        </div>
      )}

      {/* Turn Timeout Auto-Fold Toast */}
      {timeoutToast && (
        <div className="fixed top-14 left-1/2 transform -translate-x-1/2 z-50 bg-amber-600 text-slate-950 font-black text-xs py-2 px-4 rounded-xl shadow-xl flex items-center gap-2 border border-amber-300">
          <Clock className="w-4 h-4" />
          <span>{timeoutToast}</span>
        </div>
      )}

      {/* Room / Host / Seat Info Toast */}
      {infoToast && !timeoutToast && (
        <div className="fixed top-14 left-1/2 transform -translate-x-1/2 z-50 bg-slate-900/95 text-emerald-300 font-bold text-xs py-2 px-4 rounded-xl shadow-xl border border-emerald-500/40">
          {infoToast}
        </div>
      )}

      {/* Chat Toast Notification */}
      {chatToast && (
        <div className="fixed top-14 right-4 z-50 bg-indigo-950/95 border border-indigo-400 text-indigo-100 font-bold text-xs py-2 px-3 rounded-xl shadow-xl flex items-center gap-2 animate-fade-in">
          <MessageSquare className="w-4 h-4 text-indigo-300" />
          <span>
            <strong>{chatToast.sender}:</strong> {chatToast.text}
          </span>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col justify-between max-w-7xl w-full min-w-0 mx-auto p-2 sm:p-4 gap-3">
        {screen === 'select_game' && (
          <GameSelectScreen
            user={currentUser}
            authToken={authToken}
            onSelectMode={handleLaunchGame}
            onJoinByCode={handleJoinByCode}
            onOpenChallenges={() => setScreen('challenges')}
            onOpenMultiMobile={() => setShowDeviceModal(true)}
            onOpenStats={() => setShowStatsModal(true)}
            onOpenHistory={() => setShowHistoryModal(true)}
            onOpenTasks={() => setShowTasksModal(true)}
            loadingRoom={creatingRoom}
          />
        )}

        {screen === 'challenges' && (
          <ChallengeView authToken={authToken} onBackToGame={handleLeaveToGameSelect} />
        )}

        {screen === 'table' && !roomState && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400">
            <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-semibold">Connecting to Poker Table {roomCode}...</span>
          </div>
        )}

        {screen === 'table' && roomState && (
          <>
            {roomState.tournament_state && (
              <TournamentClock tournament={roomState.tournament_state} />
            )}
            {roomState.team_scores && (
              <TeamScoreboard teams={roomState.team_scores} />
            )}

            {/* Central Poker Table */}
            <div className="flex-1 flex items-center justify-center">
              <PokerTable
                gameState={roomState.game_state}
                roomCode={roomState.room_code}
                heroId={currentUser.id}
                isStarted={roomState.is_started}
                isHost={isHost}
                canStart={canStart}
                maxSeats={roomState.max_players}
                disconnectedPlayerIds={roomState.disconnected_player_ids || []}
                turnSecondsLeft={turnSecondsLeft}
                turnTimeoutSeconds={turnTimeoutSec}
                nextHandSecondsLeft={nextHandSecondsLeft}
                canRebuy={
                  roomState.game_mode !== 'tournament' &&
                  (heroPlayer?.chips ?? 0) < (roomState.big_blind ?? 20) &&
                  currentUser.chips >= 100
                }
                onRebuy={handleRebuy}
                onStartGame={handleStartGame}
                onAddBot={() => {
                  const personalities = ['tactical', 'aggressive', 'balanced', 'conservative', 'beginner'];
                  const nextPersonality = personalities[roomState.game_state.players.length % personalities.length];
                  handleAddBot(nextPersonality);
                }}
                onInviteFriends={() => setShowLobbyModal(true)}
                onTakeSeat={(seatIdx: number) => {
                  wsRef.current?.send(
                    JSON.stringify({
                      type: 'join_seat',
                      name: currentUser.username,
                      avatar: currentUser.avatar,
                      seat_number: seatIdx,
                    })
                  );
                }}
                onNextHand={handleNextHand}
              />
            </div>

            {/* Bottom Control Bar & Tutor System (ActionControls first on mobile!) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-3 items-end">
              <div className="lg:col-span-2 order-1 lg:order-2">
                <ActionControls
                  legalActions={roomState.game_state.legal_actions}
                  onAction={handleAction}
                  isMyTurn={isMyTurn}
                  turnSecondsLeft={turnSecondsLeft}
                  turnTimeoutSeconds={turnTimeoutSec}
                  resetKey={actionResetKey}
                />
              </div>

              <div className="lg:col-span-1 order-2 lg:order-1">
                <PokerTutor
                  gameState={roomState.game_state}
                  heroCards={heroCards}
                  lastAiExplanation={roomState.last_ai_explanation}
                />
              </div>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-2 text-[11px] text-slate-500 border-t border-slate-900 bg-slate-950 flex flex-wrap items-center justify-center gap-3 px-2">
        <span>Royal Hold'em • Virtual Chips Only • Server Turn Timer ({turnTimeoutSec}s Auto-Fold)</span>
        <button
          onClick={() => setShowDeviceModal(true)}
          className="text-cyan-400 hover:underline font-semibold cursor-pointer"
        >
          📱 Play on Different Mobiles
        </button>
      </footer>

      {/* Modals */}
      {showAuthModal && (
        <AuthModal
          onSuccess={handleLoginSuccess}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showDeviceModal && (
        <DeviceInviteModal
          roomCode={roomState?.room_code}
          onClose={() => setShowDeviceModal(false)}
        />
      )}

      {showLobbyModal && roomState && (
        <LobbyModal
          roomState={roomState}
          heroId={currentUser.id}
          onStartGame={handleStartGame}
          onAddBot={handleAddBot}
          onClose={() => setShowLobbyModal(false)}
        />
      )}

      {showStatsModal && (
        <StatsModal userId={currentUser.id} onClose={() => setShowStatsModal(false)} />
      )}

      {showHistoryModal && (
        <HandHistoryModal userId={currentUser.id} onClose={() => setShowHistoryModal(false)} />
      )}

      {showTasksModal && authToken && (
        <TasksModal
          authToken={authToken}
          onCoinsUpdated={(newCoins) => {
            setCurrentUser((prev) => {
              if (!prev) return prev;
              const updated = { ...prev, chips: newCoins };
              setSavedUser(updated);
              localStorage.setItem('poker_auth_user', JSON.stringify(updated));
              return updated;
            });
          }}
          onClose={() => setShowTasksModal(false)}
        />
      )}

      {/* Quick Create Table Modal from inside Table view */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-4">
            <h3 className="text-lg font-black text-yellow-400">Create New Poker Table</h3>

            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs text-slate-400 font-semibold mb-1 block">Game Mode</label>
                <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                  {[
                    { id: 'computer', label: 'Play vs AI' },
                    { id: 'friends', label: 'Play with Friends' },
                    { id: 'tournament', label: 'Tournament Mode' },
                    { id: 'team', label: 'Team Poker' },
                    { id: 'practice', label: 'Practice Mode' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setNewRoomMode(m.id)}
                      className={`p-2.5 rounded-xl border transition cursor-pointer ${
                        newRoomMode === m.id
                          ? 'bg-yellow-500 text-slate-950 border-yellow-400 shadow'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  handleLaunchGame({
                    mode: newRoomMode as GameLaunchOptions['mode'],
                    roomName: `${newRoomMode.toUpperCase()} Table`,
                    turnTimeoutSeconds: 25,
                    smallBlind: 10,
                    bigBlind: 20,
                    startingChips: 1000,
                    minBuyIn: 200,
                    maxBuyIn: 5000,
                  })
                }
                className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black rounded-xl text-xs transition cursor-pointer"
              >
                Create & Join
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Join Table Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-6 shadow-2xl flex flex-col gap-4">
            <h3 className="text-lg font-black text-yellow-400">Join Table with Code</h3>

            <div>
              <label className="text-xs text-slate-400 font-semibold mb-1 block">Enter 6-Digit Room Code</label>
              <input
                type="text"
                placeholder="e.g. 9FA4B2"
                maxLength={6}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                className="w-full bg-slate-950 border border-slate-700 text-yellow-400 font-mono font-black text-center text-xl rounded-xl p-3 tracking-widest focus:outline-none focus:border-yellow-400 uppercase"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowJoinModal(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleJoinByCode(joinCodeInput)}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow cursor-pointer"
              >
                Join Room
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
