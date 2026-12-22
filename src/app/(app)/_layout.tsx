import { Stack } from 'expo-router';
export const unstable_settings = { initialRouteName: '(dating)' };
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#fff' } }}><Stack.Screen name="(dating)" options={{ animation: 'fade' }} /><Stack.Screen name="(friend)" options={{ animation: 'fade' }} /><Stack.Screen name="call/[id]" options={{ gestureEnabled: false, animation: 'fade' }} /></Stack>;
}
