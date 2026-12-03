import React from 'react';
import { PlayerData, CardData } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { ChipStack } from './ChipStack';
import { Bot, User, Shield, Zap, Sparkles, Award } from 'lucide-react';

interface PlayerSeatProps {
  player?: PlayerData;
  isHero: boolean;
  isCurrentActor: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  isWinner?: boolean;
  isDisconnected?: boolean;
  winningCards?: CardData[];
  onTakeSeat?: () => void;
  seatNumber: number;
  turnSecondsLeft?: number | null;
  turnTimeoutSeconds?: number;
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({
  player,
  isHero,
  isCurrentActor,
  isDealer,
  isSmallBlind,
  isBigBlind,
  isWinner = false,
  isDisconnected = false,
  winningCards = [],
  onTakeSeat,
  seatNumber,
  turnSecondsLeft = null,
  turnTimeoutSeconds = 25
}) => {
  if (!player) {
    return (
      <div className="flex flex-col items-center justify-center">
        <button
          onClick={onTakeSeat}
          className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-dashed border-slate-600 bg-slate-900/60 hover:bg-slate-800 hover:border-yellow-400 text-slate-400 hover:text-yellow-300 transition-all flex flex-col items-center justify-center text-[10px] sm:text-xs font-semibold shadow-inner group cursor-pointer"
        >
          <span className="text-sm sm:text-lg leading-none group-hover:scale-110 transition-transform">+</span>
          <span>Seat {seatNumber + 1}</span>
        </button>
      </div>
    );
  }

  const isFolded = player.status === 'folded';
  const isAllIn = player.status === 'all_in';

  const getPersonalityBadge = (p?: string) => {
    switch (p) {
      case 'tactical':
      case 'expert':
        return <span className="bg-purple-950 text-purple-200 border border-purple-500/40 text-[9px] px-1.5 rounded-full font-bold">Tactical</span>;
      case 'aggressive':
      case 'bluffing':
        return <span className="bg-red-950 text-red-200 border border-red-500/40 text-[9px] px-1.5 rounded-full font-bold">Aggro</span>;
      case 'conservative':
      case 'defensive':
        return <span className="bg-blue-950 text-blue-200 border border-blue-500/40 text-[9px] px-1.5 rounded-full font-bold">Tight</span>;
      case 'beginner':
        return <span className="bg-emerald-950 text-emerald-200 border border-emerald-500/40 text-[9px] px-1.5 rounded-full font-bold">Novice</span>;
      default:
        return <span className="bg-slate-800 text-slate-300 text-[9px] px-1.5 rounded-full font-semibold">Balanced</span>;
    }
  };

  return (
    <div className={`relative flex flex-col items-center transition-all duration-300 ${isFolded ? 'opacity-40 grayscale-[40%]' : ''}`}>
      {/* Hole Cards */}
      <div className="flex -space-x-2.5 sm:-space-x-3.5 mb-0.5 z-10">
        {player.cards && player.cards.length > 0 ? (
          player.cards.map((c, i) => {
            const isWinCard = winningCards.some(wc => wc.rank === c.rank && wc.suit === c.suit);
            return (
              <PokerCard
                key={i}
                card={c}
                size={isHero ? 'md' : 'sm'}
                isWinning={isWinCard}
                className={`transform ${i === 1 ? 'rotate-6' : '-rotate-6'} shadow-lg`}
              />
            );
          })
        ) : (
          <div className="h-8 sm:h-12 w-9 sm:w-11" />
        )}
      </div>

      {/* Avatar Card */}
      <div
        className={`relative w-[78px] sm:w-28 md:w-32 bg-slate-900/95 border-2 ${
          isWinner
            ? 'border-yellow-400 ring-2 ring-yellow-400/60 shadow-xl'
            : isCurrentActor
            ? 'border-amber-400 ring-2 ring-amber-400/35 shadow-xl'
            : isHero
            ? 'border-emerald-500/70 shadow-lg'
            : 'border-slate-700 shadow-md'
        } rounded-xl px-1.5 sm:px-2 py-1 sm:py-1.5 flex flex-col items-center backdrop-blur-md transition-colors`}
      >
        {/* Badges on Avatar: Dealer, SB, BB */}
        <div className="absolute -top-2.5 sm:-top-3 flex items-center gap-0.5 sm:gap-1 z-20">
          {isDealer && (
            <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-white text-slate-950 font-black text-[10px] sm:text-xs flex items-center justify-center border border-slate-900 shadow font-mono">
              D
            </div>
          )}
          {isSmallBlind && (
            <div className="px-1 sm:px-1.5 bg-blue-600 text-white font-bold text-[8px] sm:text-[9px] rounded-full border border-blue-400 shadow">
              SB
            </div>
          )}
          {isBigBlind && (
            <div className="px-1 sm:px-1.5 bg-orange-600 text-white font-bold text-[8px] sm:text-[9px] rounded-full border border-orange-400 shadow">
              BB
            </div>
          )}
        </div>

        {/* Name & AI Badge */}
        <div className="w-full flex items-center justify-between gap-0.5 sm:gap-1 mb-0.5">
          <div className="flex items-center gap-0.5 sm:gap-1 truncate min-w-0">
            {player.is_ai ? <Bot className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-400 shrink-0" /> : <User className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400 shrink-0" />}
            <span className={`text-[10px] sm:text-xs font-bold truncate ${isHero ? 'text-emerald-300' : 'text-slate-200'}`}>
              {player.name}
            </span>
          </div>
          {player.is_ai && <span className="hidden sm:inline">{getPersonalityBadge(player.ai_personality)}</span>}
        </div>

        {/* Chips Count */}
        <div className="w-full bg-slate-950/80 rounded py-0.5 px-1 flex items-center justify-center border border-slate-800">
          <span className="font-mono font-bold text-[10px] sm:text-xs text-yellow-400 tracking-tight">
            ${player.chips.toLocaleString()}
          </span>
        </div>

        {/* Active Turn Countdown Bar */}
        {isCurrentActor && turnSecondsLeft !== null && !isFolded && !isAllIn && (
          <div className="w-full mt-1 flex flex-col gap-0.5">
            <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider">
              <span className={turnSecondsLeft <= 5 ? 'text-red-400 animate-pulse' : 'text-cyan-300'}>
                Turn
              </span>
              <span className={`font-mono ${turnSecondsLeft <= 5 ? 'text-red-400' : 'text-yellow-300'}`}>
                {Math.ceil(turnSecondsLeft)}s
              </span>
            </div>
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  turnSecondsLeft <= 5
                    ? 'bg-red-500'
                    : turnSecondsLeft <= 10
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, (turnSecondsLeft / Math.max(1, turnTimeoutSeconds)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Status text */}
        {isWinner && (
          <span className="text-[9px] sm:text-[10px] uppercase font-black text-yellow-300 tracking-wider mt-0.5">
            WINNER
          </span>
        )}
        {isAllIn && !isWinner && (
          <span className="text-[10px] uppercase font-black text-rose-400 tracking-wider mt-0.5">
            ALL-IN
          </span>
        )}
        {isFolded && (
          <span className="text-[10px] font-semibold text-slate-500 mt-0.5">
            Folded
          </span>
        )}
        {player.status === 'waiting' && (
          <span className="text-[9px] font-semibold text-sky-400 mt-0.5">
            Next Hand
          </span>
        )}
        {player.status === 'sitting_out' && (
          <span className="text-[9px] font-semibold text-slate-400 mt-0.5">
            Sitting Out
          </span>
        )}
        {isDisconnected && !isFolded && (
          <span className="text-[9px] font-semibold text-amber-400 mt-0.5">
            Reconnecting...
          </span>
        )}
      </div>

      {/* Current Round Bet on the table */}
      {player.current_bet > 0 && (
        <div className="mt-1">
          <ChipStack amount={player.current_bet} />
        </div>
      )}
    </div>
  );
};
