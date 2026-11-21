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
  winningCards?: CardData[];
  onTakeSeat?: () => void;
  seatNumber: number;
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({
  player,
  isHero,
  isCurrentActor,
  isDealer,
  isSmallBlind,
  isBigBlind,
  winningCards = [],
  onTakeSeat,
  seatNumber
}) => {
  if (!player) {
    return (
      <div className="flex flex-col items-center justify-center">
        <button
          onClick={onTakeSeat}
          className="w-16 h-16 rounded-full border-2 border-dashed border-slate-600 bg-slate-900/60 hover:bg-slate-800 hover:border-yellow-400 text-slate-400 hover:text-yellow-300 transition-all flex flex-col items-center justify-center text-xs font-semibold shadow-inner group"
        >
          <span className="text-lg group-hover:scale-110 transition-transform">+</span>
          <span>Seat {seatNumber + 1}</span>
        </button>
      </div>
    );
  }

  const isFolded = player.status === 'folded';
  const isAllIn = player.status === 'all_in';

  const getPersonalityBadge = (p?: string) => {
    switch (p) {
      case 'expert':
        return <span className="bg-purple-900/80 text-purple-200 border border-purple-500/50 text-[10px] px-1.5 py-0.2 rounded-full font-bold">Expert</span>;
      case 'aggressive':
        return <span className="bg-red-900/80 text-red-200 border border-red-500/50 text-[10px] px-1.5 py-0.2 rounded-full font-bold">Aggro</span>;
      case 'defensive':
        return <span className="bg-blue-900/80 text-blue-200 border border-blue-500/50 text-[10px] px-1.5 py-0.2 rounded-full font-bold">Rock</span>;
      case 'bluffing':
        return <span className="bg-amber-900/80 text-amber-200 border border-amber-500/50 text-[10px] px-1.5 py-0.2 rounded-full font-bold">Bluffer</span>;
      case 'beginner':
        return <span className="bg-emerald-900/80 text-emerald-200 border border-emerald-500/50 text-[10px] px-1.5 py-0.2 rounded-full font-bold">Novice</span>;
      default:
        return <span className="bg-slate-800 text-slate-300 text-[10px] px-1.5 py-0.2 rounded-full">Casual</span>;
    }
  };

  return (
    <div className={`relative flex flex-col items-center transition-all duration-300 ${isFolded ? 'opacity-40 grayscale-[40%]' : ''}`}>
      {/* Hole Cards */}
      <div className="flex -space-x-4 mb-1 z-10">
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
          <div className="h-14 w-12" />
        )}
      </div>

      {/* Avatar Card */}
      <div
        className={`relative w-28 bg-slate-900/90 border-2 ${
          isCurrentActor
            ? 'border-yellow-400 ring-4 ring-yellow-400/40 shadow-glow-gold animate-pulse'
            : isHero
            ? 'border-emerald-500/70 shadow-lg'
            : 'border-slate-700 shadow-md'
        } rounded-xl px-2 py-1.5 flex flex-col items-center backdrop-blur-md`}
      >
        {/* Badges on Avatar: Dealer, SB, BB */}
        <div className="absolute -top-3 flex items-center gap-1 z-20">
          {isDealer && (
            <div className="w-5 h-5 rounded-full bg-white text-slate-950 font-black text-xs flex items-center justify-center border-2 border-slate-900 shadow font-mono">
              D
            </div>
          )}
          {isSmallBlind && (
            <div className="px-1.5 py-0.2 bg-blue-600 text-white font-bold text-[9px] rounded-full border border-blue-400 shadow">
              SB
            </div>
          )}
          {isBigBlind && (
            <div className="px-1.5 py-0.2 bg-orange-600 text-white font-bold text-[9px] rounded-full border border-orange-400 shadow">
              BB
            </div>
          )}
        </div>

        {/* Name & AI Badge */}
        <div className="w-full flex items-center justify-between gap-1 mb-0.5">
          <div className="flex items-center gap-1 truncate">
            {player.is_ai ? <Bot className="w-3 h-3 text-cyan-400 shrink-0" /> : <User className="w-3 h-3 text-emerald-400 shrink-0" />}
            <span className={`text-xs font-bold truncate ${isHero ? 'text-emerald-300' : 'text-slate-200'}`}>
              {player.name}
            </span>
          </div>
          {player.is_ai && getPersonalityBadge(player.ai_personality)}
        </div>

        {/* Chips Count */}
        <div className="w-full bg-slate-950/80 rounded py-0.5 px-1.5 flex items-center justify-center border border-slate-800">
          <span className="font-mono font-bold text-xs text-yellow-400 tracking-tight">
            ${player.chips.toLocaleString()}
          </span>
        </div>

        {/* Status text */}
        {isAllIn && (
          <span className="text-[10px] uppercase font-black text-red-400 tracking-wider animate-bounce mt-0.5">
            ALL-IN
          </span>
        )}
        {isFolded && (
          <span className="text-[10px] font-semibold text-slate-500 mt-0.5">
            Folded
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
