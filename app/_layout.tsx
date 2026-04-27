import { Stack } from 'expo-router';
import { AuthProvider } from '../components/src/context/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="dashboard" />
      </Stack>
    </AuthProvider>
  );
}
