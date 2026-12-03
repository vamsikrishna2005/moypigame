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

  useEffect(() => {
    if (isHandOver && summary) {
      sound.playWinFanfare();
    }
  }, [isHandOver]);

  useEffect(() => {
    if (gameState.community_cards.length > 0) {
      sound.playCardDeal();
    }
  }, [gameState.community_cards.length]);

  // Rotate table perspective so Hero is always anchored at visual index 0 (Bottom Center)
  const heroSeatObj = gameState.players.find(p => p.id === heroId);
  const heroSeatOffset = heroSeatObj ? heroSeatObj.seat_number : 0;

  // Responsive coordinates:
  // On mobile portrait (<768px): vertical oval with clear horizontal lane at 46% for community cards!
  // On desktop (md+): classic horizontal oval!
  const mobileSeatPositions = [
    { top: '85%', left: '50%' }, // Bottom Center (Hero)
    { top: '67%', left: '16%' }, // Lower Left
    { top: '24%', left: '16%' }, // Upper Left
    { top: '10%', left: '50%' }, // Top Center
    { top: '24%', left: '84%' }, // Upper Right
    { top: '67%', left: '84%' }, // Lower Right
  ];

  const desktopSeatPositions = [
    { top: '81%', left: '50%' }, // Bottom Center (Hero)
    { top: '66%', left: '14%' }, // Bottom Left
    { top: '25%', left: '14%' }, // Top Left
    { top: '12%', left: '50%' }, // Top Center
    { top: '25%', left: '86%' }, // Top Right
    { top: '66%', left: '86%' }, // Bottom Right
  ];

  const playersBySeat = new Map(gameState.players.map(p => [p.seat_number, p]));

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
    <div className="relative w-full max-w-5xl mx-auto flex items-center justify-center px-1 py-1 sm:p-4">
      {/* Outer Wooden Rail: portrait stadium on mobile, horizontal oval on md+ */}
      <div className="relative w-full h-[460px] sm:h-[520px] md:h-auto md:aspect-[16/9] md:max-h-[600px] rounded-[96px] sm:rounded-[140px] md:rounded-[200px] bg-gradient-to-b from-amber-950 via-slate-900 to-amber-950 p-2 sm:p-4 md:p-6 shadow-2xl border-4 border-amber-900/60 flex items-center justify-center">
        {/* Inner Felt Table */}
        <div className="relative w-full h-full rounded-[86px] sm:rounded-[124px] md:rounded-[180px] bg-gradient-to-b from-poker-felt-light via-poker-felt to-poker-felt-dark shadow-table-inner border border-emerald-500/30 flex flex-col items-center justify-center overflow-visible sm:overflow-hidden">
          {/* Subtle Felt Center Emblem */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10">
            <div className="w-44 h-20 sm:w-64 sm:h-32 rounded-full border-2 sm:border-4 border-yellow-300 flex items-center justify-center">
              <span className="font-serif tracking-widest text-sm sm:text-2xl font-black text-yellow-300 uppercase">
                Royal Hold'em
              </span>
            </div>
          </div>

          {/* Center Table Area: Pots & Community Cards (shifted slightly up on mobile for clear lane) */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 sm:gap-3 -mt-2 md:mt-0 px-2">
            {/* Main Pot & Side Pot Display */}
            {gameState.pot_total > 0 && (
              <div className="flex flex-col items-center gap-1">
                <div className="bg-slate-950/90 border border-amber-500/40 rounded-full px-3 sm:px-4 py-0.5 sm:py-1 shadow-lg flex items-center gap-1.5 sm:gap-2 backdrop-blur-md">
                  <span className="text-[10px] sm:text-[11px] font-bold text-amber-400 uppercase tracking-wider">Pot:</span>
                  <ChipStack amount={gameState.pot_total} showAmount={true} />
                </div>
                {gameState.pots && gameState.pots.length > 1 && (
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {gameState.pots.map((pot, idx) => (
                      <span
                        key={idx}
                        className="text-[9px] sm:text-[10px] font-mono font-bold bg-slate-950/85 border border-slate-700 text-slate-200 px-1.5 sm:px-2 py-0.5 rounded-full"
                      >
                        {pot.name}: ${pot.amount.toLocaleString()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Community Cards (5 slots) */}
            <div className="flex items-center justify-center gap-1 sm:gap-2">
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
                    className="w-11 h-16 sm:w-16 sm:h-24 rounded-lg border-2 border-dashed border-emerald-600/40 bg-emerald-950/20 flex items-center justify-center text-emerald-500/30 text-[9px] sm:text-xs font-mono font-bold"
                  >
                    {idx < 3 ? 'FLOP' : idx === 3 ? 'TURN' : 'RIVER'}
                  </div>
                );
              })}
            </div>

            {/* Street Indicator & Hero Best Made Hand Badge */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <div className="px-2.5 sm:px-3 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                #{gameState.hand_number} • {gameState.street} • ${gameState.small_blind}/${gameState.big_blind}
              </div>
              {gameState.hero_hand_description && (
                <div className="px-2.5 sm:px-3 py-0.5 rounded-full bg-amber-950/90 border border-amber-500/40 text-[9px] sm:text-[10px] font-bold text-amber-200">
                  {gameState.hero_hand_description}
                </div>
              )}
            </div>
          </div>

          {/* Seat Positions (Hero always rotated to bottom center index 0) */}
          {Array.from({ length: maxSeats }).map((_, visualIdx) => {
            const actualSeatIdx = (visualIdx + heroSeatOffset) % maxSeats;
            const mPos = mobileSeatPositions[visualIdx % mobileSeatPositions.length];
            const dPos = desktopSeatPositions[visualIdx % desktopSeatPositions.length];
            const player = playersBySeat.get(actualSeatIdx);
            const isHero = player ? player.id === heroId : false;
            const isActor = player ? player.id === gameState.current_actor_id : false;
            const isDisconnected = player ? disconnectedPlayerIds.includes(player.id) : false;

            const isDealer = player ? (gameState.dealer_player_id ? player.id === gameState.dealer_player_id : gameState.button_idx === actualSeatIdx) : false;
            const isSB = player ? player.id === gameState.sb_player_id : false;
            const isBB = player ? player.id === gameState.bb_player_id : false;

            const seatContent = (
              <PlayerSeat
                player={player}
                seatNumber={actualSeatIdx}
                isHero={isHero}
                isCurrentActor={isActor}
                isDealer={isDealer}
                isSmallBlind={isSB}
                isBigBlind={isBB}
                isDisconnected={isDisconnected}
                winningCards={winningCards}
                turnSecondsLeft={isActor ? turnSecondsLeft : null}
                turnTimeoutSeconds={turnTimeoutSeconds}
                onTakeSeat={() => onTakeSeat(actualSeatIdx)}
              />
            );

            return (
              <React.Fragment key={visualIdx}>
                {/* Mobile Portrait Seat */}
                <div
                  style={{ top: mPos.top, left: mPos.left, transform: 'translate(-50%, -50%)' }}
                  className="absolute z-20 md:hidden"
                >
                  {seatContent}
                </div>
                {/* Desktop Landscape Seat */}
                <div
                  style={{ top: dPos.top, left: dPos.left, transform: 'translate(-50%, -50%)' }}
                  className="absolute z-20 hidden md:block"
                >
                  {seatContent}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Hand Over / Showdown Modal (fixed full-viewport centered so it never clips on small phones) */}
      {isHandOver && summary && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-3xl p-5 sm:p-6 max-w-md w-full max-h-[85vh] overflow-y-auto shadow-2xl flex flex-col items-center text-center animate-fade-in">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mb-2.5">
              <Trophy className="w-6 h-6 sm:w-8 sm:h-8 text-amber-400" />
            </div>

            <h2 className="text-lg sm:text-xl font-black text-amber-300 font-serif tracking-wide">
              Hand #{gameState.hand_number} Complete
            </h2>

            <div className="my-3 w-full flex flex-col gap-2">
              {summary.awards.map((award, i) => (
                <div key={i} className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                  <div className="text-left min-w-0">
                    <span className="font-bold text-slate-100 text-sm block truncate">
                      {gameState.players.find(p => p.id === award.player_id)?.name || award.player_id}
                    </span>
                    <p className="text-xs text-amber-400/90 font-medium">{award.reason}</p>
                  </div>
                  <span className="font-mono font-black text-emerald-400 text-base shrink-0">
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
