import { Stack } from 'expo-router';

export default function DashboardLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="video-lesson" />
      <Stack.Screen name="game-activities" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="leaderboard" />
    </Stack>
  );
}
