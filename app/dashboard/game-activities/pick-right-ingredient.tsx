// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CoinAnimation from '../../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../../components/src/theme';
import { useAuth } from '../../../components/src/context/AuthContext';
import { achievementsApi } from '../../../components/src/api/progress';

const ACHIEVEMENTS_KEY = 'userAchievements';

const IMG = {
  coin:     require('../../../assets/images/coin.png'),
  baker:    require('../../../assets/images/baker.png'),
  gameCtrl: require('../../../assets/images/game-controller.png'),
  vanilla:   require('../../../assets/images/spot-difference/vanilla-original.png'),
  chocolate: require('../../../assets/images/spot-difference/chocolate-original.png'),
  blueberry: require('../../../assets/images/spot-difference/blueberry-original.png'),
  butter:   require('../../../assets/images/ingredients/butter.png'),
  avocado:  require('../../../assets/images/ingredients/avocado.png'),
  pieCrust: require('../../../assets/images/ingredients/pie-crust.png'),
  spices:   require('../../../assets/images/ingredients/spices.png'),
  sugar:    require('../../../assets/images/ingredients/sugar.png'),
  filling:  require('../../../assets/images/ingredients/filling.png'),
  eggs:     require('../../../assets/images/ingredients/eggs.png'),
};

const GAME_BASE_ID = 'pick_right_ingredient';

const LEVELS = [
  { id: 'strawberry', label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.vanilla },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.chocolate },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.blueberry },
];

const INGREDIENTS = [
  { key: 'butter',   label: 'Butter',    img: IMG.butter },
  { key: 'avocado',  label: 'Avocado',   img: IMG.avocado },
  { key: 'pieCrust', label: 'Pie Crust', img: IMG.pieCrust },
  { key: 'spices',   label: 'Spices',    img: IMG.spices },
  { key: 'sugar',    label: 'Sugar',     img: IMG.sugar },
  { key: 'filling',  label: 'Filling',   img: IMG.filling },
  { key: 'eggs',     label: 'Eggs',      img: IMG.eggs },
];

const LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'VANILLA STRAWBERRY CAKE',
    thumb: IMG.vanilla,
    correct: ['butter', 'sugar', 'eggs'],
    next: 'chocolate',
    achievement: { id: 'ingredient_master', title: 'Ingredient Master', desc: 'Finish a round with 100% accuracy' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'CHOCOLATE CAKE',
    thumb: IMG.chocolate,
    correct: ['butter', 'sugar', 'eggs', 'filling'],
    next: 'blueberry',
    achievement: { id: 'flavor_expert', title: 'Flavor Expert', desc: 'Perfect score on Chocolate Cake' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BLUEBERRY CAKE',
    thumb: IMG.blueberry,
    correct: ['butter', 'sugar', 'eggs', 'pieCrust'],
    next: null,
    achievement: { id: 'master_baker', title: 'Master Baker', desc: 'Perfect score on the hardest level' },
  },
};

function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels }) {
  return (
    <View style={styles.levelContainer}>
      <Text style={styles.sectionTitle}>Choose and bake!</Text>
      <Text style={styles.levelsLabel}>LEVELS:</Text>
      {LEVELS.map((l) => {
        const isUnlocked = l.id === 'strawberry' || unlockedLevels.includes(l.id);
        return (
          <TouchableOpacity
            key={l.id}
            style={[styles.levelRow, !isUnlocked && styles.levelRowLocked]}
            onPress={() => isUnlocked ? onSelectLevel(l.id) : Alert.alert('Level Locked', 'Perfectly complete the previous level to unlock this one!')}
            activeOpacity={isUnlocked ? 0.82 : 1}
          >
            <Image source={l.thumb} style={[styles.levelThumb, !isUnlocked && { opacity: 0.4 }]} resizeMode="cover" />
            <View style={styles.levelInfo}>
              <Text style={[styles.levelName, !isUnlocked && { color: colors.textMuted }]}>{l.label}</Text>
              <Text style={[styles.levelDiff, { color: isUnlocked ? l.diffColor : colors.textMuted }]}>
                {l.difficulty}
              </Text>
            </View>
            {!isUnlocked && (
              <View style={styles.lockIconBox}>
                <Ionicons name="lock-closed" size={20} color={colors.textMuted} />
              </View>
            )}
          </TouchableOpacity>
        );
      })}
      <TouchableOpacity style={styles.timeAttackBtn} onPress={onTimeAttack}>
        <Ionicons name="timer-outline" size={20} color={colors.brandDark} />
        <Text style={styles.timeAttackText}>TIME ATTACK</Text>
      </TouchableOpacity>
    </View>
  );
}

