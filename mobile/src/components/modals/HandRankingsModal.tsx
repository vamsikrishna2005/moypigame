import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity } from 'react-native';

interface HandRankingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export const HandRankingsModal: React.FC<HandRankingsModalProps> = ({ visible, onClose }) => {
  const handRanks = [
    { rank: 1, name: 'Royal Flush', example: 'A♠ K♠ Q♠ J♠ 10♠', desc: 'Highest five suited cards in sequence.' },
    { rank: 2, name: 'Straight Flush', example: '9♥ 8♥ 7♥ 6♥ 5♥', desc: 'Five cards of the same suit in numerical order.' },
    { rank: 3, name: 'Four of a Kind', example: 'J♠ J♥ J♦ J♣ 4♠', desc: 'Four cards of identical numerical rank.' },
    { rank: 4, name: 'Full House', example: 'K♠ K♥ K♦ 9♣ 9♠', desc: 'Three matching cards plus a separate pair.' },
    { rank: 5, name: 'Flush', example: 'A♦ J♦ 8♦ 6♦ 2♦', desc: 'Any five cards of the same suit, not in sequence.' },
    { rank: 6, name: 'Straight', example: '8♠ 7♥ 6♦ 5♣ 4♠', desc: 'Five consecutive cards of mixed suits.' },
    { rank: 7, name: 'Three of a Kind', example: 'Q♠ Q♥ Q♦ 8♣ 3♠', desc: 'Three cards of the same rank.' },
    { rank: 8, name: 'Two Pair', example: '10♠ 10♥ 4♦ 4♣ A♠', desc: 'Two distinct pairs plus one kicker.' },
    { rank: 9, name: 'One Pair', example: 'A♠ A♥ K♦ 8♣ 2♠', desc: 'Two cards of the same rank plus three kickers.' },
    { rank: 10, name: 'High Card', example: 'A♠ Q♥ 9♦ 6♣ 2♠', desc: 'No combination; highest card plays.' },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Texas Hold'em Hand Rankings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* List */}
          <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false}>
            {handRanks.map((hr) => (
              <View key={hr.rank} style={styles.rankItem}>
                <View style={styles.rankNumberBadge}>
                  <Text style={styles.rankNumberText}>{hr.rank}</Text>
                </View>

                <View style={styles.rankInfo}>
                  <View style={styles.rankTitleRow}>
                    <Text style={styles.rankName}>{hr.name}</Text>
                    <Text style={styles.rankExample}>{hr.example}</Text>
                  </View>
                  <Text style={styles.rankDesc}>{hr.desc}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Footer Close Button */}
          <TouchableOpacity onPress={onClose} style={styles.bottomCloseBtn}>
            <Text style={styles.bottomCloseBtnText}>GOT IT</Text>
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
    padding: 16,
  },
  modalContent: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    maxHeight: '85%',
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingBottom: 8,
  },
  headerTitle: {
    color: '#facc15',
    fontSize: 14,
    fontWeight: '900',
  },
  closeBtn: {
    padding: 4,
  },
  closeBtnText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: 'bold',
  },
  scrollList: {
    maxHeight: 400,
  },
  rankItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 8,
    marginBottom: 6,
    gap: 8,
  },
  rankNumberBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankNumberText: {
    color: '#facc15',
    fontSize: 10,
    fontWeight: '900',
  },
  rankInfo: {
    flex: 1,
    gap: 2,
  },
  rankTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankName: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  rankExample: {
    color: '#fde047',
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: 'bold',
  },
  rankDesc: {
    color: '#94a3b8',
    fontSize: 9,
  },
  bottomCloseBtn: {
    backgroundColor: '#eab308',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  bottomCloseBtnText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
