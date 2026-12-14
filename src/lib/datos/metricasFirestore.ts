/**
 * Métricas del reporte contra Firestore (docs/PLAN.md §8).
 *
 * El panel es SÓLO LECTURA. ESTRATEGIA: una LECTURA ACOTADA por periodo, agregada EN EL
 * CLIENTE, con una sola consulta por `fechaLocal` (que usa el índice de campo único
 * AUTOMÁTICO de Firestore, sin índices compuestos que declarar ni desplegar).
 *
 * Las tarjetas, las tablas y los rankings se calculan sólo desde los `reportes` (un
 * documento por viaje): el conteo de fotos y audios sale de cada reporte (`conteoDeMedios`,
 * que respeta que `resumenMedios` es un snapshot de cierre).
 *
 * Consecuencias que hay que tener presentes:
 *  - Un viaje ACTIVO no separa fotos de audios: se reporta `mediosSubidos` como fotos.
 *  - Los totales por custodio se atribuyen al dueño del viaje, no a quien sube cada archivo.
 *  - `FilaViaje.custodios` trae sólo al dueño del viaje.
 *
 * `TOPE` acota cuántos documentos se bajan por seguridad: es un muestreo, no el corpus
 * infinito (PLAN §8). Si un periodo lo rebasa, se descartan los registros MÁS ANTIGUOS y
 * se conservan los más recientes, y `Metricas.cobertura` lo declara para que la pantalla
 * lo avise.
 */
import {
  collection,
  count,
  getAggregateFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type DocumentData,
  type Query,
} from 'firebase/firestore';

import { firestore } from '@/lib/firebase/cliente';

import { alcanceLectura } from './accesoPanel';
import { obtenerNombresCustodios } from './custodios';
import { leerPeriodoCompleto } from './lecturaConcentrado';
import { TOPE_LECTURA_METRICAS, construirMapaGeo, folioDePeriodo } from './metricas';
import type {
  EstadisticasReporte,
  GraficasReporte,
  MapaGeo,
  Metricas,
  OpcionesMetricas,
  PuntoCategoria,
  PuntoSerie,
} from './metricas';
import type { EstadisticaCustodio, EstadisticaEnvio, EstadisticaUnidad, FilaViaje } from './tipos';
import { conteoDeMedios } from './viajesFirestore';
import { diasDelRango, type RangoFechas } from '@/lib/formato/fechas';

const ZONA = 'America/Mexico_City';
const enteros = new Intl.NumberFormat('es-MX');

/** Tope de documentos POR CONSULTA (no por unidad): cada lectura —reportes del periodo,
 *  reportes del periodo anterior y medios del periodo— trae como máximo esta cantidad, con
 *  todas las unidades juntas. Acota el costo y evita traer un corpus enorme al navegador.
 *  Se trae TOPE+1 para detectar si hay más registros allá del límite. */
const TOPE = TOPE_LECTURA_METRICAS;

/** Forma mínima de un reporte que las métricas necesitan, ya normalizada. */
interface ReporteLite {
  id: string;
  ciclo: string;
  hayNovedad: boolean;
  motivoDescarte: string | null;
  custodioUid: string;
  custodioCorreo: string;
  placas: string;
  fechaLocal: string;
  /** Envío al que quedó vinculado (Echo 03), o `null` cuando no tiene. */
  shipmentId: string | null;
  /** Conteo de fotos y audios del viaje, desde el propio reporte (ver `conteoDeMedios`). */
  fotos: number;
  audios: number;
}

/** Forma mínima de un medio que las gráficas por hora y de GB necesitan. */
interface MedioLite {
  tipo: string;
  fechaLocal: string;
  sizeBytes: number;
  capturadoEn: Date | null;
  /** Coordenadas del GPS de captura, si el custodio dio permiso y hubo fix a tiempo. */
  gps: { latitud: number; longitud: number } | null;
}

/** Lo leído de una colección y si la lectura se cortó por el tope. */
interface Lectura<T> {
  datos: T[];
  recortado: boolean;
}

/** Fracción de cambio entre dos cantidades; `null` si no hay base con la que comparar. */
function delta(actual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return (actual - anterior) / anterior;
}

/** El periodo inmediatamente anterior, del mismo número de días, para el `delta`. */
function periodoAnterior(periodo: RangoFechas): RangoFechas {
  const desde = new Date(`${periodo.desde}T00:00:00Z`);
  const hasta = new Date(`${periodo.hasta}T00:00:00Z`);
  const dias = Math.round((hasta.getTime() - desde.getTime()) / 86_400_000) + 1;
  const finAnterior = new Date(desde.getTime() - 86_400_000);
  const inicioAnterior = new Date(finAnterior.getTime() - (dias - 1) * 86_400_000);
  return {
    desde: inicioAnterior.toISOString().slice(0, 10),
    hasta: finAnterior.toISOString().slice(0, 10),
  };
}

/**
 * Consulta base por rango de `fechaLocal`, de lo más reciente a lo más antiguo.
 * Trae TOPE+1 documentos para detectar si hay más registros allá del límite. Como el
 * orden es descendente, lo que queda fuera del tope son los registros más antiguos.
 * Las funciones llamadoras descartan el +1 si existe y devuelven los documentos en
 * orden ascendente, que es el que espera el resto del cálculo.
 */
function rango(coleccion: string, periodo: RangoFechas, clienteId: string | null): Query {
  return query(
    collection(firestore, coleccion),
    // El Cliente sólo consulta su empresa; sin esta igualdad las reglas rechazan la
    // consulta completa.
    ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
    where('fechaLocal', '>=', periodo.desde),
    where('fechaLocal', '<=', periodo.hasta),
    orderBy('fechaLocal', 'desc'),
    limit(TOPE + 1),
  );
}

