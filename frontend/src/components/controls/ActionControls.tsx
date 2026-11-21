import React, { useState, useEffect } from 'react';
import { LegalActions } from '../../types/poker';
import { sound } from '../../sound/audioSynth';
import { ArrowUp, Check, X, Flame } from 'lucide-react';

interface ActionControlsProps {
  legalActions: LegalActions | null;
  onAction: (action: string, amount: number) => void;
  isMyTurn: boolean;
}

export const ActionControls: React.FC<ActionControlsProps> = ({
  legalActions,
  onAction,
  isMyTurn
}) => {
  const [raiseAmount, setRaiseAmount] = useState<number>(0);

  useEffect(() => {
    if (legalActions) {
      setRaiseAmount(legalActions.min_raise_total);
    }
  }, [legalActions]);

  if (!isMyTurn || !legalActions) {
    return (
      <div className="bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-2xl p-4 flex items-center justify-center text-slate-400 text-sm italic font-medium">
        Waiting for opponents to act...
      </div>
    );
  }

  const actions = legalActions.actions;
  const canFold = actions.includes('fold');
  const canCheck = actions.includes('check');
  const canCall = actions.includes('call');
  const canBet = actions.includes('bet');
  const canRaise = actions.includes('raise');
  const canAllIn = actions.includes('all_in');

  const minRaise = legalActions.min_raise_total;
  const maxRaise = legalActions.max_raise_total;
  const pot = legalActions.pot_total;

  const handleFold = () => {
    sound.playFold();
    onAction('fold', 0);
  };

  const handleCheck = () => {
    sound.playCheckKnock();
    onAction('check', 0);
  };

  const handleCall = () => {
    sound.playChip();
    onAction('call', legalActions.call_amount);
  };

  const handleBetOrRaise = () => {
    sound.playChip();
    const actionName = canBet ? 'bet' : 'raise';
    onAction(actionName, raiseAmount);
  };

  const handleAllIn = () => {
    sound.playChip();
    onAction('all_in', maxRaise);
  };

  const setPresetFraction = (fraction: number) => {
    sound.playChip();
    const target = Math.min(maxRaise, Math.max(minRaise, Math.round(pot * fraction) + legalActions.highest_bet));
    setRaiseAmount(target);
  };

  return (
    <div className="bg-slate-900/90 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-3 shadow-2xl flex flex-col gap-3 max-w-2xl mx-auto">
      {/* Sizing Controls if Betting or Raising is legal */}
      {(canBet || canRaise) && maxRaise > minRaise && (
        <div className="flex flex-col gap-2 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
              {canBet ? 'Bet Sizing' : 'Raise Sizing'}
            </span>
            <span className="font-mono font-bold text-yellow-400 text-sm bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
              ${raiseAmount.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min={minRaise}
              max={maxRaise}
              step={10}
              value={raiseAmount}
              onChange={(e) => setRaiseAmount(Number(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-yellow-400"
            />
          </div>

          {/* Quick Presets */}
          <div className="flex items-center justify-between gap-1.5 pt-1">
            <button
              onClick={() => setRaiseAmount(minRaise)}
              className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition"
            >
              Min (${minRaise})
            </button>
            <button
              onClick={() => setPresetFraction(0.5)}
              className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition"
            >
              1/2 Pot
            </button>
            <button
              onClick={() => setPresetFraction(0.75)}
              className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition"
            >
              3/4 Pot
            </button>
            <button
              onClick={() => setPresetFraction(1.0)}
              className="px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition"
            >
              Pot
            </button>
            <button
              onClick={() => setRaiseAmount(maxRaise)}
              className="px-2.5 py-1 text-xs font-semibold bg-red-950/80 hover:bg-red-900 border border-red-700/50 rounded-lg text-red-200 transition flex items-center gap-1"
            >
              <Flame className="w-3 h-3 text-red-400" /> Max
            </button>
          </div>
        </div>
      )}

      {/* Main Action Buttons */}
      <div className="grid grid-cols-4 gap-2">
        {/* Fold Button */}
        {canFold && (
          <button
            onClick={handleFold}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-red-400/30"
          >
            <div className="flex items-center gap-1">
              <X className="w-4 h-4" />
              <span>Fold</span>
            </div>
            <span className="text-[10px] opacity-75 font-normal">Give up hand</span>
          </button>
        )}

        {/* Check Button */}
        {canCheck && (
          <button
            onClick={handleCheck}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-blue-600 to-blue-800 hover:from-blue-500 hover:to-blue-700 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-blue-400/30"
          >
            <div className="flex items-center gap-1">
              <Check className="w-4 h-4" />
              <span>Check</span>
            </div>
            <span className="text-[10px] opacity-75 font-normal">Free card</span>
          </button>
        )}

        {/* Call Button */}
        {canCall && (
          <button
            onClick={handleCall}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-800 hover:from-emerald-500 hover:to-emerald-700 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-emerald-400/30"
          >
            <div className="flex items-center gap-1">
              <span>Call</span>
              <span className="font-mono text-yellow-300">${legalActions.call_amount}</span>
            </div>
            <span className="text-[10px] opacity-75 font-normal">Match bet</span>
          </button>
        )}

        {/* Bet or Raise Button */}
        {(canBet || canRaise) && (
          <button
            onClick={handleBetOrRaise}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-amber-500 to-yellow-700 hover:from-amber-400 hover:to-yellow-600 text-slate-950 font-black shadow-lg transition-transform active:scale-95 border-t border-yellow-200/50"
          >
            <div className="flex items-center gap-1">
              <ArrowUp className="w-4 h-4" />
              <span>{canBet ? 'Bet' : 'Raise'}</span>
              <span className="font-mono">${raiseAmount}</span>
            </div>
            <span className="text-[10px] opacity-85 font-semibold">Increase stakes</span>
          </button>
        )}

        {/* All-In Button */}
        {canAllIn && (
          <button
            onClick={handleAllIn}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-purple-700 to-pink-900 hover:from-purple-600 hover:to-pink-800 text-white font-black shadow-lg transition-transform active:scale-95 border-t border-purple-300/40"
          >
            <div className="flex items-center gap-1">
              <Flame className="w-4 h-4 text-yellow-300" />
              <span>All-In</span>
            </div>
            <span className="font-mono text-[10px] text-yellow-200">${maxRaise}</span>
          </button>
        )}
      </div>
    </div>
  );
};
