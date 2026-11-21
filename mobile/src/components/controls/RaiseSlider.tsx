import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';

interface RaiseSliderProps {
  currentAmount: number;
  minAmount: number;
  maxAmount: number;
  potTotal: number;
  onChangeAmount: (val: number) => void;
  isBet: boolean;
}

export const RaiseSlider: React.FC<RaiseSliderProps> = ({
  currentAmount,
  minAmount,
  maxAmount,
  potTotal,
  onChangeAmount,
  isBet
}) => {
  const step = 10;

  const handleStep = (delta: number) => {
    const next = Math.min(maxAmount, Math.max(minAmount, currentAmount + delta));
    onChangeAmount(next);
  };

  const setPresetFraction = (fraction: number) => {
    const target = Math.min(maxAmount, Math.max(minAmount, Math.round(potTotal * fraction)));
    onChangeAmount(target);
  };

  return (
    <View style={styles.container}>
      {/* Header with Title and Amount Stepper */}
      <View style={styles.headerRow}>
        <Text style={styles.titleText}>{isBet ? 'BET AMOUNT' : 'RAISE TO'}</Text>

        <View style={styles.stepperContainer}>
          <TouchableOpacity
            onPress={() => handleStep(-step)}
            style={styles.stepButton}
            activeOpacity={0.7}
          >
            <Text style={styles.stepButtonText}>-</Text>
          </TouchableOpacity>

          <View style={styles.amountDisplay}>
            <Text style={styles.amountText}>${currentAmount.toLocaleString()}</Text>
          </View>

          <TouchableOpacity
            onPress={() => handleStep(step)}
            style={styles.stepButton}
            activeOpacity={0.7}
          >
            <Text style={styles.stepButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Pot Fraction Buttons */}
      <View style={styles.presetRow}>
        <TouchableOpacity
          onPress={() => onChangeAmount(minAmount)}
          style={styles.presetButton}
        >
          <Text style={styles.presetText}>Min</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPresetFraction(0.5)}
          style={styles.presetButton}
        >
          <Text style={styles.presetText}>1/2 Pot</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPresetFraction(0.75)}
          style={styles.presetButton}
        >
          <Text style={styles.presetText}>3/4 Pot</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPresetFraction(1.0)}
          style={styles.presetButton}
        >
          <Text style={styles.presetText}>Pot</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onChangeAmount(maxAmount)}
          style={[styles.presetButton, styles.maxPreset]}
        >
          <Text style={[styles.presetText, styles.maxPresetText]}>Max</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 8,
    marginBottom: 6,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  amountDisplay: {
    backgroundColor: '#020617',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#475569',
    minWidth: 70,
    alignItems: 'center',
  },
  amountText: {
    color: '#facc15',
    fontFamily: 'monospace',
    fontWeight: 'bold',
    fontSize: 13,
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  presetButton: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 5,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  presetText: {
    color: '#cbd5e1',
    fontSize: 9,
    fontWeight: '700',
  },
  maxPreset: {
    backgroundColor: '#450a0a',
    borderColor: '#991b1b',
  },
  maxPresetText: {
    color: '#fca5a5',
  },
});
