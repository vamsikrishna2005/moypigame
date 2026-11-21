import React, { useState, useEffect, useRef } from 'react';
import { RoomState, CardData } from './types/poker';
import { PokerTable } from './components/table/PokerTable';
import { ActionControls } from './components/controls/ActionControls';
import { PokerTutor } from './components/tutor/PokerTutor';
import { LobbyModal } from './components/lobby/LobbyModal';
import { ChallengeView } from './components/challenges/ChallengeView';
import { StatsModal } from './components/stats/StatsModal';
import { HandHistoryModal } from './components/history/HandHistoryModal';
import { TournamentClock } from './components/tournament/TournamentClock';
import { TeamScoreboard } from './components/team/TeamScoreboard';
import { AuthModal } from './components/auth/AuthModal';
import { DeviceInviteModal } from './components/network/DeviceInviteModal';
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
  Play,
  Sparkles,
  Smartphone,
  LogOut,
  Coins,
  MessageSquare
} from 'lucide-react';

interface AuthUser {
  id: string;
  username: string;
  avatar: string;
  chips: number;
}

export const App: React.FC = () => {
  // Authentication & Profile State
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return localStorage.getItem('poker_auth_token') || null;
  });

  const [currentUser, setCurrentUser] = useState<AuthUser>(() => {
    const saved = localStorage.getItem('poker_auth_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    const guestId = `guest_${Math.random().toString(36).substring(2, 8)}`;
    const guestName = `Player_${guestId.substring(6).toUpperCase()}`;
    return {
      id: guestId,
      username: guestName,
      avatar: 'avatar_shark',
      chips: 5000,
    };
  });

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showDeviceModal, setShowDeviceModal] = useState<boolean>(false);

  // Navigation & Modals
  const [activeView, setActiveView] = useState<'table' | 'challenges'>('table');
  const [showLobbyModal, setShowLobbyModal] = useState<boolean>(false);
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showJoinModal, setShowJoinModal] = useState<boolean>(false);

  // Sound toggle
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Room & WebSocket
  const [roomCode, setRoomCode] = useState<string | null>(() => {
    // Check if room code was passed via URL e.g. ?room=XYZ123
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    return roomParam ? roomParam.trim().toUpperCase() : null;
  });

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [newRoomMode, setNewRoomMode] = useState<string>('computer');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatToast, setChatToast] = useState<{ sender: string; text: string } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  // Auto-verify token on mount if present
  useEffect(() => {
    if (authToken) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error('Invalid token');
        })
        .then((data) => {
          if (data.user) {
            setCurrentUser(data.user);
            localStorage.setItem('poker_auth_user', JSON.stringify(data.user));
          }
        })
        .catch(() => {
          // Token expired or invalid, keep current user
        });
    }
  }, [authToken]);

  // Connect WebSocket when roomCode or currentUser changes
  useEffect(() => {
    if (!roomCode) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws/${roomCode}/${currentUser.id}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      // Auto-join seat with logged-in user profile & avatar
      ws.send(
        JSON.stringify({
          type: 'join_seat',
          name: currentUser.username,
          avatar: currentUser.avatar,
          chips: currentUser.chips,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'table_update') {
          setRoomState(payload.data);
        } else if (payload.type === 'chat_message') {
          setChatToast({ sender: payload.player_name, text: payload.message });
          setTimeout(() => setChatToast(null), 4000);
        } else if (payload.type === 'error') {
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
    };
  }, [roomCode, currentUser.id, currentUser.username, currentUser.avatar]);

  // Initial Auto-Start Single Player vs Computer if no room code in URL
  useEffect(() => {
    if (!roomCode) {
      handleCreateRoom('computer', 'Play vs AI Opponents');
    }
  }, []);

  const handleLoginSuccess = (user: AuthUser, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    localStorage.setItem('poker_auth_user', JSON.stringify(user));
    localStorage.setItem('poker_auth_token', token);
    setShowAuthModal(false);

    // Refresh seat in active room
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

  const handleLogout = () => {
    localStorage.removeItem('poker_auth_user');
    localStorage.removeItem('poker_auth_token');
    setAuthToken(null);
    const guestId = `guest_${Math.random().toString(36).substring(2, 8)}`;
    const guestUser = {
      id: guestId,
      username: `Player_${guestId.substring(6).toUpperCase()}`,
      avatar: 'avatar_shark',
      chips: 5000,
    };
    setCurrentUser(guestUser);
    localStorage.setItem('poker_auth_user', JSON.stringify(guestUser));
  };

  const handleClaimFreeChips = async () => {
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
          localStorage.setItem('poker_auth_user', JSON.stringify(updated));
          return;
        }
      } catch (e) {}
    }

    // Guest fallback
    const updated = { ...currentUser, chips: currentUser.chips + 2000 };
    setCurrentUser(updated);
    localStorage.setItem('poker_auth_user', JSON.stringify(updated));
  };

  const handleCreateRoom = async (mode: string = 'cash', name: string = 'Poker Lounge') => {
    try {
      const res = await fetch('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_name: name,
          host_id: currentUser.id,
          host_name: currentUser.username,
          game_mode: mode === 'computer' || mode === 'practice' ? 'cash' : mode,
          max_players: 6,
          small_blind: 10,
          big_blind: 20,
          starting_chips: 1000,
        }),
      });
      const data = await res.json();
      setRoomCode(data.room_code);
      setShowCreateModal(false);

      // If mode is computer or practice, automatically add 3-5 AI opponents and start
      setTimeout(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          if (mode === 'computer' || mode === 'practice') {
            wsRef.current.send(JSON.stringify({ type: 'add_bot', personality: 'expert' }));
            wsRef.current.send(JSON.stringify({ type: 'add_bot', personality: 'aggressive' }));
            wsRef.current.send(JSON.stringify({ type: 'add_bot', personality: 'casual' }));
            setTimeout(() => {
              wsRef.current?.send(JSON.stringify({ type: 'start_game' }));
            }, 600);
          }
        }
      }, 700);
    } catch (e) {
      console.error(e);
    }
  };

  const handleJoinRoom = () => {
    if (!joinCodeInput.trim()) return;
    setRoomCode(joinCodeInput.trim().toUpperCase());
    setShowJoinModal(false);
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

  // Find Hero player and Hero cards
  const heroPlayer = roomState?.game_state.players.find((p) => p.id === currentUser.id);
  const heroCards: CardData[] = heroPlayer?.cards || [];
  const isMyTurn = roomState?.game_state.current_actor_id === currentUser.id;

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-yellow-400 selection:text-slate-950 font-sans">
      {/* Top Navigation Bar */}
      <header className="bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 py-2 backdrop-blur-md flex items-center justify-between z-30 sticky top-0 shadow-lg gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-yellow-500 to-amber-600 flex items-center justify-center shadow-glow-gold border border-yellow-300">
            <Crown className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-base font-black tracking-wide bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-500 bg-clip-text text-transparent font-serif uppercase leading-tight">
              Royal Hold'em
            </h1>
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
              Multiplayer Arena
            </span>
          </div>
        </div>

        {/* Center Mode Controls */}
        <div className="hidden sm:flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveView('table')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'table' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Table
          </button>
          <button
            onClick={() => setActiveView('challenges')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'challenges' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            Challenges
          </button>
        </div>

        {/* Right Nav Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* User Profile Pill & Login / Switch */}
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
              className="p-1 hover:text-emerald-400 text-slate-400 transition ml-0.5"
              title="Claim +$2,000 Free Virtual Chips"
            >
              <Coins className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Login / Auth Button */}
          <button
            onClick={() => setShowAuthModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 rounded-xl text-xs font-black transition shadow"
            title={authToken ? 'Switch User Account' : 'Sign In or Register'}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{authToken ? 'Account' : 'Login'}</span>
          </button>

          {/* Play on Mobile Button */}
          <button
            onClick={() => setShowDeviceModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-cyan-100 rounded-xl text-xs font-bold transition shadow border border-cyan-500/40"
            title="Play from Different Mobiles (Wi-Fi Sync)"
          >
            <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Multi-Mobile</span>
          </button>

          {/* Quick Room Code Pill */}
          {roomState && (
            <button
              onClick={() => setShowLobbyModal(true)}
              className="hidden lg:flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 px-2.5 py-1 rounded-xl border border-slate-700 text-xs font-bold transition"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Room: {roomState.room_code}</span>
            </button>
          )}

          {/* New / Join Table */}
          <button
            onClick={() => setShowCreateModal(true)}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow flex items-center gap-1"
            title="Create New Table"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Table</span>
          </button>

          <button
            onClick={() => setShowJoinModal(true)}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition border border-slate-700 flex items-center gap-1"
            title="Join Table with Code"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Join</span>
          </button>

          {/* Career Stats */}
          <button
            onClick={() => setShowStatsModal(true)}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition"
            title="Career Stats & Achievements"
          >
            <BarChart3 className="w-4 h-4" />
          </button>

          {/* Hand History */}
          <button
            onClick={() => setShowHistoryModal(true)}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition"
            title="Hand History"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-yellow-400 hover:bg-slate-800 rounded-xl transition"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {errorMsg && (
        <div className="fixed top-14 left-1/2 transform -translate-x-1/2 z-50 bg-red-600 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xl animate-bounce">
          {errorMsg}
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
      <main className="flex-1 flex flex-col justify-between max-w-7xl w-full mx-auto p-2 sm:p-4 gap-3">
        {activeView === 'challenges' ? (
          <ChallengeView onBackToGame={() => setActiveView('table')} />
        ) : (
          roomState && (
            <>
              {/* Optional Tournament Clock or Team Scoreboard */}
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
                  heroId={currentUser.id}
                  maxSeats={roomState.max_players}
                  onTakeSeat={(seatIdx) => {
                    wsRef.current?.send(
                      JSON.stringify({
                        type: 'join_seat',
                        name: currentUser.username,
                        avatar: currentUser.avatar,
                        chips: currentUser.chips,
                      })
                    );
                  }}
                  onNextHand={handleNextHand}
                />
              </div>

              {/* Bottom Control Bar & Tutor System */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-end">
                {/* Poker Coach / Pot Odds / Tutor */}
                <div className="lg:col-span-1">
                  <PokerTutor
                    gameState={roomState.game_state}
                    heroCards={heroCards}
                    lastAiExplanation={roomState.last_ai_explanation}
                  />
                </div>

                {/* Player Action Controls */}
                <div className="lg:col-span-2">
                  <ActionControls
                    legalActions={roomState.game_state.legal_actions}
                    onAction={handleAction}
                    isMyTurn={isMyTurn}
                  />
                </div>
              </div>
            </>
          )
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-2 text-[11px] text-slate-500 border-t border-slate-900 bg-slate-950 flex items-center justify-center gap-3">
        <span>Royal Hold'em • Virtual Chips Only (No Real Money Gambling) • 100% Server Authoritative</span>
        <button
          onClick={() => setShowDeviceModal(true)}
          className="text-cyan-400 hover:underline font-semibold"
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

      {/* Create Table Modal */}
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
                      className={`p-2.5 rounded-xl border transition ${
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
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleCreateRoom(newRoomMode, `${newRoomMode.toUpperCase()} Table`)}
                className="flex-1 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black rounded-xl text-xs transition"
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
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleJoinRoom}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow"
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
