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
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../components/src/theme';
import { BrandTitle } from '../../components/src/ui';
import { useAuth } from '../../components/src/context/AuthContext';
import { coursesApi } from '../../components/src/api/courses';
import { gamificationApi } from '../../components/src/api/progress';

const IMG = {
  coin:     require('../../assets/images/coin.png'),
  cakePie:  require('../../assets/images/courses/cake-pie.png'),
  cake:     require('../../assets/images/courses/cake.png'),
  pie:      require('../../assets/images/courses/pie.png'),
  gameCtrl: require('../../assets/images/game-controller.png'),
  baker:    require('../../assets/images/baker.png'),
};

const PLACEHOLDER_STUDENTS = [
  { name: 'Alex M.',    points: 2840 },
  { name: 'Sam K.',     points: 2100 },
  { name: 'Jordan L.',  points: 1750 },
  { name: 'Taylor R.',  points: 1520 },
  { name: 'Casey B.',   points: 1280 },
  { name: 'Morgan S.',  points:  980 },
  { name: 'Riley D.',   points:  760 },
  { name: 'Quinn A.',   points:  540 },
  { name: 'Drew P.',    points:  310 },
];

const AVATAR_COLORS = ['#F4A261','#A8DADC','#8BC34A','#E8A0BF','#B0C4DE','#DDA0DD','#90EE90','#FFD700','#FFA07A','#C8824A'];

const clean = (v) => (v && v !== 'null' && v !== 'undefined' ? v : null);

const resolveName = (entry) =>
  entry?.name ??
  (entry?.firstname || entry?.firstName
    ? `${entry.firstname ?? entry.firstName} ${entry.lastname ?? entry.lastName ?? ''}`.trim()
    : null) ??
  entry?.username ??
  `Student ${entry?.rank ?? ''}`;

function buildMockEntries(user, coins) {
  const myName =
    clean(user?.firstname) || clean(user?.firstName) ||
    clean(user?.first_name) || clean(user?.name?.split(' ')[0]) || 'You';
  const myPoints = coins ?? 0;

  // Insert the real user into the sorted placeholder list
  const all = [
    ...PLACEHOLDER_STUDENTS,
    { name: myName, points: myPoints, isMe: true },
  ].sort((a, b) => b.points - a.points);

  return all.map((e, i) => ({
    ...e,
    rank:  i + 1,
    color: AVATAR_COLORS[i % AVATAR_COLORS.length],
    is_current_user: !!e.isMe,
  }));
}

const MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉' };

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

