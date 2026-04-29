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
import { achievementsApi } from '../../../components/src/api/progress';

const IMG = {
  coin:     require('../../../assets/images/coin.png'),
  baker:    require('../../../assets/images/baker.png'),
  gameCtrl: require('../../../assets/images/game-controller.png'),
};

const GAME_ID = 'games_list'; // Context key for activity/course level locking

const FALLBACK_GAMES = [
  { id: 'pick-right-ingredient', label: 'Pick the Right Ingredient', activityId: 'pick' },
  { id: 'sequential-baking',     label: 'Sequential Baking',          activityId: 'seq' },
  { id: 'spot-difference',       label: 'Spot the Difference',        activityId: 'spot' },
];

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
  const { user, coins, gameProgress } = useAuth();
  const [games,   setGames]   = useState(FALLBACK_GAMES);
  const [loading, setLoading] = useState(!!courseId);

  const unlocked = gameProgress[GAME_ID] || [];

  useEffect(() => {
    if (!courseId) return;
    loadActivities(courseId);
  }, [courseId]);

  const loadActivities = async (cId) => {
    try {
      const lessonsRaw   = await coursesApi.getLessons(cId);
      const lessons      = Array.isArray(lessonsRaw) ? lessonsRaw : (lessonsRaw?.lessons ?? lessonsRaw?.data ?? []);
      if (!lessons.length) return;

      const activitiesRaw = await lessonsApi.getActivities(lessons[0].lesson_id);
      const activities    = Array.isArray(activitiesRaw) ? activitiesRaw : (activitiesRaw?.activities ?? activitiesRaw?.data ?? []);
      if (!activities.length) return;

      const mapped = activities.map((a) => ({
        id:         GAME_ROUTE[a.activity_type] ?? a.activity_type ?? 'pick-right-ingredient',
        label:      a.activity_name,
        activityId: a.activity_id,
      }));
      setGames(mapped);
    } catch {
      // keep fallback
    } finally {
      setLoading(false);
    }
  };

  const goToGame = (game, isUnlocked) => {
    if (!isUnlocked) {
      Alert.alert('Locked', 'Perfectly complete the previous game to unlock this one!');
      return;
    }
    const params = new URLSearchParams();
    if (courseId)        params.set('courseId',    courseId);
    if (path)            params.set('path',        path);
    if (game.activityId) params.set('activityId',  game.activityId);
    router.push(`/dashboard/game-activities/${game.id}?${params.toString()}`);
  };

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

      {/* Title Row */}
      <View style={styles.titleRow}>
        <Text style={styles.pageTitle}>GAME ACTIVITIES</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listCard}>
          {loading
            ? <ActivityIndicator style={{ padding: 24 }} color={colors.brand} />
            : games.map((game, index) => {
                const isUnlocked = index === 0 || unlocked.includes(game.activityId || game.id);
                return (
                  <TouchableOpacity
                    key={game.id + index}
                    style={[
                      styles.gameRow,
                      index < games.length - 1 && styles.gameRowBorder,
                      !isUnlocked && styles.rowLocked
                    ]}
                    activeOpacity={isUnlocked ? 0.82 : 1}
                    onPress={() => goToGame(game, isUnlocked)}
                  >
                    <View style={styles.logoBox}>
                      <Image source={IMG.gameCtrl} style={[styles.logoImage, !isUnlocked && { opacity: 0.4 }]} resizeMode="contain" />
                    </View>
                    <Text style={[styles.gameLabel, !isUnlocked && { color: colors.textMuted }]}>{game.label}</Text>
                    {!isUnlocked && (
                      <Ionicons name="lock-closed" size={18} color={colors.textMuted} style={{ marginRight: 16 }} />
                    )}
                  </TouchableOpacity>
                );
              })
          }
        </View>

        <View style={styles.emptyCard} />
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
    gap: 16,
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
  brand: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
  },
  headerBtn: { width: 36, alignItems: 'center' },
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

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 8,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '900',
    fontStyle: 'italic',
    color: colors.brand,
    fontFamily: 'serif',
    letterSpacing: 1.5,
    textShadowColor: colors.brandDark,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },

  listCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowLocked: { backgroundColor: '#F9F9F9' },
  gameRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  logoBox: {
    width: 68,
    height: 68,
    backgroundColor: colors.brandLight,
    borderRadius: radius.lg,
    margin: 10,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logoImage: { width: 64, height: 64 },
  gameLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
    paddingLeft: 4,
  },

  emptyCard: {
    height: 56,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
  },

  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  navItem: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navActive: { backgroundColor: colors.brandLight },
  navGameImg: { width: 44, height: 44 },
  navAvatarWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.brand,
  },
  navAvatarImg: {
    width: '100%',
    height: '100%',
  },
});
