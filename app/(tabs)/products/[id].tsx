import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Card, Chip, Divider, IconButton, Snackbar, Text } from 'react-native-paper';
import { EmptyState } from '../../../src/components/EmptyState';
import { MovementModal } from '../../../src/components/MovementModal';
import { StockBadge } from '../../../src/components/StockBadge';
import { MOVEMENT_TYPE_LABEL } from '../../../src/domain/constants';
import type { MovementType, ProductWithCategory, StockMovement } from '../../../src/domain/types';
import { listMovementsByProduct } from '../../../src/repositories/movementRepository';
import { countMovements, getProductById, restoreProduct } from '../../../src/repositories/productRepository';
import { deleteProduct, quickAdjust } from '../../../src/services/inventoryService';
import { formatDateTime } from '../../../src/utils/dates';

export default function ProductDetailScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id: string }>();
  const productId = Number(params.id);

  const [product, setProduct] = useState<ProductWithCategory | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [movementModal, setMovementModal] = useState<{ visible: boolean; type: MovementType }>({
    visible: false,
    type: 'entrada',
  });

  const reload = useCallback(async () => {
    const [fresh, history] = await Promise.all([
      getProductById(db, productId),
      listMovementsByProduct(db, productId),
    ]);
    setProduct(fresh);
    setMovements(history);
    setLoaded(true);
  }, [db, productId]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      reload()
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) setLoaded(true);
        });
      return () => {
        cancelled = true;
      };
    }, [reload]),
  );

  const handleQuick = async (delta: 1 | -1) => {
    setBusy(true);
    try {
      await quickAdjust(db, productId, delta);
      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo ajustar el stock.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!product) return;
    Alert.alert(
      'Eliminar producto',
      'El producto saldrá de las listas y búsquedas. Si tiene movimientos, el historial se conservará.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const count = await countMovements(db, product.id).catch(() => 0);
            await deleteProduct(db, product.id);
            if (count > 0) {
              Alert.alert('Producto eliminado', 'El historial de movimientos se conservó.');
            }
            router.back();
          },
        },
      ],
    );
  };

  const handleRestore = async () => {
    setBusy(true);
    try {
      await restoreProduct(db, productId, new Date().toISOString());
      await reload();
      setMessage('Producto restaurado.');
    } catch {
      setMessage('No se pudo restaurar el producto.');
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0F766E" />
      </View>
    );
  }
  if (!product) {
    return <EmptyState icon="package-variant" title="Producto no encontrado" message="Puede que haya sido eliminado." />;
  }

  const isDeleted = !!product.deleted_at;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        {isDeleted ? (
          <Card mode="contained" style={styles.deletedCard}>
            <Card.Content style={styles.deletedContent}>
              <Text variant="titleSmall">Este producto está eliminado</Text>
              <Button mode="contained" onPress={handleRestore} loading={busy} style={styles.restoreButton}>
                Restaurar producto
              </Button>
            </Card.Content>
          </Card>
        ) : null}

        <Card mode="outlined">
          <Card.Content style={styles.info}>
            <View style={styles.titleRow}>
              <Text variant="titleMedium" style={styles.productName}>
                {product.name}
              </Text>
              <StockBadge stock={product.stock} minStock={product.min_stock} />
            </View>
            <Text variant="bodyMedium" style={styles.meta}>
              {product.brand ? `${product.brand} · ` : ''}
              {product.code}
            </Text>
            <Text variant="bodyMedium" style={styles.meta}>
              Categoría: {product.category_name}
            </Text>
            {product.notes ? <Text variant="bodyMedium" style={styles.meta}>{product.notes}</Text> : null}

            <View style={styles.stockBox}>
              <View style={styles.quickSide}>
                <IconButton
                  icon="minus"
                  size={30}
                  mode="contained"
                  containerColor="#C62828"
                  iconColor="#fff"
                  disabled={busy || isDeleted || product.stock === 0}
                  onPress={() => handleQuick(-1)}
                  accessibilityLabel="Quitar uno"
                />
                <Text variant="bodySmall">−1</Text>
              </View>
              <View style={styles.stockCenter}>
                <Text variant="displaySmall" style={styles.stockNumber}>
                  {product.stock}
                </Text>
                <Text variant="bodySmall" style={styles.meta}>
                  en stock · mínimo {product.min_stock}
                </Text>
              </View>
              <View style={styles.quickSide}>
                <IconButton
                  icon="plus"
                  size={30}
                  mode="contained"
                  containerColor="#2E7D32"
                  iconColor="#fff"
                  disabled={busy || isDeleted}
                  onPress={() => handleQuick(1)}
                  accessibilityLabel="Agregar uno"
                />
                <Text variant="bodySmall">+1</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {!isDeleted ? (
          <>
            <View style={styles.movementActions}>
              <Button
                mode="contained"
                icon="arrow-down-circle"
                buttonColor="#2E7D32"
                style={styles.movementButton}
                onPress={() => setMovementModal({ visible: true, type: 'entrada' })}
              >
                Entrada
              </Button>
              <Button
                mode="contained"
                icon="arrow-up-circle"
                buttonColor="#C62828"
                style={styles.movementButton}
                onPress={() => setMovementModal({ visible: true, type: 'salida' })}
              >
                Salida
              </Button>
              <Button
                mode="outlined"
                icon="counter"
                style={styles.movementButton}
                onPress={() => setMovementModal({ visible: true, type: 'ajuste' })}
              >
                Ajuste
              </Button>
            </View>

            <View style={styles.rowActions}>
              <Button
                mode="outlined"
                icon="pencil"
                onPress={() =>
                  router.push({ pathname: '/products/edit', params: { id: String(product.id) } })
                }
              >
                Editar
              </Button>
              <Button mode="text" icon="trash-can-outline" textColor="#C62828" onPress={handleDelete}>
                Eliminar
              </Button>
            </View>
          </>
        ) : null}

        <Text variant="titleMedium" style={styles.historyTitle}>
          Historial de movimientos
        </Text>
        {movements.length === 0 ? (
          <Text variant="bodyMedium" style={styles.meta}>
            Sin movimientos registrados.
          </Text>
        ) : (
          <Card mode="outlined">
            {movements.map((movement, index) => (
              <View key={movement.id}>
                {index > 0 ? <Divider /> : null}
                <Card.Content style={styles.movementRow}>
                  <Chip
                    compact
                    textStyle={{ color: '#fff', fontWeight: '700' }}
                    style={{
                      backgroundColor:
                        movement.type === 'entrada'
                          ? '#2E7D32'
                          : movement.type === 'salida'
                            ? '#C62828'
                            : '#EF6C00',
                    }}
                  >
                    {MOVEMENT_TYPE_LABEL[movement.type]}
                  </Chip>
                  <View style={styles.movementMain}>
                    <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                      {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
                      {'  '}
                      <Text variant="bodySmall" style={styles.meta}>
                        ({movement.stock_before} → {movement.stock_after})
                      </Text>
                    </Text>
                    <Text variant="bodySmall" style={styles.meta}>
                      {movement.reason || '—'} · {formatDateTime(movement.created_at)}
                    </Text>
                    {movement.note ? (
                      <Text variant="bodySmall" style={styles.meta}>
                        {movement.note}
                      </Text>
                    ) : null}
                  </View>
                </Card.Content>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <MovementModal
        key={`${movementModal.visible}-${movementModal.type}-${product.stock}`}
        visible={movementModal.visible}
        product={product}
        initialType={movementModal.type}
        db={db}
        onDismiss={() => setMovementModal((s) => ({ ...s, visible: false }))}
        onDone={async () => {
          setMovementModal((s) => ({ ...s, visible: false }));
          await reload();
          setMessage('Movimiento registrado.');
        }}
      />
      <Snackbar visible={!!message} onDismiss={() => setMessage(null)} duration={3500}>
        {message}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F8F7' },
  container: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  deletedCard: { marginBottom: 12, backgroundColor: '#FFEBEE' },
  deletedContent: { gap: 10 },
  restoreButton: { alignSelf: 'flex-start' },
  info: { paddingTop: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  productName: { flex: 1, fontWeight: '700' },
  meta: { opacity: 0.7, marginTop: 2 },
  stockBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: '#E0F2F1',
    borderRadius: 14,
  },
  quickSide: { alignItems: 'center', width: 64 },
  stockCenter: { alignItems: 'center' },
  stockNumber: { fontWeight: '800' },
  movementActions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  movementButton: { flex: 1 },
  rowActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  historyTitle: { marginTop: 24, marginBottom: 8, fontWeight: '600' },
  movementRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  movementMain: { flex: 1 },
});
