import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface ChipStackProps {
  amount: number;
  showLabel?: boolean;
}

export const ChipStack: React.FC<ChipStackProps> = ({ amount, showLabel = true }) => {
  if (amount <= 0) return null;

  const getChipStyle = (val: number) => {
    if (val >= 1000) return { bg: '#9333ea', border: '#c084fc', text: '#f3e8ff' };
    if (val >= 500) return { bg: '#18181b', border: '#71717a', text: '#f4f4f5' };
    if (val >= 100) return { bg: '#059669', border: '#34d399', text: '#ecfdf5' };
    if (val >= 25) return { bg: '#2563eb', border: '#60a5fa', text: '#eff6ff' };
    if (val >= 5) return { bg: '#dc2626', border: '#f87171', text: '#fef2f2' };
    return { bg: '#eab308', border: '#fde047', text: '#422006' };
  };

  const style = getChipStyle(amount);

  return (
    <View style={styles.container}>
      <View style={[styles.chipDisk, { backgroundColor: style.bg, borderColor: style.border }]}>
        <View style={styles.chipInnerRing} />
      </View>
      {showLabel && (
        <View style={styles.labelBadge}>
          <Text style={styles.labelText}>${amount.toLocaleString()}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipDisk: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  chipInnerRing: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  labelBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  labelText: {
    color: '#facc15',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
});
