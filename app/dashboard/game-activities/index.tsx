// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, radius } from '../../../components/src/theme';
import { studentApi } from '../../../components/src/api/student';
import { achievementsApi } from '../../../components/src/api/progress';
import { getAchievementIcon } from '../../../components/src/achievements';
import { useAuth } from '../../../components/src/context/AuthContext';

const getUserId = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey    = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const IMG = {
  coin:     require('../../../assets/images/coin.png'),
  baker:    require('../../../assets/images/baker.png'),
  cake:     require('../../../assets/images/courses/cake.png'),
  pie:      require('../../../assets/images/courses/pie.png'),
  gameCtrl: require('../../../assets/images/game-controller.png'),
};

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

export default function GameActivitiesScreen() {
  const router = useRouter();
  const { user, coins } = useAuth();
  const [cakeCourse,    setCakeCourse]    = useState(null);
  const [pieCourse,     setPieCourse]     = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [achievements,  setAchievements]  = useState([]);
  const [loadingAch,    setLoadingAch]    = useState(true);

  useEffect(() => {
    studentApi.getGameDashboard()
      .then((res) => {
        const raw  = res?.data ?? res;
        const list =
          Array.isArray(raw?.paths)           ? raw.paths :
          Array.isArray(raw)                  ? raw :
          Array.isArray(raw?.courses)         ? raw.courses :
          Array.isArray(raw?.learning_paths)  ? raw.learning_paths :
          [];
        setCakeCourse(
          list.find((c) =>
            c.path_id === 1 ||
            c.name?.toLowerCase().includes('cake') ||
            c.path_name?.toLowerCase().includes('cake') ||
            c.course_title?.toLowerCase().includes('cake')
          ) ?? null
        );
        setPieCourse(
          list.find((c) =>
            c.path_id === 2 ||
            c.name?.toLowerCase().includes('pie') ||
            c.path_name?.toLowerCase().includes('pie') ||
            c.course_title?.toLowerCase().includes('pie')
          ) ?? null
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Reload achievements every time screen comes into focus so newly earned ones appear immediately
  useFocusEffect(
    useCallback(() => {
      const uid = getUserId(user);
      Promise.allSettled([
        achievementsApi.getMine(),
        AsyncStorage.getItem(achKey(uid)),
      ]).then(([apiRes, localRes]) => {
        const apiList = apiRes.status === 'fulfilled'
          ? (Array.isArray(apiRes.value) 
              ? apiRes.value 
              : (apiRes.value?.achievements ?? apiRes.value?.data ?? apiRes.value?.student_achievements ?? []))
          : [];
        const localList = localRes.status === 'fulfilled' && localRes.value
          ? JSON.parse(localRes.value)
          : [];

        // Merge: local list is source of truth for counts; API fills in server-only ones
        const merged = [...localList];
        for (const a of apiList) {
          const aid = a.id ?? a.achievement_id ?? a.slug;
          if (aid && !merged.find((m) => (m.id ?? m.achievement_id) === aid)) {
            merged.push({ ...a, id: aid, count: a.count ?? 1 });
          }
        }
        
        if (uid && merged.length > localList.length) {
          AsyncStorage.setItem(achKey(uid), JSON.stringify(merged)).catch(() => {});
        }
        
        setAchievements(merged);
      }).finally(() => setLoadingAch(false));
    }, [user])
  );

  const goToGames = (fallback) => {
    router.push(`/dashboard/game-activities/games?path=${fallback}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => router.replace('/dashboard')}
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

      {/* Title Row */}
      <View style={styles.titleRow}>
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
          onPress={() => goToGames('cake')}
        >
          {loading ? (
            <ActivityIndicator color={colors.brandDark} style={{ marginTop: 70 }} />
          ) : (
            <>
              <Text style={styles.cakeLabel}>
                {cakeCourse?.name ?? cakeCourse?.course_title ?? cakeCourse?.path_name ?? 'Cake'}
              </Text>
              {cakeCourse?.total_games != null && (
                <Text style={styles.cardProgress}>
                  {cakeCourse.completed_games ?? 0} / {cakeCourse.total_games} games completed
                </Text>
              )}
              <View style={styles.cardImageRow}>
                <Image source={IMG.cake} style={styles.cardImg} resizeMode="contain" />
              </View>
            </>
          )}
        </TouchableOpacity>

        {/* Start Pie Path Card */}
        <TouchableOpacity
          style={styles.pieCard}
          activeOpacity={0.88}
          onPress={() => goToGames('pie')}
        >
          {loading ? (
            <ActivityIndicator color="#fff" style={{ marginTop: 70 }} />
          ) : (
            <>
              <Text style={styles.pieLabel}>
                {pieCourse?.name ?? pieCourse?.course_title ?? pieCourse?.path_name ?? 'Pie'}
              </Text>
              {pieCourse?.total_games != null && (
                <Text style={styles.cardProgressPie}>
                  {pieCourse.completed_games ?? 0} / {pieCourse.total_games} games completed
                </Text>
              )}
              <View style={styles.cardImageRow}>
                <Image source={IMG.pie} style={styles.cardImg} resizeMode="contain" />
              </View>
            </>
          )}
        </TouchableOpacity>

        {/* Achievements Section */}
        <View style={styles.achCard}>
          <Text style={styles.achHeading}>Achievements</Text>
          {loadingAch ? (
            <ActivityIndicator color={colors.brand} style={{ marginVertical: 16 }} />
          ) : achievements.length === 0 ? (
            <Text style={styles.achEmpty}>Complete games to earn achievements!</Text>
          ) : (
            achievements.map((ach) => (
              <View key={ach.id} style={styles.achRow}>
                <View style={styles.achIconWrap}>
                  <Image source={getAchievementIcon(ach.id)} style={styles.achBadgeImg} resizeMode="contain" />
                </View>
                <View style={styles.achInfo}>
                  <Text style={styles.achTitle}>{ach.title || ach.name}</Text>
                  <Text style={styles.achDesc}>{ach.desc || ach.description}</Text>
                </View>
                {(ach.count ?? 1) > 1 && (
                  <View style={styles.achCountBadge}>
                    <Text style={styles.achCountText}>{ach.count}X</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Bottom Nav */}
      <BottomNav router={router} activeTab="games" />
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
  headerBtn: { width: 36, alignItems: 'center' },
  brand: { fontSize: 20, fontWeight: '900', color: colors.brand, letterSpacing: 1, textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0 },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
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

  // ── Title Row ────────────────────────────────────────────────
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 8,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.brand,
    letterSpacing: 2,
    textShadowColor: colors.brandDark,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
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
    marginBottom: 2,
    fontFamily: 'serif',
  },
  cardProgress: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 6,
  },
  cardProgressPie: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginBottom: 6,
  },
  cardImageRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 8,
  },
  cardImg: { width: '100%', height: '100%' },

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

  // ── Achievements ─────────────────────────────────────────────
  achCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  achHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 12,
    fontFamily: 'serif',
  },
  achEmpty: { fontSize: 13, color: colors.textMuted, textAlign: 'center', paddingVertical: 8 },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5EDE0',
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 10,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(139,94,60,0.1)',
  },
  achIconWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.brandLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  achBadgeImg: {
    width: 40,
    height: 40,
  },
  achInfo: { flex: 1 },
  achTitle: { fontSize: 14, fontWeight: '800', color: colors.text, marginBottom: 2 },
  achDesc:  { fontSize: 12, color: colors.textMuted, lineHeight: 16 },
  achCountBadge: {
    backgroundColor: colors.brandDark,
    borderRadius: radius.full,
    paddingHorizontal: 8, paddingVertical: 3,
    minWidth: 32, alignItems: 'center',
  },
  achCountText: { fontSize: 12, fontWeight: '900', color: colors.white },

  // ── Bottom Nav ───────────────────────────────────────────────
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