function aReporteLite(id: string, d: DocumentData): ReporteLite {
  const { fotos, audios } = conteoDeMedios(d);
  return {
    id,
    ciclo: typeof d.ciclo === 'string' ? d.ciclo : 'ACTIVO',
    hayNovedad: d.hayNovedad === true,
    motivoDescarte: typeof d.motivoDescarte === 'string' ? d.motivoDescarte : null,
    custodioUid: typeof d.custodioUid === 'string' ? d.custodioUid : '',
    custodioCorreo: typeof d.custodioCorreo === 'string' ? d.custodioCorreo : '',
    placas: typeof d.placas === 'string' ? d.placas : '',
    fechaLocal: typeof d.fechaLocal === 'string' ? d.fechaLocal : '',
    shipmentId: typeof d.shipmentId === 'string' && d.shipmentId !== '' ? d.shipmentId : null,
    fotos,
    audios,
  };
}

function aMedioLite(d: DocumentData): MedioLite {
  const gps = d.gps;
  return {
    tipo: typeof d.tipo === 'string' ? d.tipo : 'FOTO',
    fechaLocal: typeof d.fechaLocal === 'string' ? d.fechaLocal : '',
    sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : 0,
    capturadoEn: d.createdAtDevice?.toDate?.() ?? null,
    // Contrato real (pf-app-custodio, `domain/model/Gps.kt`): `lat`, `lng`, `accuracyM`, `ageMs`.
    gps:
      typeof gps?.lat === 'number' && typeof gps?.lng === 'number'
        ? { latitud: gps.lat, longitud: gps.lng }
        : null,
  };
}

async function traerReportes(
  periodo: RangoFechas,
  clienteId: string | null,
): Promise<Lectura<ReporteLite>> {
  const snap = await getDocs(rango('reportes', periodo, clienteId));
  const recortado = snap.docs.length > TOPE;
  // Descarta el +1 (el más antiguo) y vuelve al orden ascendente por fecha.
  const docs = snap.docs.slice(0, TOPE).reverse();
  if (recortado) {
    console.warn(
      `[Métricas] Hay más de ${TOPE} reportes en el periodo ${periodo.desde} a ${periodo.hasta}. Se devuelven solo los ${TOPE} más recientes.`,
    );
  }
  return { datos: docs.map((doc) => aReporteLite(doc.id, doc.data())), recortado };
}

async function traerMedios(
  periodo: RangoFechas,
  clienteId: string | null,
): Promise<Lectura<MedioLite>> {
  const snap = await getDocs(rango('medios', periodo, clienteId));
  const recortado = snap.docs.length > TOPE;
  // Descarta el +1 (el más antiguo) y vuelve al orden ascendente por fecha.
  const docs = snap.docs.slice(0, TOPE).reverse();
  if (recortado) {
    console.warn(
      `[Métricas] Hay más de ${TOPE} medios en el periodo ${periodo.desde} a ${periodo.hasta}. Se devuelven solo los ${TOPE} más recientes.`,
    );
  }
  return { datos: docs.map((doc) => aMedioLite(doc.data())), recortado };
}

/** Hora del día (0–23) en zona de México a partir de un instante. El formateador se
 *  construye una sola vez: `horaDelDia` se llama por cada medio del periodo (hasta miles). */
const FORMATO_HORA_MX = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA,
  hour: '2-digit',
  hour12: false,
});
function horaDelDia(instante: Date): number {
  return Number(FORMATO_HORA_MX.format(instante)) % 24;
}

/**
 * Conteos del servidor para las tarjetas: actual y anterior. Se calculan con
 * `getAggregateFromServer` + `count()` y no descargan documentos: la lectura del periodo
 * anterior deja de existir y las tarjetas son exactas aunque el periodo rebase el tope de
 * lectura de los rankings. Las fotos cuentan documentos de `medios` con `tipo == 'FOTO'`.
 */
interface ConteosTarjetas {
  viajesA: number;
  viajesP: number;
  incidenciasA: number;
  incidenciasP: number;
  fotosA: number;
  fotosP: number;
}

async function conteosDeTarjetas(
  periodo: RangoFechas,
  previo: RangoFechas,
  clienteId: string | null,
): Promise<ConteosTarjetas> {
  const contar = async (q: Query): Promise<number> => {
    const resultado = await getAggregateFromServer(q, { total: count() });
    return resultado.data().total;
  };
  const reportes = (p: RangoFechas, conNovedad: boolean): Query =>
    query(
      collection(firestore, 'reportes'),
      ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
      where('fechaLocal', '>=', p.desde),
      where('fechaLocal', '<=', p.hasta),
      ...(conNovedad ? [where('hayNovedad', '==', true)] : []),
    );
  const mediosFotos = (p: RangoFechas): Query =>
    query(
      collection(firestore, 'medios'),
      ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
      where('fechaLocal', '>=', p.desde),
      where('fechaLocal', '<=', p.hasta),
      where('tipo', '==', 'FOTO'),
    );
  const [viajesA, viajesP, incidenciasA, incidenciasP, fotosA, fotosP] = await Promise.all([
    contar(reportes(periodo, false)),
    contar(reportes(previo, false)),
    contar(reportes(periodo, true)),
    contar(reportes(previo, true)),
    contar(mediosFotos(periodo)),
    contar(mediosFotos(previo)),
  ]);
  return { viajesA, viajesP, incidenciasA, incidenciasP, fotosA, fotosP };
}