function GameResult({ score, total, isPerfect, levelData, pointsEarned, onNext, onRetry, onHome }) {
  return (
    <View style={styles.resultContainer}>
      <View style={styles.resultCard}>
        <Ionicons
          name={isPerfect ? "trophy" : "star-half"}
          size={64}
          color={isPerfect ? "#F59E0B" : colors.brand}
          style={{ marginBottom: 16 }}
        />
        <Text style={styles.resultTitle}>{isPerfect ? 'PERFECT!' : 'Good Effort!'}</Text>
        <Text style={styles.resultScore}>Score: {score} / {total}</Text>

        <View style={styles.pointsBox}>
          <Image source={IMG.coin} style={styles.pointsCoin} />
          <Text style={styles.pointsLabel}>Points Earned:</Text>
          <Text style={styles.pointsValue}>{pointsEarned}</Text>
        </View>

        <Text style={styles.resultSub}>
          {isPerfect
            ? 'You unlocked the next level and earned an achievement!'
            : 'Get every ingredient right to unlock the next level.'}
        </Text>

        <View style={styles.resultActions}>
          {isPerfect && levelData.next ? (
            <TouchableOpacity style={[styles.actionBtn, styles.btnNext]} onPress={() => onNext(levelData.next)}>
              <Text style={styles.actionBtnText}>Next Level</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.actionBtn, styles.btnRetry]} onPress={onRetry}>
              <Text style={styles.actionBtnText}>Try Again</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
            <Text style={styles.actionBtnText}>Back Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function GamePlay({ levelId, onBack, onComplete }) {
  const data = LEVEL_DATA[levelId];
  const [selected, setSelected] = useState([]);
  const [submitted, setSubmitted] = useState(false);

  const toggle = (key) => {
    if (submitted) return;
    setSelected((s) => s.includes(key) ? s.filter((x) => x !== key) : [...s, key]);
  };

  const checkAnswer = () => {
    let score = 0;
    // For each correct ingredient, if selected, add point
    // If a wrong ingredient is selected, subtract or penalize?
    // User says "perfectly get it", so score must match correct length AND no extra wrong ones.
    const correctCount = data.correct.filter(k => selected.includes(k)).length;
    const wrongCount = selected.filter(k => !data.correct.includes(k)).length;
    const missedCount = data.correct.filter(k => !selected.includes(k)).length;

    const isPerfect = (correctCount === data.correct.length && wrongCount === 0);
    const finalScore = Math.max(0, correctCount - wrongCount);
    
    setSubmitted(true);
    onComplete(finalScore, data.correct.length, isPerfect, data);
  };

  return (
    <ScrollView contentContainerStyle={styles.gameContent}>
      <Text style={styles.pageTitle}>Pick the Right Ingredient</Text>

      <View style={styles.recipeCard}>
        <Image source={data.thumb} style={styles.recipeImage} resizeMode="contain" />
        <View style={styles.recipeLabelBox}>
          <Text style={styles.recipeTitle}>{data.title}</Text>
        </View>
      </View>

      <View style={styles.ingredientGrid}>
        {INGREDIENTS.map((item) => {
          const sel = selected.includes(item.key);
          const correct = data.correct.includes(item.key);
          let cardStyle = styles.ingredientCard;
          if (submitted && sel && correct)  cardStyle = [styles.ingredientCard, styles.cardCorrect];
          else if (submitted && sel && !correct) cardStyle = [styles.ingredientCard, styles.cardWrong];
          else if (submitted && !sel && correct) cardStyle = [styles.ingredientCard, styles.cardMissed];
          else if (sel) cardStyle = [styles.ingredientCard, styles.cardSelected];

          return (
            <TouchableOpacity key={item.key} style={cardStyle} onPress={() => toggle(item.key)}>
              <Image source={item.img} style={styles.ingredientImg} resizeMode="contain" />
              <Text style={styles.ingredientLabel}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity style={styles.submitBtn} onPress={checkAnswer} disabled={submitted}>
        <Text style={styles.submitText}>Check Ingredients</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function BottomNav({ router, activeTab }) {
  return (
    <View style={styles.bottomNav}>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'games' && styles.navActive]}
        onPress={() => router.push('/dashboard/game-activities')}
      >
        <Image source={IMG.gameCtrl} style={styles.navGameImg} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'leaderboard' && styles.navActive]}
        onPress={() => router.push('/dashboard/leaderboard')}
      >
        <MaterialCommunityIcons name="podium" size={28} color={colors.brandDark} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'profile' && styles.navActive]}
        onPress={() => router.push('/dashboard/profile')}
      >
        <Ionicons name="person-circle" size={32} color={colors.brandDark} />
      </TouchableOpacity>
    </View>
  );
}

export default function PickRightIngredientScreen() {
  const router = useRouter();
  const { path } = useLocalSearchParams();
  const { user, coins, addCoins, gameProgress, unlockLevel } = useAuth();
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [result, setSelectedResult] = useState(null);
  const [achievementPopup, setAchievementPopup] = useState(null);
  const [coinAnimKey, setCoinAnimKey] = useState(0);
  const [showCoinAnim, setShowCoinAnim] = useState(false);

  const gameId = `${GAME_BASE_ID}_${path || 'cake'}`;
  const unlocked = gameProgress[gameId] || [];

  const handleComplete = (score, total, isPerfect, levelData) => {
    const pointsEarned = score * 20;
    addCoins(pointsEarned);

    if (isPerfect) {
      if (levelData.next) {
        unlockLevel(gameId, levelData.next);
      }
      const ach = levelData.achievement;
      if (ach) {
        // Background: save achievement locally
        AsyncStorage.getItem(ACHIEVEMENTS_KEY)
          .then((stored) => {
            const existing = stored ? JSON.parse(stored) : [];
            if (!existing.find((a) => a.id === ach.id)) {
              return AsyncStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify([...existing, { ...ach, date: new Date().toISOString() }]));
            }
          })
          .catch(() => {});
        // Background: sync to API
        achievementsApi.unlock(ach.id || `achievement_pick_right_ingredient_${levelData.id}`, user?.user_id).catch(() => {});
        setAchievementPopup(ach);
      }
    }

    // Show result + trigger coin animation immediately (no network blocking)
    setSelectedResult({ score, total, isPerfect, levelData, pointsEarned });
    setShowCoinAnim(true);
    setCoinAnimKey((k) => k + 1);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Modal visible={!!achievementPopup} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.achievementCard}>
            <Ionicons name="trophy" size={48} color="#F59E0B" style={{ marginBottom: 12 }} />
            <Text style={styles.achPopupTitle}>Achievement Unlocked!</Text>
            <Text style={styles.achPopupName}>{achievementPopup?.title}</Text>
            <Text style={styles.achPopupDesc}>{achievementPopup?.desc}</Text>
            <TouchableOpacity style={styles.achPopupBtn} onPress={() => setAchievementPopup(null)}>
              <Text style={styles.achPopupBtnText}>Awesome!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => result ? setSelectedResult(null) : (selectedLevel ? setSelectedLevel(null) : router.back())} 
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBakes</Text>
        <View style={styles.headerRight}>
          <View style={styles.coinBadge}>
            <Image source={IMG.coin} style={styles.coinImg} />
            <Text style={styles.coinText}>{coins}</Text>
          </View>
          <TouchableOpacity 
            style={styles.headerBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => router.push('/dashboard/settings')}
          >
            <Ionicons name="settings-outline" size={24} color={colors.brandDark} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {result ? (
          <GameResult
            {...result}
            onNext={(id) => { setSelectedResult(null); setSelectedLevel(id); }}
            onRetry={() => setSelectedResult(null)}
            onHome={() => router.replace('/dashboard')}
          />
        ) : selectedLevel ? (
          <GamePlay
            levelId={selectedLevel}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
          />
        ) : (
          <LevelSelect
            onSelectLevel={setSelectedLevel}
            onTimeAttack={() => setSelectedLevel('strawberry')}
            unlockedLevels={unlocked}
          />
        )}
      </View>

      <BottomNav router={router} activeTab="games" />

      {showCoinAnim && (
        <CoinAnimation key={coinAnimKey} onFinish={() => setShowCoinAnim(false)} />
      )}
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
  brand: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  coinImg: { width: 18, height: 18 },
  coinText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },

  // Level Select
  levelContainer: { padding: spacing.md },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 20, fontStyle: 'italic' },
  levelsLabel: { fontSize: 12, fontWeight: '800', color: colors.text, letterSpacing: 1, marginBottom: 12 },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 10,
    overflow: 'hidden',
    paddingRight: 12,
  },
  levelRowLocked: { backgroundColor: '#F0F0F0', borderColor: colors.border },
  levelThumb: { width: 72, height: 72, backgroundColor: '#F5EDE0' },
  levelInfo: { flex: 1, paddingHorizontal: 14 },
  levelName: { fontSize: 14, fontWeight: '800', color: colors.text, letterSpacing: 0.5 },
  levelDiff: { fontSize: 13, fontWeight: '600', fontStyle: 'italic', marginTop: 2 },
  lockIconBox: { width: 32, alignItems: 'center' },
  timeAttackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: 16, marginTop: 8,
  },
  timeAttackText: { fontSize: 15, fontWeight: '700', color: colors.text },

  // Gameplay
  gameContent: { padding: spacing.md, paddingBottom: 32 },
  pageTitle: { fontSize: 18, fontWeight: '800', color: colors.brandDark, textAlign: 'center', marginBottom: 16, fontStyle: 'italic' },
  recipeCard: {
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    height: 180, marginBottom: 16, overflow: 'hidden', backgroundColor: colors.white,
  },
  recipeImage: { width: '100%', height: '100%' },
  recipeLabelBox: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(61,43,26,0.7)', paddingVertical: 8, paddingHorizontal: 12,
  },
  recipeTitle: { fontSize: 13, fontWeight: '700', color: '#fff', textAlign: 'center' },

  ingredientGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  ingredientCard: {
    width: '30%', aspectRatio: 1, backgroundColor: colors.brandLight, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border, justifyContent: 'center', alignItems: 'center', padding: 6,
  },
  cardSelected: { borderColor: colors.brand, backgroundColor: '#FDF0E6' },
  cardCorrect:  { borderColor: colors.success, backgroundColor: '#E8F8F0' },
  cardWrong:    { borderColor: colors.error,   backgroundColor: '#FEF2F2' },
  cardMissed:   { borderColor: '#F59E0B',      backgroundColor: '#FFFBEB' },
  ingredientImg: { width: '80%', height: '65%' },
  ingredientLabel: { fontSize: 10, fontWeight: '600', color: colors.text, textAlign: 'center', marginTop: 4 },

  submitBtn: { backgroundColor: colors.brand, borderRadius: radius.full, paddingVertical: 16, alignItems: 'center' },
  submitText: { color: colors.white, fontWeight: '700', fontSize: 16 },

  // Result
  resultContainer: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  resultCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: colors.border,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
  },
  resultTitle: { fontSize: 24, fontWeight: '900', color: colors.brandDark, marginBottom: 8, fontFamily: 'serif' },
  resultScore: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 12 },
  pointsBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.brandLight, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: 16, paddingVertical: 10, marginBottom: 14,
  },
  pointsCoin: { width: 22, height: 22 },
  pointsLabel: { fontSize: 14, fontWeight: '600', color: colors.brandDark },
  pointsValue: { fontSize: 18, fontWeight: '900', color: colors.brandDark },
  resultSub: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  resultActions: { width: '100%', gap: 12 },
  actionBtn: { borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  btnNext: { backgroundColor: colors.success },
  btnRetry: { backgroundColor: colors.brand },
  btnHome: { backgroundColor: colors.brandDark },
  actionBtnText: { color: colors.white, fontWeight: '700', fontSize: 16 },

  // Achievement Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 32,
  },
  achievementCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: '#F59E0B', width: '100%',
    shadowColor: '#F59E0B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  achPopupTitle: { fontSize: 13, fontWeight: '800', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  achPopupName: { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn: {
    backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32,
  },
  achPopupBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },

  // Bottom Nav
  bottomNav: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg,
  },
  navItem: { width: 56, height: 56, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  navActive: { backgroundColor: colors.brandLight },
  navGameImg: { width: 44, height: 44 },
});
