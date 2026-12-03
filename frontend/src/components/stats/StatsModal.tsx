import React, { useState, useEffect } from 'react';
import { UserStats, ChipTransaction } from '../../types/poker';
import { BarChart3, Trophy, Award, RefreshCw, Coins, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

interface StatsModalProps {
  userId: string;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ userId, onClose }) => {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<ChipTransaction[]>([]);
  const [tab, setTab] = useState<'stats' | 'ledger'>('stats');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch(`/api/stats/user/${userId}`)
      .then((res) => res.json())
      .then((data) => {
        setStats(data.stats || null);
        setAchievements(data.achievements || []);
        setTransactions(data.transactions || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [userId]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Player Profile & Chip Ledger</h2>
              <span className="text-xs text-slate-400">Career analytics, best hand & transaction history</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 gap-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('stats')}
            className={`flex-1 py-2 rounded-lg transition cursor-pointer ${
              tab === 'stats' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Career Stats & Badges
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`flex-1 py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'ledger' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            Chip Transactions ({transactions.length})
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
          </div>
        ) : tab === 'stats' ? (
          <>
            {/* Core Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">Win Rate</span>
                <span className="text-xl font-black text-emerald-400 font-mono mt-1">
                  {stats?.win_rate ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">{stats?.hands_won ?? 0} hands won</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">VPIP %</span>
                <span className="text-xl font-black text-amber-400 font-mono mt-1">
                  {stats?.vpip_pct ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Voluntary Pot Put-In</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">PFR %</span>
                <span className="text-xl font-black text-rose-400 font-mono mt-1">
                  {stats?.pfr_pct ?? 0}%
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Pre-Flop Raise</span>
              </div>

              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 flex flex-col">
                <span className="text-[10px] uppercase font-bold text-slate-400">Aggression</span>
                <span className="text-xl font-black text-sky-400 font-mono mt-1">
                  {stats?.aggression_factor ?? 0}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">Raise Frequency</span>
              </div>
            </div>

            {/* Detailed Metrics */}
            <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 flex flex-col gap-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Total Hands Played:</span>
                <span className="font-mono font-bold text-white">{stats?.hands_played ?? 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Showdowns Won:</span>
                <span className="font-mono font-bold text-emerald-400">{stats?.showdowns_won ?? 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Best Winning Hand:</span>
                <span className="font-bold text-amber-300">
                  {stats?.best_winning_hand || 'No showdown win yet'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Fold Frequency:</span>
                <span className="font-mono font-bold text-slate-300">{stats?.fold_frequency ?? 0}%</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Total Chips Won:</span>
                <span className="font-mono font-bold text-amber-400">
                  ${(stats?.total_chips_won ?? 0).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Achievements Section */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 mb-2">
                <Award className="w-4 h-4" />
                <span>Unlocked Achievements ({achievements.length})</span>
              </div>

              <div className="flex flex-col gap-2">
                {achievements.length > 0 ? (
                  achievements.map((ach, i) => (
                    <div
                      key={i}
                      className="bg-slate-950 p-2.5 rounded-xl border border-amber-500/30 flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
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
                    Play hands at the table to unlock achievements!
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-2 max-h-[55vh] overflow-y-auto pr-1">
            {transactions.length === 0 ? (
              <div className="text-xs text-slate-500 italic p-6 text-center bg-slate-950/40 rounded-xl">
                No virtual chip transactions recorded yet.
              </div>
            ) : (
              transactions.map((tx) => {
                const isCredit = tx.amount >= 0;
                return (
                  <div
                    key={tx.id}
                    className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isCredit ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-200 truncate">{tx.description}</div>
                        <div className="text-[10px] text-slate-500 uppercase">
                          {tx.tx_type.replace('_', ' ')} • {new Date(tx.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono font-bold ${isCredit ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isCredit ? '+' : '-'}${Math.abs(tx.amount).toLocaleString()}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        Bal: ${tx.balance_after.toLocaleString()}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs transition cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};
