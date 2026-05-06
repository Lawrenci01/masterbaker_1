// @ts-nocheck
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../components/src/context/AuthContext';

export default function TabsLayout() {
  const { user, loading } = useAuth();

  // Already logged in — send straight to dashboard
  if (!loading && user) return <Redirect href="/dashboard" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/login" />
      <Stack.Screen name="auth/signup" />
      <Stack.Screen name="auth/forgot-password" />
      <Stack.Screen name="auth/reset-password" />
    </Stack>
  );
}
