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
import { useAuth } from '../../../components/src/context/AuthContext';
import { achievementsApi } from '../../../components/src/api/progress';
import { getAchievementIcon } from '../../../components/src/achievements';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const TIMER_DURATION = 60; // seconds for time attack mode
const GAME_BASE_ID   = 'spot_difference';

const LEVEL_ACHIEVEMENTS = {
  cake_vanilla:   { id: 'eagle_eyes',        title: 'Eagle Eyes',        desc: 'Find all differences quickly' },
  cake_chocolate: { id: 'sharp_senses',      title: 'Sharp Senses',      desc: 'Perfect score on Chocolate Cake differences' },
  cake_blueberry: { id: 'difference_finder', title: 'Difference Finder', desc: 'Master the hardest spot-the-difference level' },
  pie_pumpkin:    { id: 'pie_eye',           title: 'Pie Eye',           desc: 'Spot all anomalies in the Pumpkin Pie' },
  pie_buko:       { id: 'buko_spotter',      title: 'Buko Spotter',      desc: 'Perfect score on Buko Pie differences' },
  pie_apple:      { id: 'apple_expert',      title: 'Apple Expert',      desc: 'Master the hardest pie spot-the-difference' },
};

const IMG = {
  coin:              require('../../../assets/images/coin.png'),
  gameCtrl:          require('../../../assets/images/game-controller.png'),
  vanillaOriginal:   require('../../../assets/images/spot-difference/vanilla-original.png'),
  vanillaAnomaly:    require('../../../assets/images/spot-difference/vanilla-anomaly.png'),
  chocolateOriginal: require('../../../assets/images/spot-difference/chocolate-original.png'),
  chocolateAnomaly:  require('../../../assets/images/spot-difference/chocolate-anomaly.png'),
  blueberryOriginal: require('../../../assets/images/spot-difference/blueberry-original.png'),
  blueberryAnomaly:  require('../../../assets/images/spot-difference/blueberry-anomaly.png'),
};

