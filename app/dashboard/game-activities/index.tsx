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
import { useRouter } from 'expo-router';
import { colors, spacing, radius } from '../../../components/src/theme';
import { coursesApi } from '../../../components/src/api/courses';
import { useAuth } from '../../../components/src/context/AuthContext';

export default function GameActivitiesScreen() {
  const router = useRouter();
  const { coins } = useAuth();
  const [cakeCourse, setCakeCourse] = useState(null);
  const [pieCourse,  setPieCourse]  = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    coursesApi.getAll()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.courses ?? res?.data ?? []);
        setCakeCourse(list.find((c) => c.category?.toLowerCase().includes('cake')) ?? null);
        setPieCourse( list.find((c) => c.category?.toLowerCase().includes('pie'))  ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const goToGames = (course, fallback) => {
    if (course?.course_id) {
      router.push(`/dashboard/game-activities/games?courseId=${course.course_id}`);
    } else {
      router.push(`/dashboard/game-activities/games?path=${fallback}`);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.coinBadge}>
          <Text style={styles.coinIcon}>🪙</Text>
          <Text style={styles.coinText}>{coins}</Text>
        </View>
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
        {/* Start Cake Card */}
        <TouchableOpacity
          style={styles.cakeCard}
          activeOpacity={0.88}
          onPress={() => goToGames(cakeCourse, 'cake')}
        >
          <Text style={styles.cakeLabel}>
            {loading ? 'Loading…' : (cakeCourse?.course_title ?? 'Start Cake')}
          </Text>
          <View style={styles.cardImageRow}>
            {loading
              ? <ActivityIndicator color={colors.brandDark} />
              : <><Text style={styles.cakeEmoji}>🎂</Text><Text style={styles.cakeSideEmoji}>🧁</Text></>
            }
          </View>
        </TouchableOpacity>

        {/* Start Pie Path Card */}
        <TouchableOpacity
          style={styles.pieCard}
          activeOpacity={0.88}
          onPress={() => goToGames(pieCourse, 'pie')}
        >
          <Text style={styles.pieLabel}>
            {loading ? 'Loading…' : (pieCourse?.course_title ?? 'Start Pie Path')}
          </Text>
          <View style={styles.cardImageRow}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <><Text style={styles.pieEmoji}>🥧</Text><Text style={styles.pieSideEmoji}>🍞</Text></>
            }
          </View>
        </TouchableOpacity>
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

const PIE_DARK = '#7B4422';

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: 14,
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
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  coinIcon: { fontSize: 14 },
  coinText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },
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

  // ── Cards ────────────────────────────────────────────────────
  cakeCard: {
    backgroundColor: '#FFF0E4',
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 0,
    height: 210,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cakeLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
    fontFamily: 'serif',
  },
  cardImageRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  cakeEmoji: { fontSize: 110, lineHeight: 120 },
  cakeSideEmoji: { fontSize: 48, marginBottom: 16 },

  pieCard: {
    backgroundColor: PIE_DARK,
    borderRadius: radius.xl,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 0,
    height: 210,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  pieLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
    fontFamily: 'serif',
  },
  pieEmoji: { fontSize: 110, lineHeight: 120 },
  pieSideEmoji: { fontSize: 48, marginBottom: 16 },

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
