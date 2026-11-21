import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { CardData } from '../../types/poker';

interface PokerCardProps {
  card?: CardData;
  hidden?: boolean;
  isWinning?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const PokerCard: React.FC<PokerCardProps> = ({
  card,
  hidden = false,
  isWinning = false,
  size = 'md'
}) => {
  const isActuallyHidden = hidden || !card || card.hidden;

  const dims = {
    sm: { width: 34, height: 48, fontSize: 10, suitSize: 12 },
    md: { width: 44, height: 64, fontSize: 13, suitSize: 16 },
    lg: { width: 56, height: 80, fontSize: 16, suitSize: 22 },
  }[size];

  if (isActuallyHidden) {
    return (
      <View style={[
        styles.cardBack,
        { width: dims.width, height: dims.height },
        isWinning && styles.winningCard
      ]}>
        <View style={styles.cardBackPattern}>
          <Text style={styles.cardBackText}>♠♥</Text>
        </View>
      </View>
    );
  }

  const isRed = card.color === 'red' || card.suit === 'h' || card.suit === 'd';
  const textColor = isRed ? '#dc2626' : '#0f172a';
  const suitSymbol = card.symbol || (card.suit === 'h' ? '♥' : card.suit === 'd' ? '♦' : card.suit === 'c' ? '♣' : '♠');
  const rankLabel = card.rank_label || card.display?.replace(/[^0-9TJQKA]/gi, '') || 'A';

  return (
    <View style={[
      styles.cardFace,
      { width: dims.width, height: dims.height },
      isWinning && styles.winningCard
    ]}>
      {/* Top Left Rank and Suit */}
      <View style={styles.cornerTopLeft}>
        <Text style={[styles.rankText, { color: textColor, fontSize: dims.fontSize }]}>{rankLabel}</Text>
        <Text style={[styles.suitText, { color: textColor, fontSize: dims.fontSize - 1 }]}>{suitSymbol}</Text>
      </View>

      {/* Center Suit Symbol */}
      <View style={styles.centerContainer}>
        <Text style={[styles.centerSuit, { color: textColor, fontSize: dims.suitSize }]}>{suitSymbol}</Text>
      </View>

      {/* Bottom Right Inverted Rank */}
      <View style={styles.cornerBottomRight}>
        <Text style={[styles.rankText, { color: textColor, fontSize: dims.fontSize }]}>{rankLabel}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardFace: {
    backgroundColor: '#ffffff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    padding: 2,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  cardBack: {
    backgroundColor: '#1e1b4b',
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#818cf8',
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  cardBackPattern: {
    flex: 1,
    width: '100%',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.4)',
    backgroundColor: '#312e81',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBackText: {
    color: '#a5b4fc',
    fontSize: 9,
    fontWeight: 'bold',
    opacity: 0.7,
  },
  winningCard: {
    borderColor: '#eab308',
    borderWidth: 2,
    transform: [{ translateY: -4 }],
    shadowColor: '#eab308',
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 8,
  },
  cornerTopLeft: {
    alignItems: 'center',
    lineHeight: 10,
  },
  cornerBottomRight: {
    alignItems: 'flex-end',
    transform: [{ rotate: '180deg' }],
  },
  centerContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '900',
    lineHeight: 12,
  },
  suitText: {
    fontWeight: 'bold',
    lineHeight: 11,
  },
  centerSuit: {
    opacity: 0.9,
  },
});
