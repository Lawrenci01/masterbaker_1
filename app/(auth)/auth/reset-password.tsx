// @ts-nocheck
import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { authApi } from '../../../components/src/api/auth';
import {
  FormInput,
  PrimaryButton,
  PasswordStrength,
  SuccessCard,
  BackButton,
  Icon,
  Alert,
} from '../../../components/src/ui';
import { colors, spacing, radius } from '../../../components/src/theme';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const confirmRef = useRef(null);

  const handleSubmit = async () => {
    setApiError('');
    const errs = {};
    if (password.length < 8) errs.password = 'Minimum 8 characters required.';
    if (password !== confirm) errs.confirm = 'Passwords do not match.';
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.brandTitle}>MasterBaker</Text>
          <View style={styles.card}>
            <SuccessCard
              title="Password updated!"
              message="Your password has been reset successfully. You can now sign in with your new password."
              buttonLabel="Sign in"
              onPress={() => router.replace('/auth/login')}
            />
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
        <BackButton onPress={() => router.replace('/auth/login')} label="Sign in" />

        <Text style={styles.brandTitle}>MasterBaker</Text>

        <View style={styles.card}>
          <View style={styles.headerSection}>
            <Text style={styles.tagline}>NEW PASSWORD</Text>
            <Text style={styles.title}>Reset your password</Text>
            <Text style={styles.subtitle}>Choose a strong password for your account.</Text>
          </View>

          <Alert type="error" message={apiError} />

          <FormInput
            label="New password"
            placeholder="Min. 8 characters"
            value={password}
            onChangeText={(v) => { setPassword(v); setErrors((p) => ({ ...p, password: '' })); }}
            icon={Icon.Lock}
            error={errors.password}
            secureTextEntry
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <PasswordStrength password={password} />

          <View style={{ marginTop: 16 }}>
            <FormInput
              inputRef={confirmRef}
              label="Confirm new password"
              placeholder="Repeat your password"
              value={confirm}
              onChangeText={(v) => { setConfirm(v); setErrors((p) => ({ ...p, confirm: '' })); }}
              icon={Icon.Lock}
              error={errors.confirm}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />
          </View>

          <PrimaryButton loading={loading} onPress={handleSubmit}>
            Update password
          </PrimaryButton>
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
    paddingTop: 52,
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.brandDark,
    fontStyle: 'italic',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: spacing.lg,
    fontFamily: 'serif',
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
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 20,
  },
});
