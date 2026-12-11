import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Modal, Portal, Text, TextInput } from 'react-native-paper';
import { MOVEMENT_TYPE_LABEL, REASON_SUGGESTIONS } from '../domain/constants';
import type { MovementType, ProductWithCategory } from '../domain/types';
import { applyMovement } from '../services/inventoryService';
import { QuantityStepper } from './QuantityStepper';
import type { SQLiteDatabase } from 'expo-sqlite';

interface Props {
  visible: boolean;
  product: ProductWithCategory | null;
  initialType: MovementType;
  db: SQLiteDatabase;
  onDismiss: () => void;
  onDone: () => void;
}

const TYPES: MovementType[] = ['entrada', 'salida', 'ajuste'];

export function MovementModal({ visible, product, initialType, db, onDismiss, onDone }: Props) {
  // El padre remonta este componente (key) cada vez que se abre: el estado inicial ya viene correcto.
  const [type, setType] = useState<MovementType>(initialType);
  const [quantity, setQuantity] = useState(initialType === 'ajuste' ? (product?.stock ?? 0) : 1);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await applyMovement(db, { productId: product.id, type, quantity, reason: reason.trim(), note: note.trim() });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el movimiento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Portal>
      <Modal visible={visible} onDismiss={onDismiss} contentContainerStyle={styles.modal}>
        <ScrollView>
          <Text variant="titleLarge" style={styles.title}>
            {MOVEMENT_TYPE_LABEL[type]} de inventario
          </Text>
          <Text variant="bodyMedium" style={styles.subtitle}>
            {product.name} · Stock actual: {product.stock}
          </Text>

          <View style={styles.chipRow}>
            {TYPES.map((t) => (
              <Chip
                key={t}
                selected={type === t}
                onPress={() => {
                  setType(t);
                  setQuantity(t === 'ajuste' ? product.stock : 1);
                  setReason('');
                }}
                showSelectedOverlay
              >
                {MOVEMENT_TYPE_LABEL[t]}
              </Chip>
            ))}
          </View>

          <Text variant="labelLarge" style={styles.label}>
            {type === 'ajuste' ? 'Nuevo stock (conteo físico)' : 'Cantidad'}
          </Text>
          <QuantityStepper value={quantity} onChange={setQuantity} min={type === 'ajuste' ? 0 : 1} />

          <Text variant="labelLarge" style={styles.label}>
            Motivo
          </Text>
          <View style={styles.chipRow}>
            {REASON_SUGGESTIONS[type].map((suggestion) => (
              <Chip key={suggestion} selected={reason === suggestion} onPress={() => setReason(suggestion)} showSelectedOverlay>
                {suggestion}
              </Chip>
            ))}
          </View>
          <TextInput
            label="Motivo (opcional)"
            value={reason}
            onChangeText={setReason}
            mode="outlined"
            style={styles.input}
            placeholder="Ej.: Uso en taller — bici de Juan"
          />
          <TextInput
            label="Nota (opcional)"
            value={note}
            onChangeText={setNote}
            mode="outlined"
            multiline
            style={styles.input}
          />

          {error ? <HelperText type="error" visible>{error}</HelperText> : null}

          <View style={styles.actions}>
            <Button onPress={onDismiss} disabled={saving}>
              Cancelar
            </Button>
            <Button mode="contained" onPress={handleSave} loading={saving} disabled={saving}>
              Registrar {MOVEMENT_TYPE_LABEL[type].toLowerCase()}
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: {
    backgroundColor: 'white',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    maxHeight: '90%',
  },
  title: { fontWeight: '700' },
  subtitle: { opacity: 0.7, marginTop: 4, marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  label: { marginTop: 14, marginBottom: 4 },
  input: { marginTop: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
});
