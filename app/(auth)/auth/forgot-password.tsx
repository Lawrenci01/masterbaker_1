// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../../components/src/api/auth';
import { FormInput, PrimaryButton, LinkButton, BackButton, Icon, Alert } from '../../../components/src/ui';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BAKER_BASE64 } from '../../../assets/images/bakerBase64';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    setApiError('');
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.topRow}>
            <Text style={styles.brandTitle}>MasterBaker</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.successContainer}>
              <View style={styles.successIcon}>
                <Ionicons name="mail-outline" size={32} color={colors.brand} />
              </View>
              <Text style={styles.successTitle}>Check your inbox</Text>
              <Text style={styles.successMessage}>
                We've sent a password reset link to
              </Text>
              <Text style={styles.emailHighlight}>{email}</Text>
              <Text style={styles.expireText}>
                The link expires in 1 hour. Didn't receive it?{' '}
                <LinkButton onPress={() => setSent(false)}>Resend</LinkButton>
              </Text>
              <PrimaryButton onPress={() => router.push('/auth/login')}>
                Back to sign in
              </PrimaryButton>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <BackButton onPress={() => router.back()} label="Sign in" />

        {/* Compact header with baker illustration */}
        <View style={styles.header}>
          <Text style={styles.brandTitle}>MasterBaker</Text>
          <View style={styles.bakerWrapper}>
            <Image
              source={{ uri: BAKER_BASE64 }}
              style={styles.bakerImage}
              resizeMode="contain"
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.headerSection}>
            <Text style={styles.tagline}>ACCOUNT RECOVERY</Text>
            <Text style={styles.title}>Forgot your{'\n'}password?</Text>
            <Text style={styles.subtitle}>
              Enter your registered email and we'll send you a reset link.
            </Text>
          </View>

          <Alert type="error" message={apiError} />

          <FormInput
            label="Email Address"
            placeholder="you@gmail.com"
            value={email}
            onChangeText={(v) => { setEmail(v); setErrors({}); }}
            icon={Icon.Mail}
            error={errors.email}
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          <PrimaryButton loading={loading} onPress={handleSubmit}>
            Send reset link
          </PrimaryButton>

          <Text style={styles.footerText}>
            Remember it now?{' '}
            <LinkButton onPress={() => router.push('/auth/login')}>Sign in</LinkButton>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.brandDark,
    fontStyle: 'italic',
    letterSpacing: 1,
    marginBottom: spacing.md,
    fontFamily: 'serif',
  },
  bakerWrapper: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bakerImage: {
    width: 100,
    height: 100,
  },
  topRow: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    shadowColor: '#8B5E3C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
  },
  headerSection: { marginBottom: 24 },
  tagline: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.brand,
    marginBottom: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 8,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 20,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 20,
  },
  successContainer: { alignItems: 'center', paddingVertical: spacing.lg },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  successIconText: { fontSize: 32, color: colors.brand },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emailHighlight: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.brandDark,
    marginBottom: 12,
  },
  expireText: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
    maxWidth: 280,
  },
});
