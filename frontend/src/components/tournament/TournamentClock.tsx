import React from 'react';
import { TournamentState } from '../../types/poker';
import { Clock, Trophy, Flame } from 'lucide-react';

interface TournamentClockProps {
  tournament: TournamentState;
}

export const TournamentClock: React.FC<TournamentClockProps> = ({ tournament }) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 shadow-xl backdrop-blur-md flex items-center justify-between text-xs">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-400">
          <Trophy className="w-4 h-4" />
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-400">Tournament Mode</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-white text-sm">Level {tournament.level}</span>
            <span className="font-mono text-yellow-400 font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
              Blinds: ${tournament.small_blind} / ${tournament.big_blind}
            </span>
          </div>
        </div>
      </div>

      {tournament.eliminated.length > 0 && (
        <div className="flex items-center gap-2 text-slate-400">
          <Flame className="w-4 h-4 text-red-400" />
          <span>{tournament.eliminated.length} Eliminated</span>
        </div>
      )}
    </div>
  );
};
