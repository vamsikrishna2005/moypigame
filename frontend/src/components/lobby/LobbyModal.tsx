import React, { useState } from 'react';
import { RoomState } from '../../types/poker';
import { Users, Bot, Play, Copy, Check, Shield, Trophy, Award, Gamepad2, Sparkles } from 'lucide-react';

interface LobbyModalProps {
  roomState: RoomState;
  heroId: string;
  onStartGame: () => void;
  onAddBot: (personality: string) => void;
  onClose: () => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  roomState,
  heroId,
  onStartGame,
  onAddBot,
  onClose
}) => {
  const [selectedBotPersonality, setSelectedBotPersonality] = useState<string>('tactical');
  const [copied, setCopied] = useState<boolean>(false);

  const isHost = roomState.host_id === heroId;
  const players = roomState.game_state.players;
  const canStart = roomState.can_start ?? players.length >= 2;

  const copyCode = () => {
    navigator.clipboard.writeText(roomState.room_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const personalities = [
    { id: 'tactical', label: 'Tactical Pro (Position & Pot Odds)', desc: 'Evaluates position, SPR, and EV.' },
    { id: 'aggressive', label: 'Aggressive (High Pressure)', desc: 'Raises frequently and applies fold equity.' },
    { id: 'balanced', label: 'Balanced (Mixed Strategy)', desc: 'Mixes value bets with positional bluffs.' },
    { id: 'conservative', label: 'Conservative (Tight Selector)', desc: 'Plays strong starting hands and protects chips.' },
    { id: 'beginner', label: 'Beginner (Simple Play)', desc: 'Straightforward calling and cautious folding.' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl flex flex-col gap-4 sm:gap-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">
              {roomState.game_mode.toUpperCase()} MODE
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white truncate">{roomState.room_name}</h2>
          </div>

          {/* Shareable Room Code */}
          <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-800 shrink-0">
            <span className="text-xs text-slate-400">Room Code:</span>
            <span className="font-mono font-black text-yellow-400 text-base tracking-wider">
              {roomState.room_code}
            </span>
            <button
              onClick={copyCode}
              className="p-1 text-slate-400 hover:text-white transition"
              title="Copy Room Code"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Players in Lobby */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-400" />
              Players at Table ({players.length}/{roomState.max_players})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {players.map((p) => (
              <div
                key={p.id}
                className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between"
              >
                <div className="flex items-center gap-2 truncate">
                  <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-yellow-400">
                    {p.is_ai ? <Bot className="w-4 h-4 text-cyan-400" /> : p.name[0]}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-bold text-slate-200 truncate">{p.name}</div>
                    <div className="text-[10px] text-yellow-500 font-mono">${p.chips}</div>
                  </div>
                </div>
                {p.is_ai && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-300 font-semibold border border-indigo-800">
                    {p.ai_personality}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Add Computer Opponent (Host Only) */}
        {isHost && players.length < roomState.max_players && (
          <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800 flex flex-col gap-2">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-cyan-400" />
              Add AI Opponent
            </span>
            <div className="flex items-center gap-2">
              <select
                value={selectedBotPersonality}
                onChange={(e) => setSelectedBotPersonality(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-yellow-400"
              >
                {personalities.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => onAddBot(selectedBotPersonality)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1"
              >
                + Add Bot
              </button>
            </div>
          </div>
        )}

        {/* Actions Footer */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition"
          >
            Close Lobby
          </button>

          {isHost && (
            <button
              onClick={onStartGame}
              disabled={!canStart}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                canStart
                  ? 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 shadow-lg cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              {canStart ? 'Start Game' : 'Need 2+ Players'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
