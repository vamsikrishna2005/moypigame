import React, { useState, useEffect } from 'react';
import { History, Trophy, RefreshCw } from 'lucide-react';

interface HandHistoryModalProps {
  userId: string;
  onClose: () => void;
}

export const HandHistoryModal: React.FC<HandHistoryModalProps> = ({ userId, onClose }) => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch(`/api/stats/user/${userId}`)
      .then(res => res.json())
      .then(data => {
        setHistory(data.hand_histories || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [userId]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Hand History & Replay Log</h2>
              <span className="text-xs text-slate-400">Review past showdowns and pots</span>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 text-sm font-bold">
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <RefreshCw className="w-8 h-8 text-yellow-400 animate-spin" />
          </div>
        ) : (
          <div className="overflow-y-auto flex flex-col gap-2 max-h-[60vh] pr-1">
            {history.length > 0 ? (
              history.map((h) => (
                <div key={h.id} className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-yellow-400">Hand #{h.hand_number} • Table {h.table_id}</span>
                    <span className="font-mono text-emerald-400 font-bold">${h.pot_total} Pot</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Winner: <strong className="text-white">{h.winner_name}</strong></span>
                    <span className="text-slate-400 text-[11px]">{h.winning_hand_desc}</span>
                  </div>
                  {h.community_cards && (
                    <div className="text-[11px] text-slate-500 font-mono mt-1">
                      Board: {h.community_cards}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-500 italic p-6 text-center bg-slate-950/40 rounded-xl">
                No saved hands yet. Play a showdown to generate persistent hand records!
              </div>
            )}
          </div>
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
