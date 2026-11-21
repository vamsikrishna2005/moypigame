import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { HandSummaryData, PlayerData } from '../../types/poker';

interface ShowdownModalProps {
  visible: boolean;
  summary: HandSummaryData | null;
  players: PlayerData[];
  onNextHand: () => void;
}

export const ShowdownModal: React.FC<ShowdownModalProps> = ({
  visible,
  summary,
  players,
  onNextHand
}) => {
  if (!summary) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          <Text style={styles.trophyIcon}>🏆</Text>
          <Text style={styles.title}>Hand Completed</Text>

          {/* Awards List */}
          <View style={styles.awardsList}>
            {summary.awards.map((award, idx) => {
              const recipient = players.find(p => p.id === award.player_id);
              const name = recipient ? recipient.name : award.player_id;

              return (
                <View key={idx} style={styles.awardCard}>
                  <View style={styles.awardLeft}>
                    <Text style={styles.winnerName}>{name}</Text>
                    <Text style={styles.winReason} numberOfLines={1}>{award.reason}</Text>
                  </View>
                  <Text style={styles.winAmount}>+${award.amount.toLocaleString()}</Text>
                </View>
              );
            })}
          </View>

          {/* Next Hand Button */}
          <TouchableOpacity
            onPress={onNextHand}
            style={styles.nextHandBtn}
            activeOpacity={0.8}
          >
            <Text style={styles.nextHandText}>NEXT HAND ▶</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#eab308',
    padding: 20,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    elevation: 10,
  },
  trophyIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  title: {
    color: '#fde047',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 12,
  },
  awardsList: {
    width: '100%',
    gap: 8,
    marginBottom: 16,
  },
  awardCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 10,
  },
  awardLeft: {
    flex: 1,
    marginRight: 8,
  },
  winnerName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  winReason: {
    color: '#facc15',
    fontSize: 10,
    marginTop: 2,
  },
  winAmount: {
    color: '#34d399',
    fontSize: 14,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  nextHandBtn: {
    width: '100%',
    backgroundColor: '#eab308',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#eab308',
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  nextHandText: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
