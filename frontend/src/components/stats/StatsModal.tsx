import React, { useState, useEffect } from 'react';
import { UserStats } from '../../types/poker';
import { BarChart3, Trophy, Award, Flame, Shield, TrendingUp, RefreshCw } from 'lucide-react';

interface StatsModalProps {
  userId: string;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ userId, onClose }) => {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch(`/api/stats/user/${userId}`)
      .then(res => res.json())
      .then(data => {
        setStats(data.stats);
        setAchievements(data.achievements || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [userId]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">Player Performance & Career Stats</h2>
              <span className="text-xs text-slate-400">Detailed analytics and progress tracking</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <RefreshCw className="w-8 h-8 text-yellow-400 animate-spin" />
          </div>
        ) : (
          <>
            {/* Core Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">Win Rate</span>
                <span className="text-xl font-black text-emerald-400 font-mono mt-1">
                  {stats?.win_rate ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">{stats?.hands_won ?? 0} hands won</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">VPIP %</span>
                <span className="text-xl font-black text-yellow-400 font-mono mt-1">
                  {stats?.vpip_pct ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Voluntary Pot Put-In</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">PFR %</span>
                <span className="text-xl font-black text-red-400 font-mono mt-1">
                  {stats?.pfr_pct ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Pre-Flop Raise</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">Aggression</span>
                <span className="text-xl font-black text-indigo-400 font-mono mt-1">
                  {stats?.aggression_factor ?? 0}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Factor (Bets/Calls)</span>
              </div>
            </div>

            {/* Detailed Metrics */}
            <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 flex flex-col gap-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Total Hands Played:</span>
                <span className="font-mono font-bold text-white">{stats?.hands_played ?? 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Showdowns Won:</span>
                <span className="font-mono font-bold text-emerald-400">{stats?.showdowns_won ?? 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Fold Frequency:</span>
                <span className="font-mono font-bold text-slate-300">{stats?.fold_frequency ?? 0}%</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Total Chips Won:</span>
                <span className="font-mono font-bold text-yellow-400">
                  ${(stats?.total_chips_won ?? 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Achievements Section */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-yellow-400 mb-2">
                <Award className="w-4 h-4" />
                <span>Unlocked Achievements ({achievements.length})</span>
              </div>

              <div className="flex flex-col gap-2">
                {achievements.length > 0 ? (
                  achievements.map((ach, i) => (
                    <div
                      key={i}
                      className="bg-slate-950 p-2.5 rounded-xl border border-yellow-500/30 flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-yellow-500/20 text-yellow-400 flex items-center justify-center shrink-0">
                        <Trophy className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-200">{ach.name}</div>
                        <div className="text-[11px] text-slate-400">{ach.description}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500 italic p-3 text-center bg-slate-950/40 rounded-xl">
                    Play more hands to unlock poker badges and milestones!
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition"
        >
          Close
        </button>
      </div>
    </div>
  );
};
