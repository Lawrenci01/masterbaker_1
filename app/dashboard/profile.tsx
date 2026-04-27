// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../components/src/context/AuthContext';
import { colors, spacing, radius } from '../../components/src/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName =
    user?.firstname  ||
    user?.firstName  ||
    user?.first_name ||
    user?.name?.split(' ')[0] ||
    user?.username   ||
    user?.email?.split('@')[0] ||
    'Chef';

  const fullName =
    (user?.firstname && user?.lastname)
      ? `${user.firstname} ${user.lastname}`
      : (user?.firstName && user?.lastName)
        ? `${user.firstName} ${user.lastName}`
        : user?.name || displayName;

  const handleLogout = () => {
    Alert.alert(
      'Log out',
      'Are you sure you want to log out?',
      [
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
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => router.back()}>
          <Text style={styles.headerIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.brand}>MasterBakes</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarEmoji}>👤</Text>
        </View>

        <Text style={styles.fullName}>{fullName}</Text>
        {user?.email && (
          <Text style={styles.email}>{user.email}</Text>
        )}
        {user?.role && (
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user.role}</Text>
          </View>
        )}

        {/* Info cards */}
        <View style={styles.infoCard}>
          <Row label="Name"  value={fullName} />
          <Row label="Email" value={user?.email || '—'} />
          <Row label="Role"  value={user?.role  || '—'} last={!user?.grade_level && !user?.section} />
          {user?.grade_level && (
            <Row label="Grade"   value={user.grade_level} last={!user?.section} />
          )}
          {user?.section && (
            <Row label="Section" value={user.section} last />
          )}
        </View>

        {/* Logout */}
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
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value, last }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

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
  headerIcon: { fontSize: 20, color: colors.brandDark },
  brand: {
    fontSize: 18,
    fontWeight: '800',
    fontStyle: 'italic',
    color: colors.brandDark,
    fontFamily: 'serif',
  },

  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },

  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.brandLight,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatarEmoji: { fontSize: 44 },

  fullName: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    fontFamily: 'serif',
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  roleBadge: {
    backgroundColor: colors.brandLight,
    borderRadius: radius.full,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brandDark,
    textTransform: 'capitalize',
  },

  infoCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
    shadowColor: colors.brandDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  rowValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    maxWidth: '65%',
    textAlign: 'right',
  },

  logoutBtn: {
    width: '100%',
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
  logoutText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
