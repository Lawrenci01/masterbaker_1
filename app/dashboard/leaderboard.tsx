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
import { useAuth } from '../../components/src/context/AuthContext';
import { gamificationApi } from '../../components/src/api/progress';
import { colors, spacing, radius } from '../../components/src/theme';

const IMG = {
  coin:     require('../../assets/images/coin.png'),
  baker:    require('../../assets/images/baker.png'),
  gameCtrl: require('../../assets/images/game-controller.png'),
};

const AVATAR_COLORS = ['#F4A261','#A8DADC','#8BC34A','#E8A0BF','#B0C4DE','#DDA0DD','#90EE90','#FFD700','#FFA07A','#C8824A'];
const MEDAL       = { 1: '🥇', 2: '🥈', 3: '🥉' };
const PODIUM_BG   = { 1: '#FFF3C4', 2: '#E8F0F8', 3: '#F0F5E8' };
const PODIUM_BORDER = { 1: '#F5A623', 2: '#A8C4DC', 3: '#8BC34A' };

// Placeholder students used when the API hasn't returned real data yet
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
    clean(user?.name?.split(' ')[0]) || 'You';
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

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, coins, profileImage } = useAuth();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  const displayName =
    clean(user?.firstname) || clean(user?.firstName) ||
    clean(user?.first_name) || clean(user?.name?.split(' ')[0]) || 'You';

  useEffect(() => {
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

        if (list.length > 0) {
          const ranked = list.map((e, i) => ({
            ...e,
            rank:   e.rank   ?? i + 1,
            points: e.points ?? e.total_points ?? e.score ?? 0,
            color:  AVATAR_COLORS[i % AVATAR_COLORS.length],
          }));
          setEntries(ranked);
        } else {
          setEntries(buildMockEntries(user, coins));
        }
      })
      .catch(() => {
        setEntries(buildMockEntries(user, coins));
      })
      .finally(() => setLoading(false));
  }, []);

  const top3        = entries.slice(0, 3);
  const rest        = entries.slice(3);
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;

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

      {/* Title */}
      <View style={styles.titleRow}>
        <Text style={styles.pageTitle}>LEADERBOARD</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.brand} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Podium — top 3 */}
            {podiumOrder.length === 3 && (
              <View style={styles.podiumRow}>
                {podiumOrder.map((entry) => {
                  const isFirst = entry.rank === 1;
                  const isMe    = !!entry.is_current_user;
                  return (
                    <View
                      key={entry.rank}
                      style={[
                        styles.podiumCard,
                        { backgroundColor: PODIUM_BG[entry.rank], borderColor: PODIUM_BORDER[entry.rank] },
                        isFirst && styles.podiumCardFirst,
                        isMe    && styles.podiumCardMe,
                      ]}
                    >
                      <Text style={styles.podiumMedal}>{MEDAL[entry.rank]}</Text>
                      <View style={[
                        styles.podiumAvatar,
                        { backgroundColor: isMe ? colors.brandLight : entry.color },
                        isMe && profileImage && styles.podiumAvatarNoBg,
                      ]}>
                        {isMe && profileImage ? (
                          <Image source={{ uri: profileImage }} style={styles.podiumAvatarFull} />
                        ) : isMe ? (
                          <Image source={IMG.baker} style={styles.podiumAvatarImg} resizeMode="contain" />
                        ) : (
                          <Ionicons name="person" size={26} color="#fff" />
                        )}
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {isMe ? displayName : entry.name?.split(' ')[0] ?? resolveName(entry).split(' ')[0]}
                      </Text>
                      {isMe && <Text style={styles.podiumYouBadge}>You</Text>}
                      <View style={styles.podiumPoints}>
                        <Image source={IMG.coin} style={styles.podiumCoinImg} />
                        <Text style={styles.podiumScore}>{entry.points.toLocaleString()}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Ranked list (4th and below) */}
            {rest.length > 0 && (
              <View style={styles.listCard}>
                {rest.map((entry, index) => {
                  const isMe = !!entry.is_current_user;
                  return (
                    <View
                      key={entry.rank}
                      style={[
                        styles.listRow,
                        index < rest.length - 1 && styles.listRowBorder,
                        isMe && styles.currentUserRow,
                      ]}
                    >
                      <Text style={styles.listRank}>{entry.rank}</Text>

                      {/* Avatar */}
                      {isMe && profileImage ? (
                        <View style={[styles.listAvatar, styles.listAvatarMe]}>
                          <Image source={{ uri: profileImage }} style={styles.listAvatarFull} />
                        </View>
                      ) : isMe ? (
                        <View style={[styles.listAvatar, { backgroundColor: colors.brandLight }]}>
                          <Image source={IMG.baker} style={styles.listAvatarImg} resizeMode="contain" />
                        </View>
                      ) : (
                        <View style={[styles.listAvatar, { backgroundColor: entry.color }]}>
                          <Ionicons name="person" size={18} color="#fff" />
                        </View>
                      )}

                      <Text style={[styles.listName, isMe && styles.currentUserName]}>
                        {isMe ? `${displayName} (You)` : (entry.name ?? resolveName(entry))}
                      </Text>
                      <View style={styles.listRight}>
                        <Image source={IMG.coin} style={styles.listCoinImg} />
                        <Text style={[styles.listScore, isMe && { color: colors.brand }]}>
                          {entry.points.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <BottomNav router={router} activeTab="leaderboard" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: colors.bg },
  scroll:  { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  brand: {
    fontSize: 20, fontWeight: '900', color: colors.brand, letterSpacing: 1,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },
  headerBtn:   { width: 36, alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coinBadge: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brandLight,
    borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4, gap: 4,
    borderWidth: 1, borderColor: colors.border,
  },
  coinImg:  { width: 18, height: 18 },
  coinText: { fontSize: 13, fontWeight: '700', color: colors.brandDark },

  titleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingTop: 14, paddingBottom: 4,
  },
  pageTitle: {
    fontSize: 28, fontWeight: '900', color: colors.brand, letterSpacing: 2,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },

  // ── Podium ──────────────────────────────────────────────────
  podiumRow: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end',
    gap: 10, marginBottom: spacing.md, marginTop: spacing.sm,
  },
  podiumCard: {
    flex: 1, alignItems: 'center', borderRadius: radius.xl, borderWidth: 2,
    paddingVertical: 12, paddingHorizontal: 6,
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  podiumCardFirst: { paddingTop: 20, marginBottom: 16, shadowOpacity: 0.14, elevation: 4 },
  podiumCardMe:    { borderWidth: 2.5, borderColor: colors.brand },
  podiumMedal:     { fontSize: 24, marginBottom: 6 },
  podiumAvatar: {
    width: 52, height: 52, borderRadius: 26,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', overflow: 'hidden',
  },
  podiumAvatarNoBg: { backgroundColor: 'transparent', borderColor: colors.brand },
  podiumAvatarFull: { width: '100%', height: '100%' },
  podiumAvatarImg:  { width: '80%', height: '80%' },
  podiumName: {
    fontSize: 12, fontWeight: '700', color: colors.text,
    marginBottom: 4, textAlign: 'center',
  },
  podiumYouBadge: {
    fontSize: 10, fontWeight: '800', color: colors.brand,
    backgroundColor: colors.brandLight, borderRadius: 8,
    paddingHorizontal: 6, paddingVertical: 1, marginBottom: 4,
  },
  podiumPoints:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  podiumCoinImg: { width: 14, height: 14 },
  podiumScore:   { fontSize: 12, fontWeight: '700', color: colors.brandDark },

  // ── List ────────────────────────────────────────────────────
  listCard: {
    backgroundColor: colors.white, borderRadius: radius.xl,
    borderWidth: 1.5, borderColor: colors.border, overflow: 'hidden',
    shadowColor: colors.brandDark, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  listRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: spacing.md, gap: 10,
  },
  listRowBorder:   { borderBottomWidth: 1, borderBottomColor: colors.border },
  currentUserRow:  { backgroundColor: colors.brandLight },
  listRank:        { width: 24, fontSize: 13, fontWeight: '800', color: colors.textMuted, textAlign: 'center' },
  listAvatar: {
    width: 38, height: 38, borderRadius: 19,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden',
  },
  listAvatarMe:   { borderColor: colors.brand, borderWidth: 2 },
  listAvatarFull: { width: '100%', height: '100%' },
  listAvatarImg:  { width: '80%', height: '80%' },
  listName:        { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  currentUserName: { color: colors.brandDark, fontWeight: '700' },
  listRight:       { flexDirection: 'row', alignItems: 'center', gap: 4 },
  listCoinImg:     { width: 18, height: 18 },
  listScore:       { fontSize: 14, fontWeight: '700', color: colors.brandDark },

  // ── Bottom Nav ──────────────────────────────────────────────
  bottomNav: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  navItem:     { width: 56, height: 56, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  navActive:   { backgroundColor: colors.brandLight },
  navGameImg:  { width: 44, height: 44 },
  navAvatarWrap: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.brand },
  navAvatarImg:  { width: '100%', height: '100%' },
});
