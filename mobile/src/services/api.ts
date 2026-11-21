import { Platform } from 'react-native';

// In Android emulator, 10.0.2.2 maps to host machine localhost.
// On physical device or web, replace with LAN IP or server URL.
export const DEFAULT_API_URL = Platform.select({
  android: 'http://10.0.2.2:8008',
  default: 'http://localhost:8008'
});

let customApiUrl: string = DEFAULT_API_URL;

export const setApiUrl = (url: string) => {
  customApiUrl = url;
};

export const getApiUrl = () => customApiUrl;

export const getWebSocketUrl = (roomCode: string, playerId: string) => {
  const base = customApiUrl.replace('http://', 'ws://').replace('https://', 'wss://');
  return `${base}/ws/${roomCode}/${playerId}`;
};

export const api = {
  async health() {
    const res = await fetch(`${customApiUrl}/api/health`);
    return res.json();
  },

  async registerUser(userId: string, username: string) {
    const res = await fetch(`${customApiUrl}/api/stats/user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId, username, avatar: 'avatar_hero' })
    });
    return res.json();
  },

  async createSinglePlayer(heroId: string, heroName: string, mode: string = 'cash') {
    const res = await fetch(`${customApiUrl}/api/rooms/singleplayer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_name: 'Single Player Arena',
        host_id: heroId,
        host_name: heroName,
        game_mode: mode,
        max_players: 6,
        small_blind: 10,
        big_blind: 20,
        starting_chips: 1000
      })
    });
    return res.json();
  },

  async createRoom(hostId: string, hostName: string, roomName: string, gameMode: string = 'cash') {
    const res = await fetch(`${customApiUrl}/api/rooms/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_name: roomName,
        host_id: hostId,
        host_name: hostName,
        game_mode: gameMode,
        max_players: 6,
        small_blind: 10,
        big_blind: 20,
        starting_chips: 1000
      })
    });
    return res.json();
  },

  async getRoom(roomCode: string) {
    const res = await fetch(`${customApiUrl}/api/rooms/${roomCode}`);
    return res.json();
  },

  async getChallenges() {
    const res = await fetch(`${customApiUrl}/api/challenges`);
    return res.json();
  },

  async verifyChallenge(challengeId: string, optionId: string) {
    const res = await fetch(`${customApiUrl}/api/challenges/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challenge_id: challengeId, selected_option_id: optionId })
    });
    return res.json();
  },

  async getUserStats(userId: string) {
    const res = await fetch(`${customApiUrl}/api/stats/user/${userId}`);
    return res.json();
  },

  async authLogin(username: string, password: string) {
    const res = await fetch(`${customApiUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return res.json();
  },

  async authRegister(username: string, password: string, avatar: string = '👑 King') {
    const res = await fetch(`${customApiUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, avatar })
    });
    return res.json();
  },

  async authGuest(nickname?: string, avatar: string = '🎲 Guest') {
    const res = await fetch(`${customApiUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname, avatar })
    });
    return res.json();
  },

  async claimChips(userId: string, amount: number = 2000) {
    const res = await fetch(`${customApiUrl}/api/auth/claim-chips`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, amount })
    });
    return res.json();
  },

  async getNetworkInfo() {
    const res = await fetch(`${customApiUrl}/api/auth/network-info`);
    return res.json();
  }
};
