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

// Ingredients for each level (pick correct ones for the recipe)
const LEVEL_DATA = {
  strawberry: {
    title: 'STRAWBERRY CAKE',
    image: '🍓',
    all: ['🍓 Strawberries', '🌶️ Chili Powder', '🥚 Eggs', '🥑 Mashed Avocado', '🍚 Sugar', '🧁 Cake Pan'],
    correct: ['🍓 Strawberries', '🥚 Eggs', '🍚 Sugar', '🧁 Cake Pan'],
  },
  chocolate: {
    title: 'CHOCOLATE CAKE',
    image: '🍫',
    all: ['🍫 Chocolate', '🌶️ Chili Powder', '🥚 Eggs', '🥑 Mashed Avocado', '🍚 Sugar', '🧁 Cake Pan'],
    correct: ['🍫 Chocolate', '🥚 Eggs', '🍚 Sugar', '🧁 Cake Pan'],
  },
  blueberry: {
    title: 'BLUEBERRY CAKE',
    image: '🫐',
    all: ['🫐 Blueberries', '🌶️ Chili Powder', '🥚 Eggs', '🥑 Mashed Avocado', '🍚 Sugar', '🧁 Cake Pan'],
    correct: ['🫐 Blueberries', '🥚 Eggs', '🍚 Sugar', '🧁 Cake Pan'],
  },
};

function LevelSelect({ onSelectLevel, onTimeAttack }) {
  return (
    <View style={styles.levelContainer}>
      <Text style={styles.sectionTitle}>Choose and bake!</Text>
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
  const [selected, setSelected] = useState([]);
  const [submitted, setSubmitted] = useState(false);

  const toggle = (item) => {
    if (submitted) return;
    setSelected((s) => s.includes(item) ? s.filter((x) => x !== item) : [...s, item]);
  };

  const checkAnswer = () => setSubmitted(true);

  const isCorrect = (item) => data.correct.includes(item);
  const isSelected = (item) => selected.includes(item);

  return (
    <ScrollView contentContainerStyle={styles.gameContent}>
      <Text style={styles.pageTitle}>Pick the Right Ingredient</Text>

      {/* Recipe card */}
      <View style={styles.recipeCard}>
        <Text style={styles.recipeEmoji}>{data.image}</Text>
        <Text style={styles.recipeTitle}>{data.title}</Text>
      </View>

      {/* Ingredient grid */}
      <View style={styles.ingredientGrid}>
        {data.all.map((item) => {
          const sel = isSelected(item);
          const correct = isCorrect(item);
          let cardStyle = styles.ingredientCard;
          if (submitted && sel && correct) cardStyle = [styles.ingredientCard, styles.cardCorrect];
          else if (submitted && sel && !correct) cardStyle = [styles.ingredientCard, styles.cardWrong];
          else if (sel) cardStyle = [styles.ingredientCard, styles.cardSelected];

          return (
            <TouchableOpacity key={item} style={cardStyle} onPress={() => toggle(item)}>
              <Text style={styles.ingredientEmoji}>{item.split(' ')[0]}</Text>
              <Text style={styles.ingredientLabel}>{item.split(' ').slice(1).join(' ')}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!submitted ? (
        <TouchableOpacity style={styles.submitBtn} onPress={checkAnswer}>
          <Text style={styles.submitText}>Check Ingredients</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.success }]} onPress={onBack}>
          <Text style={styles.submitText}>Next Level →</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

export default function PickRightIngredientScreen() {
  const router = useRouter();
  const [selectedLevel, setSelectedLevel] = useState(null);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => selectedLevel ? setSelectedLevel(null) : router.back()} style={styles.headerBtn}>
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

      {/* Bottom bar */}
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
  levelName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 0.5,
  },
  levelDiff: {
    fontSize: 13,
    fontWeight: '600',
    fontStyle: 'italic',
    marginTop: 2,
  },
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

  // Gameplay
  gameContent: { padding: spacing.md, paddingBottom: 32 },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.brandDark,
    textAlign: 'center',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  recipeCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  recipeEmoji: { fontSize: 48 },
  recipeTitle: { fontSize: 16, fontWeight: '700', color: colors.brandDark, marginTop: 6 },

  ingredientGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  ingredientCard: {
    width: '30%',
    aspectRatio: 1,
    backgroundColor: colors.brandLight,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  cardSelected: { borderColor: colors.brand, backgroundColor: '#FDF0E6' },
  cardCorrect:  { borderColor: colors.success, backgroundColor: '#E8F8F0' },
  cardWrong:    { borderColor: colors.error,   backgroundColor: '#FEF2F2' },
  ingredientEmoji: { fontSize: 28 },
  ingredientLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginTop: 4,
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
