import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { PaperProvider, MD3LightTheme } from 'react-native-paper';
import { DATABASE_NAME, migrateDbIfNeeded } from '../src/db/migrations';

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#0F766E',
    onPrimary: '#FFFFFF',
    secondary: '#EA580C',
    background: '#F7F8F7',
  },
};

export default function RootLayout() {
  return (
    <PaperProvider theme={theme}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </SQLiteProvider>
    </PaperProvider>
  );
}
