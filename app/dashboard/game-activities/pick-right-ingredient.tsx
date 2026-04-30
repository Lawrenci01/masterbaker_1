// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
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
import { BrandTitle } from '../../../components/src/ui';
import { useAuth } from '../../../components/src/context/AuthContext';
import { achievementsApi } from '../../../components/src/api/progress';
import { getAchievementIcon } from '../../../components/src/achievements';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const TIMER_DURATION = 60; // seconds for time attack mode

const IMG = {
  coin:      require('../../../assets/images/coin.png'),
  gameCtrl:  require('../../../assets/images/game-controller.png'),
  vanilla:   require('../../../assets/images/spot-difference/vanilla-original.png'),
  chocolate: require('../../../assets/images/spot-difference/chocolate-original.png'),
  blueberry: require('../../../assets/images/spot-difference/blueberry-original.png'),
  bukoPie:   require('../../../assets/images/ingredients/game/buko diff.png'),
  applePie:  require('../../../assets/images/ingredients/game/apple_pie_assemble.png'),
  pieThumb:  require('../../../assets/images/courses/pie.png'),
  pumpkinPie: require('../../../assets/images/ingredients/game/pie/pumkin.png'),
  // Ingredients
  flour:     require('../../../assets/images/ingredients/game/flour.png'),
  sugar:     require('../../../assets/images/ingredients/game/pie/sugar.png'),
  butter:    require('../../../assets/images/ingredients/game/pie/butter.png'),
  eggs:      require('../../../assets/images/ingredients/game/pie/egg.png'),
  milk:      require('../../../assets/images/ingredients/game/custard.png'),
  strawberries: require('../../../assets/images/ingredients/game/cherry.png'),
  vanilla_ext:  require('../../../assets/images/ingredients/game/pie/vanilla.png'),
  whipped_cream: require('../../../assets/images/ingredients/game/pie/cream.png'),
  cocoa:     require('../../../assets/images/ingredients/game/chocoganache.png'),
  chocBar:   require('../../../assets/images/ingredients/game/chocolate.png'),
  cinnamon:  require('../../../assets/images/ingredients/game/pie/cinnamon.png'),
  lemon:     require('../../../assets/images/ingredients/game/pie/lemon.png'),
  cherryApple: require('../../../assets/images/ingredients/game/pie/apple.png'),
  blueberry_ing: require('../../../assets/images/ingredients/game/blueberry.png'),
  pieCrust:  require('../../../assets/images/ingredients/game/pie/CRUST.png'),
  // New Apple/Pumpkin/Buko Pie Ingredients
  nutmeg:    require('../../../assets/images/ingredients/game/pie/nutmeg.png'),
  cornstarch: require('../../../assets/images/ingredients/game/pie/cornstarch.png'),
  eggwash:   require('../../../assets/images/ingredients/game/pie/egg wash.png'),
  pumpkin:   require('../../../assets/images/ingredients/game/pie/pumkin.png'),
  evapMilk:  require('../../../assets/images/ingredients/game/pie/evapt.png'),
  ginger:    require('../../../assets/images/ingredients/game/pie/ginger.png'),
  salt:      require('../../../assets/images/ingredients/game/pie/salt.png'),
  coconut:   require('../../../assets/images/ingredients/game/pie/coconut.png'),
  cocoMilk:  require('../../../assets/images/ingredients/game/pie/coconut milk.png'),
  condense:  require('../../../assets/images/ingredients/game/pie/condense milk.png'),
  // Wrong answers
  avocado:   require('../../../assets/images/ingredients/avocado.png'),
  spices:    require('../../../assets/images/ingredients/spices.png'),
  water:     require('../../../assets/images/ingredients/filling.png'),
};

const GAME_BASE_ID = 'pick_right_ingredient';

const CAKE_LEVELS = [
  { id: 'strawberry', label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.vanilla },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.chocolate },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.blueberry },
];

