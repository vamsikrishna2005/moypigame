import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Modal, Alert } from 'react-native';
import { soundManager } from '../services/sound';

interface HomeScreenProps {
  onStartSinglePlayer: (mode: string) => void;
  onCreateMultiplayer: (roomName: string, mode: string) => void;
  onJoinMultiplayer: (roomCode: string) => void;
  onOpenChallenges: () => void;
  onOpenStats: () => void;
  userName: string;
  onChangeUserName: (name: string) => void;
  apiUrl: string;
  onChangeApiUrl: (url: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onStartSinglePlayer,
  onCreateMultiplayer,
  onJoinMultiplayer,
  onOpenChallenges,
  onOpenStats,
  userName,
  onChangeUserName,
  apiUrl,
  onChangeApiUrl
}) => {
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const [joinCode, setJoinCode] = useState('');
  const [newRoomName, setNewRoomName] = useState('High Roller Lounge');
  const [newRoomMode, setNewRoomMode] = useState('cash');

  const [editName, setEditName] = useState(userName);
  const [editUrl, setEditUrl] = useState(apiUrl);

  const handleJoin = () => {
    if (!joinCode.trim()) {
      Alert.alert('Error', 'Please enter a valid 6-character room code.');
      return;
    }
    soundManager.playChip();
    setShowJoinModal(false);
    onJoinMultiplayer(joinCode.trim().toUpperCase());
  };

  const handleCreate = () => {
    soundManager.playChip();
    setShowCreateModal(false);
    onCreateMultiplayer(newRoomName, newRoomMode);
  };

  const saveSettings = () => {
    if (editName.trim()) onChangeUserName(editName.trim());
    if (editUrl.trim()) onChangeApiUrl(editUrl.trim());
    setShowSettingsModal(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header Branding */}
        <View style={styles.brandContainer}>
          <Text style={styles.crownIcon}>👑</Text>
          <Text style={styles.title}>ROYAL POKER ARENA</Text>
          <Text style={styles.subtitle}>TEXAS HOLD'EM • 5-MAX AI • MULTIPLAYER</Text>

          <View style={styles.playerPill}>
            <Text style={styles.playerPillLabel}>Player:</Text>
            <Text style={styles.playerPillName}>{userName}</Text>
            <TouchableOpacity onPress={() => setShowSettingsModal(true)}>
              <Text style={styles.settingsIcon}>⚙️</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Primary Game Mode Buttons */}
        <View style={styles.modeSection}>
          {/* Play vs 5 AI */}
          <TouchableOpacity
            onPress={() => onStartSinglePlayer('cash')}
            style={[styles.modeCard, styles.cardGold]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>🤖</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Play vs 5 Computer Opponents</Text>
              <Text style={styles.cardDesc}>Challenge 5 distinct AI personalities (Beginner to Expert)</Text>
            </View>
          </TouchableOpacity>

          {/* Practice Mode */}
          <TouchableOpacity
            onPress={() => onStartSinglePlayer('practice')}
            style={[styles.modeCard, styles.cardEmerald]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>💡</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Practice Mode & Poker Coach</Text>
              <Text style={styles.cardDesc}>Real-time pot odds, hand rank tutor, and move guidance</Text>
            </View>
          </TouchableOpacity>

          {/* Play with Friends */}
          <View style={styles.multiplayerRow}>
            <TouchableOpacity
              onPress={() => setShowCreateModal(true)}
              style={[styles.halfCard, styles.cardIndigo]}
              activeOpacity={0.8}
            >
              <Text style={styles.halfCardEmoji}>🌐</Text>
              <Text style={styles.halfCardTitle}>Create Room</Text>
              <Text style={styles.halfCardDesc}>Host private table</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowJoinModal(true)}
              style={[styles.halfCard, styles.cardSlate]}
              activeOpacity={0.8}
            >
              <Text style={styles.halfCardEmoji}>🔑</Text>
              <Text style={styles.halfCardTitle}>Join Room</Text>
              <Text style={styles.halfCardDesc}>Enter room code</Text>
            </TouchableOpacity>
          </View>

          {/* Tournament Mode */}
          <TouchableOpacity
            onPress={() => onStartSinglePlayer('tournament')}
            style={[styles.modeCard, styles.cardPurple]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>🏆</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Tournament Mode</Text>
              <Text style={styles.cardDesc}>Escalating blinds, elimination knockouts & leaderboard</Text>
            </View>
          </TouchableOpacity>

          {/* Team Poker */}
          <TouchableOpacity
            onPress={() => onStartSinglePlayer('team')}
            style={[styles.modeCard, styles.cardRose]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>🛡️</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Team Poker Arena</Text>
              <Text style={styles.cardDesc}>Red Wolves vs Blue Sharks vs Green Vipers</Text>
            </View>
          </TouchableOpacity>

          {/* Strategy Challenges */}
          <TouchableOpacity
            onPress={onOpenChallenges}
            style={[styles.modeCard, styles.cardAmber]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>🎯</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Poker Strategy Challenges</Text>
              <Text style={styles.cardDesc}>Interactive puzzles: Pot odds, bluff catching, quads value</Text>
            </View>
          </TouchableOpacity>

          {/* Career Stats */}
          <TouchableOpacity
            onPress={onOpenStats}
            style={[styles.modeCard, styles.cardDark]}
            activeOpacity={0.8}
          >
            <View style={styles.cardIconBox}>
              <Text style={styles.cardEmoji}>📊</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>Career Statistics & Badges</Text>
              <Text style={styles.cardDesc}>VPIP%, PFR%, Showdown Win Rate, and Achievements</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <Text style={styles.footerText}>
          Royal Poker Arena • 100% Virtual Chips • Server Authoritative
        </Text>
      </ScrollView>

      {/* Join Room Modal */}
      <Modal visible={showJoinModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Join Private Table</Text>
            <Text style={styles.modalSub}>Enter the 6-character room code from your friend:</Text>

            <TextInput
              style={styles.codeInput}
              placeholder="e.g. 8A3F2B"
              placeholderTextColor="#64748b"
              autoCapitalize="characters"
              maxLength={6}
              value={joinCode}
              onChangeText={setJoinCode}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setShowJoinModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleJoin} style={styles.confirmBtn}>
                <Text style={styles.confirmBtnText}>Join Table</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Room Modal */}
      <Modal visible={showCreateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create Online Room</Text>

            <Text style={styles.inputLabel}>Room Name:</Text>
            <TextInput
              style={styles.textInput}
              value={newRoomName}
              onChangeText={setNewRoomName}
              placeholder="Room Name"
              placeholderTextColor="#64748b"
            />

            <Text style={styles.inputLabel}>Game Mode:</Text>
            <View style={styles.modeToggleRow}>
              {['cash', 'tournament', 'team'].map(m => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setNewRoomMode(m)}
                  style={[styles.toggleBtn, newRoomMode === m && styles.toggleBtnActive]}
                >
                  <Text style={[styles.toggleBtnText, newRoomMode === m && styles.toggleBtnTextActive]}>
                    {m.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setShowCreateModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCreate} style={styles.confirmBtn}>
                <Text style={styles.confirmBtnText}>Create & Host</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Settings Modal */}
      <Modal visible={showSettingsModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Settings & Profile</Text>

            <Text style={styles.inputLabel}>Player Name:</Text>
            <TextInput
              style={styles.textInput}
              value={editName}
              onChangeText={setEditName}
            />

            <Text style={styles.inputLabel}>Backend Server URL:</Text>
            <TextInput
              style={styles.textInput}
              value={editUrl}
              onChangeText={setEditUrl}
              placeholder="http://10.0.2.2:8000"
              placeholderTextColor="#64748b"
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setShowSettingsModal(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveSettings} style={styles.confirmBtn}>
                <Text style={styles.confirmBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  scrollContent: {
    padding: 16,
    paddingTop: 36,
    gap: 16,
  },
  brandContainer: {
    alignItems: 'center',
    gap: 4,
  },
  crownIcon: {
    fontSize: 36,
  },
  title: {
    color: '#facc15',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    fontFamily: 'serif',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.5,
  },
  playerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: 6,
    marginTop: 6,
  },
  playerPillLabel: {
    color: '#64748b',
    fontSize: 10,
  },
  playerPillName: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: 'bold',
  },
  settingsIcon: {
    fontSize: 12,
    marginLeft: 4,
  },
  modeSection: {
    gap: 10,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 12,
    elevation: 3,
  },
  cardIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(2, 6, 23, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardEmoji: {
    fontSize: 22,
  },
  cardInfo: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  cardDesc: {
    color: '#94a3b8',
    fontSize: 10,
    lineHeight: 13,
  },
  cardGold: {
    backgroundColor: '#713f12',
    borderColor: '#eab308',
  },
  cardEmerald: {
    backgroundColor: '#064e3b',
    borderColor: '#10b981',
  },
  cardIndigo: {
    backgroundColor: '#312e81',
    borderColor: '#6366f1',
  },
  cardSlate: {
    backgroundColor: '#1e293b',
    borderColor: '#475569',
  },
  cardPurple: {
    backgroundColor: '#581c87',
    borderColor: '#a855f7',
  },
  cardRose: {
    backgroundColor: '#881337',
    borderColor: '#f43f5e',
  },
  cardAmber: {
    backgroundColor: '#78350f',
    borderColor: '#f59e0b',
  },
  cardDark: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
  },
  multiplayerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  halfCardEmoji: {
    fontSize: 24,
  },
  halfCardTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  halfCardDesc: {
    color: '#94a3b8',
    fontSize: 9,
  },
  footerText: {
    color: '#475569',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    padding: 16,
    gap: 10,
  },
  modalTitle: {
    color: '#facc15',
    fontSize: 16,
    fontWeight: '900',
  },
  modalSub: {
    color: '#94a3b8',
    fontSize: 11,
  },
  inputLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 4,
  },
  codeInput: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#eab308',
    borderRadius: 12,
    color: '#facc15',
    fontFamily: 'monospace',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    paddingVertical: 10,
    letterSpacing: 6,
    marginVertical: 8,
  },
  textInput: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    color: '#ffffff',
    fontSize: 12,
    padding: 8,
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: '#eab308',
    borderColor: '#fef08a',
  },
  toggleBtnText: {
    color: '#cbd5e1',
    fontSize: 10,
    fontWeight: 'bold',
  },
  toggleBtnTextActive: {
    color: '#0f172a',
    fontWeight: '900',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 'bold',
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: '#eab308',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#0f172a',
    fontSize: 11,
    fontWeight: '900',
  },
});
