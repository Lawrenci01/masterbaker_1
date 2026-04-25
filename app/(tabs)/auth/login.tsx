// @ts-nocheck
import React, { useState, useRef } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi } from '../../../components/src/api/auth';
import { FormInput, PrimaryButton, LinkButton, Icon, Alert } from '../../../components/src/ui';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BAKER_BASE64 } from '../../../assets/images/bakerBase64';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordRef = useRef(null);

  const validate = () => {
    const e = {};
    if (!email || !/\S+@\S+\.\S+/.test(email)) e.email = 'Please enter a valid email address.';
    if (!password) e.password = 'Password is required.';
    return e;
  };

  const handleSubmit = async () => {
    setApiError('');
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setLoading(true);
    try {
      const data = await authApi.login(email, password);
      await AsyncStorage.setItem('accessToken', data.accessToken);
      await AsyncStorage.setItem('refreshToken', data.refreshToken);
      router.replace('/(tabs)');
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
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

        {/* Card */}
        <View style={styles.card}>
          {apiError ? <Alert type="error" message={apiError} /> : null}

          <FormInput
            label="Email"
            placeholder="Email"
            value={email}
            onChangeText={(v) => { setEmail(v); setErrors((p) => ({ ...p, email: '' })); }}
            icon={Icon.Mail}
            error={errors.email}
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <FormInput
            inputRef={passwordRef}
            label="Password"
            placeholder="Password"
            value={password}
            onChangeText={(v) => { setPassword(v); setErrors((p) => ({ ...p, password: '' })); }}
            icon={Icon.Lock}
            error={errors.password}
            secureTextEntry
            autoComplete="password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          <View style={styles.forgotRow}>
            <LinkButton onPress={() => router.push('/auth/forgot-password')}>
              Forgot Password?
            </LinkButton>
          </View>

          <PrimaryButton loading={loading} onPress={handleSubmit}>
            Login
          </PrimaryButton>

          <Text style={styles.footerText}>
            Don't have an account?{' '}
            <LinkButton onPress={() => router.push('/auth/signup')}>Register</LinkButton>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: spacing.lg,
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
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bakerImage: {
    width: 130,
    height: 130,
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
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -8,
    marginBottom: 16,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 20,
  },
});
