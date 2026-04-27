// @ts-nocheck
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors, spacing, radius } from '../../../components/src/theme';
import { coursesApi, lessonsApi } from '../../../components/src/api/courses';
import { useAuth } from '../../../components/src/context/AuthContext';

const FALLBACK_GAMES = [
  { id: 'pick-right-ingredient', label: 'Pick the Right Ingredient', activityId: null },
  { id: 'sequential-baking',     label: 'Sequential Baking',          activityId: null },
  { id: 'spot-difference',       label: 'Spot the Difference',        activityId: null },
];

const GAME_ROUTE = {
  'pick_right_ingredient': 'pick-right-ingredient',
  'sequential_baking':     'sequential-baking',
  'spot_difference':       'spot-difference',
  'pick-right-ingredient': 'pick-right-ingredient',
  'sequential-baking':     'sequential-baking',
  'spot-difference':       'spot-difference',
};

export default function GamesListScreen() {
  const router = useRouter();
  const { courseId, path } = useLocalSearchParams();
  const { coins } = useAuth();
  const [games,   setGames]   = useState(FALLBACK_GAMES);
  const [loading, setLoading] = useState(!!courseId);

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

  const goToGame = (game) => {
    const params = new URLSearchParams();
    if (courseId)        params.set('courseId',    courseId);
    if (path)            params.set('path',        path);
    if (game.activityId) params.set('activityId',  game.activityId);
    router.push(`/dashboard/game-activities/${game.id}?${params.toString()}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header — no coin badge on this screen */}
      <View style={styles.header}>
        <View style={{ width: 36 }} />
        <Text style={styles.brand}>MasterBakes</Text>
        <TouchableOpacity style={styles.headerBtn}>
          <Text style={styles.headerIcon}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* Title Row */}
      <View style={styles.titleRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.pageTitle}>GAME ACTIVITIES</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Game list card */}
        <View style={styles.listCard}>
          {loading
            ? <ActivityIndicator style={{ padding: 24 }} color={colors.brand} />
            : games.map((game, index) => (
            <TouchableOpacity
              key={game.id + index}
              style={[
                styles.gameRow,
                index < games.length - 1 && styles.gameRowBorder,
              ]}
              activeOpacity={0.82}
              onPress={() => goToGame(game)}
            >
              <View style={styles.logoBox}>
                <Text style={styles.logoText}>Logo</Text>
              </View>
              <Text style={styles.gameLabel}>{game.label}</Text>
            </TouchableOpacity>
          ))
          }
        </View>

        {/* Empty placeholder card */}
        <View style={styles.emptyCard} />
      </ScrollView>

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={[styles.navItem, styles.navActive]}>
          <Text style={styles.navIcon}>🎮</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/dashboard/leaderboard')}
        >
          <Text style={styles.navIcon}>📋</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/dashboard/profile')}
        >
          <Text style={styles.navIcon}>👤</Text>
        </TouchableOpacity>
      </View>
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

  // ── Header ──────────────────────────────────────────────────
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
  headerIcon: { fontSize: 20 },

  // ── Title Row ────────────────────────────────────────────────
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 6,
  },
  backBtn: {
    paddingRight: 4,
    paddingVertical: 4,
  },
  backText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.brandDark,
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

  // ── Game List Card ───────────────────────────────────────────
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
    paddingRight: 16,
  },
  gameRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  logoBox: {
    width: 68,
    height: 68,
    backgroundColor: colors.brandDark,
    borderRadius: radius.lg,
    margin: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  gameLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
    paddingLeft: 4,
  },

  // ── Empty placeholder ────────────────────────────────────────
  emptyCard: {
    height: 56,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
  },

  // ── Bottom Nav ───────────────────────────────────────────────
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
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
  navIcon: { fontSize: 28 },
});
