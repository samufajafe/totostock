import { useIsFocused, useFocusEffect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { ScannerView } from '../../src/components/ScannerView';
import { getProductByCode } from '../../src/repositories/productRepository';
import { normalizeCode } from '../../src/utils/barcode';

export default function ScanScreen() {
  const db = useSQLiteContext();
  const isFocused = useIsFocused();
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [scanSession, setScanSession] = useState(0);

  // Al volver a la pantalla, se habilita un escaneo nuevo
  useFocusEffect(
    useCallback(() => {
      busyRef.current = false;
      setScanSession((s) => s + 1);
    }, []),
  );

  const handleCode = useCallback(
    (rawCode: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      (async () => {
        try {
          const product = await getProductByCode(db, rawCode);
          if (product) {
            router.push({ pathname: '/products/[id]', params: { id: String(product.id) } });
          } else {
            router.push({
              pathname: '/products/new',
              params: { code: normalizeCode(rawCode) },
            });
          }
        } catch {
          busyRef.current = false;
          setError('No se pudo buscar el código. Inténtalo de nuevo.');
        }
      })();
    },
    [db],
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text variant="titleLarge" style={styles.headerTitle}>
          Escanear código
        </Text>
        <Text variant="bodyMedium" style={styles.headerSubtitle}>
          EAN-13 · UPC · Code 128 · QR — o digítalo si la etiqueta está dañada
        </Text>
      </View>
      <ScannerView key={scanSession} active={isFocused} onCode={handleCode} />
      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={3500}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 },
  headerTitle: { fontWeight: '700' },
  headerSubtitle: { opacity: 0.7, marginTop: 2 },
});
