// @ts-nocheck
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, spacing, radius } from '../../../components/src/theme';
import { coursesApi, lessonsApi } from '../../../components/src/api/courses';
import { useAuth } from '../../../components/src/context/AuthContext';

const IMG = {
  coin:     require('../../../assets/images/coin.png'),
  gameCtrl: require('../../../assets/images/game-controller.png'),
};

const GAME_ID = 'games_list';

const FALLBACK_GAMES = [
  {
    id: 'pick-right-ingredient',
    label: 'Pick the Right Ingredient',
    activityId: 'pick_right_ingredient',
    icon: '🥚',
    desc: 'Choose the correct ingredients for each pastry',
  },
  {
    id: 'sequential-baking',
    label: 'Sequential Baking',
    activityId: 'sequential_baking',
    icon: '📋',
    desc: 'Arrange the baking steps in the right order',
  },
  {
    id: 'spot-difference',
    label: 'Spot the Difference',
    activityId: 'spot_difference',
    icon: '🔍',
    desc: 'Find what changed between two pastry images',
  },
];

const GAME_ICONS = {
  'pick-right-ingredient': '🥚',
  'sequential-baking':     '📋',
  'spot-difference':       '🔍',
  'pick_right_ingredient': '🥚',
  'sequential_baking':     '📋',
  'spot_difference':       '🔍',
};

const GAME_DESCS = {
  'pick-right-ingredient': 'Choose the correct ingredients for each pastry',
  'sequential-baking':     'Arrange the baking steps in the right order',
  'spot-difference':       'Find what changed between two pastry images',
  'pick_right_ingredient': 'Choose the correct ingredients for each pastry',
  'sequential_baking':     'Arrange the baking steps in the right order',
  'spot_difference':       'Find what changed between two pastry images',
};

const GAME_ROUTE = {
  'pick_right_ingredient': 'pick-right-ingredient',
  'sequential_baking':     'sequential-baking',
  'spot_difference':       'spot-difference',
  'pick-right-ingredient': 'pick-right-ingredient',
  'sequential-baking':     'sequential-baking',
  'spot-difference':       'spot-difference',
};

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

