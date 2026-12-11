import { useFocusEffect, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Icon, Text, TextInput } from 'react-native-paper';
import { MOVEMENT_TYPE_LABEL } from '../../src/domain/constants';
import type { InventoryStats, MovementWithProduct } from '../../src/domain/types';
import { listRecentMovements } from '../../src/repositories/movementRepository';
import { getStats } from '../../src/repositories/productRepository';
import { formatDateTime } from '../../src/utils/dates';
import { getCloudStatus, joinWorkshop, syncNow, type CloudStatus } from '../../src/services/syncService';
import { EmptyState } from '../../src/components/EmptyState';

function StatCard({
  icon,
  label,
  value,
  color,
  onPress,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
  onPress?: () => void;
}) {
  return (
    <Card mode="outlined" style={styles.statCard} onPress={onPress}>
      <Card.Content style={styles.statContent}>
        <Icon source={icon} size={26} color={color} />
        <Text variant="headlineSmall" style={styles.statValue}>
          {value}
        </Text>
        <Text variant="bodySmall" style={styles.statLabel}>
          {label}
        </Text>
      </Card.Content>
    </Card>
  );
}

export default function DashboardScreen() {
  const db = useSQLiteContext();
  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [recent, setRecent] = useState<MovementWithProduct[]>([]);
  const [cloud, setCloud] = useState<CloudStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([getStats(db), listRecentMovements(db, 8), getCloudStatus(db)])
        .then(([s, movements, cloudStatus]) => {
          if (cancelled) return;
          setStats(s);
          setRecent(movements);
          setCloud(cloudStatus);
        })
        .catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }, [db]),
  );

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const result = await syncNow(db);
      setSyncMessage(
        `Sincronizado. Subidos: ${result.pushedProducts} productos, ${result.pushedMovements} movimientos. Bajados: ${result.pulledProducts + result.pulledMovements}.`,
      );
      setCloud(await getCloudStatus(db));
      setStats(await getStats(db));
      setRecent(await listRecentMovements(db, 8));
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : 'No se pudo sincronizar. Revisa tu conexión.');
    } finally {
      setSyncing(false);
    }
  };

  const handleJoin = async () => {
    setSyncMessage(null);
    try {
      const code = await joinWorkshop(db, joinCode);
      setJoinCode('');
      setSyncMessage(`Ahora este teléfono usa el taller ${code}. Toca Sincronizar para bajar el inventario.`);
      setCloud(await getCloudStatus(db));
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : 'Código no válido.');
    }
  };

  if (stats && stats.totalProducts === 0) {
    return (
      <EmptyState
        icon="bike"
        title="Tu inventario está vacío"
        message="Escanea el primer repuesto para crear un producto, o créalo manualmente."
        actionLabel="Escanear / Agregar"
        onAction={() => router.push('/scan')}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text variant="headlineSmall" style={styles.title}>
        Ciclo de Bicicletas
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Control de inventario del taller y la tienda
      </Text>

      <View style={styles.actions}>
        <Button mode="contained" icon="barcode-scan" onPress={() => router.push('/scan')} style={styles.actionButton}>
          Escanear
        </Button>
        <Button
          mode="outlined"
          icon="plus"
          onPress={() => router.push({ pathname: '/products/new', params: {} })}
          style={styles.actionButton}
        >
          Nuevo producto
        </Button>
      </View>

      {stats ? (
        <View style={styles.statsGrid}>
          <StatCard icon="package-variant" label="Productos" value={stats.totalProducts} color="#0F766E" onPress={() => router.push('/products')} />
          <StatCard icon="layers" label="Unidades en stock" value={stats.totalUnits} color="#0F766E" />
          <StatCard
            icon="alert"
            label="Stock bajo"
            value={stats.lowStockCount}
            color="#E65100"
            onPress={() => router.push({ pathname: '/products', params: { low: '1' } })}
          />
          <StatCard
            icon="close-circle"
            label="Agotados"
            value={stats.outOfStockCount}
            color="#C62828"
            onPress={() => router.push({ pathname: '/products', params: { low: '1' } })}
          />
        </View>
      ) : null}

      <Card mode="outlined" style={styles.cloudCard}>
        <Card.Content>
          <View style={styles.cloudHeader}>
            <Icon source="cloud-sync" size={24} color="#0F766E" />
            <Text variant="titleMedium" style={styles.cloudTitle}>
              Respaldo en la nube (Firebase)
            </Text>
          </View>
          {cloud?.configured ? (
            <>
              <Text variant="bodyMedium" style={styles.cloudText}>
                Taller: <Text style={{ fontWeight: '700' }}>{cloud.workshopId ?? '—'}</Text>
              </Text>
              <Text variant="bodySmall" style={styles.cloudText}>
                {cloud.lastSyncAt
                  ? `Última sincronización: ${formatDateTime(cloud.lastSyncAt)}`
                  : 'Aún no sincronizado en este teléfono'}
                {` · Pendientes: ${cloud.pendingProducts} productos, ${cloud.pendingMovements} movimientos`}
              </Text>
              <Button mode="contained" icon="cloud-sync" loading={syncing} disabled={syncing} onPress={handleSync} style={styles.cloudButton}>
                Sincronizar ahora
              </Button>
              <Text variant="bodySmall" style={styles.cloudText}>
                En otro teléfono, ingresa el mismo código del taller y sincroniza para compartir el inventario.
              </Text>
              <TextInput
                label="Código del taller (para unir otro teléfono)"
                value={joinCode}
                onChangeText={setJoinCode}
                mode="outlined"
                autoCapitalize="characters"
                autoCorrect={false}
                style={styles.joinInput}
              />
              <Button mode="outlined" disabled={!joinCode.trim()} onPress={handleJoin}>
                Usar este código en este teléfono
              </Button>
            </>
          ) : (
            <Text variant="bodyMedium" style={styles.cloudText}>
              La sincronización se activa en el APK instalado (compilado en GitHub Actions con tu Firebase). En Expo Go los datos quedan solo en este teléfono
              {cloud ? ` · Pendientes locales: ${cloud.pendingProducts} productos, ${cloud.pendingMovements} movimientos` : ''}.
            </Text>
          )}
          {syncMessage ? (
            <Text variant="bodySmall" style={styles.syncMessage}>
              {syncMessage}
            </Text>
          ) : null}
        </Card.Content>
      </Card>

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Movimientos recientes
      </Text>
      {recent.length === 0 ? (
        <Text variant="bodyMedium" style={styles.emptyText}>
          Todavía no hay movimientos registrados.
        </Text>
      ) : (
        <Card mode="outlined">
          {recent.map((movement, index) => (
            <View key={movement.id}>
              {index > 0 ? <Divider /> : null}
              <Card.Content style={styles.movementRow}>
                <View style={styles.movementMain}>
                  <Text variant="bodyMedium" numberOfLines={1}>
                    {movement.product_name}
                  </Text>
                  <Text variant="bodySmall" style={styles.movementMeta}>
                    {movement.reason || MOVEMENT_TYPE_LABEL[movement.type]} · {formatDateTime(movement.created_at)}
                  </Text>
                </View>
                <Chip
                  compact
                  textStyle={{ color: '#fff', fontWeight: '700' }}
                  style={{ backgroundColor: movement.quantity > 0 ? '#2E7D32' : '#C62828' }}
                >
                  {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
                </Chip>
              </Card.Content>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  title: { fontWeight: '700' },
  subtitle: { opacity: 0.7, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionButton: { flex: 1 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  statCard: { width: '48%', flexGrow: 1 },
  statContent: { alignItems: 'center', paddingVertical: 6 },
  statValue: { fontWeight: '700', marginTop: 4 },
  statLabel: { opacity: 0.7 },
  cloudCard: { marginTop: 16, backgroundColor: '#E0F2F1' },
  cloudHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cloudTitle: { fontWeight: '700' },
  cloudText: { opacity: 0.85, marginTop: 4 },
  cloudButton: { marginTop: 12 },
  joinInput: { marginTop: 12, marginBottom: 8, backgroundColor: 'transparent' },
  syncMessage: { marginTop: 10, fontWeight: '600' },
  sectionTitle: { marginTop: 24, marginBottom: 8, fontWeight: '600' },
  emptyText: { opacity: 0.7 },
  movementRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  movementMain: { flex: 1 },
  movementMeta: { opacity: 0.65 },
});
