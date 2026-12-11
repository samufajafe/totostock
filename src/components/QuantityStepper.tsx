import { StyleSheet, View } from 'react-native';
import { IconButton, TextInput } from 'react-native-paper';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
}

/** Stepper numérico: botones − / + y campo editable. */
export function QuantityStepper({ value, onChange, min = 1 }: Props) {
  const set = (next: number) => onChange(Math.max(min, Number.isFinite(next) ? Math.floor(next) : min));

  return (
    <View style={styles.row}>
      <IconButton
        icon="minus-circle"
        size={36}
        mode="contained-tonal"
        disabled={value <= min}
        onPress={() => set(value - 1)}
        accessibilityLabel="Disminuir cantidad"
      />
      <TextInput
        value={String(value)}
        onChangeText={(text) => {
          const parsed = parseInt(text.replace(/[^0-9]/g, ''), 10);
          if (!Number.isNaN(parsed)) set(parsed);
          else if (text === '') onChange(min);
        }}
        keyboardType="number-pad"
        style={styles.input}
        contentStyle={styles.inputContent}
        outlineStyle={{ borderRadius: 10 }}
        mode="flat"
        accessibilityLabel="Cantidad"
      />
      <IconButton
        icon="plus-circle"
        size={36}
        mode="contained-tonal"
        onPress={() => set(value + 1)}
        accessibilityLabel="Aumentar cantidad"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { width: 96, backgroundColor: 'transparent' },
  inputContent: { textAlign: 'center' },
});
