// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  Alert,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, spacing, radius } from '../../../components/src/theme';
import { useAuth } from '../../../components/src/context/AuthContext';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const progressKey = (uid) => `gameProgress_${uid}`;

const IMG = {
  coin:           require('../../../assets/images/coin.png'),
  gameCtrl:       require('../../../assets/images/game-controller.png'),
  spotDiff:       require('../../../assets/images/gameicons/spotthediff.png'),
  timeAttack:     require('../../../assets/images/gameicons/timeattack.png'),
  sequentialBake: require('../../../assets/images/gameicons/sequentialbking.png'),
  pickRightIng:   require('../../../assets/images/gameicons/pickrightingredient.png'),
};

const GAME_ID = 'games_list';

const GAMES = [
  {
    id: 'pick-right-ingredient',
    key: 'pick_right_ingredient',
    label: 'Pick the Right Ingredient',
    image: IMG.pickRightIng,
    desc: 'Choose the correct ingredients for each pastry',
    pts: 100,
  },
  {
    id: 'sequential-baking',
    key: 'sequential_baking',
    label: 'Sequential Baking',
    image: IMG.sequentialBake,
    desc: 'Arrange the baking steps in the right order',
    pts: 100,
  },
  {
    id: 'spot-difference',
    key: 'spot_difference',
    label: 'Spot the Difference',
    image: IMG.spotDiff,
    desc: 'Find what changed between two pastry images',
    pts: 50,
  },
];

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

export default function GamesListScreen() {
  const router = useRouter();
  const { courseId, path } = useLocalSearchParams();
  const { user, coins, gameProgress, setGameProgress } = useAuth();
  const [unlocked, setUnlocked] = useState(gameProgress[GAME_ID] || []);

  useFocusEffect(
    useCallback(() => {
      const uid = getUserId(user);
      if (uid) {
        AsyncStorage.getItem(progressKey(uid)).then((stored) => {
          if (stored) {
            const parsed = JSON.parse(stored);
            const list = parsed[GAME_ID] || [];
            setUnlocked(list);
            // Sync context if local is newer
            if (JSON.stringify(parsed) !== JSON.stringify(gameProgress)) {
              setGameProgress(parsed);
            }
          }
        });
      }
    }, [user, gameProgress])
  );

  useEffect(() => {
    setUnlocked(gameProgress[GAME_ID] || []);
  }, [gameProgress]);

  const pathLabel = path === 'pie' ? '🥧 Pie Path' : '🎂 Cake Path';
  const pathSuffix = path === 'pie' ? '_pie' : '_cake';

  const isGameUnlocked = (game, index) => {
    if (index === 0) return true;
    if (index === 1) return unlocked.includes(`pick_right_ingredient${pathSuffix}`);
    // Spot the Difference requires both previous games completed
    return (
      unlocked.includes(`pick_right_ingredient${pathSuffix}`) &&
      unlocked.includes(`sequential_baking${pathSuffix}`)
    );
  };

  const goToGame = (game, isUnlocked, isTimeAttack = false) => {
    if (!isUnlocked) {
      Alert.alert('Locked', 'Perfectly complete the previous game to unlock this one!');
      return;
    }
    const params = new URLSearchParams();
    if (path)         params.set('path',        path);
    if (isTimeAttack) params.set('timeAttack',  'true');
    router.push(`/dashboard/game-activities/${game.id}?${params.toString()}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard/game-activities')}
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

      <View style={styles.titleBlock}>
        <Text style={styles.pageTitle}>GAME ACTIVITIES</Text>
        <Text style={styles.pathSubtitle}>{pathLabel}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {GAMES.map((game, index) => {
          const isUnlocked = isGameUnlocked(game, index);
          return (
            <TouchableOpacity
              key={game.id}
              style={[styles.gameCard, !isUnlocked && styles.gameCardLocked]}
              activeOpacity={isUnlocked ? 0.82 : 1}
              onPress={() => goToGame(game, isUnlocked)}
            >
              <View style={[styles.iconSquare, !isUnlocked && styles.iconSquareLocked]}>
                <Image source={game.image} style={styles.gameIconImg} resizeMode="contain" />
              </View>
              <View style={styles.gameInfo}>
                <Text style={[styles.gameLabel, !isUnlocked && { color: colors.textMuted }]}>
                  {game.label}
                </Text>
                <Text style={styles.gameDesc}>{game.desc}</Text>
                <Text style={styles.gamePts}>⭐ {game.pts} pts/correct</Text>
              </View>
              {!isUnlocked && (
                <Ionicons name="lock-closed" size={18} color={colors.textMuted} style={{ marginRight: 4 }} />
              )}
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={styles.timeAttackBtn}
          onPress={() => goToGame(GAMES[0], true, true)}
        >
          <Image source={IMG.timeAttack} style={{ width: 28, height: 28 }} resizeMode="contain" />
          <View>
            <Text style={styles.timeAttackText}>TIME ATTACK</Text>
            <Text style={styles.timeAttackSub}>+50% bonus pts if completed in time</Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.penaltyNote}>⚠️ Try Again deducts 50% of points earned</Text>
      </ScrollView>

      <BottomNav router={router} activeTab="games" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: 12,
  },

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

  titleBlock: { paddingHorizontal: spacing.md, paddingTop: 16, paddingBottom: 12 },
  pageTitle: {
    fontSize: 28, fontWeight: '900', color: colors.brand, letterSpacing: 2,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },
  pathSubtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4 },

  gameCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border,
    padding: 14, gap: 14,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 2,
  },
  gameCardLocked: { backgroundColor: '#F9F9F9', opacity: 0.85 },
  iconSquare: {
    width: 58, height: 58, backgroundColor: colors.brandDark,
    borderRadius: radius.md, justifyContent: 'center', alignItems: 'center',
  },
  iconSquareLocked: { backgroundColor: '#C4B0A0' },
  gameIconImg: { width: 44, height: 44 },
  gameInfo: { flex: 1, gap: 2 },
  gameLabel: { fontSize: 15, fontWeight: '800', color: colors.text },
  gameDesc:  { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  gamePts:   { fontSize: 12, fontWeight: '700', color: colors.brand, marginTop: 4 },

  timeAttackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderRadius: radius.full, borderWidth: 2, borderColor: colors.brandDark,
    paddingVertical: 16, paddingHorizontal: 24, backgroundColor: 'transparent', marginTop: 4,
  },
  timeAttackText: { fontSize: 16, fontWeight: '800', color: colors.brandDark, letterSpacing: 1 },
  timeAttackSub:  { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 2 },

  penaltyNote: {
    fontSize: 12, color: colors.textMuted, fontStyle: 'italic',
    textAlign: 'center', marginTop: 2, marginBottom: 8,
  },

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
