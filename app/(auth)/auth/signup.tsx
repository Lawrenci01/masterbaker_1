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
import { authApi } from '../../../components/src/api/auth';
import {
  FormInput,
  PrimaryButton,
  LinkButton,
  PasswordStrength,
  RoleSelector,
  SuccessCard,
  BackButton,
  Icon,
  Alert,
} from '../../../components/src/ui';
import { colors, spacing, radius } from '../../../components/src/theme';
import { BAKER_BASE64 } from '../../../assets/images/bakerBase64';

export default function SignupScreen() {
  const router = useRouter();
  const [role, setRole] = useState('Student');
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '',
    password: '', confirm: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const lastNameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const set = (field) => (value) => {
    setForm((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.firstName.trim()) e.firstName = 'First name is required.';
    if (!form.lastName.trim()) e.lastName = 'Last name is required.';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email address.';
    if (form.password.length < 8) e.password = 'Minimum 8 characters required.';
    if (form.password !== form.confirm) e.confirm = 'Passwords do not match.';
    return e;
  };

  const handleSubmit = async () => {
    setApiError('');
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setLoading(true);

    const payload = {
      firstname: form.firstName,
      lastname:  form.lastName,
      email:     form.email,
      password:  form.password,
      role,
    };

    try {
      await authApi.register(payload);
      setSuccess(true);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <View style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.topRow}>
            <Text style={styles.brandTitle}>MasterBaker</Text>
          </View>
          <View style={styles.card}>
            <SuccessCard
              title="Account created!"
              message="Welcome to MasterBaker LMS! Check your inbox for a welcome email and start learning today."
              buttonLabel="Sign in now"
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
        showsVerticalScrollIndicator={false}
      >
        <BackButton onPress={() => router.back()} label="Sign in" />

        {/* Brand header — compact on signup */}
        <View style={styles.topRow}>
          <Text style={styles.brandTitle}>MasterBaker</Text>
        </View>

        <View style={styles.card}>
          <Alert type="error" message={apiError} />

          <RoleSelector value={role} onChange={setRole} />

          <View style={styles.row}>
            <View style={styles.halfField}>
              <FormInput
                label="First name"
                placeholder="Juan"
                value={form.firstName}
                onChangeText={set('firstName')}
                icon={Icon.User}
                error={errors.firstName}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => lastNameRef.current?.focus()}
              />
            </View>
            <View style={styles.halfField}>
              <FormInput
                inputRef={lastNameRef}
                label="Last name"
                placeholder="Tamad"
                value={form.lastName}
                onChangeText={set('lastName')}
                icon={Icon.User}
                error={errors.lastName}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
            </View>
          </View>

          <FormInput
            inputRef={emailRef}
            label="Email Address"
            placeholder="you@gmail.com"
            value={form.email}
            onChangeText={set('email')}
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
            placeholder="Min. of 8 characters"
            value={form.password}
            onChangeText={set('password')}
            icon={Icon.Lock}
            error={errors.password}
            secureTextEntry
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <PasswordStrength password={form.password} />

          <View style={{ marginTop: 16 }}>
            <FormInput
              inputRef={confirmRef}
              label="Confirm Password"
              placeholder="Repeat your password"
              value={form.confirm}
              onChangeText={set('confirm')}
              icon={Icon.Lock}
              error={errors.confirm}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />
          </View>

          <PrimaryButton loading={loading} onPress={handleSubmit}>
            Register
          </PrimaryButton>

          <Text style={styles.footerText}>
            Already have an account?{' '}
            <LinkButton onPress={() => router.push('/auth/login')}>Sign in</LinkButton>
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
    paddingTop: 40,
  },
  topRow: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  brandTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.brandDark,
    fontStyle: 'italic',
    letterSpacing: 1,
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
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 20,
  },
});
