import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Challenge, CardData } from '../types/poker';
import { PokerCard } from '../components/cards/PokerCard';
import { api } from '../services/api';
import { soundManager } from '../services/sound';

interface ChallengesScreenProps {
  onBack: () => void;
}

export const ChallengesScreen: React.FC<ChallengesScreenProps> = ({ onBack }) => {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [result, setResult] = useState<{ is_correct: boolean; explanation: string } | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getChallenges()
      .then(data => {
        setChallenges(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const parseCard = (str: string): CardData => {
    const isTen = str.startsWith('10');
    const r_str = isTen ? '10' : str[0];
    const s_str = isTen ? str.slice(2) : str.slice(1);
    const suit = s_str.toLowerCase();
    const isRed = suit === 'h' || suit === 'd';
    const symbol = suit === 'h' ? '♥' : suit === 'd' ? '♦' : suit === 'c' ? '♣' : '♠';

    return {
      rank: r_str === 'A' ? 14 : r_str === 'K' ? 13 : r_str === 'Q' ? 12 : r_str === 'J' ? 11 : r_str === 'T' || r_str === '10' ? 10 : parseInt(r_str),
      rank_label: r_str,
      suit,
      symbol,
      color: isRed ? 'red' : 'black',
      display: `${r_str}${symbol}`,
      notation: str
    };
  };

  const handleSelectOption = (optId: string) => {
    if (result) return;
    setSelectedOpt(optId);
    const chal = challenges[currentIdx];

    api.verifyChallenge(chal.id, optId)
      .then(res => {
        setResult(res);
        if (res.is_correct) {
          soundManager.playWin();
          setScore(s => s + 1);
        } else {
          soundManager.playFold();
        }
      });
  };

  const nextChallenge = () => {
    setSelectedOpt(null);
    setResult(null);
    setCurrentIdx(i => (i + 1) % challenges.length);
  };

  if (loading || challenges.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#facc15" />
      </View>
    );
  }

  const currentChal = challenges[currentIdx];
  const heroCards = currentChal.hero_cards.map(parseCard);
  const commCards = currentChal.community_cards.map(parseCard);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Text style={styles.backBtnText}>◀ Back</Text>
          </TouchableOpacity>

          <Text style={styles.scoreText}>Solved: {score}/{challenges.length}</Text>
        </View>

        {/* Challenge Box */}
        <View style={styles.challengeCard}>
          <View style={styles.badgeRow}>
            <Text style={styles.diffBadge}>{currentChal.difficulty.toUpperCase()}</Text>
            <Text style={styles.categoryBadge}>{currentChal.category}</Text>
          </View>

          <Text style={styles.title}>{currentChal.title}</Text>
          <Text style={styles.desc}>{currentChal.description}</Text>

          {/* Cards & Board */}
          <View style={styles.boardContainer}>
            <View style={styles.handSection}>
              <Text style={styles.sectionHeader}>YOUR HAND</Text>
              <View style={styles.cardsRow}>
                {heroCards.map((c, i) => (
                  <PokerCard key={i} card={c} size="md" />
                ))}
              </View>
            </View>

            <View style={styles.handSection}>
              <Text style={styles.sectionHeader}>BOARD</Text>
              <View style={styles.cardsRow}>
                {commCards.length > 0 ? (
                  commCards.map((c, i) => (
                    <PokerCard key={i} card={c} size="md" />
                  ))
                ) : (
                  <Text style={styles.preflopText}>Pre-Flop</Text>
                )}
              </View>
            </View>
          </View>

          {/* Stakes Info */}
          <View style={styles.stakesRow}>
            <Text style={styles.stakeText}>Pot: ${currentChal.pot_before_bet}</Text>
            <Text style={styles.stakeText}>Opponent Bet: ${currentChal.opponent_bet}</Text>
            <Text style={styles.stakeText}>Your Chips: ${currentChal.hero_chips}</Text>
          </View>

          {/* Options */}
          <View style={styles.optionsList}>
            {currentChal.options.map(opt => {
              const isSelected = selectedOpt === opt.id;
              const isCorrect = result?.is_correct && isSelected;
              const isWrong = result && !result.is_correct && isSelected;

              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => handleSelectOption(opt.id)}
                  disabled={result !== null}
                  style={[
                    styles.optBtn,
                    isSelected && styles.optBtnSelected,
                    isCorrect && styles.optBtnCorrect,
                    isWrong && styles.optBtnWrong
                  ]}
                >
                  <Text style={styles.optBtnText}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Result / Explanation */}
          {result && (
            <View style={[styles.resultBox, result.is_correct ? styles.resultCorrect : styles.resultWrong]}>
              <Text style={styles.resultTitle}>
                {result.is_correct ? '✅ CORRECT PLAY!' : '❌ SUBOPTIMAL MOVE'}
              </Text>
              <Text style={styles.explanationText}>{result.explanation}</Text>

              <TouchableOpacity onPress={nextChallenge} style={styles.nextBtn}>
                <Text style={styles.nextBtnText}>Next Challenge ▶</Text>
              </TouchableOpacity>
            </View>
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
    gap: 12,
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
  scoreText: {
    color: '#facc15',
    fontWeight: '900',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  challengeCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  diffBadge: {
    backgroundColor: '#854d0e',
    color: '#fef08a',
    fontSize: 8,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadge: {
    backgroundColor: '#1e293b',
    color: '#94a3b8',
    fontSize: 8,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  desc: {
    color: '#cbd5e1',
    fontSize: 11,
    lineHeight: 16,
  },
  boardContainer: {
    backgroundColor: '#020617',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 10,
    gap: 10,
  },
  handSection: {
    alignItems: 'center',
    gap: 4,
  },
  sectionHeader: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  preflopText: {
    color: '#475569',
    fontSize: 11,
    fontStyle: 'italic',
    paddingVertical: 12,
  },
  stakesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
    padding: 8,
    borderRadius: 8,
  },
  stakeText: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: 'bold',
  },
  optionsList: {
    gap: 6,
    marginTop: 4,
  },
  optBtn: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  optBtnSelected: {
    borderColor: '#eab308',
  },
  optBtnCorrect: {
    backgroundColor: '#065f46',
    borderColor: '#10b981',
  },
  optBtnWrong: {
    backgroundColor: '#7f1d1d',
    borderColor: '#ef4444',
  },
  optBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  resultBox: {
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    gap: 6,
  },
  resultCorrect: {
    backgroundColor: 'rgba(6, 95, 70, 0.4)',
    borderWidth: 1,
    borderColor: '#10b981',
  },
  resultWrong: {
    backgroundColor: 'rgba(127, 29, 29, 0.4)',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  resultTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  explanationText: {
    color: '#e2e8f0',
    fontSize: 10,
    lineHeight: 14,
  },
  nextBtn: {
    backgroundColor: '#eab308',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  nextBtnText: {
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '900',
  },
});
