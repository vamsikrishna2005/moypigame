import React, { useState } from 'react';
import { GameState, CardData } from '../../types/poker';
import { Lightbulb, HelpCircle, BookOpen, ChevronDown, ChevronUp, Brain, TrendingUp } from 'lucide-react';

interface PokerTutorProps {
  gameState: GameState;
  heroCards: CardData[];
  lastAiExplanation: { player_name: string; action: string; explanation: string } | null;
}

export const PokerTutor: React.FC<PokerTutorProps> = ({
  gameState,
  heroCards,
  lastAiExplanation
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [showHandHierarchy, setShowHandHierarchy] = useState(false);

  const legal = gameState.legal_actions;
  const toCall = legal?.call_amount || 0;
  const potTotal = gameState.pot_total;
  const potAfterCall = potTotal + toCall;
  const potOddsPct = potAfterCall > 0 ? Math.round((toCall / potAfterCall) * 100) : 0;

  // Hand rankings reference data for beginner guide
  const handRanks = [
    { rank: 1, name: 'Royal Flush', example: 'A♠ K♠ Q♠ J♠ 10♠', desc: 'The best possible hand, unmatched in poker.' },
    { rank: 2, name: 'Straight Flush', example: '9♥ 8♥ 7♥ 6♥ 5♥', desc: 'Five consecutive cards of the same suit.' },
    { rank: 3, name: 'Four of a Kind', example: 'J♠ J♥ J♦ J♣ 4♠', desc: 'Four cards of identical numerical rank.' },
    { rank: 4, name: 'Full House', example: 'K♠ K♥ K♦ 9♣ 9♠', desc: 'Three of a kind combined with a pair.' },
    { rank: 5, name: 'Flush', example: 'A♦ J♦ 8♦ 6♦ 2♦', desc: 'Any five cards of the same suit, not consecutive.' },
    { rank: 6, name: 'Straight', example: '8♠ 7♥ 6♦ 5♣ 4♠', desc: 'Five consecutive cards of mixed suits.' },
    { rank: 7, name: 'Three of a Kind', example: 'Q♠ Q♥ Q♦ 8♣ 3♠', desc: 'Three cards of the same rank.' },
    { rank: 8, name: 'Two Pair', example: '10♠ 10♥ 4♦ 4♣ A♠', desc: 'Two distinct pairs with one kicker.' },
    { rank: 9, name: 'One Pair', example: 'A♠ A♥ K♦ 8♣ 2♠', desc: 'Two cards of identical rank.' },
    { rank: 10, name: 'High Card', example: 'A♠ Q♥ 9♦ 6♣ 2♠', desc: 'No combination; highest card plays.' },
  ];

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 shadow-xl backdrop-blur-md text-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-1.5 text-yellow-400 font-bold text-sm">
          <Lightbulb className="w-4 h-4" />
          <span>Poker Coach & AI Insights</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHandHierarchy(!showHandHierarchy)}
            className="flex items-center gap-1 px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-semibold text-[11px] transition"
          >
            <BookOpen className="w-3 h-3 text-cyan-400" />
            <span>Hand Rankings</span>
          </button>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 text-slate-400 hover:text-white transition"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="pt-2 flex flex-col gap-2.5">
          {/* Real-time Pot Odds Calculator */}
          {toCall > 0 && (
            <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="font-semibold text-slate-300">Pot Odds: </span>
                  <span className="font-mono text-yellow-400 font-bold">{potOddsPct}%</span>
                  <span className="text-slate-400 text-[11px] ml-1">
                    (${toCall} to win ${potAfterCall})
                  </span>
                </div>
              </div>
              <span className="text-[10px] bg-slate-900 px-2 py-0.5 rounded text-emerald-300 font-medium border border-emerald-500/30">
                Need &gt;{potOddsPct}% equity to call
              </span>
            </div>
          )}

          {/* AI Decision Rationale */}
          {lastAiExplanation && (
            <div className="bg-slate-950/70 p-2 rounded-xl border border-indigo-900/40 flex items-start gap-2">
              <Brain className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-indigo-300 text-[11px]">
                  {lastAiExplanation.player_name} ({lastAiExplanation.action.toUpperCase()}):
                </div>
                <div className="text-slate-300 text-[11px] leading-relaxed">
                  {lastAiExplanation.explanation}
                </div>
              </div>
            </div>
          )}

          {/* Quick Beginner Tip */}
          <div className="text-slate-400 text-[11px] flex items-center gap-1.5 bg-slate-950/40 px-2.5 py-1.5 rounded-lg border border-slate-800/60">
            <HelpCircle className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
            <span>
              {gameState.street === 'preflop'
                ? 'Pre-flop: Position is power. Play tighter from early positions and looser on the button.'
                : gameState.street === 'flop'
                ? 'Flop: Check if the board texture connects with opponent ranges or offers strong draw potential.'
                : gameState.street === 'turn'
                ? 'Turn: Sizing matters. Bets here usually represent significant hand strength or polarized draws.'
                : 'River: No more cards to come. Only bet if a worse hand will call, or to bluff a better hand out.'}
            </span>
          </div>
        </div>
      )}

      {/* Hand Hierarchy Modal */}
      {showHandHierarchy && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-4 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-yellow-400 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-yellow-400" />
                Texas Hold'em Hand Rankings
              </h3>
              <button
                onClick={() => setShowHandHierarchy(false)}
                className="text-slate-400 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto py-2 flex flex-col gap-2">
              {handRanks.map((hr) => (
                <div key={hr.rank} className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-slate-800 text-yellow-400 font-bold flex items-center justify-center text-xs">
                        {hr.rank}
                      </span>
                      <span className="font-bold text-slate-100 text-xs">{hr.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{hr.desc}</p>
                  </div>
                  <span className="font-mono font-bold text-yellow-300 text-xs tracking-wider bg-slate-900 px-2 py-1 rounded border border-slate-800">
                    {hr.example}
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowHandHierarchy(false)}
              className="mt-3 w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold rounded-xl transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
