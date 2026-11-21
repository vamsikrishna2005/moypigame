import React from 'react';
import { TeamScore } from '../../types/poker';
import { Shield, Users } from 'lucide-react';

interface TeamScoreboardProps {
  teams: TeamScore[];
}

export const TeamScoreboard: React.FC<TeamScoreboardProps> = ({ teams }) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 shadow-xl backdrop-blur-md flex flex-col gap-2 text-xs">
      <div className="flex items-center gap-1.5 text-xs font-bold text-yellow-400 border-b border-slate-800 pb-1.5">
        <Shield className="w-4 h-4 text-yellow-400" />
        <span>Team Poker Leaderboard</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {teams.map((t) => (
          <div
            key={t.team_id}
            style={{ borderColor: `${t.color}50` }}
            className="bg-slate-950/70 p-2.5 rounded-xl border flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100">{t.team_name}</span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3" /> {t.active_members}
              </span>
            </div>
            <div className="font-mono font-black text-yellow-400 text-sm mt-1">
              ${t.total_chips.toLocaleString()} chips
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
