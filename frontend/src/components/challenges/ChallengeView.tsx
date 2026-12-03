import React, { useState, useEffect } from 'react';
import { Challenge } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { CardData } from '../../types/poker';
import { Target, CheckCircle2, XCircle, ArrowRight, RefreshCw, Trophy } from 'lucide-react';
import { sound } from '../../sound/audioSynth';

interface ChallengeViewProps {
  authToken?: string | null;
  onBackToGame: () => void;
}

export const ChallengeView: React.FC<ChallengeViewProps> = ({ authToken, onBackToGame }) => {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [result, setResult] = useState<{ is_correct: boolean; explanation: string } | null>(null);
  const [score, setScore] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetch('/api/challenges')
      .then(res => res.json())
      .then(data => {
        setChallenges(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const currentChallenge = challenges[currentIdx];

  const handleSelectOption = (optId: string) => {
    if (result) return;
    setSelectedOption(optId);

    fetch('/api/challenges/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        challenge_id: currentChallenge.id,
        selected_option_id: optId
      })
    })
      .then(res => res.json())
      .then(resData => {
        setResult(resData);
        if (resData.is_correct) {
          sound.playWinFanfare();
          setScore(s => s + 1);
        } else {
          sound.playFold();
        }
      });
  };

  const handleNextChallenge = () => {
    setSelectedOption(null);
    setResult(null);
    setCurrentIdx(i => (i + 1) % challenges.length);
  };

  const parseCard = (str: string): CardData => {
    const isTen = str.startsWith('10');
    const r_str = isTen ? '10' : str[0];
    const s_str = isTen ? str.slice(2) : str.slice(1);
    const suit = s_str.toLowerCase();
    const isRed = suit === 'h' || suit === 'd';
    const symbol = suit === 'h' ? '♥' : suit === 'd' ? '♦' : suit === 'c' ? '♣' : '♠';

    return {
      rank: r_str === 'A' ? 14 : r_str === 'K' ? 13 : r_str === 'Q' ? 12 : r_str === 'J' ? 11 : r_str === 'T' || r_str === '10' ? 10 : parseInt(r_str),
      rank_label: r_str,
      suit,
      symbol,
      color: isRed ? 'red' : 'black',
      display: `${r_str}${symbol}`,
      notation: str
    };
  };

  if (loading || !currentChallenge) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 text-yellow-400 animate-spin" />
      </div>
    );
  }

  const heroCards = currentChallenge.hero_cards.map(parseCard);
  const communityCards = currentChallenge.community_cards.map(parseCard);

  return (
    <div className="max-w-3xl mx-auto p-4 flex flex-col gap-5 animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-yellow-500/20 border border-yellow-500/50 flex items-center justify-center text-yellow-400">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white">Strategy Challenge #{currentIdx + 1}</h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-yellow-400 font-bold">{currentChallenge.difficulty}</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">{currentChallenge.category}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
            <Trophy className="w-4 h-4 text-yellow-400" />
            <span className="text-slate-300 font-bold">Solved: {score}/{challenges.length}</span>
          </div>

          <button
            onClick={onBackToGame}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition"
          >
            Back to Table
          </button>
        </div>
      </div>

      {/* Challenge Title & Scenario Description */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
        <h3 className="text-xl font-bold text-yellow-300">{currentChallenge.title}</h3>
        <p className="text-slate-200 text-sm leading-relaxed">{currentChallenge.description}</p>

        {/* Board & Hole Cards Display */}
        <div className="flex flex-wrap items-center justify-around gap-4 bg-slate-950/70 p-4 rounded-xl border border-slate-800/80">
          {/* Hero Cards */}
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Your Hand</span>
            <div className="flex gap-2">
              {heroCards.map((c, i) => (
                <PokerCard key={i} card={c} size="md" />
              ))}
            </div>
          </div>

          {/* Board Cards */}
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-bold text-yellow-400 uppercase tracking-wider">Community Board</span>
            <div className="flex gap-2">
              {communityCards.length > 0 ? (
                communityCards.map((c, i) => (
                  <PokerCard key={i} card={c} size="md" />
                ))
              ) : (
                <span className="text-xs text-slate-500 italic py-6">Pre-flop (No community cards yet)</span>
              )}
            </div>
          </div>

          {/* Pot & Bet Info */}
          <div className="flex flex-col gap-1 text-xs bg-slate-900 p-3 rounded-lg border border-slate-800">
            <div>
              <span className="text-slate-400">Pot: </span>
              <span className="font-mono text-yellow-400 font-bold">${currentChallenge.pot_before_bet}</span>
            </div>
            <div>
              <span className="text-slate-400">Opponent Bet: </span>
              <span className="font-mono text-red-400 font-bold">${currentChallenge.opponent_bet}</span>
            </div>
            <div>
              <span className="text-slate-400">Your Chips: </span>
              <span className="font-mono text-emerald-400 font-bold">${currentChallenge.hero_chips}</span>
            </div>
          </div>
        </div>

        {/* Action Options */}
        <div className="flex flex-col gap-2 pt-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Select Your Move:</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {currentChallenge.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => handleSelectOption(opt.id)}
                disabled={result !== null}
                className={`py-3 px-4 rounded-xl font-bold text-xs transition border ${
                  selectedOption === opt.id
                    ? result?.is_correct
                      ? 'bg-emerald-600 text-white border-emerald-400 shadow-lg'
                      : 'bg-red-600 text-white border-red-400 shadow-lg'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Explanation / Result */}
        {result && (
          <div
            className={`p-4 rounded-xl border flex flex-col gap-2 ${
              result.is_correct
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                : 'bg-red-950/60 border-red-500 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 font-black text-sm">
              {result.is_correct ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>Brilliant Play!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-red-400" />
                  <span>Suboptimal Decision</span>
                </>
              )}
            </div>
            <p className="text-xs leading-relaxed opacity-95">{result.explanation}</p>

            <button
              onClick={handleNextChallenge}
              className="mt-2 self-end px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow"
            >
              <span>Next Challenge</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
