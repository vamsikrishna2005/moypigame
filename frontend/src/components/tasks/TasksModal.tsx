import React, { useState, useEffect } from 'react';
import { Gift, CheckCircle2, Coins, RefreshCw, Lock } from 'lucide-react';

export interface PokerTask {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  reward: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
}

interface TasksModalProps {
  authToken: string;
  onCoinsUpdated: (newBalance: number) => void;
  onClose: () => void;
}

export const TasksModal: React.FC<TasksModalProps> = ({
  authToken,
  onCoinsUpdated,
  onClose,
}) => {
  const [tasks, setTasks] = useState<PokerTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tasks', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Failed to load tasks');
      const data = await res.json();
      setTasks(data.tasks || []);
      if (typeof data.chips === 'number') {
        onCoinsUpdated(data.chips);
      }
    } catch (e: any) {
      setError(e.message || 'Could not load tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [authToken]);

  const handleClaim = async (taskId: string) => {
    setClaimingId(taskId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/tasks/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ task_id: taskId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Could not claim reward');
      setTasks(data.tasks || []);
      if (typeof data.total_chips === 'number') {
        onCoinsUpdated(data.total_chips);
      }
      setFeedback(data.message || 'Reward claimed!');
    } catch (e: any) {
      setError(e.message || 'Claim failed');
    } finally {
      setClaimingId(null);
    }
  };

  const claimableCount = tasks.filter((t) => t.claimable).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Tasks & Coin Rewards
                {claimableCount > 0 && (
                  <span className="text-[10px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                    {claimableCount} Ready
                  </span>
                )}
              </h2>
              <span className="text-xs text-slate-400">Complete poker milestones to earn bonus coins</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {feedback && (
          <div className="bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs font-bold p-3 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs font-bold p-3 rounded-xl">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 flex justify-center">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 overflow-y-auto pr-1">
            {tasks.map((task) => {
              const pct = Math.min(100, Math.round((task.progress / Math.max(1, task.target)) * 100));
              return (
                <div
                  key={task.id}
                  className={`bg-slate-950/80 border rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    task.claimable
                      ? 'border-emerald-500/50'
                      : task.claimed
                      ? 'border-slate-800 opacity-75'
                      : 'border-slate-800'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{task.title}</span>
                      <span className="text-[11px] font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Coins className="w-3 h-3" />+{task.reward.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{task.description}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            task.completed ? 'bg-emerald-500' : 'bg-sky-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {task.progress.toLocaleString()} / {task.target.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {task.claimed ? (
                      <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 text-emerald-400 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Claimed
                      </span>
                    ) : task.claimable ? (
                      <button
                        type="button"
                        disabled={claimingId === task.id}
                        onClick={() => handleClaim(task.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition cursor-pointer disabled:opacity-50"
                      >
                        {claimingId === task.id ? 'Claiming...' : 'Claim Reward'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-500 text-xs font-semibold">
                        <Lock className="w-3.5 h-3.5" />
                        In Progress
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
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
