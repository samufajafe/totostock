import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import type { Category, ProductInput } from '../domain/types';
import { productFormSchema, type ProductFormValues } from '../utils/validation';

interface Props {
  categories: Category[];
  initial?: ProductFormValues;
  /** En edición el stock no se toca desde aquí: se muestra, no se envía. */
  mode: 'create' | 'edit';
  submitLabel: string;
  onSubmit: (values: ProductInput) => Promise<void>;
}

export function ProductForm({ categories, initial, mode, submitLabel, onSubmit }: Props) {
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initial ?? {
      code: '',
      name: '',
      brand: '',
      categoryId: categories[0]?.id ?? 0,
      stock: 0,
      minStock: 0,
      notes: '',
    },
  });

  const selectedCategory = useWatch({ control, name: 'categoryId' });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit({
        code: values.code,
        name: values.name,
        brand: values.brand ?? '',
        categoryId: values.categoryId,
        stock: mode === 'create' ? values.stock : 0,
        minStock: values.minStock,
        notes: values.notes ?? '',
      });
    } catch (e) {
      setError('code', { message: e instanceof Error ? e.message : 'No se pudo guardar.' });
    }
  });

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Controller
        control={control}
        name="code"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Código de barras / SKU *"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            mode="outlined"
            autoCapitalize="characters"
            autoCorrect={false}
            error={!!errors.code}
            right={<TextInput.Icon icon="barcode-scan" />}
            style={styles.input}
          />
        )}
      />
      {!!errors.code && <HelperText type="error" visible>{errors.code.message}</HelperText>}

      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput label="Nombre *" value={value} onChangeText={onChange} onBlur={onBlur} mode="outlined" error={!!errors.name} style={styles.input} />
        )}
      />
      {!!errors.name && <HelperText type="error" visible>{errors.name.message}</HelperText>}

      <Controller
        control={control}
        name="brand"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput label="Marca" value={value ?? ''} onChangeText={onChange} onBlur={onBlur} mode="outlined" style={styles.input} />
        )}
      />

      <Text variant="labelLarge" style={styles.label}>Categoría *</Text>
      <View style={styles.chipRow}>
        {categories.map((category) => (
          <Chip
            key={category.id}
            selected={selectedCategory === category.id}
            onPress={() => setValue('categoryId', category.id, { shouldValidate: true })}
            showSelectedOverlay
          >
            {category.name}
          </Chip>
        ))}
      </View>
      {!!errors.categoryId && <HelperText type="error" visible>{errors.categoryId.message}</HelperText>}

      {mode === 'create' ? (
        <Controller
          control={control}
          name="stock"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Stock inicial"
              value={String(value)}
              onChangeText={(text) => onChange(parseInt(text.replace(/[^0-9]/g, ''), 10) || 0)}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="number-pad"
              style={styles.input}
            />
          )}
        />
      ) : null}

      <Controller
        control={control}
        name="minStock"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Stock mínimo de alerta"
            value={String(value)}
            onChangeText={(text) => onChange(parseInt(text.replace(/[^0-9]/g, ''), 10) || 0)}
            onBlur={onBlur}
            mode="outlined"
            keyboardType="number-pad"
            style={styles.input}
          />
        )}
      />

      <Controller
        control={control}
        name="notes"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput label="Notas (opcional)" value={value ?? ''} onChangeText={onChange} onBlur={onBlur} mode="outlined" multiline style={styles.input} />
        )}
      />

      <Button mode="contained" onPress={() => { void submit(); }} loading={isSubmitting} disabled={isSubmitting} style={styles.submit}>
        {submitLabel}
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  input: { marginTop: 12 },
  label: { marginTop: 16, marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  submit: { marginTop: 28 },
});