const CAKE_LEVELS = [
  { id: 'cake_vanilla',   label: 'VANILLA STRAWBERRY CAKE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: IMG.vanillaOriginal },
  { id: 'cake_chocolate', label: 'CHOCOLATE CAKE',          difficulty: 'Medium', diffColor: '#F59E0B', thumb: IMG.chocolateOriginal },
  { id: 'cake_blueberry', label: 'BLUEBERRY CAKE',          difficulty: 'Hard',   diffColor: '#E05252', thumb: IMG.blueberryOriginal },
];

const PIE_LEVELS = [
  { id: 'pie_pumpkin', label: 'PUMPKIN PIE', difficulty: 'Easy',   diffColor: '#4CAF82', thumb: require('../../../assets/images/ingredients/game/pie/pumkin.png') },
  { id: 'pie_buko',    label: 'BUKO PIE',    difficulty: 'Medium', diffColor: '#F59E0B', thumb: require('../../../assets/images/ingredients/game/buko diff.png') },
  { id: 'pie_apple',   label: 'APPLE PIE',   difficulty: 'Hard',   diffColor: '#E05252', thumb: require('../../../assets/images/ingredients/game/apple_pie_assemble.png') },
];

const CAKE_DATA = {
  cake_vanilla: {
    id: 'cake_vanilla',
    label: 'VANILLA STRAWBERRY CAKE',
    original: IMG.vanillaOriginal,
    anomaly:  IMG.vanillaAnomaly,
    differences: [
      { id: 1, top: '15%', left: '15%', found: false }, // Pink cream dollop (top left)
      { id: 2, top: '30%', left: '46%', found: false }, // Whole strawberry (center)
      { id: 3, top: '60%', left: '74%', found: false }, // Icing drip (right)
    ],
  },
  cake_chocolate: {
    id: 'cake_chocolate',
    label: 'CHOCOLATE CAKE',
    original: IMG.chocolateOriginal,
    anomaly:  IMG.chocolateAnomaly,
    differences: [
      { id: 1, top: '18%', left: '22%', found: false }, // Pink cream dollop (top left)
      { id: 2, top: '32%', left: '48%', found: false }, // Heart chocolate (center)
      { id: 3, top: '60%', left: '50%', found: false }, // Chocolate drip (middle icing)
    ],
  },
  cake_blueberry: {
    id: 'cake_blueberry',
    label: 'BLUEBERRY CAKE',
    original: IMG.blueberryOriginal,
    anomaly:  IMG.blueberryAnomaly,
    differences: [
      { id: 1, top: '22%', left: '33%', found: false }, // Leaf (top left circle)
      { id: 2, top: '35%', left: '48%', found: false }, // Berry (center circle)
      { id: 3, top: '56%', left: '68%', found: false }, // Heart (right side circle)
      { id: 4, top: '63%', left: '35%', found: false }, // Flower (bottom left circle)
      { id: 5, top: '78%', left: '42%', found: false }, // Pink bead (bottom center circle)
    ],
  },
};

const PIE_DATA = {
  pie_pumpkin: {
    id: 'pie_pumpkin',
    label: 'PUMPKIN PIE',
    original: require('../../../assets/images/ingredients/game/pie/pumkin.png'),
    anomaly:  require('../../../assets/images/ingredients/game/pie/pumkin(1).png'),
    differences: [
      { id: 1, top: '15%', left: '55%', found: false },
      { id: 2, top: '55%', left: '30%', found: false },
      { id: 3, top: '75%', left: '65%', found: false },
    ],
  },
  pie_buko: {
    id: 'pie_buko',
    label: 'BUKO PIE',
    original: require('../../../assets/images/ingredients/game/buko orig.png'),
    anomaly:  require('../../../assets/images/ingredients/game/buko diff.png'),
    differences: [
      { id: 1, top: '20%', left: '50%', found: false },
      { id: 2, top: '50%', left: '25%', found: false },
      { id: 3, top: '70%', left: '60%', found: false },
    ],
  },
  pie_apple: {
    id: 'pie_apple',
    label: 'APPLE PIE',
    original: require('../../../assets/images/ingredients/game/different_pie.png'),
    anomaly:  require('../../../assets/images/ingredients/game/apple_pie_assemble.png'),
    differences: [
      { id: 1, top: '25%', left: '40%', found: false },
      { id: 2, top: '60%', left: '20%', found: false },
      { id: 3, top: '75%', left: '65%', found: false },
    ],
  },
};

// ── Level Select ──────────────────────────────────────────────────────────────
function LevelSelect({ onSelectLevel, onTimeAttack, unlockedLevels, path }) {
  const levels = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;
  return (
    <ScrollView contentContainerStyle={styles.levelContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Spot The Difference</Text>
      <Text style={styles.levelsLabel}>LEVELS</Text>
      {levels.map((l, idx) => {
        // Unlock first level by default, others only if in unlockedLevels array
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
              <Text style={styles.levelPts}>⭐ 50 pts/difference found</Text>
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
          <Text style={styles.timeAttackSub}>100 pts/difference · {TIMER_DURATION}s limit</Text>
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
        <Text style={styles.resultScore}>Found: {score} / {total}</Text>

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
            : 'Find all differences to unlock the next level.'}
        </Text>

        <View style={styles.resultActions}>
          {isPerfect ? (
            levels.findIndex((l) => l.id === levelData.id) < levels.length - 1 ? (
              <TouchableOpacity style={[styles.actionBtn, styles.btnNext]} onPress={() => onNext('next')}>
                <Text style={styles.actionBtnText}>Next Level</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Finish Activity</Text>
              </TouchableOpacity>
            )
          ) : (
            <>
              <TouchableOpacity style={[styles.actionBtn, styles.btnRetry]} onPress={onRetry}>
                <Text style={styles.actionBtnText}>Try Again  (-50% pts)</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.btnHome]} onPress={onHome}>
                <Text style={styles.actionBtnText}>Back Home</Text>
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
  const data = path === 'pie' ? PIE_DATA[levelId] : CAKE_DATA[levelId];
  const [diffs,    setDiffs]    = useState(data.differences.map((d) => ({ ...d })));
  const [timeLeft, setTimeLeft] = useState(isTimeAttack ? TIMER_DURATION : null);
  const gameFinishedRef = useRef(false);

  const foundCount = diffs.filter((d) => d.found).length;
  const allFound   = foundCount === diffs.length;

  useEffect(() => {
    if (!isTimeAttack) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!gameFinishedRef.current) {
            gameFinishedRef.current = true;
            onComplete(0, diffs.length, false, data, true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-complete when all found in time attack
  useEffect(() => {
    if (allFound && isTimeAttack && !gameFinishedRef.current) {
      gameFinishedRef.current = true;
      onComplete(foundCount, diffs.length, true, data, false);
    }
  }, [foundCount]);

  const markFound = (id) => {
    if (gameFinishedRef.current) return;
    setDiffs((prev) => prev.map((d) => (d.id === id ? { ...d, found: true } : d)));
  };

  const handleFinish = () => {
    if (gameFinishedRef.current) return;
    gameFinishedRef.current = true;
    onComplete(foundCount, diffs.length, allFound, data, false);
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

      <Text style={styles.gameTitle}>Spot The Difference</Text>

      {/* Score counter */}
      <View style={styles.scoreRow}>
        {diffs.map((d) => (
          <View
            key={d.id}
            style={[styles.scoreDot, d.found && styles.scoreDotFound]}
          >
            {d.found && <Ionicons name="checkmark" size={14} color="#fff" />}
          </View>
        ))}
        <Text style={styles.scoreLabel}>
          {foundCount} / {diffs.length} found
        </Text>
      </View>

      {/* Original image */}
      <Text style={styles.imageLabel}>Original</Text>
      <View style={styles.imageCard}>
        <Image source={data.original} style={styles.cakeImage} resizeMode="contain" />
      </View>

      {/* Modified image with hotspots */}
      <Text style={styles.imageLabel}>Tap the differences ↓</Text>
      <View style={styles.imageCardModified}>
        <View style={styles.hotspotContainer}>
          <Image source={data.anomaly} style={styles.cakeImage} resizeMode="contain" />
          {diffs.map((d) => (
            <TouchableOpacity
              key={d.id}
              style={[styles.hotspot, { top: d.top, left: d.left }]}
              onPress={() => markFound(d.id)}
            >
              {d.found && (
                <View style={styles.foundIndicator}>
                  <Ionicons name="checkmark" size={20} color={colors.success} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Info bar */}
      <View style={styles.infoBar}>
        <Text style={styles.infoBarText}>
          {isTimeAttack
            ? '✅ Each difference = 100 pts   |   Find all to unlock next level'
            : '✅ Each difference = 50 pts   |   Find all to unlock next level'}
        </Text>
      </View>

      {/* Finish button (normal mode only) */}
      {!isTimeAttack && (
        <TouchableOpacity
          style={[styles.submitBtn, allFound && { backgroundColor: colors.success }]}
          onPress={handleFinish}
        >
          <Text style={styles.submitText}>{allFound ? '🎉 Complete!' : 'Finish Game'}</Text>
        </TouchableOpacity>
      )}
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
export default function SpotDifferenceScreen() {
  const router = useRouter();
  const { path, timeAttack: timeAttackParam } = useLocalSearchParams();
  const { user, coins, addCoins, gameProgress, unlockLevel } = useAuth();

  const [selectedLevel,    setSelectedLevel]    = useState(null);
  const [result,           setSelectedResult]   = useState(null);
  const [achievementPopup, setAchievementPopup] = useState(null);
  const [coinAnimKey,      setCoinAnimKey]      = useState(0);
  const [showCoinAnim,     setShowCoinAnim]     = useState(false);
  const [isTimeAttack,     setIsTimeAttack]     = useState(timeAttackParam === 'true');
  const [retryCount,       setRetryCount]       = useState(0);

  const gameId   = `${GAME_BASE_ID}_${path || 'cake'}`;
  const unlocked = gameProgress[gameId] || [];
  const levels   = path === 'pie' ? PIE_LEVELS : CAKE_LEVELS;

  const handleComplete = (score, total, isPerfect, levelData, timedOut = false) => {
    const basePoints   = isTimeAttack
      ? (timedOut ? 0 : score * 100)
      : score * 50;
    const pointsEarned = Math.floor(basePoints * (retryCount > 0 ? 0.5 : 1));
    addCoins(pointsEarned);

    if (isPerfect) {
      const currentIdx = levels.findIndex((l) => l.id === levelData.id);
      if (currentIdx !== -1 && currentIdx < levels.length - 1) {
        unlockLevel(gameId, levels[currentIdx + 1].id);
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
        achievementsApi.unlock(ach.id || `achievement_spot_difference_${levelData.id}`, user?.user_id).catch(() => {});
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
        <Text style={styles.brand}>MasterBaker</Text>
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
            path={path}
            onBack={() => setSelectedLevel(null)}
            onComplete={handleComplete}
            isTimeAttack={isTimeAttack}
          />
        ) : (
          <LevelSelect
            onSelectLevel={(id) => { setSelectedLevel(id); setRetryCount(0); }}
            onTimeAttack={() => { setIsTimeAttack(true); setSelectedLevel('vanilla'); setRetryCount(0); }}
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
  brand: {
    fontSize: 20, fontWeight: '900', color: colors.brand, letterSpacing: 1,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },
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
    fontSize: 20, fontWeight: '800', color: colors.brandDark, textAlign: 'center', marginBottom: 12,
  },
  scoreRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginBottom: 14,
  },
  scoreDot: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.border, justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: colors.border,
  },
  scoreDotFound: { backgroundColor: colors.success, borderColor: colors.success },
  scoreLabel: { fontSize: 14, fontWeight: '700', color: colors.textMuted, marginLeft: 4 },

  imageLabel: {
    fontSize: 12, color: colors.textMuted, fontStyle: 'italic',
    marginBottom: 6, paddingLeft: 4,
  },
  imageCard: {
    backgroundColor: colors.white, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: colors.border,
    height: 200, justifyContent: 'center', alignItems: 'center',
    marginBottom: 16, overflow: 'hidden',
  },
  imageCardModified: {
    backgroundColor: colors.brandLight, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: colors.brand,
    height: 250, justifyContent: 'center', alignItems: 'center',
    marginBottom: 14, position: 'relative', overflow: 'hidden',
  },
  hotspotContainer: {
    width: '100%', height: '100%', position: 'relative',
  },
  cakeImage: { width: '100%', height: '100%' },
  hotspot: {
    position: 'absolute', width: 50, height: 50, borderRadius: 25,
    backgroundColor: 'transparent', // Invisible touch area
    justifyContent: 'center', alignItems: 'center',
  },
  foundIndicator: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 2, borderColor: colors.success,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 3, elevation: 3,
  },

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
  achPopupTitle:   { fontSize: 13, fontWeight: '800', color: colors.textMuted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  achPopupName:    { fontSize: 22, fontWeight: '900', color: colors.brandDark, textAlign: 'center', marginBottom: 6 },
  achPopupDesc:    { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  achPopupBtn:     { backgroundColor: '#F59E0B', borderRadius: radius.full, paddingVertical: 12, paddingHorizontal: 32 },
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
