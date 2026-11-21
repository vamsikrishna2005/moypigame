import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { PlayerData, CardData } from '../../types/poker';
import { PokerCard } from '../cards/PokerCard';
import { ChipStack } from './ChipStack';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface PlayerSeatProps {
  player?: PlayerData;
  isHero: boolean;
  isCurrentActor: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  winningCards?: CardData[];
  onTakeSeat?: () => void;
  seatNumber: number;
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({
  player,
  isHero,
  isCurrentActor,
  isDealer,
  isSmallBlind,
  isBigBlind,
  winningCards = [],
  onTakeSeat,
  seatNumber
}) => {
  if (!player) {
    return (
      <TouchableOpacity
        onPress={onTakeSeat}
        style={styles.emptySeat}
        activeOpacity={0.7}
      >
        <Text style={styles.emptyPlus}>+</Text>
        <Text style={styles.emptyText}>Seat {seatNumber + 1}</Text>
      </TouchableOpacity>
    );
  }

  const isFolded = player.status === 'folded';
  const isAllIn = player.status === 'all_in';

  const getPersonalityColor = (personality?: string) => {
    switch (personality) {
      case 'expert': return '#9333ea';
      case 'aggressive': return '#dc2626';
      case 'defensive': return '#2563eb';
      case 'bluffing': return '#d97706';
      case 'beginner': return '#16a34a';
      default: return '#64748b';
    }
  };

  return (
    <View style={[styles.container, isFolded && styles.foldedContainer]}>
      {/* Hole Cards */}
      <View style={styles.cardsRow}>
        {player.cards && player.cards.length > 0 ? (
          player.cards.map((c, i) => {
            const isWinning = winningCards.some(wc => wc.rank === c.rank && wc.suit === c.suit);
            return (
              <View key={i} style={[styles.cardWrapper, i === 1 && styles.secondCard]}>
                <PokerCard
                  card={c}
                  size={isHero ? 'md' : 'sm'}
                  isWinning={isWinning}
                />
              </View>
            );
          })
        ) : (
          <View style={styles.cardsPlaceholder} />
        )}
      </View>

      {/* Avatar Box */}
      <View style={[
        styles.avatarBox,
        isHero && styles.heroAvatarBox,
        isCurrentActor && styles.activeActorGlow
      ]}>
        {/* Dealer / Blind Badges */}
        <View style={styles.badgesRow}>
          {isDealer && (
            <View style={styles.dealerBadge}>
              <Text style={styles.dealerText}>D</Text>
            </View>
          )}
          {isSmallBlind && (
            <View style={[styles.blindBadge, { backgroundColor: '#2563eb' }]}>
              <Text style={styles.blindText}>SB</Text>
            </View>
          )}
          {isBigBlind && (
            <View style={[styles.blindBadge, { backgroundColor: '#ea580c' }]}>
              <Text style={styles.blindText}>BB</Text>
            </View>
          )}
        </View>

        {/* Name & AI Badge */}
        <View style={styles.nameRow}>
          <Text style={[styles.playerName, isHero && styles.heroName]} numberOfLines={1}>
            {player.name}
          </Text>
          {player.is_ai && (
            <View style={[styles.aiBadge, { backgroundColor: getPersonalityColor(player.ai_personality) }]}>
              <Text style={styles.aiBadgeText}>
                {player.ai_personality ? player.ai_personality.slice(0, 3).toUpperCase() : 'BOT'}
              </Text>
            </View>
          )}
        </View>

        {/* Chips Balance */}
        <View style={styles.chipsRow}>
          <Text style={styles.chipsText}>${player.chips.toLocaleString()}</Text>
        </View>

        {/* All-in / Folded status indicator */}
        {isAllIn && (
          <Text style={styles.allInText}>ALL-IN</Text>
        )}
        {isFolded && (
          <Text style={styles.foldedText}>Folded</Text>
        )}
      </View>

      {/* Round Bet on Table */}
      {player.current_bet > 0 && (
        <View style={styles.betContainer}>
          <ChipStack amount={player.current_bet} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: 84,
  },
  foldedContainer: {
    opacity: 0.45,
  },
  emptySeat: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#475569',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyPlus: {
    color: '#94a3b8',
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '600',
  },
  cardsRow: {
    flexDirection: 'row',
    marginBottom: -4,
    zIndex: 10,
  },
  cardWrapper: {
    marginHorizontal: -4,
  },
  secondCard: {
    transform: [{ rotate: '6deg' }],
  },
  cardsPlaceholder: {
    height: 12,
  },
  avatarBox: {
    width: 78,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#334155',
    paddingVertical: 3,
    paddingHorizontal: 4,
    alignItems: 'center',
    elevation: 4,
  },
  heroAvatarBox: {
    borderColor: '#10b981',
    borderWidth: 2,
    width: 90,
  },
  activeActorGlow: {
    borderColor: '#facc15',
    borderWidth: 2,
    shadowColor: '#facc15',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 10,
  },
  badgesRow: {
    position: 'absolute',
    top: -10,
    flexDirection: 'row',
    gap: 3,
    zIndex: 20,
  },
  dealerBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0f172a',
    elevation: 2,
  },
  dealerText: {
    color: '#0f172a',
    fontSize: 9,
    fontWeight: '900',
  },
  blindBadge: {
    paddingHorizontal: 3,
    paddingVertical: 0.5,
    borderRadius: 4,
  },
  blindText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: 'bold',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    maxWidth: '100%',
  },
  playerName: {
    color: '#e2e8f0',
    fontSize: 10,
    fontWeight: '700',
    flexShrink: 1,
  },
  heroName: {
    color: '#6ee7b7',
  },
  aiBadge: {
    paddingHorizontal: 3,
    paddingVertical: 0.5,
    borderRadius: 3,
  },
  aiBadgeText: {
    color: '#ffffff',
    fontSize: 7,
    fontWeight: '900',
  },
  chipsRow: {
    backgroundColor: '#020617',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginTop: 2,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  chipsText: {
    color: '#facc15',
    fontSize: 10,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  allInText: {
    color: '#ef4444',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 1,
  },
  foldedText: {
    color: '#64748b',
    fontSize: 8,
    fontWeight: '600',
    marginTop: 1,
  },
  betContainer: {
    marginTop: 3,
  },
});
