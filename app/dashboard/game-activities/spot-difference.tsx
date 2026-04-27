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
  { id: 'strawberry', label: 'STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', top: '🍰', bot: '🎂' },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',  difficulty: 'Medium', diffColor: '#F59E0B', top: '🍫', bot: '🍰' },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',  difficulty: 'Hard',   diffColor: '#E05252', top: '🫐', bot: '🍰' },
];

// Each level has an "original" image and a "modified" image with N differences
const LEVEL_DATA = {
  strawberry: {
    label: 'STRAWBERRY CAKE',
    topImage: '🍰',
    botImage: '🎂',
    // Hotspots on the bottom image (percent of image dimensions)
    differences: [
      { id: 1, top: '20%', left: '30%', found: false },
      { id: 2, top: '60%', left: '70%', found: false },
      { id: 3, top: '45%', left: '50%', found: false },
    ],
  },
  chocolate: {
    label: 'CHOCOLATE CAKE',
    topImage: '🍫',
    botImage: '🍰',
    differences: [
      { id: 1, top: '25%', left: '25%', found: false },
      { id: 2, top: '55%', left: '60%', found: false },
      { id: 3, top: '75%', left: '40%', found: false },
    ],
  },
  blueberry: {
    label: 'BLUEBERRY CAKE',
    topImage: '🫐',
    botImage: '🍰',
    differences: [
      { id: 1, top: '30%', left: '40%', found: false },
      { id: 2, top: '50%', left: '20%', found: false },
      { id: 3, top: '70%', left: '65%', found: false },
    ],
  },
};

function LevelSelect({ onSelectLevel, onTimeAttack }) {
  return (
    <View style={styles.levelContainer}>
      <Text style={styles.sectionTitle}>Spot The Difference</Text>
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

function GamePlay({ levelId, onBack }) {
  const data = LEVEL_DATA[levelId];
  const [diffs, setDiffs] = useState(data.differences.map((d) => ({ ...d })));

  const foundCount = diffs.filter((d) => d.found).length;
  const allFound = foundCount === diffs.length;

  const markFound = (id) => {
    setDiffs((prev) => prev.map((d) => (d.id === id ? { ...d, found: true } : d)));
  };

  return (
    <ScrollView contentContainerStyle={styles.gameContent}>
      <Text style={styles.pageTitle}>Spot The Difference</Text>
      <Text style={styles.originalLabel}>original</Text>

      {/* Top image (original) */}
      <View style={styles.imageCard}>
        <Text style={styles.cakeEmoji}>{data.topImage}  🎂</Text>
      </View>

      {/* Bottom image (modified) - tap to find differences */}
      <View style={styles.imageCardModified}>
        <Text style={styles.cakeEmoji}>{data.botImage}  🎂</Text>
        {/* Tappable difference hotspots */}
        {diffs.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={[
              styles.hotspot,
              { top: d.top, left: d.left },
              d.found && styles.hotspotFound,
            ]}
            onPress={() => markFound(d.id)}
          >
            {d.found && <Text style={styles.hotspotCheck}>✓</Text>}
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.scoreText}>
        Found: {foundCount} / {diffs.length} differences
      </Text>

      {allFound && (
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: colors.success }]}
          onPress={onBack}
        >
          <Text style={styles.submitText}>🎉 All Found! Next Level →</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

export default function SpotDifferenceScreen() {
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
          <GamePlay levelId={selectedLevel} onBack={() => setSelectedLevel(null)} />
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
    marginBottom: 4,
    fontStyle: 'italic',
  },
  originalLabel: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'right',
    marginBottom: 6,
    fontStyle: 'italic',
  },

  imageCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    height: 160,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  imageCardModified: {
    backgroundColor: colors.brandLight,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.brand,
    height: 160,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  cakeEmoji: { fontSize: 52 },

  hotspot: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.brand,
    backgroundColor: 'rgba(200,130,74,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hotspotFound: {
    backgroundColor: 'rgba(76,175,130,0.3)',
    borderColor: colors.success,
  },
  hotspotCheck: { fontSize: 18, color: colors.success, fontWeight: '700' },

  scoreText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 16,
  },
  submitBtn: {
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
