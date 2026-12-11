import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';

interface Props {
  icon: string;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <Icon source={icon} size={56} color="#9E9E9E" />
      <Text variant="titleMedium" style={styles.title}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodyMedium" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button mode="contained" onPress={onAction} style={styles.button}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { marginTop: 12, textAlign: 'center', fontWeight: '600' },
  message: { marginTop: 6, textAlign: 'center', opacity: 0.7 },
  button: { marginTop: 20 },
});
