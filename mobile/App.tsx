import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Alert, StatusBar } from 'react-native';
import { HomeScreen } from './src/screens/HomeScreen';
import { PokerTableScreen } from './src/screens/PokerTableScreen';
import { LobbyScreen } from './src/screens/LobbyScreen';
import { ChallengesScreen } from './src/screens/ChallengesScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { LoginScreen, AuthUser } from './src/screens/LoginScreen';
import { RoomState } from './src/types/poker';
import { api, getWebSocketUrl, getApiUrl, setApiUrl } from './src/services/api';
import { soundManager } from './src/services/sound';

export default function App() {
  const [heroId, setHeroId] = useState<string>(() => `hero_${Math.random().toString(36).substring(2, 7)}`);
  const [heroName, setHeroName] = useState<string>('PokerHero');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentScreen, setCurrentScreen] = useState<'login' | 'home' | 'table' | 'lobby' | 'challenges' | 'stats'>('login');

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [apiUrl, setLocalApiUrl] = useState<string>(getApiUrl());

  const wsRef = useRef<WebSocket | null>(null);

  // Register user profile on startup
  useEffect(() => {
    api.registerUser(heroId, heroName).catch(() => {});
  }, [heroId, heroName]);

  const connectWebSocket = (code: string) => {
    if (wsRef.current) {
      wsRef.current.close();
    }

    const wsUrl = getWebSocketUrl(code, heroId);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join_seat', name: heroName }));
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'table_update') {
          const state: RoomState = payload.data;
          setRoomState(state);

          // If game started, switch to table screen
          if (state.is_started) {
            setCurrentScreen('table');
          } else {
            setCurrentScreen('lobby');
          }
        } else if (payload.type === 'error') {
          Alert.alert('Action Error', payload.message);
        }
      } catch (e) {
        console.error('WS Parse Error', e);
      }
    };

    ws.onerror = (e) => {
      console.error('WS Error', e);
    };

    ws.onclose = () => {
      // Reconnect logic or cleanup
    };
  };

  const handleStartSinglePlayer = async (mode: string) => {
    try {
      soundManager.playChip();
      const data = await api.createSinglePlayer(heroId, heroName, mode);
      setRoomCode(data.room_code);
      connectWebSocket(data.room_code);
    } catch (e) {
      Alert.alert('Connection Error', 'Could not connect to backend server. Make sure the backend is running.');
    }
  };

  const handleCreateMultiplayer = async (roomName: string, mode: string) => {
    try {
      soundManager.playChip();
      const data = await api.createRoom(heroId, heroName, roomName, mode);
      setRoomCode(data.room_code);
      connectWebSocket(data.room_code);
    } catch (e) {
      Alert.alert('Error', 'Failed to create room.');
    }
  };

  const handleJoinMultiplayer = (code: string) => {
    setRoomCode(code);
    connectWebSocket(code);
  };

  const handleSendAction = (action: string, amount: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'action', action, amount }));
  };

  const handleStartGame = () => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'start_game' }));
    setCurrentScreen('table');
  };

  const handleNextHand = () => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'next_hand' }));
  };

  const handleAddBot = (personality: string) => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'add_bot', personality }));
  };

  const handleLeaveRoom = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setRoomCode(null);
    setRoomState(null);
    setCurrentScreen('home');
  };

  const handleChangeApiUrl = (newUrl: string) => {
    setLocalApiUrl(newUrl);
    setApiUrl(newUrl);
  };

  const handleLoginSuccess = (user: AuthUser) => {
    setCurrentUser(user);
    setHeroId(user.id);
    setHeroName(user.username);
    setCurrentScreen('home');
  };

  const handleContinueAsGuest = () => {
    setCurrentScreen('home');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#020617" />

      {currentScreen === 'login' && (
        <LoginScreen
          onSuccess={handleLoginSuccess}
          onContinueAsGuest={handleContinueAsGuest}
        />
      )}

      {currentScreen === 'home' && (
        <HomeScreen
          onStartSinglePlayer={handleStartSinglePlayer}
          onCreateMultiplayer={handleCreateMultiplayer}
          onJoinMultiplayer={handleJoinMultiplayer}
          onOpenChallenges={() => setCurrentScreen('challenges')}
          onOpenStats={() => setCurrentScreen('stats')}
          userName={heroName}
          onChangeUserName={setHeroName}
          apiUrl={apiUrl}
          onChangeApiUrl={handleChangeApiUrl}
        />
      )}

      {currentScreen === 'lobby' && roomState && (
        <LobbyScreen
          roomState={roomState}
          heroId={heroId}
          onStartGame={handleStartGame}
          onAddBot={handleAddBot}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {currentScreen === 'table' && roomState && (
        <PokerTableScreen
          roomState={roomState}
          heroId={heroId}
          onSendAction={handleSendAction}
          onNextHand={handleNextHand}
          onTakeSeat={(seatIdx) => {
            wsRef.current?.send(JSON.stringify({ type: 'join_seat', name: heroName }));
          }}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {currentScreen === 'challenges' && (
        <ChallengesScreen onBack={() => setCurrentScreen('home')} />
      )}

      {currentScreen === 'stats' && (
        <StatsScreen userId={heroId} onBack={() => setCurrentScreen('home')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
});