/** Tarjetas de la cabecera a partir de los conteos del servidor. Mismo formato que antes. */
function estadisticasDeConteos(c: ConteosTarjetas): EstadisticasReporte {
  return {
    viajesAuditados: {
      valor: enteros.format(c.viajesA),
      delta: delta(c.viajesA, c.viajesP),
      contexto: 'vs. periodo anterior',
    },
    incidenciasRegistradas: {
      valor: enteros.format(c.incidenciasA),
      delta: delta(c.incidenciasA, c.incidenciasP),
      contexto: 'eventos con novedad',
    },
    evidenciasFotograficas: {
      valor: enteros.format(c.fotosA),
      delta: delta(c.fotosA, c.fotosP),
      contexto: 'archivos capturados en ruta',
    },
  };
}

/**
 * Estadísticas por custodio: una fila por `custodioUid` dueño de algún reporte del periodo.
 * Viajes, fotos y audios salen de los propios reportes, así que se atribuyen al custodio
 * que abrió el viaje, no a quien subió cada archivo. El nombre se resuelve una sola vez
 * fuera de aquí.
 */
function agruparPorCustodio(
  reportes: ReporteLite[],
  nombres: Map<string, string>,
): EstadisticaCustodio[] {
  const porUid = new Map<string, EstadisticaCustodio>();

  for (const r of reportes) {
    if (r.custodioUid === '') continue;
    let entrada = porUid.get(r.custodioUid);
    if (!entrada) {
      entrada = {
        uid: r.custodioUid,
        nombre: nombres.get(r.custodioUid) ?? r.custodioUid,
        viajes: 0,
        fotos: 0,
        audios: 0,
      };
      porUid.set(r.custodioUid, entrada);
    }
    entrada.viajes += 1;
    entrada.fotos += r.fotos;
    entrada.audios += r.audios;
  }

  return [...porUid.values()];
}

/**
 * Registro por viaje: una fila por reporte del periodo, con los conteos del propio
 * reporte. `custodios` trae sólo al dueño del viaje: los demás custodios que suban
 * archivos al mismo viaje no se ven sin leer `medios`.
 */
function agruparPorViaje(reportes: ReporteLite[], nombres: Map<string, string>): FilaViaje[] {
  return reportes.map((r) => ({
    id: r.id,
    placas: r.placas,
    custodios:
      r.custodioUid === ''
        ? []
        : [{ uid: r.custodioUid, nombre: nombres.get(r.custodioUid) ?? r.custodioUid }],
    fechaLocal: r.fechaLocal,
    fotos: r.fotos,
    audios: r.audios,
    ciclo: r.ciclo === 'CERRADO' || r.ciclo === 'DESCARTADO' ? r.ciclo : 'ACTIVO',
    hayNovedad: r.hayNovedad,
    shipmentId: r.shipmentId,
  }));
}

/**
 * Viajes por unidad (placa): cuenta cuántos reportes del periodo tiene cada placa.
 * Los reportes sin placa registrada se omiten. Ordenado por número de viajes descendente.
 */
function agruparPorUnidad(reportes: ReporteLite[]): EstadisticaUnidad[] {
  const porPlaca = new Map<string, number>();
  for (const r of reportes) {
    if (r.placas === '') continue;
    porPlaca.set(r.placas, (porPlaca.get(r.placas) ?? 0) + 1);
  }
  return [...porPlaca.entries()]
    .map(([placas, viajes]) => ({ placas, viajes }))
    .sort((a, b) => b.viajes - a.viajes);
}

/** Descartes agrupados por su motivo, desde los reportes DESCARTADOS del periodo. */
function descartesPorMotivo(reportes: ReporteLite[]): PuntoCategoria[] {
  const conteo = new Map<string, number>();
  for (const r of reportes) {
    if (r.ciclo !== 'DESCARTADO') continue;
    const motivo = r.motivoDescarte ?? 'Sin motivo registrado';
    conteo.set(motivo, (conteo.get(motivo) ?? 0) + 1);
  }
  return [...conteo.entries()].map(([categoria, valor]) => ({ categoria, valor }));
}

/** Distribución horaria de capturas (fotos) por hora del día en zona de México. */
function capturasPorHora(medios: MedioLite[]): PuntoSerie[] {
  const porHora = new Array<number>(24).fill(0);
  for (const m of medios) {
    if (m.tipo !== 'FOTO' || m.capturadoEn === null) continue;
    const hora = horaDelDia(m.capturadoEn);
    porHora[hora] = (porHora[hora] ?? 0) + 1;
  }
  return porHora.map((valor, hora) => ({ etiqueta: `${String(hora).padStart(2, '0')}h`, valor }));
}

/** GB acumulados de evidencia por día del periodo (suma corrida de `sizeBytes`). */
function gbAcumulados(medios: MedioLite[]): PuntoSerie[] {
  const bytesPorDia = new Map<string, number>();
  for (const m of medios) {
    if (m.fechaLocal === '') continue;
    bytesPorDia.set(m.fechaLocal, (bytesPorDia.get(m.fechaLocal) ?? 0) + m.sizeBytes);
  }
  const dias = [...bytesPorDia.keys()].sort();
  let acumulado = 0;
  return dias.map((dia) => {
    acumulado += bytesPorDia.get(dia) ?? 0;
    return { etiqueta: dia.slice(5), valor: Number((acumulado / (1024 * 1024 * 1024)).toFixed(2)) };
  });
}

