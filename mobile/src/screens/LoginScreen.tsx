import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert
} from 'react-native';
import { api, setApiUrl, getApiUrl } from '../services/api';

export interface AuthUser {
  id: string;
  username: string;
  avatar: string;
  chips: number;
}

interface LoginScreenProps {
  onSuccess: (user: AuthUser) => void;
  onContinueAsGuest: () => void;
}

const AVATARS = ['👑 King', '👸 Queen', '🦈 Shark', '🧙 Wizard', '🐯 Tiger', '💎 Diamond'];

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess, onContinueAsGuest }) => {
  const [tab, setTab] = useState<'login' | 'register' | 'guest'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [serverUrl, setServerUrl] = useState(getApiUrl());
  const [loading, setLoading] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);

  const handleApplyServerUrl = () => {
    setApiUrl(serverUrl.trim());
    Alert.alert('Server Updated', `Now connecting to: ${serverUrl.trim()}`);
  };

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter your username and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.authLogin(username.trim(), password);
      if (res.user) {
        onSuccess(res.user);
      } else {
        Alert.alert('Login Failed', res.detail || 'Invalid username or password.');
      }
    } catch (e: any) {
      Alert.alert('Network Error', `Could not reach server at ${getApiUrl()}. Check IP and port.`);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter a username and password (min 4 characters).');
      return;
    }
    if (password.length < 4) {
      Alert.alert('Password too short', 'Password must be at least 4 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.authRegister(username.trim(), password, avatar);
      if (res.user) {
        Alert.alert('Welcome!', `Account created! Received +${res.user.chips} welcome chips.`);
        onSuccess(res.user);
      } else {
        Alert.alert('Registration Failed', res.detail || 'Could not register account.');
      }
    } catch (e: any) {
      Alert.alert('Network Error', `Could not reach server at ${getApiUrl()}.`);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setLoading(true);
    try {
      const guestName = username.trim() || `Player_${Math.floor(1000 + Math.random() * 9000)}`;
      const res = await api.authGuest(guestName, avatar);
      if (res.user) {
        onSuccess(res.user);
      } else {
        onContinueAsGuest();
      }
    } catch (e) {
      onContinueAsGuest();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Title */}
      <View style={styles.header}>
        <Text style={styles.badge}>♠ ROYAL POKER ARENA ♠</Text>
        <Text style={styles.title}>Player Login & Profile</Text>
        <Text style={styles.subtitle}>Play real-time poker across multiple mobile phones</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'login' && styles.tabBtnActive]}
          onPress={() => setTab('login')}
        >
          <Text style={[styles.tabText, tab === 'login' && styles.tabTextActive]}>Sign In</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'register' && styles.tabBtnActive]}
          onPress={() => setTab('register')}
        >
          <Text style={[styles.tabText, tab === 'register' && styles.tabTextActive]}>Register</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'guest' && styles.tabBtnActive]}
          onPress={() => setTab('guest')}
        >
          <Text style={[styles.tabText, tab === 'guest' && styles.tabTextActive]}>Instant Guest</Text>
        </TouchableOpacity>
      </View>

      {/* Card Content */}
      <View style={styles.card}>
        <Text style={styles.label}>{tab === 'guest' ? 'Nickname (optional)' : 'Username'}</Text>
        <TextInput
          style={styles.input}
          placeholder={tab === 'guest' ? 'e.g. Maverick' : 'Enter username'}
          placeholderTextColor="#64748b"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />

        {tab !== 'guest' && (
          <>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor="#64748b"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </>
        )}

        {(tab === 'register' || tab === 'guest') && (
          <>
            <Text style={styles.label}>Choose Avatar</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map((av) => (
                <TouchableOpacity
                  key={av}
                  style={[styles.avatarChoice, avatar === av && styles.avatarChoiceSelected]}
                  onPress={() => setAvatar(av)}
                >
                  <Text style={styles.avatarText}>{av}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Action Button */}
        <TouchableOpacity
          style={[styles.primaryBtn, loading && styles.disabledBtn]}
          disabled={loading}
          onPress={() => {
            if (tab === 'login') handleLogin();
            else if (tab === 'register') handleRegister();
            else handleGuest();
          }}
        >
          {loading ? (
            <ActivityIndicator color="#0f172a" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {tab === 'login'
                ? 'Sign In & Enter Arena'
                : tab === 'register'
                ? 'Create Account (+10,000 Chips)'
                : 'Play As Guest (+5,000 Chips)'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Server Host Config Accordion */}
        <TouchableOpacity
          style={styles.serverToggle}
          onPress={() => setShowServerConfig(!showServerConfig)}
        >
          <Text style={styles.serverToggleText}>
            ⚙️ Server LAN Connection ({showServerConfig ? 'Hide' : 'Change IP'})
          </Text>
        </TouchableOpacity>

        {showServerConfig && (
          <View style={styles.serverConfigBox}>
            <Text style={styles.serverHelp}>
              Enter host PC IP to connect from another phone on Wi-Fi (e.g. http://192.168.130.168:8008):
            </Text>
            <TextInput
              style={styles.serverInput}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TouchableOpacity style={styles.serverBtn} onPress={handleApplyServerUrl}>
              <Text style={styles.serverBtnText}>Save Connection URL</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#020617',
    padding: 20,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  badge: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 6,
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: '#2563eb',
  },
  tabText: {
    color: '#94a3b8',
    fontWeight: '700',
    fontSize: 13,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 20,
  },
  label: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 6,
  },
  avatarChoice: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatarChoiceSelected: {
    borderColor: '#fbbf24',
    backgroundColor: '#451a03',
  },
  avatarText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: '#fbbf24',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '900',
  },
  serverToggle: {
    marginTop: 18,
    alignItems: 'center',
  },
  serverToggleText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '600',
  },
  serverConfigBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#1e293b',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  serverHelp: {
    color: '#94a3b8',
    fontSize: 11,
    marginBottom: 6,
  },
  serverInput: {
    backgroundColor: '#0f172a',
    borderRadius: 6,
    color: '#f8fafc',
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  serverBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  serverBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
