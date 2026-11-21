import React from 'react';
import { View, Text, StyleSheet, Dimensions, ViewStyle } from 'react-native';
import { GameState, CardData } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { PlayerSeat } from './PlayerSeat';
import { ChipStack } from './ChipStack';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OvalPokerTableProps {
  gameState: GameState;
  heroId: string;
  onTakeSeat: (seatIdx: number) => void;
  maxSeats?: number;
}

export const OvalPokerTable: React.FC<OvalPokerTableProps> = ({
  gameState,
  heroId,
  onTakeSeat,
  maxSeats = 6
}) => {
  const summary = gameState.hand_summary;

  // Extract winning cards for highlight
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

  // 6 Seat positions relative to table container
  // Portrait orientation layout:
  // Seat 0: Bottom Center (Hero)
  // Seat 1: Bottom Left
  // Seat 2: Top Left
  // Seat 3: Top Center
  // Seat 4: Top Right
  // Seat 5: Bottom Right
  const seatPositions: ViewStyle[] = [
    { bottom: 6, left: '50%', transform: [{ translateX: -42 }] }, // Seat 0 (Hero)
    { bottom: '26%', left: 4 },                                    // Seat 1
    { top: '18%', left: 4 },                                       // Seat 2
    { top: 6, left: '50%', transform: [{ translateX: -42 }] },    // Seat 3
    { top: '18%', right: 4 },                                      // Seat 4
    { bottom: '26%', right: 4 },                                   // Seat 5
  ];

  const playersBySeat = new Map(gameState.players.map(p => [p.seat_number, p]));

  return (
    <View style={styles.tableOuterRail}>
      {/* Inner Felt Table */}
      <View style={styles.innerFelt}>
        {/* Subtle Felt Center Stamp */}
        <View style={styles.feltCenterStamp}>
          <Text style={styles.feltStampText}>ROYAL HOLD'EM</Text>
        </View>

        {/* Center Community Cards and Pot Area */}
        <View style={styles.centerFeltArea}>
          {/* Total Pot Badge */}
          {gameState.pot_total > 0 && (
            <View style={styles.potBadge}>
              <Text style={styles.potLabel}>POT:</Text>
              <ChipStack amount={gameState.pot_total} showLabel={true} />
            </View>
          )}

          {/* 5 Community Card Slots */}
          <View style={styles.communityCardsRow}>
            {Array.from({ length: 5 }).map((_, idx) => {
              const card = gameState.community_cards[idx];
              const isWinning = card && winningCards.some(wc => wc.rank === card.rank && wc.suit === card.suit);
              if (card) {
                return (
                  <PokerCard
                    key={idx}
                    card={card}
                    size="sm"
                    isWinning={isWinning}
                  />
                );
              }
              return (
                <View key={idx} style={styles.emptyCardSlot}>
                  <Text style={styles.emptySlotText}>
                    {idx < 3 ? 'FLOP' : idx === 3 ? 'TURN' : 'RIVER'}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Street & Blinds Badge */}
          <View style={styles.streetBadge}>
            <Text style={styles.streetText}>
              {gameState.street.toUpperCase()} • ${gameState.small_blind}/${gameState.big_blind}
            </Text>
          </View>
        </View>

        {/* 6 Seats Placed Around Table */}
        {Array.from({ length: maxSeats }).map((_, seatIdx) => {
          const pos = seatPositions[seatIdx % seatPositions.length];
          const player = playersBySeat.get(seatIdx);
          const isHero = player ? player.id === heroId : false;
          const isActor = player ? player.id === gameState.current_actor_id : false;
          const isDealer = gameState.button_idx === seatIdx;

          // SB/BB calculation
          const activeSeats = gameState.players.map(p => p.seat_number);
          const btnIdxInActive = activeSeats.indexOf(gameState.button_idx);
          const sbSeat = activeSeats[(btnIdxInActive + 1) % activeSeats.length];
          const bbSeat = activeSeats[(btnIdxInActive + 2) % activeSeats.length];
          const isSB = seatIdx === sbSeat;
          const isBB = seatIdx === bbSeat;

          return (
            <View key={seatIdx} style={[styles.seatAbsolute, pos]}>
              <PlayerSeat
                player={player}
                seatNumber={seatIdx}
                isHero={isHero}
                isCurrentActor={isActor}
                isDealer={isDealer}
                isSmallBlind={isSB}
                isBigBlind={isBB}
                winningCards={winningCards}
                onTakeSeat={() => onTakeSeat(seatIdx)}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  tableOuterRail: {
    width: SCREEN_WIDTH - 16,
    height: 440,
    backgroundColor: '#381a08', // Rich mahogany outer wooden rail
    borderRadius: 160,
    borderWidth: 4,
    borderColor: '#54260b',
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 12,
    alignSelf: 'center',
    marginVertical: 6,
  },
  innerFelt: {
    flex: 1,
    backgroundColor: '#064e3b', // Dark green poker felt
    borderRadius: 148,
    borderWidth: 1.5,
    borderColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  feltCenterStamp: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'rgba(234, 179, 8, 0.15)',
    borderRadius: 40,
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  feltStampText: {
    color: 'rgba(234, 179, 8, 0.15)',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 3,
  },
  centerFeltArea: {
    alignItems: 'center',
    zIndex: 15,
    gap: 6,
  },
  potBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.4)',
    gap: 4,
  },
  potLabel: {
    color: '#facc15',
    fontSize: 10,
    fontWeight: '900',
  },
  communityCardsRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  emptyCardSlot: {
    width: 34,
    height: 48,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(6, 78, 59, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptySlotText: {
    color: 'rgba(110, 231, 183, 0.35)',
    fontSize: 7,
    fontWeight: 'bold',
  },
  streetBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  streetText: {
    color: '#a7f3d0',
    fontSize: 8,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  seatAbsolute: {
    position: 'absolute',
    zIndex: 20,
  },
});
