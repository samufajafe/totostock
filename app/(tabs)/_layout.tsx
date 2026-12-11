import { Tabs } from 'expo-router';
import { Icon } from 'react-native-paper';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0F766E',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size }) => <Icon source="home" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Escanear',
          tabBarIcon: ({ color, size }) => <Icon source="barcode-scan" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Productos',
          tabBarIcon: ({ color, size }) => <Icon source="package-variant" size={size} color={typeof color === 'string' ? color : undefined} />,
        }}
      />
    </Tabs>
  );
}
