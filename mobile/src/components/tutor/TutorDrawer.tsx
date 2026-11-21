import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { GameState } from '../../types/poker';

interface TutorDrawerProps {
  gameState: GameState;
  lastAiExplanation: { player_name: string; action: string; explanation: string } | null;
  onOpenRankings: () => void;
}

export const TutorDrawer: React.FC<TutorDrawerProps> = ({
  gameState,
  lastAiExplanation,
  onOpenRankings
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const legal = gameState.legal_actions;
  const toCall = legal?.call_amount || 0;
  const potTotal = gameState.pot_total;
  const potAfterCall = potTotal + toCall;
  const potOddsPct = potAfterCall > 0 ? Math.round((toCall / potAfterCall) * 100) : 0;

  return (
    <View style={styles.container}>
      {/* Header bar */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          onPress={() => setIsExpanded(!isExpanded)}
          style={styles.headerLeft}
          activeOpacity={0.7}
        >
          <Text style={styles.headerIcon}>💡</Text>
          <Text style={styles.headerTitle}>Poker Coach</Text>
          <Text style={styles.arrowText}>{isExpanded ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenRankings}
          style={styles.rankingsBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.rankingsBtnText}>📖 Hand Ranks</Text>
        </TouchableOpacity>
      </View>

      {/* Expanded Coaching Info */}
      {isExpanded && (
        <View style={styles.contentContainer}>
          {/* Real-time Pot Odds */}
          {toCall > 0 && (
            <View style={styles.potOddsRow}>
              <Text style={styles.potOddsLabel}>Pot Odds:</Text>
              <Text style={styles.potOddsVal}>{potOddsPct}%</Text>
              <Text style={styles.potOddsDetail}>(${toCall} to win ${potAfterCall})</Text>
              <View style={styles.equityBadge}>
                <Text style={styles.equityText}>Need &gt;{potOddsPct}% equity</Text>
              </View>
            </View>
          )}

          {/* AI Decision Rationale if available */}
          {lastAiExplanation && (
            <View style={styles.aiExplanationBox}>
              <Text style={styles.aiName}>
                🧠 {lastAiExplanation.player_name} ({lastAiExplanation.action.toUpperCase()}):
              </Text>
              <Text style={styles.aiExplanationText}>
                {lastAiExplanation.explanation}
              </Text>
            </View>
          )}

          {/* Street Strategy Tip */}
          <View style={styles.tipBox}>
            <Text style={styles.tipText}>
              {gameState.street === 'preflop'
                ? 'Pre-flop: High pairs and suited connectors have high implied odds.'
                : gameState.street === 'flop'
                ? 'Flop: Look for draw equity (flush / open-ended straight draws).'
                : gameState.street === 'turn'
                ? 'Turn: Bets represent significant commitment. Watch opponent bet sizes.'
                : 'River: Final round. Bet only for value or with intentional bluff frequency.'}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    marginHorizontal: 8,
    marginBottom: 6,
    padding: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIcon: {
    fontSize: 13,
  },
  headerTitle: {
    color: '#facc15',
    fontSize: 11,
    fontWeight: 'bold',
  },
  arrowText: {
    color: '#94a3b8',
    fontSize: 10,
  },
  rankingsBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#475569',
  },
  rankingsBtnText: {
    color: '#38bdf8',
    fontSize: 9,
    fontWeight: '700',
  },
  contentContainer: {
    marginTop: 6,
    gap: 6,
  },
  potOddsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    padding: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 4,
    flexWrap: 'wrap',
  },
  potOddsLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
  },
  potOddsVal: {
    color: '#facc15',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  potOddsDetail: {
    color: '#64748b',
    fontSize: 9,
  },
  equityBadge: {
    backgroundColor: 'rgba(5, 150, 105, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.5)',
    marginLeft: 'auto',
  },
  equityText: {
    color: '#34d399',
    fontSize: 8,
    fontWeight: '700',
  },
  aiExplanationBox: {
    backgroundColor: 'rgba(30, 27, 75, 0.6)',
    padding: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.3)',
  },
  aiName: {
    color: '#a5b4fc',
    fontSize: 9,
    fontWeight: 'bold',
  },
  aiExplanationText: {
    color: '#e2e8f0',
    fontSize: 9,
    marginTop: 2,
    lineHeight: 12,
  },
  tipBox: {
    backgroundColor: 'rgba(2, 6, 23, 0.5)',
    padding: 6,
    borderRadius: 6,
  },
  tipText: {
    color: '#94a3b8',
    fontSize: 9,
    lineHeight: 12,
  },
});
