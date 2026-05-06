// @ts-nocheck
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  RefreshControl,
  Modal,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../components/src/context/AuthContext';
import { studentApi } from '../../components/src/api/student';
import { colors, spacing, radius } from '../../components/src/theme';

const IMG = {
  coin:     require('../../assets/images/coin.png'),
  baker:    require('../../assets/images/baker.png'),
  gameCtrl: require('../../assets/images/game-controller.png'),
};

const AVATAR_COLORS = ['#F4A261','#A8DADC','#8BC34A','#E8A0BF','#B0C4DE','#DDA0DD','#90EE90','#FFD700','#FFA07A','#C8824A'];
const MEDAL         = { 1: '🥇', 2: '🥈', 3: '🥉' };
const PODIUM_BG     = { 1: '#FFF3C4', 2: '#E8F0F8', 3: '#F0F5E8' };
const PODIUM_BORDER = { 1: '#F5A623', 2: '#A8C4DC', 3: '#8BC34A' };

const getTier = (pts) => {
  if (pts >= 25000) return { label: 'Master Baker',   color: '#F5A623' };
  if (pts >= 10000) return { label: 'Senior Baker',   color: '#C8824A' };
  if (pts >=  5000) return { label: 'Baker',          color: '#8BC34A' };
  if (pts >=  1000) return { label: 'Junior Baker',   color: '#A8DADC' };
  return               { label: 'Apprentice Baker', color: '#B0C4DE' };
};

const resolveName = (e) =>
  e?.name ??
  (e?.firstname || e?.firstName
    ? `${e.firstname ?? e.firstName} ${e.lastname ?? e.lastName ?? ''}`.trim()
    : null) ??
  e?.username ??
  `Student ${e?.rank ?? ''}`;

// ── Profile modal ──────────────────────────────────────────────────────────────
function ProfileModal({ entry, onClose, myProfileImage, isMe }) {
  if (!entry) return null;

  const tier       = getTier(entry.points);
  const avatarUri  = isMe ? (myProfileImage || entry.avatar) : entry.avatar;
  const medal      = MEDAL[entry.rank] ?? null;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>

          {/* Close button */}
          <TouchableOpacity style={styles.modalClose} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Avatar */}
          <View style={[styles.modalAvatarRing, { borderColor: tier.color }]}>
            <View style={[styles.modalAvatar, { backgroundColor: isMe ? colors.brandLight : entry.color }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.modalAvatarImg} />
              ) : isMe ? (
                <Image source={IMG.baker} style={styles.modalAvatarDefault} resizeMode="contain" />
              ) : (
                <Ionicons name="person" size={48} color="#fff" />
              )}
            </View>
          </View>

          {/* Medal (top 3 only) */}
          {medal && <Text style={styles.modalMedal}>{medal}</Text>}

          {/* Name */}
          <Text style={styles.modalName}>{entry.name}</Text>
          {isMe && (
            <View style={styles.modalYouBadge}>
              <Text style={styles.modalYouText}>That&apos;s you!</Text>
            </View>
          )}

          {/* Rank */}
          <View style={styles.modalRankRow}>
            <View style={[styles.modalRankBadge, { backgroundColor: tier.color + '22', borderColor: tier.color }]}>
              <Text style={[styles.modalRankText, { color: tier.color }]}>Rank #{entry.rank}</Text>
            </View>
          </View>

          {/* Tier */}
          <View style={[styles.modalTierBadge, { backgroundColor: tier.color + '18' }]}>
            <Text style={[styles.modalTierText, { color: tier.color }]}>{tier.label}</Text>
          </View>

          {/* Points */}
          <View style={styles.modalPointsRow}>
            <Image source={IMG.coin} style={styles.modalCoin} />
            <Text style={styles.modalPoints}>{entry.points.toLocaleString()}</Text>
            <Text style={styles.modalPointsLabel}> coins</Text>
          </View>

          {/* Stats row */}
          {entry.games_played > 0 && (
            <View style={styles.modalStatsRow}>
              <Ionicons name="game-controller-outline" size={14} color={colors.textMuted} />
              <Text style={styles.modalStatText}>{entry.games_played} games played</Text>
            </View>
          )}

          {/* Divider */}
          <View style={styles.modalDivider} />

          {/* Close pill */}
          <TouchableOpacity style={styles.modalCloseBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.modalCloseBtnText}>Close</Text>
          </TouchableOpacity>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Bottom Nav ─────────────────────────────────────────────────────────────────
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

