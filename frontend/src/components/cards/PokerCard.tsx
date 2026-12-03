import React from 'react';
import { CardData } from '../../types/poker';

interface PokerCardProps {
  card?: CardData;
  hidden?: boolean;
  isWinning?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const PokerCard: React.FC<PokerCardProps> = ({
  card,
  hidden = false,
  isWinning = false,
  className = '',
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'w-7 h-10 sm:w-9 sm:h-14 text-[9px] sm:text-xs rounded-md',
    md: 'w-9 h-14 sm:w-14 sm:h-20 text-[11px] sm:text-sm rounded-lg',
    lg: 'w-12 h-16 sm:w-16 sm:h-24 text-xs sm:text-base rounded-xl',
  };

  const isActuallyHidden = hidden || !card || card.hidden;

  if (isActuallyHidden) {
    return (
      <div
        className={`${sizeClasses[size]} relative bg-gradient-to-br from-blue-900 via-indigo-950 to-slate-900 border-2 border-indigo-400/40 shadow-lg flex items-center justify-center select-none transform transition-transform hover:-translate-y-1 ${className}`}
      >
        <div className="w-[82%] h-[82%] border border-indigo-400/30 rounded-sm flex items-center justify-center bg-[radial-gradient(#4338ca_1px,transparent_1px)] [background-size:6px_6px]">
          <span className="text-indigo-300 font-bold opacity-60 text-xs">♠♥♦♣</span>
        </div>
      </div>
    );
  }

  const isRed = card.color === 'red' || card.suit === 'h' || card.suit === 'd';
  const textColor = isRed ? 'text-red-600' : 'text-slate-900';
  const suitSymbol = card.symbol || (card.suit === 'h' ? '♥' : card.suit === 'd' ? '♦' : card.suit === 'c' ? '♣' : '♠');
  const rankLabel = card.rank_label || card.display?.replace(/[^0-9TJQKA]/gi, '') || 'A';

  return (
    <div
      className={`${sizeClasses[size]} relative bg-slate-50 border ${
        isWinning ? 'border-yellow-400 ring-4 ring-yellow-400/60 shadow-glow-gold -translate-y-2' : 'border-slate-300 shadow-md'
      } flex flex-col justify-between p-1.5 select-none transition-all duration-300 hover:-translate-y-1 ${className}`}
    >
      {/* Top Left */}
      <div className={`flex flex-col items-center leading-none ${textColor} font-bold`}>
        <span className="font-mono text-[11px] sm:text-sm tracking-tighter">{rankLabel}</span>
        <span className="text-[10px] sm:text-xs">{suitSymbol}</span>
      </div>

      {/* Center Symbol */}
      <div className={`absolute inset-0 flex items-center justify-center ${textColor} opacity-90 pointer-events-none`}>
        <span className={size === 'sm' ? 'text-sm sm:text-lg' : size === 'md' ? 'text-xl sm:text-3xl' : 'text-2xl sm:text-4xl'}>
          {suitSymbol}
        </span>
      </div>

      {/* Bottom Right Inverted */}
      <div className={`flex flex-col items-center leading-none ${textColor} font-bold rotate-180 self-end`}>
        <span className="font-mono text-[11px] sm:text-sm tracking-tighter">{rankLabel}</span>
        <span className="text-[10px] sm:text-xs">{suitSymbol}</span>
      </div>
    </div>
  );
};
