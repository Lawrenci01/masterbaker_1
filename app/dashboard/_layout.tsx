// @ts-nocheck
import { Stack, Redirect, useSegments } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '../../components/src/context/AuthContext';

export default function DashboardLayout() {
  const { user, loading } = useAuth();
  const segments = useSegments();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF8F2' }}>
        <ActivityIndicator size="large" color="#C8824A" />
      </View>
    );
  }

  if (!user) return <Redirect href="/auth/login" />;

  // Redirect teachers away from student-only routes (index, game-activities, leaderboard, video-lesson)
  const role = user?.role ?? user?.user_role ?? user?.role_name ?? '';
  const currentScreen = segments[segments.length - 1];
  const studentOnlyScreens = ['index', 'game-activities', 'leaderboard', 'video-lesson'];
  if (role === 'teacher' && studentOnlyScreens.includes(currentScreen)) {
    return <Redirect href="/dashboard/teacher" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="video-lesson" />
      <Stack.Screen name="game-activities" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="leaderboard" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="teacher" />
      <Stack.Screen name="teacher-enhanced" />
    </Stack>
  );
}
