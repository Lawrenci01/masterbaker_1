// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useAuth } from '../../components/src/context/AuthContext';
import { colors, spacing, radius } from '../../components/src/theme';
import { BrandTitle } from '../../components/src/ui';

const IMG = {
  baker: require('../../assets/images/baker.png'),
};

function SettingRow({ icon, label, value, onPress, rightEl, last }) {
  return (
    <TouchableOpacity
      style={[styles.row, !last && styles.rowBorder]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <View style={styles.rowLeft}>
        <View style={styles.rowIconWrap}>
          <Ionicons name={icon} size={18} color={colors.brand} />
        </View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      {rightEl ?? (
        onPress
          ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          : <Text style={styles.rowValue}>{value}</Text>
      )}
    </TouchableOpacity>
  );
}

function SectionCard({ title, children }) {
  return (
    <View style={styles.section}>
      {title && <Text style={styles.sectionTitle}>{title}</Text>}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout, profileImage, updateProfileImage } = useAuth();
  const [notifications, setNotifications] = useState(true);
  const [loggingOut,    setLoggingOut]    = useState(false);

  const fullName =
    user?.name ||
    ((user?.firstname ?? user?.firstName)
      ? `${user?.firstname ?? user?.firstName} ${user?.lastname ?? user?.lastName ?? ''}`.trim()
      : null) ||
    user?.username ||
    user?.email?.split('@')[0] ||
    'Chef';

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.1,
      base64: true,
    });

    if (!result.canceled) {
      try {
        const { uri } = result.assets[0];
        
        const manipulated = await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 200, height: 200 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        await updateProfileImage(manipulated.uri);
      } catch (err) {
        console.warn('[pickImage] Manipulation failed:', err);
        Alert.alert('Error', 'Failed to process image.');
      }
    }
  };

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

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/dashboard')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color={colors.brandDark} />
        </TouchableOpacity>
        <BrandTitle />
        <View style={styles.headerBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile summary ───────────────────────────── */}
        <View style={styles.profileBanner}>
          <TouchableOpacity onPress={pickImage} style={styles.bannerAvatar}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatarFull} />
            ) : (
              <Image source={IMG.baker} style={styles.bannerAvatarImg} resizeMode="contain" />
            )}
          </TouchableOpacity>
          <View style={styles.bannerInfo}>
            <Text style={styles.bannerName}>{fullName}</Text>
            {user?.email && <Text style={styles.bannerEmail}>{user.email}</Text>}
            {user?.role && (
              <View style={styles.rolePill}>
                <Text style={styles.roleText}>{user.role}</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Account ──────────────────────────────────── */}
        <SectionCard title="Account">
          <SettingRow
            icon="person-outline"
            label="Display Name"
            value={fullName}
          />
          <SettingRow
            icon="mail-outline"
            label="Email"
            value={user?.email || '—'}
          />
          <SettingRow
            icon="lock-closed-outline"
            label="Change Password"
            onPress={() =>
              Alert.alert('Change Password', 'Password reset will be sent to your email.')
            }
            last
          />
        </SectionCard>

        {/* ── Preferences ──────────────────────────────── */}
        <SectionCard title="Preferences">
          <SettingRow
            icon="notifications-outline"
            label="Notifications"
            rightEl={
              <Switch
                value={notifications}
                onValueChange={setNotifications}
                trackColor={{ false: colors.border, true: colors.brand }}
                thumbColor={colors.white}
              />
            }
            last
          />
        </SectionCard>

        {/* ── About ────────────────────────────────────── */}
        <SectionCard title="About">
          <SettingRow
            icon="information-circle-outline"
            label="App Version"
            value="1.0.0"
          />
          <SettingRow
            icon="shield-checkmark-outline"
            label="Privacy Policy"
            onPress={() =>
              Alert.alert('Privacy Policy', 'Available at masterbaker.app/privacy')
            }
          />
          <SettingRow
            icon="document-text-outline"
            label="Terms of Service"
            onPress={() =>
              Alert.alert('Terms of Service', 'Available at masterbaker.app/terms')
            }
            last
          />
        </SectionCard>

        {/* ── Logout ───────────────────────────────────── */}
        <TouchableOpacity
          style={styles.logoutBtn}
          activeOpacity={0.82}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut
            ? <ActivityIndicator color={colors.white} />
            : (
              <View style={styles.logoutInner}>
                <Ionicons name="log-out-outline" size={20} color={colors.white} />
                <Text style={styles.logoutText}>Log out</Text>
              </View>
            )
          }
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: 16,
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
  headerBtn: { width: 36, alignItems: 'center' },

  profileBanner: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  bannerAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brandLight,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  bannerAvatarImg: { width: '80%', height: '80%' },
  avatarFull: { width: '100%', height: '100%' },
  bannerInfo: { flex: 1, gap: 3 },
  bannerName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  bannerEmail: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
  },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brandDark,
    textTransform: 'capitalize',
  },

  section: { gap: 6 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 1,
    paddingHorizontal: 4,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rowIconWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.brandLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  rowValue: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
    maxWidth: '40%',
    textAlign: 'right',
  },

  logoutBtn: {
    backgroundColor: colors.error,
    borderRadius: radius.full,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.error,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  logoutInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoutText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
