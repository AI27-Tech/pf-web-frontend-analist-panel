/**
 * Métricas del reporte.
 *
 * El panel es SÓLO LECTURA. En producción estas cifras salen de consultas de agregación
 * de Firestore (`count`, `sum`, `average`), que cuentan del lado del servidor sin bajar
 * los documentos (docs/PLAN.md §2 y §8).
 */

import { obtenerMetricasMock, obtenerEstadisticasDeEnviosMock } from './metricasMock';
import type { EstadisticaCustodio, EstadisticaEnvio, EstadisticaUnidad, FilaViaje } from './tipos';
import type { RangoFechas } from '@/lib/formato/fechas';

const usarMock = import.meta.env.VITE_DATOS_MOCK === 'true';

/** Una tarjeta de estadística de la cabecera: valor grande y variación vs. el periodo
 *  anterior. El `delta` es la fracción de cambio (0.124 = +12.4%); `null` cuando no hay
 *  periodo anterior con el que comparar. */
export interface Estadistica {
  /** Valor ya formateado para mostrar (`1,428`, `99.4%`). */
  valor: string;
  /** Variación respecto al periodo anterior, como fracción. Positivo = al alza. */
  delta: number | null;
  /** Texto corto que acompaña al delta (`vs. periodo anterior`). */
  contexto: string;
}

/** Las estadísticas de la cabecera del reporte. */
export interface EstadisticasReporte {
  viajesAuditados: Estadistica;
  incidenciasRegistradas: Estadistica;
  evidenciasFotograficas: Estadistica;
}

/** Un punto de una serie categórica (barras, pastel). */
export interface PuntoCategoria {
  categoria: string;
  valor: number;
}

/** Un punto de una serie temporal/acumulada. */
export interface PuntoSerie {
  etiqueta: string;
  valor: number;
}

/** Una celda del mapa de calor: las capturas que cayeron en un cuadro de la retícula. */
export interface CeldaGeo {
  latitud: number;
  longitud: number;
  capturas: number;
}

/** Coordenadas de captura del periodo, agrupadas para dibujarlas como mapa de calor.
 *  NO es un recorrido: son los puntos donde se captó evidencia, no el track de la unidad. */
export interface MapaGeo {
  celdas: CeldaGeo[];
  /** Capturas con GPS utilizable, de las que salen las celdas. */
  conGps: number;
  /** Capturas totales del periodo, con GPS y sin él. */
  total: number;
}

/** Lado de la retícula en grados: ~1.1 km en México. */
const PASO_RETICULA = 0.01;

/**
 * Agrupa coordenadas en celdas para dibujar un mapa de calor sin mapa de fondo.
 *
 * shortcut: retícula fija de 0.01°, sirve para periodos regionales; un periodo nacional
 * deja miles de celdas de una sola captura y pediría un paso proporcional a la extensión.
 */
export function construirMapaGeo(
  puntos: ReadonlyArray<{ latitud: number; longitud: number }>,
  totalCapturas: number,
): MapaGeo {
  const celdas = new Map<string, CeldaGeo>();
  let conGps = 0;
  for (const punto of puntos) {
    if (!Number.isFinite(punto.latitud) || !Number.isFinite(punto.longitud)) continue;
    conGps += 1;
    const latitud = redondearAReticula(punto.latitud);
    const longitud = redondearAReticula(punto.longitud);
    const clave = `${latitud},${longitud}`;
    const celda = celdas.get(clave);
    if (celda) celda.capturas += 1;
    else celdas.set(clave, { latitud, longitud, capturas: 1 });
  }
  return { celdas: [...celdas.values()], conGps, total: totalCapturas };
}

function redondearAReticula(grados: number): number {
  return Number((Math.round(grados / PASO_RETICULA) * PASO_RETICULA).toFixed(4));
}

/** Los datos de las gráficas del reporte. */
export interface GraficasReporte {
  /** Viajes descartados, agrupados por motivo. */
  descartesPorMotivo: PuntoCategoria[];
  /** Distribución horaria de las capturas, por hora del día (0–23). */
  capturasPorHora: PuntoSerie[];
  /** GB acumulados de evidencia por día del periodo. */
  gbAcumulados: PuntoSerie[];
  /** Mapa de calor de las coordenadas de captura. */
  mapaGeo: MapaGeo;
}

/** Tope de documentos por lectura de métricas (reportes y medios, cada una por periodo). */
export const TOPE_LECTURA_METRICAS = 5000;

/** Qué tan completa es la lectura detrás de las cifras. Si algo se recortó, la pantalla debe
 *  avisarlo: un ranking o un total sobre datos incompletos no se puede leer como exacto. */
