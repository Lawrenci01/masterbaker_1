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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../../components/src/theme';
import { useAuth } from '../../components/src/context/AuthContext';
import { coursesApi } from '../../components/src/api/courses';

const FALLBACK_LEADERBOARD = [
  { rank: 1, name: 'Tiya Imelda', points: 6942, avatar: '👩', color: '#F4A261' },
  { rank: 2, name: 'John Pork',   points: 6700, avatar: '🧑', color: '#A8DADC' },
  { rank: 3, name: 'Mang Kanor', points: 5893, avatar: '👴', color: '#8BC34A' },
];

const clean = (v) => (v && v !== 'null' && v !== 'undefined' ? v : null);

export default function DashboardScreen() {
  const router = useRouter();
  const { user, coins } = useAuth();
  const [leaderboard] = useState(FALLBACK_LEADERBOARD);
  const [cakeCourse, setCakeCourse] = useState(null);
  const [pieCourse,  setPieCourse]  = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);

  useEffect(() => {
    coursesApi.getAll()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.courses ?? res?.data ?? []);
        setCakeCourse(list.find((c) => c.category?.toLowerCase().includes('cake')) ?? null);
        setPieCourse( list.find((c) => c.category?.toLowerCase().includes('pie'))  ?? null);
      })
      .catch(() => {})
      .finally(() => setLoadingCourses(false));
  }, []);

  const firstName =
    clean(user?.firstname) ||
    clean(user?.firstName) ||
    clean(user?.first_name) ||
    clean(user?.name?.split(' ')[0]) ||
    clean(user?.username) ||
    clean(user?.email?.split('@')[0]) ||
    'Chef';

  const goToCourse = (course, fallbackPath) => {
    if (course?.course_id) {
      router.push(`/dashboard/video-lesson?courseId=${course.course_id}`);
    } else {
      router.push(`/dashboard/video-lesson?path=${fallbackPath}`);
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

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome */}
        <Text style={styles.welcome}>Welcome Chef {firstName}</Text>

        {/* Hero card — split cake + pie illustration */}
        <View style={styles.heroCard}>
          <View style={styles.heroSplit}>
            <View style={[styles.heroHalf, styles.heroHalfLeft]}>
              <Text style={styles.heroEmoji}>🎂</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={[styles.heroHalf, styles.heroHalfRight]}>
              <Text style={styles.heroEmoji}>🥧</Text>
            </View>
          </View>
        </View>

        {/* Path buttons */}
        <View style={styles.pathRow}>
          <TouchableOpacity
            style={styles.pathBtnLight}
            activeOpacity={0.82}
            onPress={() => goToCourse(cakeCourse, 'cake')}
          >
            <View style={styles.pathContent}>
              <Text style={styles.pathLabelLight}>
                {loadingCourses ? 'Loading…' : (cakeCourse?.course_title ?? 'Start Cake Path')}
              </Text>
              <View style={styles.pathImageBox}>
                {loadingCourses
                  ? <ActivityIndicator size="small" color={colors.brandDark} />
                  : <Text style={styles.pathBtnEmoji}>🎂</Text>
                }
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pathBtnDark}
            activeOpacity={0.82}
            onPress={() => goToCourse(pieCourse, 'pie')}
          >
            <View style={styles.pathContent}>
              <Text style={styles.pathLabelDark}>
                {loadingCourses ? 'Loading…' : (pieCourse?.course_title ?? 'Start Pie Path')}
              </Text>
              <View style={styles.pathImageBox}>
                {loadingCourses
                  ? <ActivityIndicator size="small" color={colors.white} />
                  : <Text style={styles.pathBtnEmoji}>🥧</Text>
                }
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Leaderboard */}
        <View style={styles.leaderCard}>
          <View style={styles.leaderHeader}>
            <Text style={styles.leaderHeading}>LEADERBOARD:</Text>
            <Text style={styles.leaderHeading}>POINTS:</Text>
          </View>

          {leaderboard.map((entry) => (
            <View key={entry.rank} style={styles.leaderRow}>
              <View style={styles.leaderLeft}>
                <View style={[styles.avatar, { backgroundColor: entry.color }]}>
                  <Text style={styles.avatarText}>{entry.avatar}</Text>
                </View>
                <Text style={styles.leaderName}>
                  {entry.rank}. {entry.name}
                </Text>
              </View>
              <View style={styles.leaderRight}>
                <Text style={styles.coinIcon}>🪙</Text>
                <Text style={styles.leaderScore}>
                  {entry.points.toLocaleString()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Bottom Nav — 3 icons */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/dashboard/game-activities')}
        >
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

  // ── Welcome ─────────────────────────────────────────────────
  welcome: {
    fontSize: 26,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },

  // ── Hero card ────────────────────────────────────────────────
  heroCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    height: 180,
    overflow: 'hidden',
    marginBottom: spacing.md,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  heroSplit: { flex: 1, flexDirection: 'row' },
  heroHalf: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroHalfLeft: { backgroundColor: '#FFF8F0' },
  heroHalfRight: { backgroundColor: '#F5EDE0' },
  heroDivider: {
    width: 2,
    backgroundColor: colors.border,
  },
  heroEmoji: { fontSize: 80 },

  // ── Path buttons ─────────────────────────────────────────────
  pathRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.md,
  },
  pathBtnLight: {
    flex: 1,
    backgroundColor: colors.brandLight,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 12,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
    overflow: 'hidden',
  },
  pathBtnDark: {
    flex: 1,
    backgroundColor: colors.brandDark,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.brandDark,
    paddingVertical: 14,
    paddingHorizontal: 12,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
    overflow: 'hidden',
  },
  pathContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pathLabelLight: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.brandDark,
    flex: 1,
    flexWrap: 'wrap',
  },
  pathLabelDark: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
    flex: 1,
    flexWrap: 'wrap',
  },
  pathImageBox: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pathBtnEmoji: { fontSize: 36 },

  // ── Leaderboard ──────────────────────────────────────────────
  leaderCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  leaderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  leaderHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 1,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  leaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 22 },
  leaderName: { fontSize: 14, fontWeight: '600', color: colors.text },
  leaderRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  leaderScore: { fontSize: 14, fontWeight: '700', color: colors.brandDark },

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
