import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, StatusBar, Alert } from 'react-native';
import { RoomState, CardData } from '../types/poker';
import { OvalPokerTable } from '../components/table/OvalPokerTable';
import { ActionControls } from '../components/controls/ActionControls';
import { TutorDrawer } from '../components/tutor/TutorDrawer';
import { ShowdownModal } from '../components/modals/ShowdownModal';
import { HandRankingsModal } from '../components/modals/HandRankingsModal';
import { soundManager } from '../services/sound';

interface PokerTableScreenProps {
  roomState: RoomState;
  heroId: string;
  onSendAction: (action: string, amount: number) => void;
  onNextHand: () => void;
  onTakeSeat: (seatIdx: number) => void;
  onLeaveRoom: () => void;
}

export const PokerTableScreen: React.FC<PokerTableScreenProps> = ({
  roomState,
  heroId,
  onSendAction,
  onNextHand,
  onTakeSeat,
  onLeaveRoom
}) => {
  const [showRankings, setShowRankings] = useState(false);
  const [isMuted, setIsMuted] = useState(soundManager.getMuted());
  const [isVib, setIsVib] = useState(soundManager.getVibrationEnabled());
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const gameState = roomState.game_state;
  const isHandOver = gameState.street === 'completed';
  const summary = gameState.hand_summary;

  useEffect(() => {
    if (
      roomState.turn_deadline == null ||
      roomState.server_time == null ||
      !gameState.current_actor_id
    ) {
      setSecondsLeft(null);
      return;
    }
    const anchorRemaining = Math.max(0, roomState.turn_deadline - roomState.server_time);
    const anchorMs = Date.now();
    setSecondsLeft(anchorRemaining);

    const timer = setInterval(() => {
      const elapsed = (Date.now() - anchorMs) / 1000;
      setSecondsLeft(Math.max(0, anchorRemaining - elapsed));
    }, 250);
    return () => clearInterval(timer);
  }, [roomState.turn_deadline, roomState.server_time, gameState.current_actor_id]);

  // Sound & Haptic on Showdown
  useEffect(() => {
    if (isHandOver && summary) {
      soundManager.playWin();
    }
  }, [isHandOver]);

  const toggleMute = () => {
    const next = soundManager.toggleMute();
    setIsMuted(next);
  };

  const toggleVib = () => {
    const next = soundManager.toggleVibration();
    setIsVib(next);
  };

  const isMyTurn = gameState.current_actor_id === heroId;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#020617" />
      <View style={styles.container}>
        {/* Top Header Bar */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onLeaveRoom} style={styles.headerBtn}>
            <Text style={styles.headerBtnText}>◀ Leave</Text>
          </TouchableOpacity>

          <View style={styles.roomCodeBox}>
            <Text style={styles.roomCodeLabel}>ROOM:</Text>
            <Text style={styles.roomCodeVal}>{roomState.room_code}</Text>
            {secondsLeft !== null && (
              <Text style={[styles.timerPill, secondsLeft <= 5 && styles.timerPillUrgent]}>
                ⏱ {Math.ceil(secondsLeft)}s
              </Text>
            )}
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity onPress={toggleMute} style={styles.iconBtn}>
              <Text style={styles.iconText}>{isMuted ? '🔇' : '🔊'}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={toggleVib} style={styles.iconBtn}>
              <Text style={styles.iconText}>{isVib ? '📳' : '📴'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Central Poker Table Area */}
        <View style={styles.tableArea}>
          <OvalPokerTable
            gameState={gameState}
            heroId={heroId}
            onTakeSeat={onTakeSeat}
            maxSeats={roomState.max_players}
          />
        </View>

        {/* Bottom Coaching & Action Controls Area */}
        <View style={styles.bottomControls}>
          {/* Poker Tutor / Pot Odds */}
          <TutorDrawer
            gameState={gameState}
            lastAiExplanation={roomState.last_ai_explanation}
            onOpenRankings={() => setShowRankings(true)}
          />

          {/* Action Buttons (Fold, Check, Call, Raise, All-in) */}
          <ActionControls
            legalActions={gameState.legal_actions}
            onAction={onSendAction}
            isMyTurn={isMyTurn}
          />
        </View>

        {/* Modals */}
        <ShowdownModal
          visible={isHandOver && !!summary}
          summary={summary}
          players={gameState.players}
          onNextHand={onNextHand}
        />

        <HandRankingsModal
          visible={showRankings}
          onClose={() => setShowRankings(false)}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#020617',
  },
  container: {
    flex: 1,
    backgroundColor: '#020617',
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#0f172a',
  },
  headerBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  headerBtnText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 'bold',
  },
  roomCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 4,
  },
  roomCodeLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: 'bold',
  },
  roomCodeVal: {
    color: '#facc15',
    fontFamily: 'monospace',
    fontWeight: '900',
    fontSize: 12,
  },
  timerPill: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 6,
  },
  timerPillUrgent: {
    color: '#f87171',
  },
  headerRight: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  iconText: {
    fontSize: 12,
  },
  tableArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomControls: {
    width: '100%',
  },
});
