// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, spacing, radius } from '../../../components/src/theme';

const LEVELS = [
  { id: 'strawberry', label: 'STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82' },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',  difficulty: 'Medium', diffColor: '#F59E0B' },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',  difficulty: 'Hard',   diffColor: '#E05252' },
];

// Steps shown scrambled; user must tap in correct order (1→5)
const PIE_STEPS = [
  { order: 2, label: 'Shaping the pie crust in the pan', icon: '🫳' },
  { order: 1, label: 'Prepare and roll the crust',       icon: '🥣' },
  { order: 5, label: 'Baking the pie in the oven',       icon: '🔥' },
  { order: 4, label: 'Designing the lattice top',        icon: '🍞' },
  { order: 3, label: 'Adding the apple filling',         icon: '🍎' },
];

function LevelSelect({ onSelectLevel, onTimeAttack }) {
  return (
    <View style={styles.levelContainer}>
      <Text style={styles.sectionTitle}>Sequential Baking</Text>
      <Text style={styles.levelsLabel}>LEVELS:</Text>
      {LEVELS.map((l) => (
        <TouchableOpacity
          key={l.id}
          style={styles.levelRow}
          onPress={() => onSelectLevel(l.id)}
          activeOpacity={0.82}
        >
          <Text style={styles.levelName}>{l.label}</Text>
          <Text style={[styles.levelDiff, { color: l.diffColor }]}>{l.difficulty}</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity style={styles.timeAttackBtn} onPress={onTimeAttack}>
        <Text style={styles.timeAttackIcon}>⏱</Text>
        <Text style={styles.timeAttackText}>TIME ATTACK</Text>
      </TouchableOpacity>
    </View>
  );
}

function GamePlay({ onBack }) {
  const [tapped, setTapped] = useState([]);
  const [done, setDone] = useState(false);

  // Scrambled order for display
  const [displayOrder] = useState(() =>
    [...PIE_STEPS].sort(() => Math.random() - 0.5)
  );

  const nextExpected = tapped.length + 1;

  const handleTap = (step) => {
    if (done || tapped.find((s) => s.order === step.order)) return;
    if (step.order === nextExpected) {
      const newTapped = [...tapped, step];
      setTapped(newTapped);
      if (newTapped.length === PIE_STEPS.length) setDone(true);
    }
  };

  const isTapped = (step) => tapped.find((s) => s.order === step.order);

  return (
    <ScrollView contentContainerStyle={styles.gameContent}>
      <Text style={styles.pageTitle}>Tap the sequence</Text>
      <Text style={styles.gameSubtitle}>
        Tap the steps in the correct baking order (1 → {PIE_STEPS.length})
      </Text>

      <View style={styles.stepsContainer}>
        {displayOrder.map((step) => {
          const tappedStep = isTapped(step);
          return (
            <TouchableOpacity
              key={step.order}
              style={[
                styles.stepCard,
                tappedStep && styles.stepCardDone,
              ]}
              onPress={() => handleTap(step)}
              activeOpacity={0.8}
              disabled={!!tappedStep || done}
            >
              {tappedStep && (
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>{step.order}</Text>
                </View>
              )}
              <View style={styles.stepImageBox}>
                <Text style={styles.stepIcon}>{step.icon}</Text>
              </View>
              <Text style={[styles.stepLabel, tappedStep && styles.stepLabelDone]}>
                {step.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {done && (
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: colors.success }]}
          onPress={onBack}
        >
          <Text style={styles.submitText}>🎉 Complete! Next Level →</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

export default function SequentialBakingScreen() {
  const router = useRouter();
  const [selectedLevel, setSelectedLevel] = useState(null);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (selectedLevel ? setSelectedLevel(null) : router.back())}
          style={styles.headerBtn}
        >
          <Text style={styles.headerIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBakes</Text>
        <TouchableOpacity style={styles.headerBtn}>
          <Text style={styles.headerIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {selectedLevel ? (
          <GamePlay onBack={() => setSelectedLevel(null)} />
        ) : (
          <LevelSelect
            onSelectLevel={setSelectedLevel}
            onTimeAttack={() => setSelectedLevel('strawberry')}
          />
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.coinBadge}>
          <Text>🪙</Text>
          <Text style={styles.coinText}>69</Text>
        </View>
        <View style={styles.userBadge}>
          <Text>👤</Text>
          <Text style={styles.coinText}>Null</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  headerIcon: { fontSize: 20 },
  brand: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
  },

  levelContainer: { padding: spacing.md },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 20,
    fontStyle: 'italic',
  },
  levelsLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 1,
    marginBottom: 12,
  },
  levelRow: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  levelName: { fontSize: 15, fontWeight: '800', color: colors.text, letterSpacing: 0.5 },
  levelDiff: { fontSize: 13, fontWeight: '600', fontStyle: 'italic', marginTop: 2 },
  timeAttackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 16,
    marginTop: 8,
  },
  timeAttackIcon: { fontSize: 18 },
  timeAttackText: { fontSize: 15, fontWeight: '700', color: colors.text },

  gameContent: { padding: spacing.md, paddingBottom: 32 },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.brandDark,
    textAlign: 'center',
    marginBottom: 6,
    fontStyle: 'italic',
  },
  gameSubtitle: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },

  stepsContainer: { gap: 12 },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 12,
    gap: 12,
    position: 'relative',
  },
  stepCardDone: {
    borderColor: colors.success,
    backgroundColor: '#E8F8F0',
  },
  orderBadge: {
    position: 'absolute',
    top: -8,
    left: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brand,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  orderBadgeText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  stepImageBox: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.brandLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIcon: { fontSize: 36 },
  stepLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    lineHeight: 20,
  },
  stepLabelDone: { color: colors.success },

  submitBtn: {
    marginTop: 20,
    backgroundColor: colors.brand,
    borderRadius: radius.full,
    paddingVertical: 16,
    alignItems: 'center',
  },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 16 },

  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  coinBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coinText: { fontSize: 13, fontWeight: '600', color: colors.text },
  userBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
