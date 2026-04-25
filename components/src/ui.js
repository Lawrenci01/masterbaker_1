// @ts-nocheck
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { colors, radius, spacing } from './theme';

// ─── Icons (SVG-like via Unicode / simple shapes) ───────────────────────────
// Using react-native-vector-icons is recommended in a real project.
// Here we use text-based placeholders for portability.
export const Icon = {
  Mail: '✉',
  Lock: '🔒',
  User: '👤',
  Eye: '👁',
  EyeOff: '🚫',
  ChevronLeft: '←',
  Check: '✓',
  Grid: '⊞',
  Wifi: '◈',
};

// ─── FormInput ───────────────────────────────────────────────────────────────
export function FormInput({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  error,
  icon,
  keyboardType = 'default',
  autoCapitalize = 'none',
  autoComplete,
  returnKeyType,
  onSubmitEditing,
  inputRef,
}) {
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = secureTextEntry;

  return (
    <View style={styles.fieldWrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          focused && styles.inputContainerFocused,
          error && styles.inputContainerError,
        ]}
      >
        {icon && <Text style={styles.inputIcon}>{icon}</Text>}
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {isPassword && (
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            style={styles.eyeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.eyeIcon}>{showPassword ? Icon.Eye : Icon.EyeOff}</Text>
          </TouchableOpacity>
        )}
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

// ─── PrimaryButton ───────────────────────────────────────────────────────────
export function PrimaryButton({ children, onPress, loading, disabled, style }) {
  return (
    <TouchableOpacity
      style={[styles.primaryBtn, (loading || disabled) && styles.primaryBtnDisabled, style]}
      onPress={onPress}
      disabled={loading || disabled}
      activeOpacity={0.82}
    >
      {loading ? (
        <ActivityIndicator color={colors.white} size="small" />
      ) : (
        <Text style={styles.primaryBtnText}>{children}</Text>
      )}
    </TouchableOpacity>
  );
}

// ─── LinkButton ──────────────────────────────────────────────────────────────
export function LinkButton({ children, onPress }) {
  return (
    <Text onPress={onPress} style={styles.linkBtn}>
      {children}
    </Text>
  );
}

// ─── BackButton ──────────────────────────────────────────────────────────────
export function BackButton({ onPress, label = 'Back' }) {
  return (
    <TouchableOpacity style={styles.backBtn} onPress={onPress} activeOpacity={0.7}>
      <Text style={styles.backBtnIcon}>{Icon.ChevronLeft}</Text>
      <Text style={styles.backBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Alert ───────────────────────────────────────────────────────────────────
export function Alert({ type = 'error', message }) {
  if (!message) return null;
  const isError = type === 'error';
  return (
    <View
      style={[
        styles.alert,
        isError ? styles.alertError : styles.alertSuccess,
      ]}
    >
      <Text style={[styles.alertText, isError ? styles.alertTextError : styles.alertTextSuccess]}>
        {message}
      </Text>
    </View>
  );
}

// ─── RoleSelector ────────────────────────────────────────────────────────────
export function RoleSelector({ value, onChange }) {
  const roles = ['Student', 'Teacher'];
  return (
    <View style={styles.roleSelectorWrapper}>
      <Text style={styles.label}>I am a</Text>
      <View style={styles.roleRow}>
        {roles.map((r) => (
          <TouchableOpacity
            key={r}
            style={[styles.roleBtn, value === r && styles.roleBtnActive]}
            onPress={() => onChange(r)}
            activeOpacity={0.8}
          >
            <Text style={[styles.roleBtnText, value === r && styles.roleBtnTextActive]}>
              {r === 'Student' ? '🎓 ' : '👨‍🏫 '}
              {r}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ─── PasswordStrength ────────────────────────────────────────────────────────
export function PasswordStrength({ password }) {
  const getStrength = (pw) => {
    if (!pw) return { level: 0, label: '', color: colors.border };
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { level: 1, label: 'Weak', color: colors.error };
    if (score === 2) return { level: 2, label: 'Fair', color: '#F59E0B' };
    if (score === 3) return { level: 3, label: 'Good', color: '#3B82F6' };
    return { level: 4, label: 'Strong', color: colors.success };
  };

  const { level, label, color } = getStrength(password);

  if (!password) return null;

  return (
    <View style={styles.strengthWrapper}>
      <View style={styles.strengthBars}>
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.strengthBar,
              { backgroundColor: i <= level ? color : colors.border },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.strengthLabel, { color }]}>{label}</Text>
    </View>
  );
}

// ─── SuccessCard ─────────────────────────────────────────────────────────────
export function SuccessCard({ title, message, buttonLabel, onPress }) {
  return (
    <View style={styles.successCard}>
      <View style={styles.successIcon}>
        <Text style={styles.successIconText}>✓</Text>
      </View>
      <Text style={styles.successTitle}>{title}</Text>
      <Text style={styles.successMessage}>{message}</Text>
      <PrimaryButton onPress={onPress} style={{ marginTop: spacing.lg }}>
        {buttonLabel}
      </PrimaryButton>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // FormInput
  fieldWrapper: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 50,
  },
  inputContainerFocused: {
    borderColor: colors.brand,
    backgroundColor: colors.white,
  },
  inputContainerError: {
    borderColor: colors.error,
  },
  inputIcon: {
    fontSize: 15,
    marginRight: 10,
    color: colors.textMuted,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    paddingVertical: 0,
  },
  eyeButton: {
    padding: 4,
  },
  eyeIcon: {
    fontSize: 14,
    color: colors.textMuted,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    marginTop: 4,
    marginLeft: 2,
  },

  // PrimaryButton
  primaryBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.full,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // LinkButton
  linkBtn: {
    color: colors.brandDark,
    fontWeight: '600',
    fontSize: 14,
  },

  // BackButton
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    alignSelf: 'flex-start',
  },
  backBtnIcon: {
    fontSize: 18,
    color: colors.brand,
    marginRight: 4,
  },
  backBtnText: {
    fontSize: 14,
    color: colors.brand,
    fontWeight: '600',
  },

  // Alert
  alert: {
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 16,
  },
  alertError: {
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertSuccess: {
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  alertText: {
    fontSize: 13,
    lineHeight: 18,
  },
  alertTextError: {
    color: colors.error,
  },
  alertTextSuccess: {
    color: colors.success,
  },

  // RoleSelector
  roleSelectorWrapper: {
    marginBottom: 20,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  roleBtn: {
    flex: 1,
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBtnActive: {
    borderColor: colors.brand,
    backgroundColor: colors.brandLight,
  },
  roleBtnText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textMuted,
  },
  roleBtnTextActive: {
    color: colors.brandDark,
    fontWeight: '600',
  },

  // PasswordStrength
  strengthWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  strengthBars: {
    flexDirection: 'row',
    gap: 4,
    flex: 1,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 44,
    textAlign: 'right',
  },

  // SuccessCard
  successCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brandLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  successIconText: {
    fontSize: 32,
    color: colors.brand,
    fontWeight: '700',
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
    textAlign: 'center',
  },
  successMessage: {
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 280,
  },
});
