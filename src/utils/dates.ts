import { format } from 'date-fns';
import { es } from 'date-fns/locale/es';

export function formatDateTime(iso: string): string {
  return format(new Date(iso), "d MMM yyyy, HH:mm", { locale: es });
}
