import React, { useEffect } from 'react';
import { GameState, CardData } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { PlayerSeat } from './PlayerSeat';
import { ChipStack } from './ChipStack';
import { sound } from '../../sound/audioSynth';
import { Trophy, Sparkles, Play, Bot, Smartphone, Users, Clock } from 'lucide-react';

interface PokerTableProps {
  gameState: GameState;
  roomCode: string;
  heroId: string;
  isStarted: boolean;
  isHost: boolean;
  canStart: boolean;
  onTakeSeat: (seatIdx: number) => void;
  onStartGame: () => void;
  onAddBot: () => void;
  onInviteFriends: () => void;
  onNextHand: () => void;
  onRebuy?: () => void;
  canRebuy?: boolean;
  maxSeats?: number;
  disconnectedPlayerIds?: string[];
  turnSecondsLeft?: number | null;
  turnTimeoutSeconds?: number;
  nextHandSecondsLeft?: number | null;
}

export const PokerTable: React.FC<PokerTableProps> = ({
  gameState,
  roomCode,
  heroId,
  isStarted,
  isHost,
  canStart,
  onTakeSeat,
  onStartGame,
  onAddBot,
  onInviteFriends,
  onNextHand,
  onRebuy,
  canRebuy = false,
  maxSeats = 6,
  disconnectedPlayerIds = [],
  turnSecondsLeft = null,
  turnTimeoutSeconds = 25,
  nextHandSecondsLeft = null,
}) => {
  const isHandOver = isStarted && gameState.street === 'completed';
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

  const heroSeatObj = gameState.players.find((p) => p.id === heroId);
  const heroSeatOffset = heroSeatObj ? heroSeatObj.seat_number : 0;

  const mobileSeatPositions = [
    { top: '85%', left: '50%' },
    { top: '67%', left: '16%' },
    { top: '24%', left: '16%' },
    { top: '10%', left: '50%' },
    { top: '24%', left: '84%' },
    { top: '67%', left: '84%' },
  ];

  const desktopSeatPositions = [
    { top: '81%', left: '50%' },
    { top: '66%', left: '14%' },
    { top: '25%', left: '14%' },
    { top: '12%', left: '50%' },
    { top: '25%', left: '86%' },
    { top: '66%', left: '86%' },
  ];

  const playersBySeat = new Map(gameState.players.map((p) => [p.seat_number, p]));

  const winnerIds = new Set<string>(
    summary?.awards?.map((a) => a.player_id) || (summary?.winner_id ? [summary.winner_id] : [])
  );

  const winningCards: CardData[] = [];
  if (summary && summary.showdown_players) {
    for (const sp of summary.showdown_players) {
      if (winnerIds.has(sp.player_id) && sp.evaluation?.best_cards) {
        winningCards.push(...sp.evaluation.best_cards);
      }
    }
  }

  return (
    <div className="relative w-full max-w-5xl mx-auto flex flex-col items-center justify-center px-1 py-1 sm:p-4 gap-3">
      {/* Outer Wooden Rail */}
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

          {/* Pre-Game Waiting & Direct Start Controls Right on Table */}
          {!isStarted ? (
            <div className="relative z-30 bg-slate-950/90 border border-amber-500/40 rounded-2xl p-4 sm:p-5 max-w-xs sm:max-w-sm w-[88%] text-center shadow-2xl flex flex-col items-center gap-2.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                <Users className="w-4 h-4" />
                <span>Room {roomCode} • {gameState.players.length}/{maxSeats} Seated</span>
              </div>
              <p className="text-xs text-slate-300">
                {canStart
                  ? isHost
                    ? 'Minimum players met! Press Start Game to deal cards.'
                    : 'Waiting for the table host to start the game...'
                  : 'Need at least 2 players with chips to begin.'}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
                {isHost && (
                  <button
                    type="button"
                    onClick={onStartGame}
                    disabled={!canStart}
                    className={`w-full py-2.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      canStart
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {canStart ? 'Start Game' : 'Need 2+ Players'}
                  </button>
                )}

                <div className="flex gap-2 w-full">
                  {isHost && gameState.players.length < maxSeats && (
                    <button
                      type="button"
                      onClick={onAddBot}
                      className="flex-1 py-2 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      + Add Bot
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onInviteFriends}
                    className="flex-1 py-2 px-2.5 bg-cyan-700 hover:bg-cyan-600 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Invite
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Center Table Area: Pots & Community Cards */
            <div className="relative z-10 flex flex-col items-center gap-1.5 sm:gap-3 -mt-2 md:mt-0 px-2">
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
                  const isWinning = card && winningCards.some((wc) => wc.rank === card.rank && wc.suit === card.suit);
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
          )}

          {/* Seat Positions (Hero always rotated to bottom center index 0) */}
          {Array.from({ length: maxSeats }).map((_, visualIdx) => {
            const actualSeatIdx = (visualIdx + heroSeatOffset) % maxSeats;
            const mPos = mobileSeatPositions[visualIdx % mobileSeatPositions.length];
            const dPos = desktopSeatPositions[visualIdx % desktopSeatPositions.length];
            const player = playersBySeat.get(actualSeatIdx);
            const isHero = player ? player.id === heroId : false;
            const isActor = player ? player.id === gameState.current_actor_id : false;
            const isWinner = isHandOver && player ? winnerIds.has(player.id) : false;
            const isDisconnected = player ? disconnectedPlayerIds.includes(player.id) : false;

            const isDealer = player
              ? gameState.dealer_player_id
                ? player.id === gameState.dealer_player_id
                : gameState.button_idx === actualSeatIdx
              : false;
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
                isWinner={isWinner}
                isDisconnected={isDisconnected}
                winningCards={winningCards}
                turnSecondsLeft={isActor ? turnSecondsLeft : null}
                turnTimeoutSeconds={turnTimeoutSeconds}
                onTakeSeat={() => onTakeSeat(actualSeatIdx)}
              />
            );

            return (
              <React.Fragment key={visualIdx}>
                <div
                  style={{ top: mPos.top, left: mPos.left, transform: 'translate(-50%, -50%)' }}
                  className="absolute z-20 md:hidden"
                >
                  {seatContent}
                </div>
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

      {/* Non-Obscuring Winner & Showdown Card Reveal Panel (displays revealed cards right below/above table without hiding seats!) */}
      {isHandOver && summary && (
        <div className="w-full max-w-2xl bg-slate-900/95 border-2 border-amber-500/70 rounded-2xl p-4 shadow-2xl flex flex-col gap-3 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-amber-300">
                  {summary.type === 'showdown'
                    ? `Showdown Winner${summary.winning_hand_name ? ` • ${summary.winning_hand_name}` : ''}`
                    : 'Hand Won Uncontested'}
                </h3>
                <span className="text-[11px] text-slate-400">
                  Hand #{gameState.hand_number} • Total Pot: ${summary.total_pot.toLocaleString()}
                </span>
              </div>
            </div>

            {nextHandSecondsLeft !== null && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>Next hand in {Math.ceil(nextHandSecondsLeft)}s</span>
              </div>
            )}
          </div>

          {/* Payouts */}
          <div className="flex flex-col gap-1.5">
            {summary.awards.map((award, i) => (
              <div key={i} className="bg-slate-950/90 px-3 py-2 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-white text-xs sm:text-sm">
                    {gameState.players.find((p) => p.id === award.player_id)?.name || award.player_id}
                  </span>
                  <span className="text-[11px] text-amber-400 ml-2">{award.reason}</span>
                </div>
                <span className="font-mono font-black text-emerald-400 text-sm shrink-0">
                  +${award.amount.toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {/* Publicly Revealed Showdown Cards (never shown on uncontested folds!) */}
          {summary.type === 'showdown' && summary.showdown_players && summary.showdown_players.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Revealed Showdown Hands
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {summary.showdown_players.map((sp) => {
                  const isWin = winnerIds.has(sp.player_id);
                  return (
                    <div
                      key={sp.player_id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isWin
                          ? 'bg-amber-950/40 border-amber-500/60'
                          : 'bg-slate-950/70 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          {sp.player_name}
                          {isWin && (
                            <span className="text-[9px] bg-amber-500 text-slate-950 font-black px-1.5 rounded">
                              WIN
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-amber-300/90 truncate">
                          {sp.evaluation?.description}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {sp.cards.map((c, idx) => (
                          <PokerCard
                            key={idx}
                            card={c}
                            size="sm"
                            isWinning={
                              isWin &&
                              winningCards.some((wc) => wc.rank === c.rank && wc.suit === c.suit)
                            }
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex gap-2 pt-1">
            {canRebuy && onRebuy && (
              <button
                type="button"
                onClick={onRebuy}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition cursor-pointer"
              >
                Rebuy Chips
              </button>
            )}
            <button
              type="button"
              onClick={onNextHand}
              className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Deal Next Hand Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