// ── Main screen ────────────────────────────────────────────────────────────────
export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, coins, profileImage } = useAuth();
  const [entries,      setEntries]      = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  // Persists avatars across re-fetches so they never flash away during the 2500ms refresh
  const avatarCacheRef = useRef({});

  const displayName =
    user?.firstname ?? user?.firstName ?? user?.first_name ??
    user?.name?.split(' ')[0] ?? 'You';

  const buildEntries = useCallback((list) => {
    const cache     = avatarCacheRef.current;
    const currentId = user?.id ?? user?.user_id ?? user?.student_id;

    const students = list.filter((e) => {
      const role = (e.role ?? e.user_role ?? e.role_name ?? '').toLowerCase();
      const pts  = e.total_points ?? e.points ?? e.score ?? 0;
      return role !== 'teacher' && pts > 0;
    });

    const sorted = [...students].sort((a, b) =>
      (b.total_points ?? b.points ?? b.score ?? 0) -
      (a.total_points ?? a.points ?? a.score ?? 0)
    );

    return sorted.map((e, i) => {
      const userId = e.user_id ?? e.student_id ?? e.id ?? e._id;
      // avatar_url comes directly from the leaderboard response now;
      // cache fills the gap on the 2500ms re-fetch before the response arrives
      const avatar =
        e.avatar_url ?? e.profile_image_url ?? e.profile_image ?? e.avatar ??
        (userId ? cache[String(userId)] : null) ?? null;
      if (avatar && userId) cache[String(userId)] = avatar;
      return {
        user_id:         userId,
        rank:            e.rank_position ?? e.rank ?? i + 1,
        name:            resolveName(e),
        points:          e.total_points ?? e.points ?? e.score ?? 0,
        games_played:    e.games_played ?? 0,
        is_current_user: !!e.is_current_user || (userId && currentId && String(userId) === String(currentId)),
        color:           AVATAR_COLORS[i % AVATAR_COLORS.length],
        avatar,
      };
    });
  }, [user]);

  const fetchLeaderboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res  = await studentApi.getLeaderboard();
      const list =
        Array.isArray(res)                    ? res :
        Array.isArray(res?.leaderboard)       ? res.leaderboard :
        Array.isArray(res?.data?.leaderboard) ? res.data.leaderboard :
        Array.isArray(res?.data)              ? res.data :
        Array.isArray(res?.students)          ? res.students :
        Array.isArray(res?.users)             ? res.users : [];

      setEntries(buildEntries(list));
    } catch (err) {
      console.error('Leaderboard error:', err);
      setEntries([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [buildEntries]);

  useFocusEffect(useCallback(() => {
    fetchLeaderboard();
    const timer = setTimeout(() => fetchLeaderboard(), 2500);
    return () => clearTimeout(timer);
  }, [fetchLeaderboard]));

  const top3       = entries.slice(0, 3);
  const rest       = entries.slice(3);
  let podiumOrder  = [];
  if (top3.length === 3)      podiumOrder = [top3[1], top3[0], top3[2]];
  else if (top3.length === 2) podiumOrder = [top3[1], top3[0]];
  else                        podiumOrder = top3;

  return (
    <SafeAreaView style={styles.safe}>

      {/* Profile modal */}
      {selectedUser && (
        <ProfileModal
          entry={selectedUser}
          isMe={!!selectedUser.is_current_user}
          myProfileImage={profileImage}
          onClose={() => setSelectedUser(null)}
        />
      )}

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

      <View style={styles.titleRow}>
        <Text style={styles.pageTitle}>LEADERBOARD</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchLeaderboard(true)}
            colors={[colors.brand]}
            tintColor={colors.brand}
          />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.brand} style={{ marginTop: 40 }} />
        ) : entries.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="podium-outline" size={64} color={colors.border} />
            <Text style={styles.emptyTitle}>No rankings yet</Text>
            <Text style={styles.emptyDesc}>Complete game activities to appear on the leaderboard!</Text>
          </View>
        ) : (
          <>
            {/* Podium — top 3 */}
            {podiumOrder.length > 0 && (
              <View style={styles.podiumRow}>
                {podiumOrder.map((entry, idx) => {
                  const isFirst     = entry.rank === 1;
                  const isMe        = !!entry.is_current_user;
                  const visualRank  = entries.findIndex(e => e === entry) + 1;
                  const rankToStyle = entry.rank <= 3 ? entry.rank : visualRank;
                  const cardKey     = entry.user_id ? `podium-${entry.user_id}` : `podium-${entry.rank}-${idx}`;
                  const avatarUri   = isMe ? (profileImage || entry.avatar) : entry.avatar;

                  return (
                    <TouchableOpacity
                      key={cardKey}
                      activeOpacity={0.85}
                      onPress={() => setSelectedUser(entry)}
                      style={[
                        styles.podiumCard,
                        { backgroundColor: PODIUM_BG[rankToStyle] || colors.white, borderColor: PODIUM_BORDER[rankToStyle] || colors.border },
                        isFirst && styles.podiumCardFirst,
                        isMe    && styles.podiumCardMe,
                      ]}
                    >
                      <Text style={styles.podiumMedal}>{MEDAL[rankToStyle] || '🏅'}</Text>
                      <View style={[
                        styles.podiumAvatar,
                        { backgroundColor: isMe ? colors.brandLight : entry.color },
                        avatarUri && styles.podiumAvatarNoBg,
                      ]}>
                        {avatarUri ? (
                          <Image source={{ uri: avatarUri }} style={styles.podiumAvatarFull} />
                        ) : isMe ? (
                          <Image source={IMG.baker} style={styles.podiumAvatarImg} resizeMode="contain" />
                        ) : (
                          <Ionicons name="person" size={26} color="#fff" />
                        )}
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {isMe ? displayName : entry.name.split(' ')[0]}
                      </Text>
                      {isMe && <Text style={styles.podiumYouBadge}>You</Text>}
                      <View style={styles.podiumPoints}>
                        <Image source={IMG.coin} style={styles.podiumCoinImg} />
                        <Text style={styles.podiumScore}>{entry.points.toLocaleString()}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Ranked list (4th and below) */}
            {rest.length > 0 && (
              <View style={styles.listCard}>
                {rest.map((entry, index) => {
                  const isMe      = !!entry.is_current_user;
                  const rowKey    = entry.user_id ?? `rank-${entry.rank}-${index}`;
                  const avatarUri = isMe ? (profileImage || entry.avatar) : entry.avatar;

                  return (
                    <TouchableOpacity
                      key={rowKey}
                      activeOpacity={0.7}
                      onPress={() => setSelectedUser(entry)}
                      style={[
                        styles.listRow,
                        index < rest.length - 1 && styles.listRowBorder,
                        isMe && styles.currentUserRow,
                      ]}
                    >
                      <Text style={styles.listRank}>{entry.rank}</Text>

                      <View style={[
                        styles.listAvatar,
                        avatarUri ? styles.listAvatarNoBg : { backgroundColor: isMe ? colors.brandLight : entry.color },
                        isMe && styles.listAvatarMe,
                      ]}>
                        {avatarUri ? (
                          <Image source={{ uri: avatarUri }} style={styles.listAvatarFull} />
                        ) : isMe ? (
                          <Image source={IMG.baker} style={styles.listAvatarImg} resizeMode="contain" />
                        ) : (
                          <Ionicons name="person" size={18} color="#fff" />
                        )}
                      </View>

                      <Text style={[styles.listName, isMe && styles.currentUserName]} numberOfLines={1}>
                        {isMe ? `${displayName} (You)` : entry.name}
                      </Text>
                      <View style={styles.listRight}>
                        <Image source={IMG.coin} style={styles.listCoinImg} />
                        <Text style={[styles.listScore, isMe && { color: colors.brand }]}>
                          {entry.points.toLocaleString()}
                        </Text>
                      </View>
                    </TouchableOpacity>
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

  titleRow:  { paddingHorizontal: spacing.md, paddingTop: 14, paddingBottom: 4 },
  pageTitle: {
    fontSize: 28, fontWeight: '900', color: colors.brand, letterSpacing: 2,
    textShadowColor: colors.brandDark, textShadowOffset: { width: 2, height: 2 }, textShadowRadius: 0,
  },

  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.textMuted },
  emptyDesc:  { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 20, paddingHorizontal: 32 },

  // Podium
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

  // List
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
  listAvatarNoBg: { backgroundColor: 'transparent' },
  listAvatarMe:   { borderColor: colors.brand, borderWidth: 2 },
  listAvatarFull: { width: '100%', height: '100%' },
  listAvatarImg:  { width: '80%', height: '80%' },
  listName:        { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  currentUserName: { color: colors.brandDark, fontWeight: '700' },
  listRight:       { flexDirection: 'row', alignItems: 'center', gap: 4 },
  listCoinImg:     { width: 18, height: 18 },
  listScore:       { fontSize: 14, fontWeight: '700', color: colors.brandDark },

  // Profile Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center', padding: spacing.lg,
  },
  modalCard: {
    width: '85%', backgroundColor: colors.bg,
    borderRadius: radius.xl, paddingHorizontal: spacing.lg, paddingVertical: spacing.xl,
    alignItems: 'center', gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25, shadowRadius: 20, elevation: 12,
    borderWidth: 1.5, borderColor: colors.border,
  },
  modalClose: {
    position: 'absolute', top: 14, right: 14,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: colors.brandLight, justifyContent: 'center', alignItems: 'center',
  },
  modalAvatarRing: {
    width: 108, height: 108, borderRadius: 54,
    borderWidth: 3, justifyContent: 'center', alignItems: 'center',
    marginBottom: 4,
  },
  modalAvatar: {
    width: 96, height: 96, borderRadius: 48,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  modalAvatarImg:     { width: '100%', height: '100%' },
  modalAvatarDefault: { width: '80%', height: '80%' },
  modalMedal:  { fontSize: 32, marginTop: -10 },
  modalName:   { fontSize: 20, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: 2 },
  modalYouBadge: {
    backgroundColor: colors.brandLight, borderRadius: radius.full,
    paddingHorizontal: 12, paddingVertical: 3,
    borderWidth: 1, borderColor: colors.brand,
  },
  modalYouText:    { fontSize: 12, fontWeight: '700', color: colors.brand },
  modalRankRow:    { flexDirection: 'row', marginTop: 2 },
  modalRankBadge:  {
    borderRadius: radius.full, borderWidth: 1.5,
    paddingHorizontal: 14, paddingVertical: 5,
  },
  modalRankText:   { fontSize: 13, fontWeight: '800' },
  modalTierBadge:  {
    borderRadius: radius.full, paddingHorizontal: 16, paddingVertical: 5, marginTop: 2,
  },
  modalTierText:   { fontSize: 13, fontWeight: '700' },
  modalPointsRow:  { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  modalCoin:       { width: 22, height: 22, marginRight: 6 },
  modalPoints:     { fontSize: 22, fontWeight: '900', color: colors.brandDark },
  modalPointsLabel:{ fontSize: 14, fontWeight: '600', color: colors.textMuted, alignSelf: 'flex-end', marginBottom: 2 },
  modalStatsRow:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  modalStatText:   { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  modalDivider:    { width: '100%', height: 1, backgroundColor: colors.border, marginVertical: 8 },
  modalCloseBtn: {
    width: '100%', backgroundColor: colors.brand, borderRadius: radius.full,
    paddingVertical: 14, alignItems: 'center',
    shadowColor: colors.brand, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25, shadowRadius: 8, elevation: 4,
  },
  modalCloseBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  // Bottom Nav
  bottomNav: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  navItem:       { width: 56, height: 56, borderRadius: radius.md, justifyContent: 'center', alignItems: 'center' },
  navActive:     { backgroundColor: colors.brandLight },
  navGameImg:    { width: 44, height: 44 },
  navAvatarWrap: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.brand },
  navAvatarImg:  { width: '100%', height: '100%' },
});
