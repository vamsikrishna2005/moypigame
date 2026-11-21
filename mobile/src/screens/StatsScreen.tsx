import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { UserStats } from '../types/poker';
import { api } from '../services/api';

interface StatsScreenProps {
  userId: string;
  onBack: () => void;
}

export const StatsScreen: React.FC<StatsScreenProps> = ({ userId, onBack }) => {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getUserStats(userId)
      .then(data => {
        setStats(data.stats);
        setAchievements(data.achievements || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [userId]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#facc15" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Text style={styles.backBtnText}>◀ Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Career Statistics</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* 4 Primary Metric Cards */}
        <View style={styles.grid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>WIN RATE</Text>
            <Text style={[styles.statValue, { color: '#34d399' }]}>{stats?.win_rate ?? 0}%</Text>
            <Text style={styles.statSub}>{stats?.hands_won ?? 0} hands won</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>VPIP %</Text>
            <Text style={[styles.statValue, { color: '#facc15' }]}>{stats?.vpip_pct ?? 0}%</Text>
            <Text style={styles.statSub}>Voluntary Pot Entry</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>PFR %</Text>
            <Text style={[styles.statValue, { color: '#f87171' }]}>{stats?.pfr_pct ?? 0}%</Text>
            <Text style={styles.statSub}>Pre-Flop Raise</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>AGGRESSION</Text>
            <Text style={[styles.statValue, { color: '#818cf8' }]}>{stats?.aggression_factor ?? 0}</Text>
            <Text style={styles.statSub}>Factor (Bets/Calls)</Text>
          </View>
        </View>

        {/* Detailed Metrics */}
        <View style={styles.detailsBox}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total Hands Played:</Text>
            <Text style={styles.detailVal}>{stats?.hands_played ?? 0}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Showdowns Won:</Text>
            <Text style={[styles.detailVal, { color: '#34d399' }]}>{stats?.showdowns_won ?? 0}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Fold Frequency:</Text>
            <Text style={styles.detailVal}>{stats?.fold_frequency ?? 0}%</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total Chips Won:</Text>
            <Text style={[styles.detailVal, { color: '#facc15' }]}>
              ${(stats?.total_chips_won ?? 0).toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Achievements Section */}
        <View style={styles.achievementsBox}>
          <Text style={styles.achievementsTitle}>
            🏆 Career Achievements ({achievements.length})
          </Text>

          {achievements.length > 0 ? (
            achievements.map((ach, idx) => (
              <View key={idx} style={styles.achItem}>
                <Text style={styles.achIcon}>🎖️</Text>
                <View>
                  <Text style={styles.achName}>{ach.name}</Text>
                  <Text style={styles.achDesc}>{ach.description}</Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.noAchText}>
              Play more hands to unlock poker badges and career milestones!
            </Text>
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
  centerContainer: {
    flex: 1,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingTop: 36,
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 'bold',
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
    gap: 2,
  },
  statLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  statSub: {
    color: '#94a3b8',
    fontSize: 8,
  },
  detailsBox: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  detailLabel: {
    color: '#94a3b8',
    fontSize: 11,
  },
  detailVal: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  achievementsBox: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 12,
    gap: 8,
  },
  achievementsTitle: {
    color: '#facc15',
    fontSize: 12,
    fontWeight: '900',
  },
  achItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#020617',
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  achIcon: {
    fontSize: 20,
  },
  achName: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  achDesc: {
    color: '#94a3b8',
    fontSize: 9,
  },
  noAchText: {
    color: '#64748b',
    fontSize: 10,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 10,
  },
});
