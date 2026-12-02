/**
 * Formateo de tamaños de archivo para la galería y el expediente.
 *
 * El panel muestra el peso de cada evidencia junto a su miniatura. Se formatea en la
 * unidad más legible (KB o MB) con una decimal, que es la precisión que le sirve a un
 * analista para distinguir un original de una miniatura sin ruido de dígitos.
 */

const KB = 1024;
const MB = KB * 1024;

/** Peso de un archivo como texto corto: `4.8 MB`, `512 KB`, `0 KB`. */
export function formatearBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / KB))} KB`;
}

/** Formateadores de hora en zona de México, construidos una sola vez: se usan por cada
 *  fila o tarjeta de la galería y el expediente, no una vez por pantalla. */
const FORMATO_HORA_CON_SEGUNDOS = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});
const FORMATO_HORA = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Hora local de México en formato de 24 horas con segundos `HH:MM:SS`. */
export function horaLocalConSegundos(instante: Date): string {
  return FORMATO_HORA_CON_SEGUNDOS.format(instante);
}

/** Hora local de México en formato de 24 horas `HH:MM`, para la esquina de la celda. */
export function horaLocal(instante: Date): string {
  return FORMATO_HORA.format(instante);
}
