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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../../../components/src/theme';
import { coursesApi } from '../../../components/src/api/courses';
import { useAuth } from '../../../components/src/context/AuthContext';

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
      // Always include path so game screens can make independent per-path progress keys
      router.push(`/dashboard/game-activities/games?courseId=${course.course_id}&path=${fallback}`);
    } else {
      router.push(`/dashboard/game-activities/games?path=${fallback}`);
    }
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
              : <Image source={IMG.cake} style={styles.cardImg} resizeMode="contain" />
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
              : <Image source={IMG.pie} style={styles.cardImg} resizeMode="contain" />
            }
          </View>
        </TouchableOpacity>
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
  brand: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
  },
  headerBtn: { width: 36, alignItems: 'center' },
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