export interface CoberturaMetricas {
  /** `true` si el periodo tiene más viajes (`reportes`) que el tope: de ellos salen las
   *  tarjetas, las tablas y los rankings, y faltan los más antiguos. */
  reportesRecortados: boolean;
  /** `true` si el periodo tiene más archivos (`medios`) que el tope: sólo afecta a las
   *  gráficas por hora y de GB, que cubren únicamente los más recientes. */
  mediosRecortados: boolean;
}

/** El paquete completo que consume la pantalla de reporte. */
export interface Metricas {
  /** Folio del reporte, derivado del periodo (`EXP-2026-09-MX`). */
  folio: string;
  periodo: RangoFechas;
  /** Si la lectura se recortó por el tope. */
  cobertura: CoberturaMetricas;
  estadisticas: EstadisticasReporte;
  graficas: GraficasReporte;
  /** Desglose por custodio: una fila por `custodioUid` del periodo. */
  porCustodio: EstadisticaCustodio[];
  /** Registro por viaje: una fila por viaje del periodo. */
  porViaje: FilaViaje[];
  /** Desglose por envío para la gráfica del tablero, sin exigir el registro por viaje. */
  porEnvio: EstadisticaEnvio[];
  /** Desglose por unidad (placa): una entrada por placa distinta del periodo. */
  porUnidad: EstadisticaUnidad[];
}

/** Opciones de lectura de las métricas. */
export interface OpcionesMetricas {
  /**
   * Leer también `medios`, que sólo alimentan las gráficas «Capturas por hora» y «GB
   * acumulados» (pantalla Sistema). Es la lectura más pesada, así que las pantallas que no
   * muestran esas gráficas deben pasar `false`. Por defecto `true`. Con `false` esas dos
   * series quedan vacías.
   */
  conMedios?: boolean;
  /**
   * Incluir el registro por viaje (`porViaje`). Las pantallas que sólo consumen agregados
   * deben pasar `false`: con `metricas_diarias` completo evita leer los reportes del periodo
   * y sólo consulta directo los días faltantes o el día actual. Por defecto `true`.
   */
  conDetalleViajes?: boolean;
}

export function obtenerMetricas(
  periodo: RangoFechas,
  opciones: OpcionesMetricas = {},
): Promise<Metricas> {
  if (usarMock) return obtenerMetricasMock(periodo);
  // La rama real vive en su propio módulo y se importa de forma diferida: así el
  // camino de desarrollo (`VITE_DATOS_MOCK=true`) no carga el SDK de Firestore sólo
  // para el reporte, y el módulo de agregaciones sólo entra al bundle cuando se usa.
  return import('./metricasFirestore').then((m) => m.obtenerMetricasFirestore(periodo, opciones));
}

/** Registro por viaje, separado del paquete agregado para cargarlo sólo cuando la
 *  pantalla necesita detalle (filtros, actividad, tabla o exportación). */
export function obtenerDetalleViajes(periodo: RangoFechas, completo = false): Promise<FilaViaje[]> {
  if (usarMock) return obtenerMetricasMock(periodo).then((m) => m.porViaje);
  return import('./metricasFirestore').then((m) =>
    m.obtenerDetalleViajesFirestore(periodo, completo),
  );
}

/**
 * Folio del reporte derivado del periodo. Formato `EXP-AAAA-MM-MX` cuando el rango cae
 * dentro de un mes, o `EXP-AAAA-MM_a_MM-MX` cuando cruza meses. El folio identifica el
 * corte que el analista entrega; no es un dato externo.
 */
export function folioDePeriodo(periodo: RangoFechas): string {
  const [anioD, mesD] = periodo.desde.split('-');
  const [anioH, mesH] = periodo.hasta.split('-');
  if (anioD === anioH && mesD === mesH) return `EXP-${anioD}-${mesD}-MX`;
  return `EXP-${anioD}-${mesD}_a_${anioH}-${mesH}-MX`;
}

/** Estadísticas por envío del periodo, para la lista de la tab «Envíos». */
export interface EstadisticasEnviosPeriodo {
  envios: EstadisticaEnvio[];
  /** `true` cuando la única lectura directa (el día actual) se recortó por el tope. */
  recortado: boolean;
}

/**
 * Estadísticas por envío del periodo SIN leer el periodo completo directo: los días
 * cerrados salen de `metricas_diarias.porEnvio` y solo el día actual se lee de los
 * reportes. Es la lectura ligera de la tab «Envíos», que no muestra el registro por
 * seguimiento y por eso no paga su lectura directa acotada.
 */
export function obtenerEstadisticasDeEnvios(
  periodo: RangoFechas,
): Promise<EstadisticasEnviosPeriodo> {
  if (usarMock) return obtenerEstadisticasDeEnviosMock(periodo);
  return import('./metricasFirestore').then((m) => m.obtenerEstadisticasDeEnviosFirestore(periodo));
}