export default function GamesListScreen() {
  const router = useRouter();
  const { courseId, path } = useLocalSearchParams();
  const { coins, gameProgress } = useAuth();
  const [games,   setGames]   = useState(FALLBACK_GAMES);
  const [loading, setLoading] = useState(!!courseId);

  const unlocked   = gameProgress[GAME_ID] || [];
  const pathLabel  = path === 'pie' ? '🥧 Pie Path' : '🎂 Cake Path';

  useEffect(() => {
    if (!courseId) return;
    loadActivities(courseId);
  }, [courseId]);

  const loadActivities = async (cId) => {
    try {
      const lessonsRaw    = await coursesApi.getLessons(cId);
      const lessons       = Array.isArray(lessonsRaw) ? lessonsRaw : (lessonsRaw?.lessons ?? lessonsRaw?.data ?? []);
      if (!lessons.length) return;

      const activitiesRaw = await lessonsApi.getActivities(lessons[0].lesson_id);
      const activities    = Array.isArray(activitiesRaw) ? activitiesRaw : (activitiesRaw?.activities ?? activitiesRaw?.data ?? []);
      if (!activities.length) return;

      const mapped = activities.map((a) => {
        const routeId = GAME_ROUTE[a.activity_type] ?? a.activity_type ?? 'pick-right-ingredient';
        return {
          id:         routeId,
          label:      a.activity_name,
          activityId: a.activity_id,
          icon:       GAME_ICONS[routeId] ?? '🎮',
          desc:       GAME_DESCS[routeId] ?? 'Play to earn points!',
        };
      });
      setGames(mapped);
    } catch {
      // keep fallback
    } finally {
      setLoading(false);
    }
  };

  const goToGame = (game, isUnlocked, timeAttack = false) => {
    if (!isUnlocked) {
      Alert.alert('Locked', 'Perfectly complete the previous game to unlock this one!');
      return;
    }
    const params = new URLSearchParams();
    if (courseId)        params.set('courseId',    courseId);
    if (path)            params.set('path',        path);
    if (game.activityId) params.set('activityId',  game.activityId);
    if (timeAttack)      params.set('timeAttack',  'true');
    router.push(`/dashboard/game-activities/${game.id}?${params.toString()}`);
  };

  const firstGame = games[0];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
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

      {/* Title + Path */}
      <View style={styles.titleBlock}>
        <Text style={styles.pageTitle}>GAME ACTIVITIES</Text>
        <Text style={styles.pathSubtitle}>{pathLabel}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator style={{ padding: 24 }} color={colors.brand} />
        ) : (
          games.map((game, index) => {
            // Progression logic: 
            // 1. Pick the Right Ingredient (index 0) is always the entry point.
            // 2. Subsequent games unlock only if the previous one in THIS specific path is fully completed.
            
            const prevGame = index > 0 ? games[index - 1] : null;
            const pathSuffix = path === 'pie' ? '_pie' : '_cake';
            
            // The unique key for completion should include the path to keep Cake and Pie progress separate.
            const completionKey = prevGame ? `${prevGame.activityId || prevGame.id}${pathSuffix}` : null;
            
            const isUnlocked = index === 0 || unlocked.includes(completionKey);

            return (
              <TouchableOpacity
                key={game.id + index}
                style={[styles.gameCard, !isUnlocked && styles.gameCardLocked]}
                activeOpacity={isUnlocked ? 0.82 : 1}
                onPress={() => goToGame(game, isUnlocked)}
              >
                <View style={[styles.iconSquare, !isUnlocked && styles.iconSquareLocked]}>
                  <Text style={styles.iconEmoji}>{game.icon}</Text>
                </View>
                <View style={styles.gameInfo}>
                  <Text style={[styles.gameLabel, !isUnlocked && { color: colors.textMuted }]}>
                    {game.label}
                  </Text>
                  <Text style={styles.gameDesc}>{game.desc}</Text>
                  <Text style={styles.gamePts}>⭐ 100 pts/correct</Text>
                </View>
                {!isUnlocked && (
                  <Ionicons name="lock-closed" size={18} color={colors.textMuted} style={{ marginRight: 4 }} />
                )}
              </TouchableOpacity>
            );
          })
        )}

        {/* TIME ATTACK */}
        <TouchableOpacity
          style={styles.timeAttackBtn}
          onPress={() => firstGame && goToGame(firstGame, true, true)}
        >
          <Ionicons name="timer-outline" size={22} color={colors.brandDark} />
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

  titleBlock: {
    paddingHorizontal: spacing.md,
    paddingTop: 16,
    paddingBottom: 12,
  },
  pageTitle: {
    fontSize: 28, fontWeight: '900', color: colors.brand, letterSpacing: 2,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },
  pathSubtitle: { fontSize: 14, color: colors.textMuted, marginTop: 4 },

  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 14,
    gap: 14,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  gameCardLocked: { backgroundColor: '#F9F9F9', opacity: 0.85 },
  iconSquare: {
    width: 58,
    height: 58,
    backgroundColor: colors.brandDark,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconSquareLocked: { backgroundColor: '#C4B0A0' },
  iconEmoji: { fontSize: 28 },
  gameInfo: { flex: 1, gap: 2 },
  gameLabel: { fontSize: 15, fontWeight: '800', color: colors.text },
  gameDesc:  { fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  gamePts:   { fontSize: 12, fontWeight: '700', color: colors.brand, marginTop: 4 },

  timeAttackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.brandDark,
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: 'transparent',
    marginTop: 4,
  },
  timeAttackText: { fontSize: 16, fontWeight: '800', color: colors.brandDark, letterSpacing: 1 },
  timeAttackSub:  { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 2 },

  penaltyNote: {
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 8,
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