const PIE_LEVELS = [
  { id: 'strawberry', label: 'PUMPKIN PIE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.pumpkinPie },
  { id: 'chocolate',  label: 'BUKO PIE',    difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.bukoPie },
  { id: 'blueberry',  label: 'APPLE PIE',   difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.applePie },
];

const INGREDIENTS = [
  { key: 'flour',      label: 'Flour',           img: IMG.flour },
  { key: 'sugar',      label: 'Sugar',           img: IMG.sugar },
  { key: 'butter',     label: 'Butter',          img: IMG.butter },
  { key: 'eggs',       label: 'Eggs',            img: IMG.eggs },
  { key: 'milk',       label: 'Milk/Cream',      img: IMG.milk },
  { key: 'strawberries', label: 'Strawberries',  img: IMG.strawberries },
  { key: 'vanilla_ext',  label: 'Vanilla Extract', img: IMG.vanilla_ext },
  { key: 'whipped_cream', label: 'Whipped Cream', img: IMG.whipped_cream },
  { key: 'cinnamon',   label: 'Cinnamon',        img: IMG.cinnamon },
  { key: 'pieCrust',   label: 'Crust',           img: IMG.pieCrust },
  { key: 'lemon',      label: 'Lemon',           img: IMG.lemon },
  { key: 'cherryApple',label: 'Apple Slices',    img: IMG.cherryApple },
  { key: 'cocoa',      label: 'Cocoa',           img: IMG.cocoa },
  { key: 'chocBar',    label: 'Chocolate',       img: IMG.chocBar },
  { key: 'blueberry',  label: 'Blueberry',       img: IMG.blueberry_ing },
  { key: 'baking_powder', label: 'Baking Powder', img: IMG.cornstarch },
  { key: 'blue_sauce',  label: 'Blueberry Sauce', img: require('../../../assets/images/ingredients/game/blueberry sauce.png') },
  { key: 'food_coloring', label: 'Food Coloring', img: require('../../../assets/images/ingredients/game/blueberry sauce.png') },
  { key: 'white_chocolate', label: 'White Chocolate', img: require('../../../assets/images/ingredients/game/custard.png') },
  { key: 'nutmeg',     label: 'Nutmeg',          img: IMG.nutmeg },
  { key: 'cornstarch', label: 'Cornstarch',      img: IMG.cornstarch },
  { key: 'eggwash',    label: 'Egg Wash',        img: IMG.eggwash },
  { key: 'pumpkin',    label: 'Pumpkin',         img: IMG.pumpkin },
  { key: 'evapMilk',   label: 'Evaporated Milk', img: IMG.evapMilk },
  { key: 'ginger',     label: 'Ginger',          img: IMG.ginger },
  { key: 'salt',       label: 'Salt',            img: IMG.salt },
  { key: 'coconut',    label: 'Coconut',         img: IMG.coconut },
  { key: 'cocoMilk',   label: 'Coconut Milk',    img: IMG.cocoMilk },
  { key: 'condense',   label: 'Condensed Milk',  img: IMG.condense },
  { key: 'avocado',    label: 'Avocado',         img: IMG.avocado },
  { key: 'spices',     label: 'Spices',          img: IMG.spices },
  { key: 'water',      label: 'Water',           img: IMG.water },
];

const CAKE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'VANILLA STRAWBERRY CAKE',
    thumb: IMG.vanilla,
    correct: ['flour', 'sugar', 'butter', 'eggs', 'milk', 'strawberries', 'whipped_cream', 'vanilla_ext'],
    pool: ['flour', 'sugar', 'butter', 'eggs', 'milk', 'strawberries', 'whipped_cream', 'vanilla_ext', 'cocoa', 'cinnamon', 'lemon', 'avocado'],
    next: 'chocolate',
    achievement: { id: 'cake_novice', title: 'Cake Novice', desc: 'Perfect score on Vanilla Strawberry Cake' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'CHOCOLATE CAKE',
    thumb: IMG.chocolate,
    correct: ['flour', 'eggs', 'sugar', 'butter', 'milk', 'cocoa', 'baking_powder', 'strawberries', 'whipped_cream'],
    pool: ['flour', 'eggs', 'sugar', 'butter', 'milk', 'cocoa', 'baking_powder', 'strawberries', 'whipped_cream', 'chocBar', 'vanilla_ext', 'salt', 'lemon', 'cinnamon'],
    next: 'blueberry',
    achievement: { id: 'choc_lover', title: 'Choco Lover', desc: 'Perfect score on Chocolate Cake' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'BLUEBERRY CAKE',
    thumb: IMG.blueberry,
    correct: ['flour', 'eggs', 'sugar', 'butter', 'milk', 'baking_powder', 'vanilla_ext', 'blueberry', 'whipped_cream', 'food_coloring', 'white_chocolate'],
    pool: ['flour', 'eggs', 'sugar', 'butter', 'milk', 'baking_powder', 'vanilla_ext', 'blueberry', 'whipped_cream', 'food_coloring', 'white_chocolate', 'cocoa', 'lemon', 'nutmeg', 'cinnamon'],
    next: null,
    achievement: { id: 'berry_master', title: 'Berry Master', desc: 'Perfect score on Blueberry Cake' },
  },
};

const PIE_LEVEL_DATA = {
  strawberry: {
    id: 'strawberry',
    title: 'PUMPKIN PIE',
    thumb: IMG.pumpkinPie,
    correct: ['pumpkin', 'evapMilk', 'sugar', 'eggs', 'cinnamon', 'ginger', 'nutmeg', 'salt', 'pieCrust'],
    pool: ['pumpkin', 'evapMilk', 'sugar', 'eggs', 'cinnamon', 'ginger', 'nutmeg', 'salt', 'pieCrust', 'avocado', 'water'],
    next: 'chocolate',
    achievement: { id: 'ingredient_master', title: 'Ingredient Master', desc: 'Finish a round with 100% accuracy' },
  },
  chocolate: {
    id: 'chocolate',
    title: 'BUKO PIE',
    thumb: IMG.bukoPie,
    correct: ['coconut', 'cocoMilk', 'condense', 'sugar', 'cornstarch', 'butter', 'eggs', 'pieCrust'],
    pool: ['coconut', 'cocoMilk', 'condense', 'sugar', 'cornstarch', 'butter', 'eggs', 'pieCrust', 'cinnamon', 'avocado', 'blueberry'],
    next: 'blueberry',
    achievement: { id: 'flavor_expert', title: 'Flavor Expert', desc: 'Perfect score on Buko Pie' },
  },
  blueberry: {
    id: 'blueberry',
    title: 'APPLE PIE',
    thumb: IMG.applePie,
    correct: ['pieCrust', 'cherryApple', 'sugar', 'cinnamon', 'nutmeg', 'lemon', 'cornstarch', 'butter', 'eggwash'],
    pool: ['pieCrust', 'cherryApple', 'sugar', 'cinnamon', 'nutmeg', 'lemon', 'cornstarch', 'butter', 'eggwash', 'avocado', 'water'],
    next: null,
    achievement: { id: 'master_baker', title: 'Master Baker', desc: 'Perfect score on the hardest level' },
  },
};

// ── Level Select ──────────────────────────────────────────────────────────────
function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels, path }) {
  const levels = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;
  return (
    <ScrollView contentContainerStyle={styles.levelContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Pick the Right Ingredient</Text>
      <Text style={styles.levelsLabel}>LEVELS</Text>
      {levels.map((l) => {
        const isUnlocked = l.id === 'strawberry' || unlockedLevels.includes(l.id);
        return (
          <TouchableOpacity
            key={l.id}
            style={[styles.levelRow, !isUnlocked && styles.levelRowLocked]}
            onPress={() =>
              isUnlocked
                ? onSelectLevel(l.id)
                : Alert.alert('Level Locked', 'Perfectly complete the previous level to unlock this one!')
            }
            activeOpacity={isUnlocked ? 0.82 : 1}
          >
            <Image source={l.thumb} style={[styles.levelThumb, !isUnlocked && { opacity: 0.4 }]} resizeMode="cover" />
            <View style={styles.levelInfo}>
              <Text style={[styles.levelName, !isUnlocked && { color: colors.textMuted }]}>{l.label}</Text>
              <Text style={[styles.levelDiff, { color: isUnlocked ? l.diffColor : colors.textMuted }]}>
                {l.difficulty}
              </Text>
              <Text style={styles.levelPts}>⭐ 100 pts/correct ingredient</Text>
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
        <View>
          <Text style={styles.timeAttackText}>TIME ATTACK</Text>
          <Text style={styles.timeAttackSub}>150 pts/correct · {TIMER_DURATION}s limit</Text>
        </View>
      </TouchableOpacity>
      <Text style={styles.penaltyNote}>⚠️ Try Again deducts 50% of points earned</Text>
    </ScrollView>
  );
}

// ── Game Result ───────────────────────────────────────────────────────────────
function GameResult({ score, total, isPerfect, levelData, pointsEarned, timedOut, onNext, onRetry, onHome, path }) {
  const levels = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;
  return (
    <View style={styles.resultContainer}>
      <View style={styles.resultCard}>
        <Ionicons
          name={isPerfect ? 'trophy' : timedOut ? 'time' : 'star-half'}
          size={64}
          color={isPerfect ? '#F59E0B' : timedOut ? colors.error : colors.brand}
          style={{ marginBottom: 16 }}
        />
        <Text style={styles.resultTitle}>
          {isPerfect ? 'PERFECT!' : timedOut ? "TIME'S UP!" : 'Good Effort!'}
        </Text>
        <Text style={styles.resultScore}>Score: {score} / {total}</Text>

        <View style={styles.pointsBox}>
          <Image source={IMG.coin} style={styles.pointsCoin} />
          <Text style={styles.pointsLabel}>Points Earned:</Text>
          <Text style={styles.pointsValue}>{pointsEarned}</Text>
        </View>

        <Text style={styles.resultSub}>
          {timedOut
            ? "Time ran out! Try again to earn points."
            : isPerfect
            ? 'You unlocked the next level and earned an achievement!'
            : 'Get every ingredient right to unlock the next level.'}
        </Text>

        <View style={styles.resultActions}>
          {isPerfect ? (
            <>
              {levels.findIndex((l) => l.id === levelData.id) < levels.length - 1 && (
                <TouchableOpacity style={[styles.actionBtn, styles.btnNext]} onPress={() => onNext('next')}>
                  <Text style={styles.actionBtnText}>Next Level</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Go Back Home</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity style={[styles.actionBtn, styles.btnRetry]} onPress={onRetry}>
                <Text style={styles.actionBtnText}>Try Again  (-50% pts)</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Go Back Home</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

// ── GamePlay ──────────────────────────────────────────────────────────────────
function GamePlay({ levelId, onBack, onComplete, isTimeAttack, path }) {
  const data = path === 'pie' ? PIE_LEVEL_DATA[levelId] : CAKE_LEVEL_DATA[levelId];
  const [shuffledPool, setShuffledPool] = useState([]);
  const [selected,  setSelected]  = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [timeLeft,  setTimeLeft]  = useState(isTimeAttack ? TIMER_DURATION : null);
  const gameFinishedRef = useRef(false);

  useEffect(() => {
    // Shuffle the ingredient pool on level load
    const pool = data.pool || INGREDIENTS.map(i => i.key);
    setShuffledPool([...pool].sort(() => Math.random() - 0.5));
  }, [levelId]);

  useEffect(() => {
    if (!isTimeAttack) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!gameFinishedRef.current) {
            gameFinishedRef.current = true;
            onComplete(0, data.correct.length, false, data, true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggle = (key) => {
    if (submitted || gameFinishedRef.current) return;
    setSelected((s) => (s.includes(key) ? s.filter((x) => x !== key) : [...s, key]));
  };

  const checkAnswer = () => {
    if (submitted || gameFinishedRef.current) return;
    gameFinishedRef.current = true;

    const correctCount = data.correct.filter((k) => selected.includes(k)).length;
    const wrongCount   = selected.filter((k) => !data.correct.includes(k)).length;
    const isPerfect    = correctCount === data.correct.length && wrongCount === 0;
    const finalScore   = Math.max(0, correctCount - wrongCount);

    setSubmitted(true);
    onComplete(finalScore, data.correct.length, isPerfect, data, false);
  };

  const getCardStyle = (key) => {
    const sel     = selected.includes(key);
    const correct = data.correct.includes(key);
    if (submitted) {
      if (sel && correct)   return [styles.ingredientCard, styles.cardCorrect];
      if (sel && !correct)  return [styles.ingredientCard, styles.cardWrong];
      if (!sel && correct)  return [styles.ingredientCard, styles.cardMissed];
      return styles.ingredientCard;
    }
    return sel ? [styles.ingredientCard, styles.cardSelected] : styles.ingredientCard;
  };

  const getLabelStyle = (key) => {
    const sel     = selected.includes(key);
    const correct = data.correct.includes(key);
    if (submitted) {
      if (sel && correct)  return styles.labelWhite;
      if (sel && !correct) return styles.labelWhite;
      return styles.ingredientLabel;
    }
    return sel ? styles.labelWhite : styles.ingredientLabel;
  };

  const timerColor = isTimeAttack && timeLeft <= 10 ? colors.error : colors.brandDark;

  return (
    <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
      {/* Timer bar */}
      {isTimeAttack && (
        <View style={styles.timerBar}>
          <Ionicons name="timer" size={16} color={timerColor} />
          <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                {
                  width: `${(timeLeft / TIMER_DURATION) * 100}%`,
                  backgroundColor: timerColor,
                },
              ]}
            />
          </View>
        </View>
      )}

      <Text style={styles.gameTitle}>Pick the Right Ingredient</Text>

      {/* Recipe card */}
      <View style={styles.recipeCard}>
        <Image source={data.thumb} style={styles.recipeImage} resizeMode="cover" />
        <View style={styles.recipeLabelBox}>
          <Text style={styles.recipeTitle}>{data.title}</Text>
        </View>
      </View>

      <Text style={styles.instruction}>
        Tap all the correct ingredients for this pastry:
      </Text>

      {/* Ingredient grid — 3 columns */}
      <View style={styles.ingredientGrid}>
        {shuffledPool.map((key) => {
          const item = INGREDIENTS.find(i => i.key === key);
          if (!item) return null;
          return (
            <TouchableOpacity
              key={item.key}
              style={getCardStyle(item.key)}
              onPress={() => toggle(item.key)}
              activeOpacity={0.8}
            >
              <Image source={item.img} style={styles.ingredientImg} resizeMode="contain" />
              <Text style={getLabelStyle(item.key)}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Info bar */}
      <View style={styles.infoBar}>
        <Text style={styles.infoBarText}>
          {isTimeAttack
            ? '✅ Correct = 150 pts each   |   ❌ Wrong = 0 pts'
            : '✅ Correct = 100 pts each   |   ❌ Wrong = 0 pts'}
        </Text>
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[styles.submitBtn, submitted && { backgroundColor: '#8A8A8A' }]}
        onPress={checkAnswer}
        disabled={submitted}
      >
        <Text style={styles.submitText}>Submit Answer</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── Bottom Nav ────────────────────────────────────────────────────────────────
function BottomNav({ router, activeTab }) {
  const { profileImage } = useAuth();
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
        {profileImage ? (
          <View style={styles.navAvatarWrap}>
            <Image source={{ uri: profileImage }} style={styles.navAvatarImg} />
          </View>
        ) : (
          <Ionicons name="person-circle" size={32} color={colors.brandDark} />
        )}
      </TouchableOpacity>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function PickRightIngredientScreen() {
  const router = useRouter();
  const { path, timeAttack: timeAttackParam } = useLocalSearchParams();
  const { user, coins, addCoins, gameProgress, unlockLevel } = useAuth();

  const [selectedLevel,   setSelectedLevel]   = useState(null);
  const [result,          setSelectedResult]  = useState(null);
  const [achievementPopup,setAchievementPopup]= useState(null);
  const [coinAnimKey,     setCoinAnimKey]     = useState(0);
  const [showCoinAnim,    setShowCoinAnim]    = useState(false);
  const [isTimeAttack,    setIsTimeAttack]    = useState(timeAttackParam === 'true');
  const [retryCount,      setRetryCount]      = useState(0);

  const gameId   = `${GAME_BASE_ID}_${path || 'cake'}`;
  const unlocked = gameProgress[gameId] || [];
  const levels   = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;

  const handleComplete = (score, total, isPerfect, levelData, timedOut = false) => {
    const basePoints  = isTimeAttack
      ? (timedOut ? 0 : score * 150)
      : score * 100;
    const pointsEarned = Math.floor(basePoints * (retryCount > 0 ? 0.5 : 1));
    addCoins(pointsEarned);

    if (isPerfect) {
      const currentIdx = levels.findIndex((l) => l.id === levelData.id);
      if (currentIdx !== -1 && currentIdx < levels.length - 1) {
        unlockLevel(gameId, levels[currentIdx + 1].id);
      } else if (levelData.id === 'blueberry') {
        // Unlock next GAME activity: Sequential Baking for this specific path
        const pathSuffix = path === 'pie' ? '_pie' : '_cake';
        unlockLevel('games_list', `pick_right_ingredient${pathSuffix}`);
      }
      const ach = levelData.achievement;
      if (ach) {
        const uid = getUserId(user);
        const key = achKey(uid);
        AsyncStorage.getItem(key)
          .then((stored) => {
            const existing = stored ? JSON.parse(stored) : [];
            const idx = existing.findIndex((a) => a.id === ach.id);
            if (idx >= 0) {
              existing[idx].count = (existing[idx].count || 1) + 1;
              existing[idx].date  = new Date().toISOString();
            } else {
              existing.push({ ...ach, count: 1, date: new Date().toISOString() });
            }
            return AsyncStorage.setItem(key, JSON.stringify(existing));
          })
          .catch(() => {});
        achievementsApi.unlock(ach.id || `achievement_pick_right_ingredient_${levelData.id}`, user?.user_id).catch(() => {});
        setAchievementPopup(ach);
      }
    }

    setSelectedResult({ score, total, isPerfect, levelData, pointsEarned, timedOut });
    setShowCoinAnim(pointsEarned > 0);
    if (pointsEarned > 0) setCoinAnimKey((k) => k + 1);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Achievement modal */}
      <Modal visible={!!achievementPopup} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.achievementCard}>
            <Image source={getAchievementIcon(achievementPopup?.id)} style={{ width: 80, height: 80, marginBottom: 12 }} resizeMode="contain" />
            <Text style={styles.achPopupTitle}>Achievement Unlocked!</Text>
            <Text style={styles.achPopupName}>{achievementPopup?.title}</Text>
            <Text style={styles.achPopupDesc}>{achievementPopup?.desc}</Text>
            <TouchableOpacity style={styles.achPopupBtn} onPress={() => setAchievementPopup(null)}>
              <Text style={styles.achPopupBtnText}>Awesome!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() =>
            result
              ? setSelectedResult(null)
              : selectedLevel
              ? setSelectedLevel(null)
              : router.back()
          }
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <BrandTitle />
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
            path={path}
            onNext={() => {
              const currentIdx = levels.findIndex((l) => l.id === result.levelData.id);
              setSelectedResult(null);
              setSelectedLevel(levels[currentIdx + 1].id);
              setRetryCount(0);
            }}
            onRetry={() => {
              setRetryCount((r) => r + 1);
              setSelectedResult(null);
            }}
            onHome={() => router.replace('/dashboard')}
          />
        ) : selectedLevel ? (
          <GamePlay
            levelId={selectedLevel}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
            isTimeAttack={isTimeAttack}
            path={path}
          />
        ) : (
          <LevelSelect
            onSelectLevel={(id) => { setSelectedLevel(id); setRetryCount(0); }}
            onTimeAttack={() => { setIsTimeAttack(true); setSelectedLevel('strawberry'); setRetryCount(0); }}
            unlockedLevels={unlocked}
            path={path}
          />
        )}
      </View>

      {(!selectedLevel && !result) && <BottomNav router={router} activeTab="games" />}

      {showCoinAnim && (
        <CoinAnimation key={coinAnimKey} onFinish={() => setShowCoinAnim(false)} />
      )}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerBtn: { width: 36, alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coinBadge: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brandLight,
    borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4, gap: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  coinImg: { width: 18, height: 18 },
  coinText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },

  // Level Select
  levelContainer: { padding: spacing.md, paddingBottom: 32 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: colors.brandDark, marginBottom: 6, textAlign: 'center' },
  levelsLabel:  { fontSize: 12, fontWeight: '800', color: colors.textMuted, letterSpacing: 1.5, marginBottom: 12, textAlign: 'center' },
  levelRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    marginBottom: 10, overflow: 'hidden', paddingRight: 12,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  levelRowLocked: { backgroundColor: '#F5F5F5' },
  levelThumb: { width: 80, height: 80, backgroundColor: '#F5EDE0' },
  levelInfo: { flex: 1, paddingHorizontal: 14, gap: 2 },
  levelName: { fontSize: 14, fontWeight: '800', color: colors.text, letterSpacing: 0.3 },
  levelDiff: { fontSize: 13, fontWeight: '600', fontStyle: 'italic' },
  levelPts:  { fontSize: 11, color: colors.brand, fontWeight: '600', marginTop: 2 },
  lockIconBox: { width: 32, alignItems: 'center' },
  timeAttackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: radius.full, borderWidth: 2, borderColor: colors.brandDark,
    paddingVertical: 16, marginTop: 12, backgroundColor: 'transparent',
  },
  timeAttackText: { fontSize: 16, fontWeight: '800', color: colors.brandDark, letterSpacing: 1 },
  timeAttackSub:  { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 2 },
  penaltyNote: {
    fontSize: 12, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', marginTop: 12,
  },

  // Gameplay
  gameContent: { padding: spacing.md, paddingBottom: 40 },
  timerBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: radius.lg,
    borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 16,
  },
  timerText:  { fontSize: 15, fontWeight: '800', minWidth: 32 },
  timerTrack: { flex: 1, height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  timerFill:  { height: '100%', borderRadius: 4 },

  gameTitle: {
    fontSize: 20, fontWeight: '800', color: colors.brandDark,
    textAlign: 'center', marginBottom: 16,
  },
  recipeCard: {
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    height: 190, marginBottom: 14, overflow: 'hidden', backgroundColor: colors.white,
  },
  recipeImage: { width: '100%', height: '100%' },
  recipeLabelBox: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(61,43,26,0.75)', paddingVertical: 10, paddingHorizontal: 14,
  },
  recipeTitle: { fontSize: 14, fontWeight: '800', color: '#fff', textAlign: 'center', letterSpacing: 0.5 },

  instruction: {
    fontSize: 13, color: colors.textMuted, fontStyle: 'italic',
    textAlign: 'center', marginBottom: 14,
  },

  // 3-column grid
  ingredientGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14,
    justifyContent: 'flex-start',
  },
  ingredientCard: {
    width: '31%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 4,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 4,
  },
  cardSelected: { backgroundColor: colors.brandDark, borderColor: colors.brandDark },
  cardCorrect:  { backgroundColor: colors.success,   borderColor: colors.success },
  cardWrong:    { backgroundColor: colors.error,     borderColor: colors.error },
  cardMissed:   { backgroundColor: '#F59E0B',        borderColor: '#F59E0B' },
  ingredientImg: { width: 50, height: 50 },
  ingredientLabel: {
    fontSize: 11, fontWeight: '700', color: colors.text, textAlign: 'center',
  },
  labelWhite:   { fontSize: 11, fontWeight: '700', color: '#fff', textAlign: 'center' },

  infoBarPill: {
    backgroundColor: '#FEF9C3',
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBarText: { 
    fontSize: 14, 
    fontWeight: '800', 
    color: '#92400E', 
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  submitBtn: {
    backgroundColor: colors.brandDark, borderRadius: radius.full,
    paddingVertical: 16, alignItems: 'center',
  },
  submitText: { color: colors.white, fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },

  // Result
  resultContainer: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  resultCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: colors.border,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
  },
  resultTitle: { fontSize: 26, fontWeight: '900', color: colors.brandDark, marginBottom: 8 },
  resultScore: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 12 },
  pointsBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.brandLight, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border,
    paddingHorizontal: 16, paddingVertical: 10, marginBottom: 14,
  },
  pointsCoin:  { width: 22, height: 22 },
  pointsLabel: { fontSize: 14, fontWeight: '600', color: colors.brandDark },
  pointsValue: { fontSize: 18, fontWeight: '900', color: colors.brandDark },
  resultSub: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  resultActions: { width: '100%', gap: 12 },
  actionBtn: { borderRadius: radius.full, paddingVertical: 14, alignItems: 'center' },
  btnNext:  { backgroundColor: colors.success },
  btnRetry: { backgroundColor: colors.brand },
  btnHome:  { backgroundColor: colors.brandDark },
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
  achPopupName:  { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc:  { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn:   { backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32 },
  achPopupBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },

  // Bottom Nav
  bottomNav: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg,
  },
  navItem: { width: 56, height: 56, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  navActive: { backgroundColor: colors.brandLight },
  navGameImg: { width: 44, height: 44 },
  navAvatarWrap: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.brand },
  navAvatarImg: { width: '100%', height: '100%' },
});
