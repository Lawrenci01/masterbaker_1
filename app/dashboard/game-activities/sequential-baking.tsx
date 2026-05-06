// @ts-nocheck
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Modal,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CoinAnimation from '../../../components/src/CoinAnimation';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BrandTitle } from '../../../components/src/ui';
import { useAuth } from '../../../components/src/context/AuthContext';
import { useFocusEffect } from 'expo-router';
import { achievementsApi } from '../../../components/src/api/progress';
import { submitOrQueueGame, queueAchievementUnlock } from '../../../components/src/utils/offlineQueue';
import { getAchievementIcon } from '../../../components/src/achievements';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const progressKey = (uid) => `gameProgress_${uid}`;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const GAME_BASE_ID = 'sequential_baking';
const TIMER_DURATION = 60; // seconds for time attack mode

const IMG = {
  coin:     require('../../../assets/images/coin.png'),
  gameCtrl: require('../../../assets/images/game-controller.png'),
  // Pastry Models for thumbnails
  vanilla:      require('../../../assets/images/pastrymodels/vanillastrawberry_cake.png'),
  choc:         require('../../../assets/images/pastrymodels/chocolate_cake.png'),
  blue:         require('../../../assets/images/pastrymodels/blueberry_cake.png'),
  pumpkin:      require('../../../assets/images/pastrymodels/pumpkin_pie.png'),
  apple:        require('../../../assets/images/pastrymodels/apple_pie.png'),
  buko:         require('../../../assets/images/pastrymodels/buko_pie.png'),
  // Pie step images (shared across all pie levels)
  step1: require('../../../assets/images/sequential-baking/step1-roll.png'),
  step2: require('../../../assets/images/sequential-baking/step2-shape.png'),
  step3: require('../../../assets/images/sequential-baking/step3-filling.png'),
  step4: require('../../../assets/images/sequential-baking/step4-lattice.png'),
  step5: require('../../../assets/images/sequential-baking/step5-bake.png'),
  // Strawberry cake steps
  straw1: require('../../../assets/images/sequential-baking/strawberry/Prepare.png'),
  straw2: require('../../../assets/images/sequential-baking/strawberry/Mix.png'),
  straw3: require('../../../assets/images/sequential-baking/strawberry/Pour.png'),
  straw4: require('../../../assets/images/sequential-baking/strawberry/Bake.png'),
  straw5: require('../../../assets/images/sequential-baking/strawberry/Decorate.png'),
  // Chocolate cake steps
  choc1: require('../../../assets/images/sequential-baking/chocolate/measure.png'),
  choc2: require('../../../assets/images/sequential-baking/chocolate/cream.png'),
  choc3: require('../../../assets/images/sequential-baking/chocolate/add.png'),
  choc4: require('../../../assets/images/sequential-baking/chocolate/mix.png'),
  choc5: require('../../../assets/images/sequential-baking/chocolate/combine.png'),
  choc6: require('../../../assets/images/sequential-baking/chocolate/pour.png'),
  choc7: require('../../../assets/images/sequential-baking/chocolate/bake.png'),
  choc8: require('../../../assets/images/sequential-baking/chocolate/decorate.png'),
  // Blueberry cake steps
  blue1:  require('../../../assets/images/sequential-baking/blueberry/preheat.png'),
  blue2:  require('../../../assets/images/sequential-baking/blueberry/prepare.png'),
  blue3:  require('../../../assets/images/sequential-baking/blueberry/sift.png'),
  blue4:  require('../../../assets/images/sequential-baking/blueberry/cream.png'),
  blue5:  require('../../../assets/images/sequential-baking/blueberry/add_egg.png'),
  blue6:  require('../../../assets/images/sequential-baking/blueberry/mix.png'),
  blue7:  require('../../../assets/images/sequential-baking/blueberry/add_milk.png'),
  blue8:  require('../../../assets/images/sequential-baking/blueberry/combine.png'),
  blue9:  require('../../../assets/images/sequential-baking/blueberry/pour.png'),
  blue10: require('../../../assets/images/sequential-baking/blueberry/bake.png'),
  blue11: require('../../../assets/images/sequential-baking/blueberry/cool.png'),
  blue12: require('../../../assets/images/sequential-baking/blueberry/frost.png'),
};

