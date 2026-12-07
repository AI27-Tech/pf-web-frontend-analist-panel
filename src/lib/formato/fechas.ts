/**
 * Cálculo de rangos de fecha para los filtros y el reporte.
 *
 * Todo opera sobre `fechaLocal`, la cadena `YYYY-MM-DD` que la app escribe en zona de
 * México. Filtrar y agrupar sobre esa cadena es lo que evita que el resultado dependa
 * de la zona horaria de quien consulta, que es la razón por la que ese campo existe
 * (pf-app-custodio/docs/PLAN.md §5.1).
 */

const ZONA = 'America/Mexico_City';

/** Devuelve la fecha local de México como `YYYY-MM-DD`. */
export function fechaLocalDe(instante: Date): string {
  // `en-CA` formatea como YYYY-MM-DD, que es justo la forma que usa `fechaLocal`.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/** Instante UTC en que empieza el día local de México de `fecha` (`YYYY-MM-DD`). */
function desfaseMxMinutos(fecha: string): number {
  const referencia = new Date(`${fecha}T12:00:00Z`);
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA,
    timeZoneName: 'longOffset',
  }).formatToParts(referencia);
  const texto = partes.find((parte) => parte.type === 'timeZoneName')?.value ?? '';
  const coincidencia = /GMT([+-])(\d{2}):(\d{2})/.exec(texto);
  if (!coincidencia) return -360;
  const signo = coincidencia[1] === '+' ? 1 : -1;
  return signo * (Number(coincidencia[2] ?? '0') * 60 + Number(coincidencia[3] ?? '0'));
}

export function inicioDelDiaMx(fecha: string): Date {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) - desfaseMxMinutos(fecha) * 60_000);
}

export function finDelDiaMx(fecha: string): Date {
  return new Date(inicioDelDiaMx(fecha).getTime() + 86_400_000 - 1);
}

export type Atajo = 'hoy' | 'semana' | 'mes';

export interface RangoFechas {
  desde: string;
  hasta: string;
}

/** Suma días a una fecha `YYYY-MM-DD` sin tocar zonas horarias: la aritmética se hace
 *  en UTC sobre una fecha sin hora, donde no hay horario de verano que la desvíe. */
function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/** Día de la semana de una fecha `YYYY-MM-DD`, con lunes = 0. */
function diaDeSemanaDesdeLunes(fecha: string): number {
  const domingoEsCero = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return (domingoEsCero + 6) % 7;
}

/**
 * Rango de un atajo, calculado sobre el calendario y no sobre ventanas móviles.
 *
 * `semana` va del lunes de la semana en curso a hoy, y `mes` del día primero a hoy,
 * porque los entregables del analista son el corte semanal y el mensual. Una ventana
 * de "últimos 7 días" daría un número distinto al del reporte que entrega.
 */
export function rangoDeAtajo(atajo: Atajo, ahora: Date = new Date()): RangoFechas {
  const hoy = fechaLocalDe(ahora);

  switch (atajo) {
    case 'hoy':
      return { desde: hoy, hasta: hoy };
    case 'semana':
      return { desde: sumarDias(hoy, -diaDeSemanaDesdeLunes(hoy)), hasta: hoy };
    case 'mes':
      return { desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
  }
}

/**
 * Selección de periodo del analista.
 */
export type SeleccionPeriodo = { atajo: Atajo } | { atajo: 'rango'; desde: string; hasta: string };

/**
 * Resuelve una selección de periodo a un rango concreto
 */
export function resolverPeriodo(
  seleccion: SeleccionPeriodo,
  ahora: Date = new Date(),
): RangoFechas {
  if (seleccion.atajo === 'rango') {
    return { desde: seleccion.desde, hasta: seleccion.hasta };
  }
  return rangoDeAtajo(seleccion.atajo, ahora);
}

/**
 * Un rango es válido cuando `desde` no es posterior a `hasta`.
 */
export function esRangoValido(desde: string, hasta: string): boolean {
  return desde <= hasta;
}

/** Todas las fechas `YYYY-MM-DD` del rango, ambos extremos incluidos, en orden ascendente.
 *  Vacío si el rango es inválido. La aritmética es en UTC sobre fechas sin hora, donde no
 *  hay horario de verano que la desvíe. */
export function diasDelRango(rango: RangoFechas): string[] {
  const dias: string[] = [];
  const fin = Date.parse(`${rango.hasta}T00:00:00Z`);
  for (let t = Date.parse(`${rango.desde}T00:00:00Z`); t <= fin; t += 86_400_000) {
    dias.push(new Date(t).toISOString().slice(0, 10));
  }
  return dias;
}

/**
 * Atajo que corresponde a un rango ya resuelto, o un rango explícito si `desde`/`hasta`
 * no coinciden con ningún atajo calculado para "ahora". Es el estado inicial de los
 * filtros de periodo de Viajes y Envíos.
 */
export function periodoInicialDe(desde: string, hasta: string): SeleccionPeriodo {
  const ahora = new Date();
  for (const atajo of ['hoy', 'semana', 'mes'] as const) {
    const rango = rangoDeAtajo(atajo, ahora);
    if (rango.desde === desde && rango.hasta === hasta) {
      return { atajo };
    }
  }
  return { atajo: 'rango', desde, hasta };
}

const MESES_ABREVIADOS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const FORMATO_FECHA_HORA_VIAJE = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  day: '2-digit',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function fechaHoraDeViaje(instante: Date): string {
  const partes = FORMATO_FECHA_HORA_VIAJE.formatToParts(instante);

  const obtener = (tipo: Intl.DateTimeFormatPartTypes): string =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';

  const dia = obtener('day');
  const mesIndice = Number(obtener('month')) - 1;
  const mes = MESES_ABREVIADOS[mesIndice] ?? obtener('month');
  const anio = obtener('year');
  // `hour12: false` puede devolver `24` para la medianoche en algunos motores de ICU;
  // se normaliza a `00` para no romper el patrón `HH` de dos dígitos.
  const hora = obtener('hour') === '24' ? '00' : obtener('hour');
  const minuto = obtener('minute');

  return `${dia} ${mes} ${anio}, ${hora}:${minuto} hrs`;
}

/**
 * Duración entre dos instantes como texto corto `HHhMMm` (o `MMm` si dura menos de una
 * hora), para la tarjeta de duración del expediente. Si el viaje sigue abierto, se mide
 * contra `ahora`.
 */
export function duracionEntre(inicio: Date, fin: Date | null, ahora: Date = new Date()): string {
  const finReal = fin ?? ahora;
  const minutosTotales = Math.max(0, Math.round((finReal.getTime() - inicio.getTime()) / 60000));
  const horas = Math.floor(minutosTotales / 60);
  const minutos = minutosTotales % 60;
  return horas > 0 ? `${horas}h ${minutos}m` : `${minutos}m`;
}
