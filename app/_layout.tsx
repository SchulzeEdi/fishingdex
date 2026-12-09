import { Stack } from 'expo-router';

import { AppProviders, useNotificationNavigation, withMonitoring } from '@/app-init';
import { useTheme } from '@/shared/ui';

// Roteamento fino (Expo Router). Inicialização em src/app-init; telas em src/views (FSD).
function RootStack() {
  const { colors } = useTheme();
  useNotificationNavigation();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="register"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="species/[id]" />
      <Stack.Screen name="catch/[id]" />
      <Stack.Screen name="u/[id]" />
      <Stack.Screen name="admin-catches" />
      <Stack.Screen name="auth" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="profile-edit" />
      <Stack.Screen
        name="pro"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="fisheries/[id]" />
      <Stack.Screen name="my-fisheries" />
      <Stack.Screen name="fishery-edit" />
      <Stack.Screen name="admin-fisheries" />
      <Stack.Screen name="admin-traction" />
    </Stack>
  );
}

function RootLayout() {
  return (
    <AppProviders>
      <RootStack />
    </AppProviders>
  );
}

export default withMonitoring(RootLayout);