export default function DashboardScreen() {
  const router = useRouter();
  const { user, coins, profileImage } = useAuth();
  const [leaderboard,    setLeaderboard]    = useState([]);
  const [loadingLeader,  setLoadingLeader]  = useState(true);
  const [cakeCourse,     setCakeCourse]     = useState(null);
  const [pieCourse,      setPieCourse]      = useState(null);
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

    gamificationApi.getLeaderboard()
      .then((res) => {
        let list;
        if      (Array.isArray(res))                    list = res;
        else if (Array.isArray(res?.leaderboard))       list = res.leaderboard;
        else if (Array.isArray(res?.data?.leaderboard)) list = res.data.leaderboard;
        else if (Array.isArray(res?.data))              list = res.data;
        else if (Array.isArray(res?.students))          list = res.students;
        else if (Array.isArray(res?.users))             list = res.users;
        else                                            list = [];

        if (!list.length) {
          const mocks = buildMockEntries(user, coins);
          const top3 = mocks.slice(0, 3).map(e => ({ ...e, isMe: !!e.is_current_user }));
          
          // Check if current user is below top 3
          const myEntry = mocks.find(e => e.is_current_user);
          if (myEntry && myEntry.rank > 3) {
            top3.push({ ...myEntry, isMe: true });
          }
          setLeaderboard(top3);
          return;
        }

        const ranked = list.map((e, i) => ({
          ...e,
          rank:   e.rank   ?? i + 1,
          name:   resolveName(e),
          points: e.points ?? e.total_points ?? e.score ?? 0,
          color:  AVATAR_COLORS[i % AVATAR_COLORS.length],
        }));

        // Find current user's entry
        const myUid = user?.user_id ?? user?.id ?? user?.uid;
        const myRankEntry = ranked.find(e => 
          (e.user_id && e.user_id === myUid) || 
          (e.student_id && e.student_id === myUid) ||
          e.is_current_user
        );

        // Preview: Top 3 + Me (if not in top 3)
        const preview = ranked.slice(0, 3).map(e => ({ ...e, isMe: e.rank === myRankEntry?.rank }));
        if (myRankEntry && myRankEntry.rank > 3) {
          preview.push({ ...myRankEntry, isMe: true });
        }

        setLeaderboard(preview);
      })
      .catch(() => {
        const mocks = buildMockEntries(user, coins);
        const top3 = mocks.slice(0, 3).map(e => ({ ...e, isMe: !!e.is_current_user }));
        const myEntry = mocks.find(e => e.is_current_user);
        if (myEntry && myEntry.rank > 3) {
          top3.push({ ...myEntry, isMe: true });
        }
        setLeaderboard(top3);
      })
      .finally(() => setLoadingLeader(false));
  }, [user]);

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
      router.push(`/dashboard/video-lesson?courseId=${course.course_id}&path=${fallbackPath}`);
    } else {
      router.push(`/dashboard/video-lesson?path=${fallbackPath}`);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ─────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={{ width: 36 }} />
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
            <Ionicons name="settings-outline" size={26} color={colors.brandDark} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Welcome ──────────────────────────────────── */}
        <Text style={styles.welcome}>Welcome Chef {firstName}</Text>

        {/* ── Hero card ────────────────────────────────── */}
        <View style={styles.heroCard}>
          <Image source={IMG.cakePie} style={styles.heroImage} resizeMode="contain" />
        </View>

        {/* ── Path buttons ─────────────────────────────── */}
        <View style={styles.pathRow}>
          <TouchableOpacity
            style={styles.pathBtnLight}
            activeOpacity={0.82}
            onPress={() => goToCourse(cakeCourse, 'cake')}
          >
            <Text style={styles.pathLabelLight}>
              {loadingCourses ? 'Loading…' : (cakeCourse?.course_title ?? 'Start Cake Path')}
            </Text>
            <View style={styles.pathImgWrap}>
              {loadingCourses
                ? <ActivityIndicator size="small" color={colors.brandDark} />
                : <Image source={IMG.cake} style={styles.pathImg} resizeMode="contain" />
              }
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pathBtnDark}
            activeOpacity={0.82}
            onPress={() => goToCourse(pieCourse, 'pie')}
          >
            <Text style={styles.pathLabelDark}>
              {loadingCourses ? 'Loading…' : (pieCourse?.course_title ?? 'Start Pie Path')}
            </Text>
            <View style={styles.pathImgWrap}>
              {loadingCourses
                ? <ActivityIndicator size="small" color={colors.white} />
                : <Image source={IMG.pie} style={styles.pathImg} resizeMode="contain" />
              }
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Leaderboard ──────────────────────────────── */}
        <TouchableOpacity
          style={styles.leaderCard}
          activeOpacity={0.92}
          onPress={() => router.push('/dashboard/leaderboard')}
        >
          <View style={styles.leaderHeader}>
            <Text style={styles.leaderHeading}>LEADERBOARD:</Text>
            <Text style={styles.leaderHeading}>POINTS:</Text>
          </View>

          {loadingLeader
            ? <ActivityIndicator color={colors.brand} style={{ paddingVertical: 16 }} />
            : leaderboard.map((entry) => {
              const isMe = !!entry.isMe;
              const isTop3 = entry.rank <= 3;

              return (
                <View 
                  key={entry.rank} 
                  style={[
                    styles.leaderRow, 
                    isMe && styles.currentUserRow
                  ]}
                >
                  <View style={styles.leaderLeft}>
                    <Text style={styles.rankText}>
                      {isTop3 ? MEDAL[entry.rank] : entry.rank}
                    </Text>
                    
                    {isMe && profileImage ? (
                      <View style={[styles.avatar, { borderWidth: 2, borderColor: colors.brand }]}>
                        <Image source={{ uri: profileImage }} style={{ width: '100%', height: '100%', borderRadius: 19 }} />
                      </View>
                    ) : (
                      <View style={[styles.avatar, { backgroundColor: isMe ? colors.brandLight : entry.color }]}>
                        <Ionicons name="person" size={20} color={isMe ? colors.brandDark : "#fff"} />
                      </View>
                    )}

                    <Text style={[styles.leaderName, isMe && { fontWeight: '800', color: colors.brandDark }]}>
                      {entry.name} {isMe ? '(You)' : ''}
                    </Text>
                  </View>
                  <View style={styles.leaderRight}>
                    <Image source={IMG.coin} style={styles.leaderCoin} />
                    <Text style={[styles.leaderScore, isMe && { color: colors.brand }]}>
                      {entry.points.toLocaleString()}
                    </Text>
                  </View>
                </View>
              );
            })
          }
        </TouchableOpacity>
      </ScrollView>

      {/* ── Bottom Nav ───────────────────────────────────── */}
      <BottomNav router={router} activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },

  // ── Header ────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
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
  coinImg: { width: 20, height: 20 },
  coinText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandDark,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  headerBtn: { width: 36, alignItems: 'center' },

  // ── Welcome ────────────────────────────────────────────
  welcome: {
    fontSize: 28,
    fontFamily: 'PlayfairDisplay_700Bold_Italic',
    color: colors.brandDark,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },

  // ── Hero card ──────────────────────────────────────────
  heroCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  heroImage: { width: '100%', height: '100%' },

  // ── Path buttons ───────────────────────────────────────
  pathRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: spacing.md,
  },
  pathBtnLight: {
    flex: 1,
    height: 90,
    backgroundColor: colors.brandLight,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 12,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  pathBtnDark: {
    flex: 1,
    height: 90,
    backgroundColor: '#7B4A1E',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: '#7B4A1E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 12,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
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
    color: '#FFF8F0',
    flex: 1,
    flexWrap: 'wrap',
  },
  pathImgWrap: {
    width: 80,
    height: 90,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pathImg: { width: 80, height: 80 },

  // ── Leaderboard ────────────────────────────────────────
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
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  leaderHeading: {
    fontSize: 11,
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
  currentUserRow: {
    backgroundColor: colors.brandLight,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
  },
  leaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankText: {
    width: 24,
    fontSize: 14,
    fontWeight: '800',
    color: colors.textMuted,
    textAlign: 'center',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaderName: { fontSize: 14, fontWeight: '600', color: colors.text },
  leaderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leaderCoin: { width: 22, height: 22 },
  leaderScore: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.brandDark,
    fontFamily: 'PlayfairDisplay_700Bold',
  },

  // ── Bottom Nav ─────────────────────────────────────────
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
