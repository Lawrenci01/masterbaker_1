// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../components/src/context/AuthContext';
import { achievementsApi } from '../../components/src/api/progress';
import { getAchievementIcon } from '../../components/src/achievements';
import { colors, spacing, radius } from '../../components/src/theme';
import { BrandTitle } from '../../components/src/ui';

const getUserId  = (u) => u?.id ?? u?.user_id ?? u?.student_id ?? u?.uid ?? null;
const achKey     = (uid) => uid ? `userAchievements_${uid}` : 'userAchievements';

const IMG = {
  baker: require('../../assets/images/baker.png'),
  gameCtrl: require('../../assets/images/game-controller.png'),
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


export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, profileImage, updateProfileImage } = useAuth();
  const uid = getUserId(user);
  const [loggingOut,    setLoggingOut]    = useState(false);
  const [achievements,  setAchievements]  = useState([]);
  const [loadingAch,    setLoadingAch]    = useState(true);
  const [expanded,      setExpanded]      = useState(false);
  const [uploadingImg,  setUploadingImg]  = useState(false);

  useFocusEffect(
    useCallback(() => {
      setLoadingAch(true);
      Promise.allSettled([
        achievementsApi.getMine(),
        AsyncStorage.getItem(achKey(uid)),
      ]).then(([apiRes, localStored]) => {
        const apiList = apiRes.status === 'fulfilled'
          ? (Array.isArray(apiRes.value)
              ? apiRes.value
              : (apiRes.value?.badges ?? apiRes.value?.achievements ?? apiRes.value?.data ?? apiRes.value?.student_achievements ?? []))
          : [];
        const rawLocal = localStored.status === 'fulfilled' && localStored.value
          ? JSON.parse(localStored.value)
          : [];

        // Strip out stale numeric badge IDs (old auto-awarded "Perfect Score", "First Win" etc.)
        // Real game achievements always have string slug IDs.
        const localList = rawLocal.filter((m) => {
          const id = m.id ?? m.name ?? m.badge_id;
          return id !== undefined && id !== null && isNaN(Number(String(id)));
        });

        // Local list is source of truth for counts; API fills in any server-only ones.
        const merged = [...localList];
        for (const a of apiList) {
          const aid = a.id ?? a.name ?? a.slug ?? a.achievement_id;
          if (aid !== undefined && aid !== null && !merged.find((m) =>
            (m.id ?? m.name) === aid
          )) {
            merged.push({ ...a, id: aid, count: a.count ?? 1 });
          }
        }

        // Persist cleaned list back (removes old numeric entries permanently)
        if (uid && merged.length !== rawLocal.length) {
          AsyncStorage.setItem(achKey(uid), JSON.stringify(merged)).catch(() => {});
        }
        
        setAchievements(merged);
      }).catch(() => {}).finally(() => setLoadingAch(false));
    }, [uid])
  );

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.1,
      base64: true,
    });

    if (!result.canceled) {
      setUploadingImg(true);
      try {
        const { uri } = result.assets[0];
        
        // Resize to a tiny 200x200 image. 
        // This makes the upload instant and avoids parsing errors.
        const manipulated = await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 200, height: 200 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        await updateProfileImage(manipulated.uri);
      } catch (err) {
        console.warn('[pickImage] Manipulation failed:', err);
        Alert.alert('Error', 'Failed to process image.');
      } finally {
        setUploadingImg(false);
      }
    }
  };

  const fullName =
    user?.name ||
    ((user?.firstname || user?.firstName) 
      ? `${user?.firstname ?? user?.firstName} ${user?.lastname ?? user?.lastName ?? ''}`.trim()
      : user?.username || 'Chef');

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          await logout();
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const visibleAchievements = expanded ? achievements : achievements.slice(0, 4);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.headerBtn} 
          onPress={() => expanded ? setExpanded(false) : router.replace('/dashboard')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <BrandTitle />
        <TouchableOpacity
          style={styles.headerBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={() => router.push('/dashboard/settings')}
        >
          <Ionicons name="settings-outline" size={24} color={colors.brandDark} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card — Hidden when expanded */}
        {!expanded && (
          <View style={styles.profileCard}>
            <View style={styles.profileMain}>
              <TouchableOpacity onPress={pickImage} style={styles.avatarWrap} disabled={uploadingImg}>
                {profileImage ? (
                  <Image source={{ uri: profileImage }} style={styles.avatarFull} />
                ) : (
                  <Image source={IMG.baker} style={styles.avatarImg} resizeMode="contain" />
                )}
                {uploadingImg && (
                  <View style={styles.avatarUploadOverlay}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName} numberOfLines={1}>{fullName}</Text>
                <TouchableOpacity style={styles.editBtn} onPress={pickImage}>
                  <Ionicons name="pencil" size={14} color={colors.brand} />
                  <Text style={styles.editBtnText}>Edit Profile</Text>
                </TouchableOpacity>
                <View style={styles.badgeRow}>
                  {achievements.length > 0 ? (
                    achievements.slice(0, 3).map((ach) => (
                      <View key={ach.id} style={styles.headerBadge}>
                        <Image 
                          source={getAchievementIcon(ach.id)} 
                          style={styles.headerBadgeImg} 
                          resizeMode="contain" 
                        />
                      </View>
                    ))
                  ) : (
                    <View style={styles.noBadgePill}>
                      <Ionicons name="trophy-outline" size={18} color="#D2B48C" />
                    </View>
                  )}
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Achievements Card */}
        <View style={[styles.achievementsCard, expanded && styles.achievementsCardExpanded]}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          {loadingAch ? (
            <ActivityIndicator color={colors.brand} style={{ marginVertical: 20 }} />
          ) : achievements.length === 0 ? (
            <View style={styles.achEmpty}>
              <Ionicons name="trophy-outline" size={40} color={colors.border} />
              <Text style={styles.achEmptyTitle}>No achievements yet</Text>
              <Text style={styles.achEmptyDesc}>Complete lessons and games to earn your first achievement!</Text>
            </View>
          ) : (
            visibleAchievements.map((ach) => (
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
          {!expanded && achievements.length > 4 && (
            <TouchableOpacity style={styles.seeMoreBtn} onPress={() => setExpanded(true)}>
              <Text style={styles.seeMoreText}>See More...</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Logout Button — Hidden when expanded */}
        {!expanded && (
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.82}
            onPress={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut
              ? <ActivityIndicator color={colors.white} />
              : <Text style={styles.logoutText}>Log out</Text>
            }
          </TouchableOpacity>
        )}
      </ScrollView>

      <BottomNav router={router} activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xl, gap: 20 },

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

  // Profile Card
  profileCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  profileMain: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  avatarWrap: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#F5E6D8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  avatarImg: { width: '80%', height: '80%' },
  avatarFull: { width: '100%', height: '100%' },
  avatarUploadOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center',
  },
  profileInfo: { flex: 1, gap: 6 },
  profileName: { fontSize: 22, fontWeight: '800', color: colors.text, fontFamily: 'serif' },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editBtnText: { fontSize: 14, color: colors.brand, fontWeight: '600' },
  badgeRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  headerBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FDF7F0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E9D7C3',
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  headerBadgeImg: {
    width: 38,
    height: 38,
  },
  noBadgePill: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F5EDE0',
    justifyContent: 'center',
    alignItems: 'center',
    borderStyle: 'dashed',
    borderWidth: 1.5,
    borderColor: '#D2B48C',
  },

  // Achievements Card
  achievementsCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  achievementsCardExpanded: {
    minHeight: '100%',
    paddingTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 20,
    fontFamily: 'serif',
  },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5EDE0',
    borderRadius: radius.xl,
    padding: 14,
    marginBottom: 12,
    gap: 14,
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
  achEmpty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  achEmptyTitle: { fontSize: 15, fontWeight: '700', color: colors.textMuted },
  achEmptyDesc: { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  achInfo: { flex: 1 },
  achTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 2 },
  achDesc: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  achCountBadge: {
    backgroundColor: colors.brandDark,
    borderRadius: radius.full,
    paddingHorizontal: 8, paddingVertical: 3,
    minWidth: 32, alignItems: 'center',
  },
  achCountText: { fontSize: 12, fontWeight: '900', color: colors.white },
  seeMoreBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.full,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  seeMoreText: { color: colors.white, fontWeight: '800', fontSize: 16 },

  logoutBtn: {
    backgroundColor: '#E05252',
    borderRadius: radius.full,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#E05252',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  logoutText: { color: colors.white, fontSize: 17, fontWeight: '800' },

  // Bottom Nav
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
