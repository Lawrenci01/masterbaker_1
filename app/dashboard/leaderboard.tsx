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
import { useAuth } from '../../components/src/context/AuthContext';
import { gamificationApi } from '../../components/src/api/progress';
import { colors, spacing, radius } from '../../components/src/theme';

const AVATAR_COLORS = ['#F4A261','#A8DADC','#8BC34A','#E8A0BF','#B0C4DE','#DDA0DD','#90EE90','#FFD700','#FFA07A','#C8824A'];
const MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉' };
const PODIUM_BG = { 1: '#FFF3C4', 2: '#E8F0F8', 3: '#F0F5E8' };
const PODIUM_BORDER = { 1: '#F5A623', 2: '#A8C4DC', 3: '#8BC34A' };

const clean = (v) => (v && v !== 'null' && v !== 'undefined' ? v : null);

const resolveName = (entry) =>
  entry?.name ??
  (entry?.firstname || entry?.firstName
    ? `${entry.firstname ?? entry.firstName} ${entry.lastname ?? entry.lastName ?? ''}`.trim()
    : null) ??
  entry?.username ??
  `Student ${entry?.rank ?? ''}`;

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, coins } = useAuth();
  const [entries,  setEntries]  = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    gamificationApi.getLeaderboard()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.leaderboard ?? res?.data ?? []);
        const ranked = list.map((e, i) => ({
          ...e,
          rank:   e.rank   ?? i + 1,
          points: e.points ?? e.total_points ?? e.score ?? 0,
          color:  AVATAR_COLORS[i % AVATAR_COLORS.length],
        }));
        setEntries(ranked);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const displayName =
    clean(user?.firstname) ||
    clean(user?.firstName) ||
    clean(user?.first_name) ||
    clean(user?.name?.split(' ')[0]) ||
    'You';

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;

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

      {/* Title row with back button */}
      <View style={styles.titleRow}>
        <TouchableOpacity onPress={() => router.replace('/dashboard')} style={styles.backBtn}>
          <Text style={styles.backText}>{'<'}</Text>
        </TouchableOpacity>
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
                  return (
                    <View
                      key={entry.rank}
                      style={[
                        styles.podiumCard,
                        { backgroundColor: PODIUM_BG[entry.rank], borderColor: PODIUM_BORDER[entry.rank] },
                        isFirst && styles.podiumCardFirst,
                      ]}
                    >
                      <Text style={styles.podiumMedal}>{MEDAL[entry.rank]}</Text>
                      <View style={[styles.podiumAvatar, { backgroundColor: entry.color }]}>
                        <Text style={styles.podiumAvatarText}>👤</Text>
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {resolveName(entry).split(' ')[0]}
                      </Text>
                      <View style={styles.podiumPoints}>
                        <Text style={styles.podiumCoin}>🪙</Text>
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
                {rest.map((entry, index) => (
                  <View
                    key={entry.rank}
                    style={[styles.listRow, index < rest.length - 1 && styles.listRowBorder]}
                  >
                    <Text style={styles.listRank}>{entry.rank}</Text>
                    <View style={[styles.listAvatar, { backgroundColor: entry.color }]}>
                      <Text style={styles.listAvatarText}>👤</Text>
                    </View>
                    <Text style={styles.listName}>{resolveName(entry)}</Text>
                    <View style={styles.listRight}>
                      <Text style={styles.listCoin}>🪙</Text>
                      <Text style={styles.listScore}>{entry.points.toLocaleString()}</Text>
                    </View>
                  </View>
                ))}

                {/* Current user row */}
                <View style={[styles.listRow, styles.currentUserRow]}>
                  <Text style={styles.listRank}>—</Text>
                  <View style={[styles.listAvatar, { backgroundColor: colors.brand }]}>
                    <Text style={styles.listAvatarText}>🧑‍🍳</Text>
                  </View>
                  <Text style={[styles.listName, styles.currentUserName]}>{displayName} (You)</Text>
                  <View style={styles.listRight}>
                    <Text style={styles.listCoin}>🪙</Text>
                    <Text style={[styles.listScore, { color: colors.brand }]}>{coins}</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Empty state */}
            {entries.length === 0 && (
              <Text style={styles.emptyText}>No leaderboard data yet.</Text>
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.replace('/dashboard/game-activities')}
        >
          <Text style={styles.navIcon}>🎮</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.navItem, styles.navActive]}>
          <Text style={styles.navIcon}>📋</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.replace('/dashboard/profile')}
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
    paddingBottom: spacing.lg,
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

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: 14,
    paddingBottom: 4,
    gap: 6,
  },
  backBtn: { paddingRight: 4, paddingVertical: 4 },
  backText: { fontSize: 22, fontWeight: '700', color: colors.brandDark },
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

  podiumRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 10,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  podiumCard: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.xl,
    borderWidth: 2,
    paddingVertical: 12,
    paddingHorizontal: 6,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  podiumCardFirst: {
    paddingTop: 20,
    marginBottom: 16,
    shadowOpacity: 0.14,
    elevation: 4,
  },
  podiumMedal: { fontSize: 24, marginBottom: 6 },
  podiumAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  podiumAvatarText: { fontSize: 26 },
  podiumName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
    textAlign: 'center',
  },
  podiumPoints: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  podiumCoin: { fontSize: 11 },
  podiumScore: { fontSize: 12, fontWeight: '700', color: colors.brandDark },

  listCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    gap: 10,
  },
  listRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  currentUserRow: {
    backgroundColor: colors.brandLight,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  listRank: { width: 24, fontSize: 13, fontWeight: '800', color: colors.textMuted, textAlign: 'center' },
  listAvatar: {
    width: 38, height: 38, borderRadius: 19,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)',
  },
  listAvatarText: { fontSize: 20 },
  listName: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  currentUserName: { color: colors.brandDark, fontWeight: '700' },
  listRight: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  listCoin: { fontSize: 13 },
  listScore: { fontSize: 14, fontWeight: '700', color: colors.brandDark },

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
    width: 56, height: 56,
    borderRadius: radius.md,
    justifyContent: 'center', alignItems: 'center',
  },
  navActive: { backgroundColor: colors.brandLight },
  navIcon: { fontSize: 28 },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
    color: colors.textMuted,
    fontWeight: '600',
  },
});
