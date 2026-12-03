import React, { useEffect } from 'react';
import { GameState, CardData } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { PlayerSeat } from './PlayerSeat';
import { ChipStack } from './ChipStack';
import { sound } from '../../sound/audioSynth';
import { Trophy, Sparkles } from 'lucide-react';

interface PokerTableProps {
  gameState: GameState;
  heroId: string;
  onTakeSeat: (seatIdx: number) => void;
  onNextHand: () => void;
  onRebuy?: () => void;
  canRebuy?: boolean;
  maxSeats?: number;
  disconnectedPlayerIds?: string[];
  turnSecondsLeft?: number | null;
  turnTimeoutSeconds?: number;
}

export const PokerTable: React.FC<PokerTableProps> = ({
  gameState,
  heroId,
  onTakeSeat,
  onNextHand,
  onRebuy,
  canRebuy = false,
  maxSeats = 6,
  disconnectedPlayerIds = [],
  turnSecondsLeft = null,
  turnTimeoutSeconds = 25
}) => {
  const isHandOver = gameState.street === 'completed';
  const summary = gameState.hand_summary;

  // Sound triggers on hand completion
  useEffect(() => {
    if (isHandOver && summary) {
      sound.playWinFanfare();
    }
  }, [isHandOver]);

  // Sound triggers on street advance
  useEffect(() => {
    if (gameState.community_cards.length > 0) {
      sound.playCardDeal();
    }
  }, [gameState.community_cards.length]);

  // Seat positioning around the oval table
  // Angles configured for natural 6 or 9-max poker seating:
  // Hero is always at the bottom center (angle: 90 deg or 270 deg)
  const seatPositions = [
    { top: '78%', left: '50%' }, // Bottom Center (Hero position)
    { top: '65%', left: '16%' }, // Bottom Left
    { top: '25%', left: '16%' }, // Top Left
    { top: '12%', left: '50%' }, // Top Center
    { top: '25%', left: '84%' }, // Top Right
    { top: '65%', left: '84%' }, // Bottom Right
  ];

  const playersBySeat = new Map(gameState.players.map(p => [p.seat_number, p]));

  // Find winning cards to highlight
  const winningCards: CardData[] = [];
  if (summary && summary.showdown_players) {
    for (const sp of summary.showdown_players) {
      if (summary.awards.some(a => a.player_id === sp.player_id)) {
        if (sp.evaluation && sp.evaluation.best_cards) {
          winningCards.push(...sp.evaluation.best_cards);
        }
      }
    }
  }

  return (
    <div className="relative w-full max-w-5xl aspect-[16/9] min-h-[480px] max-h-[640px] mx-auto flex items-center justify-center p-4">
      {/* Wooden Table Outer Rail */}
      <div className="relative w-full h-full rounded-[140px] md:rounded-[200px] bg-gradient-to-b from-amber-950 via-slate-900 to-amber-950 p-4 md:p-6 shadow-2xl border-4 border-amber-900/60 flex items-center justify-center">
        {/* Inner Table Felt */}
        <div className="relative w-full h-full rounded-[120px] md:rounded-[180px] bg-gradient-to-b from-poker-felt-light via-poker-felt to-poker-felt-dark shadow-table-inner border border-emerald-500/30 flex flex-col items-center justify-center overflow-hidden">
          {/* Subtle Felt Center Emblem */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10">
            <div className="w-64 h-32 rounded-full border-4 border-yellow-300 flex items-center justify-center">
              <span className="font-serif tracking-widest text-2xl font-black text-yellow-300 uppercase">
                Texas Hold'em
              </span>
            </div>
          </div>

          {/* Center Table Area: Pots & Community Cards */}
          <div className="relative z-10 flex flex-col items-center gap-3">
            {/* Main Pot & Side Pot Display */}
            {gameState.pot_total > 0 && (
              <div className="flex flex-col items-center gap-1">
                <div className="bg-slate-950/90 border border-amber-500/40 rounded-full px-4 py-1 shadow-lg flex items-center gap-2 backdrop-blur-md">
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">Total Pot:</span>
                  <ChipStack amount={gameState.pot_total} showAmount={true} />
                </div>
                {gameState.pots && gameState.pots.length > 1 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {gameState.pots.map((pot, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-mono font-bold bg-slate-950/85 border border-slate-700 text-slate-200 px-2 py-0.5 rounded-full"
                      >
                        {pot.name}: ${pot.amount.toLocaleString()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Community Cards (5 slots) */}
            <div className="flex items-center gap-2">
              {Array.from({ length: 5 }).map((_, idx) => {
                const card = gameState.community_cards[idx];
                const isWinning = card && winningCards.some(wc => wc.rank === card.rank && wc.suit === card.suit);
                if (card) {
                  return (
                    <PokerCard
                      key={idx}
                      card={card}
                      size="md"
                      isWinning={isWinning}
                      className="animate-deal-card"
                    />
                  );
                }
                return (
                  <div
                    key={idx}
                    className="w-16 h-24 rounded-lg border-2 border-dashed border-emerald-600/40 bg-emerald-950/20 flex items-center justify-center text-emerald-500/30 text-xs font-mono font-bold"
                  >
                    {idx < 3 ? 'FLOP' : idx === 3 ? 'TURN' : 'RIVER'}
                  </div>
                );
              })}
            </div>

            {/* Street Indicator & Hero Best Made Hand Badge */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="px-3 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                Hand #{gameState.hand_number} • {gameState.street} • Blinds ${gameState.small_blind}/${gameState.big_blind}
              </div>
              {gameState.hero_hand_description && (
                <div className="px-3 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-[10px] font-bold text-amber-200">
                  Your Hand: {gameState.hero_hand_description}
                </div>
              )}
            </div>
          </div>

          {/* Seat Positions */}
          {Array.from({ length: maxSeats }).map((_, seatIdx) => {
            const pos = seatPositions[seatIdx % seatPositions.length];
            const player = playersBySeat.get(seatIdx);
            const isHero = player ? player.id === heroId : false;
            const isActor = player ? player.id === gameState.current_actor_id : false;
            const isDisconnected = player ? disconnectedPlayerIds.includes(player.id) : false;

            const isDealer = player ? (gameState.dealer_player_id ? player.id === gameState.dealer_player_id : gameState.button_idx === seatIdx) : false;
            const isSB = player ? player.id === gameState.sb_player_id : false;
            const isBB = player ? player.id === gameState.bb_player_id : false;

            return (
              <div
                key={seatIdx}
                style={{ top: pos.top, left: pos.left, transform: 'translate(-50%, -50%)' }}
                className="absolute z-20"
              >
                <PlayerSeat
                  player={player}
                  seatNumber={seatIdx}
                  isHero={isHero}
                  isCurrentActor={isActor}
                  isDealer={isDealer}
                  isSmallBlind={isSB}
                  isBigBlind={isBB}
                  isDisconnected={isDisconnected}
                  winningCards={winningCards}
                  turnSecondsLeft={isActor ? turnSecondsLeft : null}
                  turnTimeoutSeconds={turnTimeoutSeconds}
                  onTakeSeat={() => onTakeSeat(seatIdx)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Hand Over / Showdown Celebration Modal */}
      {isHandOver && summary && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-yellow-500/80 rounded-3xl p-6 max-w-md w-full shadow-glow-gold flex flex-col items-center text-center animate-fade-in">
            <div className="w-14 h-14 rounded-full bg-yellow-500/20 border-2 border-yellow-400 flex items-center justify-center mb-3">
              <Trophy className="w-8 h-8 text-yellow-400 animate-bounce" />
            </div>

            <h2 className="text-xl font-black text-yellow-300 font-serif tracking-wide">
              Hand Completed!
            </h2>

            {/* Awards list */}
            <div className="my-3 w-full flex flex-col gap-2">
              {summary.awards.map((award, i) => (
                <div key={i} className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div className="text-left">
                    <span className="font-bold text-slate-100 text-sm">
                      {gameState.players.find(p => p.id === award.player_id)?.name || award.player_id}
                    </span>
                    <p className="text-xs text-yellow-400/90 font-medium">{award.reason}</p>
                  </div>
                  <span className="font-mono font-black text-emerald-400 text-base">
                    +${award.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-2 w-full mt-2">
              {canRebuy && onRebuy && (
                <button
                  onClick={onRebuy}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow transition cursor-pointer"
                >
                  Rebuy Chips
                </button>
              )}
              <button
                onClick={onNextHand}
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-sm uppercase tracking-wider shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Next Hand
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