/** Mapa de calor geográfico de las capturas del periodo. `total` es el de los medios
 *  leídos: sirve para que la pantalla diga cuántas capturas quedaron sin coordenadas. */
function mapaGeo(medios: MedioLite[]): MapaGeo {
  const puntos = medios.flatMap((m) => (m.gps ? [m.gps] : []));
  return construirMapaGeo(puntos, medios.length);
}

function ordenarEnvios(envios: EstadisticaEnvio[]): EstadisticaEnvio[] {
  return envios.sort((a, b) => b.validaciones - a.validaciones || b.seguimientos - a.seguimientos);
}

function sumarEnvio(
  porEnvio: Map<string, EstadisticaEnvio>,
  shipmentId: string,
  seguimientos: number,
  validaciones: number,
): void {
  const actual = porEnvio.get(shipmentId) ?? {
    shipmentId,
    seguimientos: 0,
    validaciones: 0,
    unidades: [],
  };
  actual.seguimientos += seguimientos;
  actual.validaciones += validaciones;
  porEnvio.set(shipmentId, actual);
}

function porEnvioDeReportes(reportes: ReporteLite[]): EstadisticaEnvio[] {
  const porEnvio = new Map<string, EstadisticaEnvio>();
  for (const reporte of reportes) {
    if (reporte.ciclo === 'DESCARTADO') continue;
    sumarEnvio(porEnvio, reporte.shipmentId || 'Sin envío', 1, reporte.fotos + reporte.audios);
  }
  return ordenarEnvios([...porEnvio.values()]);
}

function porEnvioDeAgregados(
  agregados: DocMetricaDiaria[],
  reportesDirectos: ReporteLite[],
): EstadisticaEnvio[] {
  const porEnvio = new Map<string, EstadisticaEnvio>();
  for (const agregado of agregados) {
    for (const [clave, valor] of Object.entries(agregado.porEnvio)) {
      const shipmentId = clave === 'SIN_ENVIO' || clave === 'Sin envío' ? 'Sin envío' : clave;
      sumarEnvio(porEnvio, shipmentId, valor.reportes, valor.validaciones);
    }
  }
  for (const reporte of reportesDirectos) {
    if (reporte.ciclo === 'DESCARTADO') continue;
    sumarEnvio(porEnvio, reporte.shipmentId || 'Sin envío', 1, reporte.fotos + reporte.audios);
  }
  return ordenarEnvios([...porEnvio.values()]);
}

function graficas(reportesA: ReporteLite[], mediosA: MedioLite[]): GraficasReporte {
  return {
    descartesPorMotivo: descartesPorMotivo(reportesA),
    capturasPorHora: capturasPorHora(mediosA),
    gbAcumulados: gbAcumulados(mediosA),
    mapaGeo: mapaGeo(mediosA),
  };
}

// ---------------------------------------------------------------------------
// Métricas preagregadas (P2): el tablero deriva rankings y gráficas de
// `metricas_diarias`, y solo el día actual (aún sin consolidar) se lee directo.
// ---------------------------------------------------------------------------

