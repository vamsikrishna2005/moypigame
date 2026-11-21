import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LegalActions } from '../../types/poker';
import { RaiseSlider } from './RaiseSlider';
import { soundManager } from '../../services/sound';

interface ActionControlsProps {
  legalActions: LegalActions | null;
  onAction: (action: string, amount: number) => void;
  isMyTurn: boolean;
}

export const ActionControls: React.FC<ActionControlsProps> = ({
  legalActions,
  onAction,
  isMyTurn
}) => {
  const [raiseAmount, setRaiseAmount] = useState<number>(0);
  const [showRaiseSlider, setShowRaiseSlider] = useState<boolean>(false);

  useEffect(() => {
    if (legalActions) {
      setRaiseAmount(legalActions.min_raise_total);
    }
  }, [legalActions]);

  if (!isMyTurn || !legalActions) {
    return (
      <View style={styles.waitingContainer}>
        <Text style={styles.waitingText}>Waiting for other players to act...</Text>
      </View>
    );
  }

  const actions = legalActions.actions;
  const canFold = actions.includes('fold');
  const canCheck = actions.includes('check');
  const canCall = actions.includes('call');
  const canBet = actions.includes('bet');
  const canRaise = actions.includes('raise');
  const canAllIn = actions.includes('all_in');

  const minRaise = legalActions.min_raise_total;
  const maxRaise = legalActions.max_raise_total;
  const pot = legalActions.pot_total;

  const handleFold = () => {
    soundManager.playFold();
    onAction('fold', 0);
  };

  const handleCheck = () => {
    soundManager.playCheck();
    onAction('check', 0);
  };

  const handleCall = () => {
    soundManager.playChip();
    onAction('call', legalActions.call_amount);
  };

  const handleBetOrRaise = () => {
    soundManager.playChip();
    if (!showRaiseSlider && maxRaise > minRaise) {
      setShowRaiseSlider(true);
      return;
    }
    const actionName = canBet ? 'bet' : 'raise';
    onAction(actionName, raiseAmount);
    setShowRaiseSlider(false);
  };

  const handleAllIn = () => {
    soundManager.playChip();
    onAction('all_in', maxRaise);
  };

  return (
    <View style={styles.container}>
      {/* Sizing Slider if open */}
      {(canBet || canRaise) && showRaiseSlider && (
        <RaiseSlider
          currentAmount={raiseAmount}
          minAmount={minRaise}
          maxAmount={maxRaise}
          potTotal={pot}
          onChangeAmount={setRaiseAmount}
          isBet={canBet}
        />
      )}

      {/* Main Touch Buttons Row */}
      <View style={styles.buttonsRow}>
        {/* Fold Button */}
        {canFold && (
          <TouchableOpacity
            onPress={handleFold}
            style={[styles.actionBtn, styles.foldBtn]}
            activeOpacity={0.8}
          >
            <Text style={styles.btnTitle}>FOLD</Text>
            <Text style={styles.btnSubtitle}>Give up</Text>
          </TouchableOpacity>
        )}

        {/* Check Button */}
        {canCheck && (
          <TouchableOpacity
            onPress={handleCheck}
            style={[styles.actionBtn, styles.checkBtn]}
            activeOpacity={0.8}
          >
            <Text style={styles.btnTitle}>CHECK</Text>
            <Text style={styles.btnSubtitle}>Free card</Text>
          </TouchableOpacity>
        )}

        {/* Call Button */}
        {canCall && (
          <TouchableOpacity
            onPress={handleCall}
            style={[styles.actionBtn, styles.callBtn]}
            activeOpacity={0.8}
          >
            <Text style={styles.btnTitle}>CALL</Text>
            <Text style={styles.btnAmount}>${legalActions.call_amount}</Text>
          </TouchableOpacity>
        )}

        {/* Bet or Raise Button */}
        {(canBet || canRaise) && (
          <TouchableOpacity
            onPress={handleBetOrRaise}
            style={[styles.actionBtn, styles.raiseBtn]}
            activeOpacity={0.8}
          >
            <Text style={styles.btnTitleDark}>{canBet ? 'BET' : 'RAISE'}</Text>
            <Text style={styles.btnAmountDark}>${raiseAmount}</Text>
          </TouchableOpacity>
        )}

        {/* All-In Button */}
        {canAllIn && (
          <TouchableOpacity
            onPress={handleAllIn}
            style={[styles.actionBtn, styles.allInBtn]}
            activeOpacity={0.8}
          >
            <Text style={styles.btnTitle}>ALL-IN</Text>
            <Text style={styles.btnAmount}>${maxRaise}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 8,
    paddingBottom: 6,
  },
  waitingContainer: {
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 12,
    alignItems: 'center',
    marginHorizontal: 8,
    marginBottom: 6,
  },
  waitingText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'space-between',
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  foldBtn: {
    backgroundColor: '#b91c1c',
    borderTopWidth: 1,
    borderTopColor: '#f87171',
  },
  checkBtn: {
    backgroundColor: '#1d4ed8',
    borderTopWidth: 1,
    borderTopColor: '#60a5fa',
  },
  callBtn: {
    backgroundColor: '#047857',
    borderTopWidth: 1,
    borderTopColor: '#34d399',
  },
  raiseBtn: {
    backgroundColor: '#eab308',
    borderTopWidth: 1,
    borderTopColor: '#fef08a',
  },
  allInBtn: {
    backgroundColor: '#7e22ce',
    borderTopWidth: 1,
    borderTopColor: '#c084fc',
  },
  btnTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  btnSubtitle: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 8,
    fontWeight: '600',
    marginTop: 1,
  },
  btnAmount: {
    color: '#fef08a',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  btnTitleDark: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  btnAmountDark: {
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '900',
    fontFamily: 'monospace',
    marginTop: 1,
  },
});
