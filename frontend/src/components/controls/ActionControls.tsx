import React, { useState, useEffect } from 'react';
import { LegalActions } from '../../types/poker';
import { sound } from '../../sound/audioSynth';
import { ArrowUp, Check, X, Flame, Clock } from 'lucide-react';

interface ActionControlsProps {
  legalActions: LegalActions | null;
  onAction: (action: string, amount: number) => void;
  isMyTurn: boolean;
  turnSecondsLeft?: number | null;
  turnTimeoutSeconds?: number;
  resetKey?: number;
}

export const ActionControls: React.FC<ActionControlsProps> = ({
  legalActions,
  onAction,
  isMyTurn,
  turnSecondsLeft = null,
  turnTimeoutSeconds = 25,
  resetKey = 0,
}) => {
  const [raiseAmount, setRaiseAmount] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    setSubmitting(false);
    if (legalActions) {
      setRaiseAmount(legalActions.min_raise_total);
    }
  }, [legalActions, resetKey]);

  useEffect(() => {
    if (!submitting) return;
    const safety = setTimeout(() => setSubmitting(false), 1500);
    return () => clearTimeout(safety);
  }, [submitting]);

  if (!isMyTurn || !legalActions) {
    return (
      <div className="bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3 text-slate-400 text-sm italic font-medium">
        <span>Waiting for opponents to act...</span>
        {turnSecondsLeft !== null && (
          <span className="not-italic text-xs font-mono font-bold text-cyan-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            {Math.ceil(turnSecondsLeft)}s
          </span>
        )}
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
  const sliderStep = Math.max(1, Math.min(10, Math.floor(Math.max(1, maxRaise - minRaise) / 20) || 1));

  const submitAction = (action: string, amount: number, playSfx: () => void) => {
    if (submitting) return;
    setSubmitting(true);
    playSfx();
    onAction(action, amount);
  };

  const handleFold = () => submitAction('fold', 0, () => sound.playFold());
  const handleCheck = () => submitAction('check', 0, () => sound.playCheckKnock());
  const handleCall = () => submitAction('call', legalActions.call_amount, () => sound.playChip());
  const handleBetOrRaise = () => submitAction(canBet ? 'bet' : 'raise', raiseAmount, () => sound.playChip());
  const handleAllIn = () => submitAction('all_in', maxRaise, () => sound.playChip());

  const setPresetFraction = (fraction: number) => {
    sound.playChip();
    const target = Math.min(maxRaise, Math.max(minRaise, Math.round(pot * fraction) + legalActions.highest_bet));
    setRaiseAmount(target);
  };

  return (
    <div className="bg-slate-900/90 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-3 shadow-2xl flex flex-col gap-3 max-w-2xl mx-auto">
      {/* Turn Timer Banner */}
      {turnSecondsLeft !== null && (
        <div className="flex flex-col gap-1 bg-slate-950/80 px-3 py-2 rounded-xl border border-slate-800">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5 text-yellow-300">
              <Clock className={`w-3.5 h-3.5 ${turnSecondsLeft <= 5 ? 'text-red-400 animate-ping' : 'text-yellow-400'}`} />
              Your Turn — Act Before Auto-Fold
            </span>
            <span className={`font-mono font-black ${turnSecondsLeft <= 5 ? 'text-red-400' : 'text-emerald-400'}`}>
              {Math.ceil(turnSecondsLeft)}s
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                turnSecondsLeft <= 5 ? 'bg-red-500' : turnSecondsLeft <= 10 ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, (turnSecondsLeft / Math.max(1, turnTimeoutSeconds)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRaiseAmount((prev) => Math.max(minRaise, prev - sliderStep))}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-base flex items-center justify-center shrink-0 cursor-pointer"
            >
              -
            </button>
            <input
              type="range"
              min={minRaise}
              max={maxRaise}
              step={sliderStep}
              value={raiseAmount}
              onChange={(e) => setRaiseAmount(Number(e.target.value))}
              className="w-full h-2.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-yellow-400"
            />
            <button
              type="button"
              onClick={() => setRaiseAmount((prev) => Math.min(maxRaise, prev + sliderStep))}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-base flex items-center justify-center shrink-0 cursor-pointer"
            >
              +
            </button>
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-5 gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => setRaiseAmount(minRaise)}
              className="py-1.5 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition cursor-pointer"
            >
              Min
            </button>
            <button
              type="button"
              onClick={() => setPresetFraction(0.5)}
              className="py-1.5 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition cursor-pointer"
            >
              1/2 Pot
            </button>
            <button
              type="button"
              onClick={() => setPresetFraction(0.75)}
              className="py-1.5 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition cursor-pointer"
            >
              3/4 Pot
            </button>
            <button
              type="button"
              onClick={() => setPresetFraction(1.0)}
              className="py-1.5 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 transition cursor-pointer"
            >
              Pot
            </button>
            <button
              type="button"
              onClick={() => setRaiseAmount(maxRaise)}
              className="py-1.5 text-[11px] font-semibold bg-red-950/80 hover:bg-red-900 border border-red-700/50 rounded-lg text-red-200 transition flex items-center justify-center gap-0.5 cursor-pointer"
            >
              <Flame className="w-3 h-3 text-red-400" /> Max
            </button>
          </div>
        </div>
      )}

      {/* Main Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {/* Fold Button */}
        {canFold && (
          <button
            disabled={submitting}
            onClick={handleFold}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 disabled:opacity-50 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-red-400/30 cursor-pointer"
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
            disabled={submitting}
            onClick={handleCheck}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-blue-600 to-blue-800 hover:from-blue-500 hover:to-blue-700 disabled:opacity-50 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-blue-400/30 cursor-pointer"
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
            disabled={submitting}
            onClick={handleCall}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-800 hover:from-emerald-500 hover:to-emerald-700 disabled:opacity-50 text-white font-bold shadow-lg transition-transform active:scale-95 border-t border-emerald-400/30 cursor-pointer"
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
            disabled={submitting}
            onClick={handleBetOrRaise}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-amber-500 to-yellow-700 hover:from-amber-400 hover:to-yellow-600 disabled:opacity-50 text-slate-950 font-black shadow-lg transition-transform active:scale-95 border-t border-yellow-200/50 cursor-pointer"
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
            disabled={submitting}
            onClick={handleAllIn}
            className="flex flex-col items-center justify-center py-2.5 px-3 rounded-xl bg-gradient-to-b from-purple-700 to-pink-900 hover:from-purple-600 hover:to-pink-800 disabled:opacity-50 text-white font-black shadow-lg transition-transform active:scale-95 border-t border-purple-300/40 cursor-pointer"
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
