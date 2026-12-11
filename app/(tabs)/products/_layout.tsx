import { Stack } from 'expo-router';

export default function ProductsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: '#0F766E',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Productos' }} />
      <Stack.Screen name="[id]" options={{ title: 'Detalle' }} />
      <Stack.Screen name="new" options={{ title: 'Nuevo producto' }} />
      <Stack.Screen name="edit" options={{ title: 'Editar producto' }} />
    </Stack>
  );
}
