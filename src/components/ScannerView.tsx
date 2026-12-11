import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TextInput } from 'react-native-paper';

interface Props {
  active: boolean;
  onCode: (code: string) => void;
}

/** Cámara de escaneo (EAN-13, UPC, Code128, QR) + ingreso manual siempre visible. */
export function ScannerView({ active, onCode }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const lockedRef = useRef(false);

  const emit = useCallback(
    (raw: string) => {
      const code = raw.trim();
      if (!code || lockedRef.current) return;
      lockedRef.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      onCode(code);
    },
    [onCode],
  );

  const handleBarcode = useCallback(
    (result: BarcodeScanningResult) => {
      emit(result.data);
    },
    [emit],
  );

  // El bloqueo se libera porque la pantalla remonta este componente al volver a aparecer (key por sesión en scan.tsx)
  return (
    <View style={styles.container}>
      <View style={styles.cameraBox}>
        {!permission ? (
          <Text style={styles.centerText}>Comprobando permiso de cámara…</Text>
        ) : !permission.granted ? (
          <View style={styles.centerBox}>
            <Text variant="bodyLarge" style={styles.centerText}>
              Sin permiso de cámara no se puede escanear.
            </Text>
            <Button mode="contained" onPress={requestPermission} style={styles.permissionButton}>
              Permitir cámara
            </Button>
            <Text variant="bodySmall" style={styles.centerText}>
              También puedes digitar el código abajo.
            </Text>
          </View>
        ) : (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'upc_a', 'upc_e', 'ean8', 'code128', 'code39', 'qr'],
              }}
              onBarcodeScanned={active ? handleBarcode : undefined}
            />
            <View style={styles.frame} pointerEvents="none" />
            <Text style={styles.hint}>Apunta al código de barras o QR</Text>
            <IconButton
              icon={torch ? 'flashlight-off' : 'flashlight'}
              iconColor="#fff"
              size={28}
              style={styles.torch}
              onPress={() => setTorch((v) => !v)}
              accessibilityLabel="Linterna"
            />
          </>
        )}
      </View>

      <View style={styles.manualBox}>
        <Text variant="titleSmall" style={styles.manualTitle}>
          ¿Sin etiqueta o código dañado? Digítalo:
        </Text>
        <TextInput
          label="Código de barras / SKU"
          value={manualCode}
          onChangeText={setManualCode}
          mode="outlined"
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => {
            emit(manualCode);
            setManualCode('');
          }}
          right={
            <TextInput.Icon
              icon="magnify"
              onPress={() => {
                emit(manualCode);
                setManualCode('');
              }}
            />
          }
          style={styles.manualInput}
        />
        <Button
          mode="contained"
          icon="barcode-scan"
          disabled={!manualCode.trim()}
          onPress={() => {
            emit(manualCode);
            setManualCode('');
          }}
        >
          Buscar código
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  cameraBox: {
    flex: 1,
    minHeight: 320,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    position: 'absolute',
    width: '70%',
    height: 120,
    borderWidth: 3,
    borderColor: '#fff',
    borderRadius: 12,
  },
  hint: {
    position: 'absolute',
    bottom: 16,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: 'hidden',
  },
  torch: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.45)' },
  centerBox: { alignItems: 'center', padding: 24, gap: 10 },
  centerText: { color: '#fff', textAlign: 'center' },
  permissionButton: { marginVertical: 8 },
  manualBox: { padding: 16, gap: 10, backgroundColor: '#fff' },
  manualTitle: { fontWeight: '600' },
  manualInput: { backgroundColor: 'transparent' },
});
