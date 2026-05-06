import { Stack } from 'expo-router';

export default function GameActivitiesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="games" />
      <Stack.Screen name="pick-right-ingredient" />
      <Stack.Screen name="sequential-baking" />
      <Stack.Screen name="spot-difference" />
    </Stack>
  );
}