/** Fecha local de México en el formato `YYYY-MM-DD` de `fechaLocal`. */
function fechaLocalMX(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/** El día anterior al instante dado, en zona de México. */
function diaAnteriorMX(ahora: Date = new Date()): string {
  return fechaLocalMX(new Date(ahora.getTime() - 86_400_000));
}

/** Forma de un documento de `metricas_diarias`, con los mapas como diccionarios. */
interface DocMetricaDiaria {
  fecha: string;
  totales: { bytes: number };
  porCustodio: Record<string, { reportes: number; fotos: number; audios: number }>;
  porUnidad: Record<string, { reportes: number }>;
  porEnvio: Record<string, { reportes: number; validaciones: number }>;
  descartesPorMotivo: Record<string, { reportes: number }>;
  capturasPorHora: Record<string, number>;
}

/** Traduce un documento crudo a `DocMetricaDiaria`, con defaults defensivos. */
function aDocMetricaDiaria(d: DocumentData): DocMetricaDiaria {
  const mapa = (clave: string): Record<string, Record<string, number>> =>
    d[clave] && typeof d[clave] === 'object' ? d[clave] : {};
  const numeros = (clave: string): Record<string, number> =>
    d[clave] && typeof d[clave] === 'object' ? d[clave] : {};
  const totales = d.totales && typeof d.totales === 'object' ? d.totales : {};
  return {
    fecha: typeof d.fecha === 'string' ? d.fecha : '',
    totales: { bytes: typeof totales.bytes === 'number' ? totales.bytes : 0 },
    porCustodio: mapa('porCustodio') as DocMetricaDiaria['porCustodio'],
    porUnidad: mapa('porUnidad') as DocMetricaDiaria['porUnidad'],
    porEnvio: mapa('porEnvio') as DocMetricaDiaria['porEnvio'],
    descartesPorMotivo: mapa('descartesPorMotivo') as DocMetricaDiaria['descartesPorMotivo'],
    capturasPorHora: numeros('capturasPorHora'),
  };
}

/** Agregados del rango cerrado (días ya consolidados), sin el día actual. */
async function traerMetricasDiarias(
  desde: string,
  hasta: string,
  clienteId: string | null,
): Promise<DocMetricaDiaria[]> {
  const resultado = await getDocs(
    query(
      collection(firestore, 'metricas_diarias'),
      ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
      where('fecha', '>=', desde),
      where('fecha', '<=', hasta),
    ),
  );
  return resultado.docs.map((doc) => aDocMetricaDiaria(doc.data()));
}

/** Suma de los mapas por custodio de los agregados más los días directos, con nombres. */
function porCustodioDeAgregados(
  agregados: DocMetricaDiaria[],
  reportesDirectos: ReporteLite[],
  nombres: Map<string, string>,
): EstadisticaCustodio[] {
  const porUid = new Map<string, EstadisticaCustodio>();
  const acumular = (uid: string, c: { reportes: number; fotos: number; audios: number }) => {
    const entrada = porUid.get(uid) ?? {
      uid,
      nombre: nombres.get(uid) ?? uid,
      viajes: 0,
      fotos: 0,
      audios: 0,
    };
    entrada.viajes += c.reportes;
    entrada.fotos += c.fotos;
    entrada.audios += c.audios;
    porUid.set(uid, entrada);
  };
  for (const a of agregados) {
    for (const [uid, c] of Object.entries(a.porCustodio)) acumular(uid, c);
  }
  for (const r of reportesDirectos) {
    if (r.custodioUid === '') continue;
    // `ReporteLite` ya trae el conteo derivado por `aReporteLite`.
    acumular(r.custodioUid, { reportes: 1, fotos: r.fotos, audios: r.audios });
  }
  return [...porUid.values()].sort((a, b) => b.fotos + b.audios - (a.fotos + a.audios));
}

/** Viajes por unidad desde los agregados más los días directos, ordenado descendente. */
function porUnidadDeAgregados(
  agregados: DocMetricaDiaria[],
  reportesDirectos: ReporteLite[],
): EstadisticaUnidad[] {
  const porPlaca = new Map<string, number>();
  for (const a of agregados) {
    for (const [placas, u] of Object.entries(a.porUnidad)) {
      porPlaca.set(placas, (porPlaca.get(placas) ?? 0) + u.reportes);
    }
  }
  for (const r of reportesDirectos) {
    if (r.placas === '') continue;
    porPlaca.set(r.placas, (porPlaca.get(r.placas) ?? 0) + 1);
  }
  return [...porPlaca.entries()]
    .map(([placas, viajes]) => ({ placas, viajes }))
    .sort((a, b) => b.viajes - a.viajes);
}

/** Descartes por motivo desde los agregados más los días directos. */
function descartesDeAgregados(
  agregados: DocMetricaDiaria[],
  reportesDirectos: ReporteLite[],
): PuntoCategoria[] {
  const porMotivo = new Map<string, number>();
  for (const a of agregados) {
    for (const [motivo, m] of Object.entries(a.descartesPorMotivo)) {
      porMotivo.set(motivo, (porMotivo.get(motivo) ?? 0) + m.reportes);
    }
  }
  for (const r of reportesDirectos) {
    if (r.ciclo !== 'DESCARTADO') continue;
    const motivo = r.motivoDescarte ?? 'Sin motivo registrado';
    porMotivo.set(motivo, (porMotivo.get(motivo) ?? 0) + 1);
  }
  return [...porMotivo.entries()].map(([categoria, valor]) => ({ categoria, valor }));
}

/** Capturas por hora (solo fotos) desde los agregados más los días directos: 24 entradas. */
function capturasPorHoraDeAgregados(
  agregados: DocMetricaDiaria[],
  mediosDirectos: MedioLite[],
): PuntoSerie[] {
  const porHora = new Array<number>(24).fill(0);
  for (const a of agregados) {
    for (const [hora, valor] of Object.entries(a.capturasPorHora)) {
      const h = Number(hora);
      if (Number.isInteger(h) && h >= 0 && h < 24) porHora[h] = (porHora[h] ?? 0) + valor;
    }
  }
  for (const m of mediosDirectos) {
    if (m.tipo !== 'FOTO' || m.capturadoEn === null) continue;
    const hora = horaDelDia(m.capturadoEn);
    porHora[hora] = (porHora[hora] ?? 0) + 1;
  }
  return porHora.map((valor, hora) => ({
    etiqueta: `${String(hora).padStart(2, '0')}h`,
    valor,
  }));
}

/** GB acumulados por día desde los agregados más los días directos. */
function gbAcumuladosDeAgregados(
  agregados: DocMetricaDiaria[],
  mediosDirectos: MedioLite[],
): PuntoSerie[] {
  const bytesPorDia = new Map<string, number>();
  for (const a of agregados) {
    bytesPorDia.set(a.fecha, (bytesPorDia.get(a.fecha) ?? 0) + a.totales.bytes);
  }
  for (const m of mediosDirectos) {
    if (m.fechaLocal === '') continue;
    bytesPorDia.set(m.fechaLocal, (bytesPorDia.get(m.fechaLocal) ?? 0) + m.sizeBytes);
  }
  const dias = [...bytesPorDia.entries()]
    .filter(([, bytes]) => bytes > 0)
    .map(([dia]) => dia)
    .sort();
  let acumulado = 0;
  return dias.map((dia) => {
    acumulado += bytesPorDia.get(dia) ?? 0;
    return { etiqueta: dia.slice(5), valor: Number((acumulado / (1024 * 1024 * 1024)).toFixed(2)) };
  });
}

export async function obtenerMetricasFirestore(
  periodo: RangoFechas,
  { conMedios = true, conDetalleViajes = true }: OpcionesMetricas = {},
): Promise<Metricas> {
  if (!conDetalleViajes) return obtenerMetricasAgregadas(periodo, { conMedios });
  const clienteId = await alcanceLectura();
  const previo = periodoAnterior(periodo);
  const hoy = fechaLocalMX(new Date());
  const ayer = diaAnteriorMX();
  const hastaAgregados = periodo.hasta <= ayer ? periodo.hasta : ayer;
  const hayDiasAgregados = hastaAgregados >= periodo.desde;

  // Los reportes del periodo alimentan SIEMPRE el registro por seguimiento (decisión de
  // Producto: lectura directa acotada) y el día actual de las demás secciones. Las
  // tarjetas salen de conteos del servidor, como en P0.
  const [reportesA, conteos] = await Promise.all([
    traerReportes(periodo, clienteId),
    conteosDeTarjetas(periodo, previo, clienteId),
  ]);

  // Agregados diarios para el rango cerrado (sin el día actual). Un fallo de lectura
  // (índice sin desplegar, colección ausente) cae a la lectura directa de siempre.
  let agregados: DocMetricaDiaria[] = [];
  if (hayDiasAgregados) {
    try {
      agregados = await traerMetricasDiarias(periodo.desde, hastaAgregados, clienteId);
    } catch (error) {
      console.warn(
        '[Métricas] No se pudieron leer las métricas diarias; se usa la lectura directa.',
        error,
      );
      agregados = [];
    }
  }
  const usarAgregados = agregados.length > 0;
  const hoyEnRango = hoy >= periodo.desde && hoy <= periodo.hasta;

  const respaldo = new Map(reportesA.datos.map((r) => [r.custodioUid, r.custodioCorreo]));
  const uids = usarAgregados
    ? [
        ...new Set([
          ...agregados.flatMap((a) => Object.keys(a.porCustodio)),
          ...reportesA.datos.map((r) => r.custodioUid),
        ]),
      ].filter((u) => u !== '')
    : reportesA.datos.map((r) => r.custodioUid);
  const nombres = await obtenerNombresCustodios(uids, respaldo);

  // Días que se leen directo en vez de salir del agregado: el día actual (aún sin
  // consolidar) y cualquier día cerrado SIN documento de `metricas_diarias`. La
  // consolidación corre a las 06:15 MX, así que entre medianoche y esa hora el día de
  // ayer todavía no tiene agregado; un fallo del job deja el mismo hueco. Sin este
  // llenado, esos días desaparecían de rankings y gráficas en silencio.
  const diasDirectos = new Set<string>();
  if (usarAgregados) {
    const fechasAgregadas = new Set(agregados.map((a) => a.fecha));
    for (const dia of diasDelRango({ desde: periodo.desde, hasta: hastaAgregados })) {
      if (!fechasAgregadas.has(dia)) diasDirectos.add(dia);
    }
    if (hoyEnRango) diasDirectos.add(hoy);
  }
  const reportesDirectos = usarAgregados
    ? reportesA.datos.filter((r) => diasDirectos.has(r.fechaLocal))
    : [];

  // Medios: UNA lectura del periodo cubre las dos necesidades. El mapa de calor usa todas
  // las capturas porque `metricas_diarias` no guarda coordenadas; las gráficas por hora y de
  // GB sólo usan los días leídos directo (el día en curso y los que no tienen agregado).
  // shortcut: es la lectura acotada al tope que ya pagaba esta pantalla; sustituir por un
  // agregado geográfico cuando exista.
  let mediosDirectos: MedioLite[] = [];
  let mediosPeriodo: MedioLite[] = [];
  let mediosDirectosRecortados = false;
  if (usarAgregados && conMedios) {
    const lectura = await traerMedios(periodo, clienteId);
    mediosPeriodo = lectura.datos;
    mediosDirectos = mediosPeriodo.filter((m) => diasDirectos.has(m.fechaLocal));
    mediosDirectosRecortados = lectura.recortado;
  }

  let graficasDelPeriodo: GraficasReporte;
  let porCustodio: EstadisticaCustodio[];
  let porUnidad: EstadisticaUnidad[];
  let mediosRecortados: boolean;

  if (usarAgregados) {
    mediosRecortados = mediosDirectosRecortados;
    graficasDelPeriodo = {
      descartesPorMotivo: descartesDeAgregados(agregados, reportesDirectos),
      capturasPorHora: capturasPorHoraDeAgregados(agregados, mediosDirectos),
      gbAcumulados: gbAcumuladosDeAgregados(agregados, mediosDirectos),
      mapaGeo: mapaGeo(mediosPeriodo),
    };
    porCustodio = porCustodioDeAgregados(agregados, reportesDirectos, nombres);
    porUnidad = porUnidadDeAgregados(agregados, reportesDirectos);
  } else {
    const mediosA = conMedios
      ? await traerMedios(periodo, clienteId)
      : ({ datos: [], recortado: false } as Lectura<MedioLite>);
    mediosRecortados = mediosA.recortado;
    graficasDelPeriodo = graficas(reportesA.datos, mediosA.datos);
    porCustodio = agruparPorCustodio(reportesA.datos, nombres);
    porUnidad = agruparPorUnidad(reportesA.datos);
  }

  return {
    folio: folioDePeriodo(periodo),
    periodo,
    cobertura: {
      reportesRecortados: reportesA.recortado,
      mediosRecortados,
    },
    estadisticas: estadisticasDeConteos(conteos),
    graficas: graficasDelPeriodo,
    porCustodio,
    porViaje: agruparPorViaje(reportesA.datos, nombres),
    porEnvio: porEnvioDeReportes(reportesA.datos),
    porUnidad,
  };
}

/** Registro por viaje bajo demanda, con los nombres resueltos como en el paquete completo. */
export async function obtenerDetalleViajesFirestore(
  periodo: RangoFechas,
  completo = false,
): Promise<FilaViaje[]> {
  const reportes = completo
    ? (await leerPeriodoCompleto('reportes', periodo, aReporteLite)).reverse()
    : (await traerReportes(periodo, await alcanceLectura())).datos;
  const respaldo = new Map(reportes.map((r) => [r.custodioUid, r.custodioCorreo]));
  const nombres = await obtenerNombresCustodios(
    reportes.map((r) => r.custodioUid),
    respaldo,
  );
  return agruparPorViaje(reportes, nombres);
}

/**
 * Lectura sin registro por seguimiento para pantallas que sólo consumen agregados
 * (Sistema). Con `metricas_diarias` completo evita leer los reportes del periodo: sólo
 * consulta directo los días cerrados que faltan y el día actual. Si no hay agregados,
 * conserva la lectura directa de respaldo.
 */
async function obtenerMetricasAgregadas(
  periodo: RangoFechas,
  { conMedios = true }: OpcionesMetricas,
): Promise<Metricas> {
  const clienteId = await alcanceLectura();
  const previo = periodoAnterior(periodo);
  const hoy = fechaLocalMX(new Date());
  const ayer = diaAnteriorMX();
  const hastaAgregados = periodo.hasta <= ayer ? periodo.hasta : ayer;
  const hayDiasAgregados = hastaAgregados >= periodo.desde;

  const [agregados, conteos] = await Promise.all([
    hayDiasAgregados
      ? traerMetricasDiarias(periodo.desde, hastaAgregados, clienteId).catch((error: unknown) => {
          console.warn(
            '[Métricas] No se pudieron leer las métricas diarias; se usa la lectura directa.',
            error,
          );
          return [];
        })
      : Promise.resolve([] as DocMetricaDiaria[]),
    conteosDeTarjetas(periodo, previo, clienteId),
  ]);
  const usarAgregados = agregados.length > 0;

  const diasDirectos = new Set<string>();
  if (usarAgregados) {
    const fechasAgregadas = new Set(agregados.map((a) => a.fecha));
    for (const dia of diasDelRango({ desde: periodo.desde, hasta: hastaAgregados })) {
      if (!fechasAgregadas.has(dia)) diasDirectos.add(dia);
    }
    if (hoy >= periodo.desde && hoy <= periodo.hasta) diasDirectos.add(hoy);
  }

  let reportesDirectos: ReporteLite[] = [];
  let reportesRecortados = false;
  if (usarAgregados) {
    if (diasDirectos.size > 0) {
      const dias = [...diasDirectos].sort();
      const lectura = await traerReportes(
        { desde: dias[0]!, hasta: dias[dias.length - 1]! },
        clienteId,
      );
      reportesDirectos = lectura.datos.filter((r) => diasDirectos.has(r.fechaLocal));
      reportesRecortados = lectura.recortado;
    }
  } else {
    const lectura = await traerReportes(periodo, clienteId);
    reportesDirectos = lectura.datos;
    reportesRecortados = lectura.recortado;
  }

  const respaldo = new Map(reportesDirectos.map((r) => [r.custodioUid, r.custodioCorreo]));
  const uids = usarAgregados
    ? [
        ...new Set([
          ...agregados.flatMap((a) => Object.keys(a.porCustodio)),
          ...reportesDirectos.map((r) => r.custodioUid),
        ]),
      ].filter((u) => u !== '')
    : reportesDirectos.map((r) => r.custodioUid);
  const nombres = await obtenerNombresCustodios(uids, respaldo);

  // Medios: UNA lectura del periodo cubre las dos necesidades. El mapa de calor usa todas
  // las capturas porque `metricas_diarias` no guarda coordenadas; las gráficas por hora y de
  // GB sólo usan los días leídos directo. Se paga también cuando no hay días directos, que es
  // el caso del mapa en un periodo ya consolidado.
  // shortcut: lectura acotada al tope por visita; sustituir por un agregado geográfico.
  let mediosDirectos: MedioLite[] = [];
  let mediosPeriodo: MedioLite[] = [];
  let mediosRecortados = false;
  if (conMedios) {
    const lectura = await traerMedios(periodo, clienteId);
    mediosPeriodo = lectura.datos;
    const directos = new Set(reportesDirectos.map((r) => r.fechaLocal));
    mediosDirectos = mediosPeriodo.filter((m) => directos.has(m.fechaLocal));
    mediosRecortados = lectura.recortado;
  }

  const graficasDelPeriodo = usarAgregados
    ? {
        descartesPorMotivo: descartesDeAgregados(agregados, reportesDirectos),
        capturasPorHora: capturasPorHoraDeAgregados(agregados, mediosDirectos),
        gbAcumulados: gbAcumuladosDeAgregados(agregados, mediosDirectos),
        mapaGeo: mapaGeo(mediosPeriodo),
      }
    : graficas(reportesDirectos, mediosDirectos);
  const porCustodio = usarAgregados
    ? porCustodioDeAgregados(agregados, reportesDirectos, nombres)
    : agruparPorCustodio(reportesDirectos, nombres);
  const porUnidad = usarAgregados
    ? porUnidadDeAgregados(agregados, reportesDirectos)
    : agruparPorUnidad(reportesDirectos);

  return {
    folio: folioDePeriodo(periodo),
    periodo,
    cobertura: {
      reportesRecortados: reportesRecortados || conteos.viajesA > TOPE,
      mediosRecortados,
    },
    estadisticas: estadisticasDeConteos(conteos),
    graficas: graficasDelPeriodo,
    porCustodio,
    porViaje: [],
    porEnvio: usarAgregados
      ? porEnvioDeAgregados(agregados, reportesDirectos)
      : porEnvioDeReportes(reportesDirectos),
    porUnidad,
  };
}

// ---------------------------------------------------------------------------
// Estadísticas de envíos para la tab «Envíos»: la misma idea que el resto de
// las secciones preagregadas, pero sin leer el periodo completo directo. Los
// días cerrados salen de `metricas_diarias.porEnvio` y solo el día actual (aún
// sin consolidar) se lee directo, con la lectura acotada de un solo día.
// ---------------------------------------------------------------------------

/** Estadísticas por envío del periodo, para la lista de la tab «Envíos». */
export interface EstadisticasEnviosPeriodo {
  envios: EstadisticaEnvio[];
  /** `true` cuando la única lectura directa (el día actual) se recortó por el tope. */
  recortado: boolean;
}

/** Suma los envíos de una tanda de reportes lite sobre el mapa acumulador. */
function acumularEnviosDeReportes(
  reportes: ReporteLite[],
  porEnvio: Map<string, EstadisticaEnvio>,
): void {
  for (const r of reportes) {
    if (r.ciclo === 'DESCARTADO' || !r.shipmentId) continue;
    // `ReporteLite` ya trae el conteo derivado por `aReporteLite`; no se vuelve a llamar
    // `conteoDeMedios`, que espera el documento crudo.
    const entrada = porEnvio.get(r.shipmentId) ?? {
      shipmentId: r.shipmentId,
      seguimientos: 0,
      validaciones: 0,
      // La tab Envíos no muestra unidades; el concentrado de validaciones las resuelve
      // aparte desde el registro por viaje del reporte, que sí trae los nombres.
      unidades: [],
    };
    entrada.seguimientos += 1;
    entrada.validaciones += r.fotos + r.audios;
    porEnvio.set(r.shipmentId, entrada);
  }
}

export async function obtenerEstadisticasDeEnviosFirestore(
  periodo: RangoFechas,
): Promise<EstadisticasEnviosPeriodo> {
  const clienteId = await alcanceLectura();
  const hoy = fechaLocalMX(new Date());
  const ayer = diaAnteriorMX();
  const hastaAgregados = periodo.hasta <= ayer ? periodo.hasta : ayer;
  const hayDiasAgregados = hastaAgregados >= periodo.desde;

  const porEnvio = new Map<string, EstadisticaEnvio>();

  // Días cerrados desde los agregados. Un fallo de lectura (índice sin desplegar,
  // colección ausente) cae a la lectura directa del periodo completo, como el dashboard.
  let recortado = false;
  let agregados: DocMetricaDiaria[] = [];
  try {
    if (hayDiasAgregados) {
      agregados = await traerMetricasDiarias(periodo.desde, hastaAgregados, clienteId);
      for (const a of agregados) {
        for (const [shipmentId, e] of Object.entries(a.porEnvio)) {
          // Los reportes sin vínculo no son un envío real: se excluyen en sus dos formas
          // conocidas (el rótulo del panel y la clave de la consolidación diaria).
          if (shipmentId === 'Sin envío' || shipmentId === 'SIN_ENVIO') continue;
          const entrada = porEnvio.get(shipmentId) ?? {
            shipmentId,
            seguimientos: 0,
            validaciones: 0,
            // La consolidación diaria no guarda custodios por envío; la tab Envíos no
            // los muestra y el CSV los resuelve por la ruta del dashboard.
            unidades: [],
          };
          entrada.seguimientos += e.reportes;
          entrada.validaciones += e.validaciones;
          porEnvio.set(shipmentId, entrada);
        }
      }
    }
  } catch (error) {
    console.warn(
      '[Métricas] No se pudieron leer las métricas diarias; se usa la lectura directa.',
      error,
    );
    const reportesA = await traerReportes(periodo, clienteId);
    recortado = reportesA.recortado;
    acumularEnviosDeReportes(reportesA.datos, porEnvio);
    return { envios: [...porEnvio.values()], recortado };
  }

  // Días cerrados SIN agregado (la consolidación corre a las 06:15 MX: entre medianoche
  // y esa hora ayer aún no la tiene; un fallo del job deja el mismo hueco). Se leen
  // directo, acotado al tramo que falta, para que no desaparezcan de los conteos.
  if (hayDiasAgregados) {
    const fechasAgregadas = new Set(agregados.map((a) => a.fecha));
    const diasFaltantes = diasDelRango({ desde: periodo.desde, hasta: hastaAgregados }).filter(
      (dia) => !fechasAgregadas.has(dia),
    );
    if (diasFaltantes.length > 0) {
      const lectura = await traerReportes(
        { desde: diasFaltantes[0]!, hasta: diasFaltantes[diasFaltantes.length - 1]! },
        clienteId,
      );
      recortado = recortado || lectura.recortado;
      const faltantes = new Set(diasFaltantes);
      acumularEnviosDeReportes(
        lectura.datos.filter((r) => faltantes.has(r.fechaLocal)),
        porEnvio,
      );
    }
  }

  // Día actual: lectura directa acotada a un solo día.
  const hoyEnRango = hoy >= periodo.desde && hoy <= periodo.hasta;
  if (hoyEnRango) {
    const reportesDeHoy = await traerReportes({ desde: hoy, hasta: hoy }, clienteId);
    recortado = recortado || reportesDeHoy.recortado;
    acumularEnviosDeReportes(reportesDeHoy.datos, porEnvio);
  }

  return { envios: [...porEnvio.values()], recortado };
}