const LEVEL_ACHIEVEMENTS = {
  strawberry: { id: 'order_expert',    title: 'Order Expert',    desc: 'Complete sequential baking without any mistakes' },
  chocolate:  { id: 'sequence_master', title: 'Sequence Master', desc: 'Perfect baking sequence on Chocolate level' },
  blueberry:  { id: 'baking_pro',      title: 'Baking Pro',      desc: 'Master the hardest baking sequence' },
};

const CAKE_LEVELS = [
  { id: 'strawberry', label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.vanilla },
  { id: 'chocolate',  label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.choc },
  { id: 'blueberry',  label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.blue },
];

const PIE_LEVELS = [
  { id: 'strawberry', label: 'PUMPKIN PIE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.pumpkin },
  { id: 'chocolate',  label: 'APPLE PIE',   difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.apple },
  { id: 'blueberry',  label: 'BUKO PIE',    difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.buko },
];

const STRAWBERRY_STEPS = [
  { order: 1, label: 'Prepare ingredients',  img: IMG.straw1 },
  { order: 2, label: 'Mix ingredients',      img: IMG.straw2 },
  { order: 3, label: 'Pour into pan',        img: IMG.straw3 },
  { order: 4, label: 'Bake the cake',        img: IMG.straw4 },
  { order: 5, label: 'Decorate',             img: IMG.straw5 },
];

const CHOCOLATE_STEPS = [
  { order: 1, label: 'Measure ingredients',    img: IMG.choc1 },
  { order: 2, label: 'Cream butter and sugar', img: IMG.choc2 },
  { order: 3, label: 'Add eggs',               img: IMG.choc3 },
  { order: 4, label: 'Mix dry ingredients',    img: IMG.choc4 },
  { order: 5, label: 'Combine wet and dry',    img: IMG.choc5 },
  { order: 6, label: 'Pour into pan',          img: IMG.choc6 },
  { order: 7, label: 'Bake',                   img: IMG.choc7 },
  { order: 8, label: 'Decorate',               img: IMG.choc8 },
];

const BLUEBERRY_STEPS = [
  { order: 1,  label: 'Preheat oven',             img: IMG.blue1 },
  { order: 2,  label: 'Measure ingredients',      img: IMG.blue2 },
  { order: 3,  label: 'Sift dry ingredients',     img: IMG.blue3 },
  { order: 4,  label: 'Cream butter and sugar',   img: IMG.blue4 },
  { order: 5,  label: 'Add eggs one at a time',   img: IMG.blue5 },
  { order: 6,  label: 'Mix dry ingredients',      img: IMG.blue6 },
  { order: 7,  label: 'Add milk gradually',       img: IMG.blue7 },
  { order: 8,  label: 'Combine mixtures',         img: IMG.blue8 },
  { order: 9,  label: 'Pour and level batter',    img: IMG.blue9 },
  { order: 10, label: 'Bake',                     img: IMG.blue10 },
  { order: 11, label: 'Cool the cake',            img: IMG.blue11 },
  { order: 12, label: 'Frost and decorate',       img: IMG.blue12 },
];

const PIE_STEPS_PUMPKIN = [
  { order: 1, label: 'Prepare and roll the crust',     img: IMG.step1 },
  { order: 2, label: 'Shape the pie crust in the pan', img: IMG.step2 },
  { order: 3, label: 'Add the pumpkin filling',        img: IMG.step3 },
  { order: 4, label: 'Smooth the top surface',         img: IMG.step4 },
  { order: 5, label: 'Bake the pie in the oven',       img: IMG.step5 },
];

const PIE_STEPS_BUKO = [
  { order: 1, label: 'Prepare and roll the crust',     img: IMG.step1 },
  { order: 2, label: 'Shape the pie crust in the pan', img: IMG.step2 },
  { order: 3, label: 'Add the buko filling',           img: IMG.step3 },
  { order: 4, label: 'Top with another crust layer',   img: IMG.step4 },
  { order: 5, label: 'Bake the pie in the oven',       img: IMG.step5 },
];

const PIE_STEPS_APPLE = [
  { order: 1, label: 'Prepare and roll the crust',     img: IMG.step1 },
  { order: 2, label: 'Shape the pie crust in the pan', img: IMG.step2 },
  { order: 3, label: 'Add the apple filling',          img: IMG.step3 },
  { order: 4, label: 'Design the lattice top',         img: IMG.step4 },
  { order: 5, label: 'Bake the pie in the oven',       img: IMG.step5 },
];

const CAKE_LEVEL_STEPS = {
  strawberry: STRAWBERRY_STEPS,
  chocolate:  CHOCOLATE_STEPS,
  blueberry:  BLUEBERRY_STEPS,
};

const PIE_LEVEL_STEPS = {
  strawberry: PIE_STEPS_PUMPKIN,
  chocolate:  PIE_STEPS_BUKO,
  blueberry:  PIE_STEPS_APPLE,
};

// ── Level Select ──────────────────────────────────────────────────────────────
function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels, levels }) {
  return (
    <ScrollView contentContainerStyle={styles.levelContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Sequential Baking</Text>
      <Text style={styles.levelsLabel}>LEVELS</Text>
      {levels.map((l, idx) => {
        const isUnlocked = idx === 0 || unlockedLevels.includes(l.id);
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
              <Text style={styles.levelPts}>⭐ 100 pts/correct step</Text>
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
          <Text style={styles.timeAttackSub}>150 pts/step · {TIMER_DURATION}s limit</Text>
        </View>
      </TouchableOpacity>
      <Text style={styles.penaltyNote}>⚠️ Try Again deducts 50% of points earned</Text>
    </ScrollView>
  );
}

// ── Game Result ───────────────────────────────────────────────────────────────
function GameResult({ score, total, isPerfect, levelData, pointsEarned, timedOut, onNext, onRetry, onHome, levels }) {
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
            : 'Complete the sequence without mistakes to unlock the next level.'}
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
  const steps = path === 'pie'
    ? (PIE_LEVEL_STEPS[levelId] || PIE_STEPS_PUMPKIN)
    : (CAKE_LEVEL_STEPS[levelId] || STRAWBERRY_STEPS);

  const [displayOrder, setDisplayOrder] = useState(() => [...steps].sort(() => Math.random() - 0.5));
  const [tapped,   setTapped]   = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [done,     setDone]     = useState(false);
  const [timeLeft, setTimeLeft] = useState(isTimeAttack ? TIMER_DURATION : null);
  const gameFinishedRef = useRef(false);

  const nextExpected = tapped.length + 1;

  useEffect(() => {
    if (!isTimeAttack) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!gameFinishedRef.current) {
            gameFinishedRef.current = true;
            onComplete(0, steps.length, false, { id: levelId }, true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleTap = (step) => {
    if (done || gameFinishedRef.current || tapped.find((s) => s.order === step.order)) return;
    if (step.order === nextExpected) {
      const newTapped = [...tapped, step];
      setTapped(newTapped);
      if (newTapped.length === steps.length) {
        if (gameFinishedRef.current) return;
        gameFinishedRef.current = true;
        setDone(true);
        const isPerfect  = mistakes === 0;
        const finalScore = Math.max(0, steps.length - mistakes);
        onComplete(finalScore, steps.length, isPerfect, { id: levelId }, false);
      }
    } else {
      setMistakes((m) => m + 1);
      Alert.alert('Wrong Step!', 'That is not the correct next step in the baking process!');
    }
  };

  const isTapped     = (step) => tapped.find((s) => s.order === step.order);
  const timerColor   = isTimeAttack && timeLeft <= 10 ? colors.error : colors.brandDark;

  return (
    <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
      {isTimeAttack && (
        <View style={styles.timerBar}>
          <Ionicons name="timer" size={16} color={timerColor} />
          <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft}s</Text>
          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                { width: `${(timeLeft / TIMER_DURATION) * 100}%`, backgroundColor: timerColor },
              ]}
            />
          </View>
        </View>
      )}

      <Text style={styles.gameTitle}>Sequential Baking</Text>
      <Text style={styles.gameSubtitle}>
        Tap the steps in the correct baking order (1 → {steps.length})
      </Text>

      <View style={styles.progressRow}>
        <View style={styles.progressBadge}>
          <Text style={styles.progressText}>Step {tapped.length} / {steps.length}</Text>
        </View>
        {mistakes > 0 && (
          <View style={styles.mistakeBadge}>
            <Ionicons name="close-circle" size={14} color={colors.error} />
            <Text style={styles.mistakeText}>{mistakes} mistake{mistakes !== 1 ? 's' : ''}</Text>
          </View>
        )}
      </View>

      <View style={styles.stepsContainer}>
        {displayOrder.map((step) => {
          const tappedStep = isTapped(step);
          return (
            <TouchableOpacity
              key={step.order}
              style={[styles.stepCard, tappedStep && styles.stepCardDone]}
              onPress={() => handleTap(step)}
              activeOpacity={0.8}
              disabled={!!tappedStep || done || gameFinishedRef.current}
            >
              {tappedStep && (
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>{step.order}</Text>
                </View>
              )}
              <View style={styles.stepImageBox}>
                <Image source={step.img} style={styles.stepImg} resizeMode="cover" />
              </View>
              <Text style={[styles.stepLabel, tappedStep && styles.stepLabelDone]}>
                {step.label}
              </Text>
              {tappedStep && (
                <Ionicons name="checkmark-circle" size={22} color={colors.success} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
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
        onPress={() => activeTab !== 'games' && router.replace('/dashboard/game-activities')}
      >
        <Image source={IMG.gameCtrl} style={styles.navGameImg} resizeMode="contain" />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'leaderboard' && styles.navActive]}
        onPress={() => activeTab !== 'leaderboard' && router.replace('/dashboard/leaderboard')}
      >
        <MaterialCommunityIcons name="podium" size={28} color={colors.brandDark} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.navItem, activeTab === 'profile' && styles.navActive]}
        onPress={() => activeTab !== 'profile' && router.replace('/dashboard/profile')}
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
export default function SequentialBakingScreen() {
  const router = useRouter();
  const { path, timeAttack: timeAttackParam } = useLocalSearchParams();
  const { user, loading: authLoading, coins, addCoins, gameProgress, unlockLevel, setGameProgress } = useAuth();

  const [selectedLevel,    setSelectedLevel]    = useState(null);
  const [result,           setSelectedResult]   = useState(null);
  const [achievementPopup, setAchievementPopup] = useState(null);
  const [coinAnimKey,      setCoinAnimKey]      = useState(0);
  const [showCoinAnim,     setShowCoinAnim]     = useState(false);
  const [isTimeAttack,     setIsTimeAttack]     = useState(timeAttackParam === 'true');
  const [retryCount,       setRetryCount]       = useState(0);

  const gameId   = `${GAME_BASE_ID}_${path || 'cake'}`;
  const [unlocked, setUnlocked] = useState(gameProgress[gameId] || []);

  useFocusEffect(
    useCallback(() => {
      const uid = getUserId(user);
      if (uid) {
        AsyncStorage.getItem(progressKey(uid)).then((stored) => {
          if (stored) {
            const parsed = JSON.parse(stored);
            const list = parsed[gameId] || [];
            setUnlocked(list);
            if (JSON.stringify(parsed) !== JSON.stringify(gameProgress)) {
              setGameProgress(parsed);
            }
          }
        });
      }
    }, [user, gameProgress, gameId])
  );

  useEffect(() => {
    setUnlocked(gameProgress[gameId] || []);
  }, [gameProgress, gameId]);

  const levels   = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;

  const confirmExit = (onConfirm) => {
    const isActive = selectedLevel !== null && result === null;
    if (isActive) {
      Alert.alert(
        'Exit Game?',
        'Your current progress will be lost.',
        [
          { text: 'Keep Playing', style: 'cancel' },
          { text: 'Exit', style: 'destructive', onPress: onConfirm },
        ]
      );
    } else {
      onConfirm();
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (result) { router.replace('/dashboard/game-activities'); return true; }
      if (selectedLevel) {
        Alert.alert(
          'Exit Game?',
          'Your current progress will be lost.',
          [
            { text: 'Keep Playing', style: 'cancel' },
            { text: 'Exit', style: 'destructive', onPress: () => setSelectedLevel(null) },
          ]
        );
        return true;
      }
      if (router.canGoBack()) { router.back(); } else { router.replace('/dashboard/game-activities'); }
      return true;
    });
    return () => sub.remove();
  }, [result, selectedLevel, router]);

  if (authLoading) return null;

  const handleComplete = (score, total, isPerfect, levelData, timedOut = false) => {
    const basePoints   = isTimeAttack ? (timedOut ? 0 : score * 150) : score * 100;
    const pointsEarned = Math.floor(basePoints * (retryCount > 0 ? 0.5 : 1));
    addCoins(pointsEarned);

    if (isPerfect) {
      const currentIdx = levels.findIndex((l) => l.id === levelData.id);
      if (currentIdx !== -1 && currentIdx < levels.length - 1) {
        unlockLevel(gameId, levels[currentIdx + 1].id);
      } else if (currentIdx === levels.length - 1) {
        const pathSuffix = path === 'pie' ? '_pie' : '_cake';
        unlockLevel('games_list', `sequential_baking${pathSuffix}`);
      }

      const ach = LEVEL_ACHIEVEMENTS[levelData.id];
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
        achievementsApi.unlock(ach.id, uid, ach?.title, ach?.desc).catch((err) => {
          const isNetwork =
            err instanceof TypeError ||
            err?.message === 'Network request failed' ||
            err?.message === 'Failed to fetch';
          if (isNetwork) {
            queueAchievementUnlock(uid, ach.id, ach?.title, ach?.desc);
          }
        });
        setAchievementPopup(ach);
      }
    }

    submitOrQueueGame(getUserId(user), {
      game_type:      'sequential_baking',
      path:           path || 'cake',
      level:          levelData.id,
      score,
      total,
      is_perfect:     isPerfect,
      points_earned:  pointsEarned,
      is_time_attack: isTimeAttack,
    });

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
            result ? router.replace('/dashboard/game-activities') : selectedLevel ? confirmExit(() => setSelectedLevel(null)) : (router.canGoBack() ? router.back() : router.replace('/dashboard/game-activities'))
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
            levels={levels}
            onNext={() => {
              const currentIdx = levels.findIndex((l) => l.id === result.levelData.id);
              setSelectedResult(null);
              setSelectedLevel(levels[currentIdx + 1].id);
              setRetryCount(0);
            }}
            onRetry={() => { setRetryCount((r) => r + 1); setSelectedResult(null); }}
            onHome={() => router.replace('/dashboard')}
          />
        ) : selectedLevel ? (
          <GamePlay
            levelId={selectedLevel}
            path={path}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
            isTimeAttack={isTimeAttack}
          />
        ) : (
          <LevelSelect
            onSelectLevel={(id) => { setSelectedLevel(id); setRetryCount(0); }}
            onTimeAttack={() => { setIsTimeAttack(true); setSelectedLevel(levels[0]?.id ?? 'strawberry'); setRetryCount(0); }}
            unlockedLevels={unlocked}
            levels={levels}
          />
        )}
      </View>

      {!selectedLevel && !result && <BottomNav router={router} activeTab="games" />}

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
  penaltyNote: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center', marginTop: 12 },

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

  gameTitle:    { fontSize: 20, fontWeight: '800', color: colors.brandDark, textAlign: 'center', marginBottom: 4 },
  gameSubtitle: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginBottom: 14, fontStyle: 'italic' },

  progressRow: { flexDirection: 'row', gap: 8, marginBottom: 14, justifyContent: 'center' },
  progressBadge: {
    backgroundColor: colors.brandLight, borderRadius: radius.full,
    paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: colors.border,
  },
  progressText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },
  mistakeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FEF2F2', borderRadius: radius.full,
    paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: colors.error,
  },
  mistakeText: { fontSize: 13, fontWeight: '700', color: colors.error },

  stepsContainer: { gap: 10, marginBottom: 16 },
  stepCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    padding: 12, gap: 12, position: 'relative',
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  stepCardDone: { borderColor: colors.success, backgroundColor: colors.successLight },
  orderBadge: {
    position: 'absolute', top: -8, left: -8, width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.brand, justifyContent: 'center', alignItems: 'center', zIndex: 1,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4,
  },
  orderBadgeText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  stepImageBox: { width: 76, height: 64, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.brandLight },
  stepImg:      { width: '100%', height: '100%' },
  stepLabel:     { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text, lineHeight: 20 },
  stepLabelDone: { color: colors.success, fontWeight: '700' },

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

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 32 },
  achievementCard: {
    backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.xl,
    alignItems: 'center', borderWidth: 2, borderColor: '#F59E0B', width: '100%',
    shadowColor: '#F59E0B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  achPopupTitle:   { fontSize: 13, fontWeight: '800', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  achPopupName:    { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc:    { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn:     { backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32 },
  achPopupBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },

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
