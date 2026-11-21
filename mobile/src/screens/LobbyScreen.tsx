import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { RoomState } from '../types/poker';

interface LobbyScreenProps {
  roomState: RoomState;
  heroId: string;
  onStartGame: () => void;
  onAddBot: (personality: string) => void;
  onLeaveRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  roomState,
  heroId,
  onStartGame,
  onAddBot,
  onLeaveRoom
}) => {
  const [selectedBot, setSelectedBot] = useState<string>('expert');

  const isHost = roomState.host_id === heroId;
  const players = roomState.game_state.players;
  const canStart = players.length >= 2;

  const botOptions = [
    { id: 'expert', label: 'Expert Bot (Pot Odds & GTO)' },
    { id: 'aggressive', label: 'Aggressive Bot (High Pressure)' },
    { id: 'defensive', label: 'Defensive Bot (Tight Rock)' },
    { id: 'bluffing', label: 'Bluffing Bot (Deceptive)' },
    { id: 'casual', label: 'Casual Bot (Standard)' },
    { id: 'beginner', label: 'Beginner Bot (Novice)' },
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Room Header */}
        <View style={styles.headerBox}>
          <Text style={styles.roomModeText}>{roomState.game_mode.toUpperCase()} LOBBY</Text>
          <Text style={styles.roomName}>{roomState.room_name}</Text>

          <View style={styles.codeContainer}>
            <Text style={styles.codeLabel}>ROOM CODE:</Text>
            <Text style={styles.codeText}>{roomState.room_code}</Text>
          </View>
        </View>

        {/* Players List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Players Seated ({players.length}/{roomState.max_players})
          </Text>

          <View style={styles.playersList}>
            {players.map(p => (
              <View key={p.id} style={styles.playerItem}>
                <View style={styles.playerLeft}>
                  <Text style={styles.playerAvatarIcon}>{p.is_ai ? '🤖' : '👤'}</Text>
                  <View>
                    <Text style={styles.playerName}>{p.name}</Text>
                    <Text style={styles.playerChips}>${p.chips.toLocaleString()} chips</Text>
                  </View>
                </View>
                {p.is_ai && (
                  <View style={styles.aiPill}>
                    <Text style={styles.aiPillText}>{p.ai_personality}</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Add Computer Opponent */}
        {players.length < roomState.max_players && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Add AI Opponent</Text>
            <View style={styles.botSelector}>
              {botOptions.map(b => (
                <TouchableOpacity
                  key={b.id}
                  onPress={() => setSelectedBot(b.id)}
                  style={[styles.botOption, selectedBot === b.id && styles.botOptionActive]}
                >
                  <Text style={[styles.botOptionText, selectedBot === b.id && styles.botOptionTextActive]}>
                    {b.label}
                  </Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                onPress={() => onAddBot(selectedBot)}
                style={styles.addBotBtn}
              >
                <Text style={styles.addBotBtnText}>+ Add Selected AI Bot</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.footerButtons}>
          <TouchableOpacity onPress={onLeaveRoom} style={styles.leaveBtn}>
            <Text style={styles.leaveBtnText}>Leave Lobby</Text>
          </TouchableOpacity>

          {isHost && (
            <TouchableOpacity
              onPress={onStartGame}
              disabled={!canStart}
              style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
            >
              <Text style={styles.startBtnText}>
                {canStart ? 'START GAME ▶' : 'WAITING FOR PLAYERS (2+)'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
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
  headerBox: {
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    gap: 4,
  },
  roomModeText: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  roomName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  codeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eab308',
    marginTop: 6,
    gap: 6,
  },
  codeLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
  },
  codeText: {
    color: '#facc15',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    fontFamily: 'monospace',
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: 'bold',
  },
  playersList: {
    gap: 6,
  },
  playerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 10,
  },
  playerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playerAvatarIcon: {
    fontSize: 18,
  },
  playerName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  playerChips: {
    color: '#facc15',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  aiPill: {
    backgroundColor: '#312e81',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  aiPillText: {
    color: '#e0e7ff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  botSelector: {
    gap: 6,
  },
  botOption: {
    backgroundColor: '#0f172a',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  botOptionActive: {
    borderColor: '#eab308',
    backgroundColor: '#1e293b',
  },
  botOptionText: {
    color: '#94a3b8',
    fontSize: 11,
  },
  botOptionTextActive: {
    color: '#facc15',
    fontWeight: 'bold',
  },
  addBotBtn: {
    backgroundColor: '#4338ca',
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  addBotBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  footerButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  leaveBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  leaveBtnText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: 'bold',
  },
  startBtn: {
    flex: 2,
    backgroundColor: '#16a34a',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 4,
  },
  startBtnDisabled: {
    backgroundColor: '#334155',
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});
