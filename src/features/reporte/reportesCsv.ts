/**
 * Reportes CSV adicionales del panel: reporte de unidad (una fila por archivo), rankings
 * y actividad. Es lógica pura: los rankings y la actividad se calculan con los agregados
 * que ya trajo `obtenerMetricas`; sólo el reporte de unidad necesita medios, que llegan
 * por parámetro.
 *
 * En la interfaz, «Unidad» es el custodio (`EstadisticaCustodio.nombre`) y «Número
 * económico» son las placas (`FilaViaje.placas`). Los identificadores de código usan
 * `custodio` y `placas`; los encabezados de los CSV usan los nombres de la interfaz.
 *
 * Los rankings y la actividad cubren todo el periodo: ignoran los filtros de la página,
 * porque un ranking sobre una selección filtrada no tiene sentido.
 */

import type {
  Envio,
  EnvioSeguimiento,
  EstadisticaCustodio,
  EstadisticaEnvio,
  FilaViaje,
  Medio,
  TipoMedio,
} from '@/lib/datos/tipos';
import { diasDelRango, type RangoFechas } from '@/lib/formato/fechas';

import { SIN_ENVIO } from './agregadosEnvios';
import { sanearParaArchivo, tablaACsv, type CeldaCsv } from './exportarCsv';

const TIPO_ARCHIVO: Record<TipoMedio, string> = { FOTO: 'Foto', AUDIO: 'Audio' };

/** Redondea a dos decimales para los promedios. */
function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Orden alfabético en español, para desempatar de forma estable. */
function porNombre(a: string, b: string): number {
  return a.localeCompare(b, 'es');
}

/**
 * Posición de cada valor en un ranking descendente. Los empates comparten posición y la
 * siguiente se salta (1, 2, 2, 4), que es como se lee un ranking deportivo.
 */
function posiciones(valores: number[]): number[] {
  const descendente = [...valores].sort((a, b) => b - a);
  return valores.map((v) => descendente.indexOf(v) + 1);
}

/**
 * Nombre de archivo: `<prefijo>[_<sujeto>]_<desde>_<hasta>.csv`. Cada parte se sanea por
 * separado a `[a-z0-9_-]` y las que quedan vacías se descartan.
 */
export function nombreArchivoReporte(prefijo: string, rango: RangoFechas, sujeto?: string): string {
  const partes = [prefijo, sujeto ?? '', rango.desde, rango.hasta];
  return `${partes.map(sanearParaArchivo).filter(Boolean).join('_')}.csv`;
}

// ---------------------------------------------------------------------------
// Reporte de unidad: una fila por archivo
// ---------------------------------------------------------------------------

const ENCABEZADOS_UNIDAD = [
  'Numero economico',
  'Tipo de archivo',
  'Fecha',
  'Hora',
  'Latitud',
  'Longitud',
] as const;

/** Zona horaria en la que la app de campo escribe `fechaLocal`; la hora debe ir en la misma. */
const ZONA_MX = 'America/Mexico_City';

const formatoHora = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA_MX,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * Hora de captura (`HH:mm:ss`) en zona de México, para que coincida con `fechaLocal`.
 * Queda vacía si el medio no trae hora: `aMedio` rellena con la época (1970) cuando falta
 * `createdAtDevice`, y mostrarla como una hora real sería un dato inventado.
 */
function horaLocalDe(instante: Date): string {
  return instante.getTime() === 0 ? '' : formatoHora.format(instante);
}

/**
 * Reporte de una unidad: una fila por archivo (foto o audio) subido, sin título ni líneas
 * en blanco, para que el CSV sea una tabla limpia. La unidad va en el nombre del archivo
 * (`nombreArchivoReporte`). Las filas van ordenadas por fecha y luego por hora de captura.
 *
 * Latitud y longitud quedan vacías cuando el medio no trae GPS.
 */
export function reporteUnidadACsv(medios: Medio[]): string {
  const ordenados = [...medios].sort(
    (a, b) =>
      a.fechaLocal.localeCompare(b.fechaLocal) ||
      a.capturadoEn.getTime() - b.capturadoEn.getTime() ||
      a.id.localeCompare(b.id),
  );

  return tablaACsv(
    ENCABEZADOS_UNIDAD,
    ordenados.map((m) => [
      m.placas,
      TIPO_ARCHIVO[m.tipo],
      m.fechaLocal,
      horaLocalDe(m.capturadoEn),
      m.ubicacion?.latitud ?? '',
      m.ubicacion?.longitud ?? '',
    ]),
  );
}

// ---------------------------------------------------------------------------
// Rankings
// ---------------------------------------------------------------------------

const ENCABEZADOS_RANKING_UNIDADES = [
  'Unidad',
  'Seguimientos',
  'Fotos',
  'Audios',
  'Total de evidencias',
  'Promedio de fotos por seguimiento',
  'Posicion por seguimientos',
  'Posicion por fotos',
  'Posicion por audios',
  'Posicion por total',
] as const;

/**
 * Ranking de unidades (custodios) con una posición por cada métrica. Va ordenado por
 * fotos, desempatando por total y luego por nombre. El promedio de fotos por seguimiento
 * queda vacío si la unidad no tiene seguimientos en el periodo.
 */
export function rankingUnidadesACsv(porCustodio: EstadisticaCustodio[]): string {
  const totales = porCustodio.map((c) => c.fotos + c.audios);
  const posViajes = posiciones(porCustodio.map((c) => c.viajes));
  const posFotos = posiciones(porCustodio.map((c) => c.fotos));
  const posAudios = posiciones(porCustodio.map((c) => c.audios));
  const posTotal = posiciones(totales);

  const filas = porCustodio
    .map((c, i) => ({
      c,
      total: totales[i] ?? 0,
      posiciones: [posViajes[i] ?? 0, posFotos[i] ?? 0, posAudios[i] ?? 0, posTotal[i] ?? 0],
    }))
    .sort((a, b) => b.c.fotos - a.c.fotos || b.total - a.total || porNombre(a.c.nombre, b.c.nombre))
    .map(({ c, total, posiciones: pos }): CeldaCsv[] => [
      c.nombre,
      c.viajes,
      c.fotos,
      c.audios,
      total,
      c.viajes === 0 ? '' : redondear(c.fotos / c.viajes),
      ...pos,
    ]);

  return tablaACsv(ENCABEZADOS_RANKING_UNIDADES, filas);
}

const ENCABEZADOS_RANKING_PLACAS = [
  'Numero economico',
  'Seguimientos',
  'Fotos',
  'Audios',
  'Total de evidencias',
  'Unidades distintas',
] as const;

/**
 * Ranking de números económicos, calculado desde el registro por viaje. Va ordenado por
 * viajes, desempatando por total y luego por número. Los viajes sin placas se omiten,
 * igual que en la gráfica «viajes por unidad».
 *
 * «Unidades distintas» cuenta los custodios diferentes que participaron en esa placa.
 */
export function rankingNumerosEconomicosACsv(porViaje: FilaViaje[]): string {
  const porPlaca = new Map<
    string,
    { viajes: number; fotos: number; audios: number; unidades: Set<string> }
  >();

  for (const v of porViaje) {
    if (v.placas === '') continue;
    let acc = porPlaca.get(v.placas);
    if (!acc) {
      acc = { viajes: 0, fotos: 0, audios: 0, unidades: new Set() };
      porPlaca.set(v.placas, acc);
    }
    acc.viajes += 1;
    acc.fotos += v.fotos;
    acc.audios += v.audios;
    for (const custodio of v.custodios) acc.unidades.add(custodio.uid);
  }

  const filas = [...porPlaca.entries()]
    .map(([placas, a]) => ({ placas, a, total: a.fotos + a.audios }))
    .sort((x, y) => y.a.viajes - x.a.viajes || y.total - x.total || porNombre(x.placas, y.placas))
    .map(({ placas, a, total }): CeldaCsv[] => [
      placas,
      a.viajes,
      a.fotos,
      a.audios,
      total,
      a.unidades.size,
    ]);

  return tablaACsv(ENCABEZADOS_RANKING_PLACAS, filas);
}

// ---------------------------------------------------------------------------
// Actividad
// ---------------------------------------------------------------------------

const ENCABEZADOS_ACTIVIDAD_DIA = [
  'Fecha',
  'Seguimientos',
  'Fotos',
  'Audios',
  'Total de evidencias',
  'Numeros economicos activos',
] as const;

/**
 * Actividad por día del periodo. Incluye todos los días del rango, con ceros donde no
 * hubo viajes. Un viaje cuenta en su `fechaLocal` (el día en que se abrió), aunque se
 * cierre después.
 */
export function actividadPorDiaACsv(porViaje: FilaViaje[], rango: RangoFechas): string {
  const porDia = new Map(
    diasDelRango(rango).map((dia) => [
      dia,
      {
        viajes: 0,
        fotos: 0,
        audios: 0,
        placas: new Set<string>(),
      },
    ]),
  );

  for (const v of porViaje) {
    const acc = porDia.get(v.fechaLocal);
    if (!acc) continue;
    acc.viajes += 1;
    acc.fotos += v.fotos;
    acc.audios += v.audios;
    if (v.placas !== '') acc.placas.add(v.placas);
  }

  const filas = [...porDia.entries()].map(([dia, a]): CeldaCsv[] => [
    dia,
    a.viajes,
    a.fotos,
    a.audios,
    a.fotos + a.audios,
    a.placas.size,
  ]);

  return tablaACsv(ENCABEZADOS_ACTIVIDAD_DIA, filas);
}

const ENCABEZADOS_ACTIVIDAD_UNIDAD = [
  'Unidad',
  'Dias activos',
  'Dias sin actividad',
  'Primera fecha',
  'Ultima fecha',
  'Seguimientos',
  'Total de evidencias',
  'Promedio evidencias por seguimiento',
] as const;

/**
 * Actividad por unidad. Una fila por unidad de `porCustodio`.
 *
 * - Un «día activo» es un día con un viaje en el que la unidad participó
 *   (`FilaViaje.custodios`). El cruce es por `uid`: dos custodios homónimos no mezclan
 *   sus días.
 * - `Seguimientos` y `Total de evidencias` salen de `porCustodio`, que los cuenta por uid. No
 *   se suman desde `porViaje` porque un viaje con varios custodios se contaría completo
 *   para cada uno.
 * - `Promedio evidencias por seguimiento` es el total de evidencias entre los
 *   seguimientos de la unidad.
 * - Una unidad sin días activos deja vacías las fechas, y una sin viajes deja vacío el
 *   promedio.
 *
 * Va ordenado por días activos, desempatando por total y luego por nombre.
 */
export function actividadPorUnidadACsv(
  porCustodio: EstadisticaCustodio[],
  porViaje: FilaViaje[],
  rango: RangoFechas,
): string {
  const diasPeriodo = diasDelRango(rango);
  const diasValidos = new Set(diasPeriodo);

  const diasPorUid = new Map<string, Set<string>>();
  for (const v of porViaje) {
    if (!diasValidos.has(v.fechaLocal)) continue;
    for (const custodio of v.custodios) {
      let dias = diasPorUid.get(custodio.uid);
      if (!dias) {
        dias = new Set();
        diasPorUid.set(custodio.uid, dias);
      }
      dias.add(v.fechaLocal);
    }
  }

  const filas = porCustodio
    .map((c) => {
      const dias = [...(diasPorUid.get(c.uid) ?? [])].sort();
      return { c, dias, total: c.fotos + c.audios };
    })
    .sort(
      (a, b) =>
        b.dias.length - a.dias.length || b.total - a.total || porNombre(a.c.nombre, b.c.nombre),
    )
    .map(({ c, dias, total }): CeldaCsv[] => [
      c.nombre,
      dias.length,
      diasPeriodo.length - dias.length,
      dias[0] ?? '',
      dias[dias.length - 1] ?? '',
      c.viajes,
      total,
      c.viajes === 0 ? '' : redondear(total / c.viajes),
    ]);

  return tablaACsv(ENCABEZADOS_ACTIVIDAD_UNIDAD, filas);
}

// ---------------------------------------------------------------------------
// Envíos del periodo: una fila por Shipment ID
// ---------------------------------------------------------------------------

const ENCABEZADOS_ENVIOS = [
  'Envio ID',
  'Hora de inicio',
  'Numero economico',
  'Registrado por',
  'Cantidad de seguimientos',
  'Total de validaciones',
  'Unidades que hicieron Seguimiento',
] as const;

/** Fila del CSV de envíos, con el número económico y la hora de inicio ya resueltos. */
export interface FilaCsvEnvio {
  envioId: string;
  /** Hora del alta del envío en zona de México, `YYYY-MM-DD HH:mm`, o vacía si no hay. */
  horaInicio: string;
  numeroEconomico: string;
  /** Correo del Checklist que registró el envío, o vacío si no se conoce. */
  registradoPor: string;
  seguimientos: number;
  validaciones: number;
  /** Custodios distintos que siguieron el envío en el periodo, separados por `; `. */
  unidades: string;
}

/** Hora de inicio del envío en zona de México: `YYYY-MM-DD HH:mm`. Vacía sin fecha.
 *  El formateador se construye una sola vez: se usa por cada fila del CSV de envíos. */
const FORMATO_HORA_INICIO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
function formatoHoraInicio(fecha: Date | null): string {
  if (!fecha) return '';
  return FORMATO_HORA_INICIO.format(fecha).replace(',', '');
}

/**
 * Cruza las estadísticas de envíos del periodo con los documentos de `envios` para
 * resolver el número económico, la hora de inicio y quién lo registró. Los reportes sin
 * vínculo NO se incluyen: el descargable es de envíos, y «Sin envío» no es un envío.
 * Un envío sin documento (borrado después del periodo) queda con los tres vacíos.
 */
export function filasCsvDeEnvios(
  estadisticas: EstadisticaEnvio[],
  envios: Envio[],
): FilaCsvEnvio[] {
  const porId = new Map(
    envios.map((envio) => [
      envio.shipmentId,
      {
        numeroEconomico: envio.numeroEconomico,
        horaInicio: formatoHoraInicio(envio.createdAtServer),
        registradoPor: envio.registradoPor,
      },
    ]),
  );
  return estadisticas
    .filter((e) => e.shipmentId !== SIN_ENVIO)
    .map((e) => {
      const doc = porId.get(e.shipmentId);
      return {
        envioId: e.shipmentId,
        horaInicio: doc?.horaInicio ?? '',
        numeroEconomico: doc?.numeroEconomico ?? '',
        registradoPor: doc?.registradoPor ?? '',
        seguimientos: e.seguimientos,
        validaciones: e.validaciones,
        unidades: e.unidades.join('; '),
      };
    });
}

/** CSV de envíos: una fila por envío, en el orden recibido. */
export function enviosPeriodoACsv(filas: FilaCsvEnvio[]): string {
  return tablaACsv(
    ENCABEZADOS_ENVIOS,
    filas.map((f) => [
      f.envioId,
      f.horaInicio,
      f.numeroEconomico,
      f.registradoPor,
      f.seguimientos,
      f.validaciones,
      f.unidades,
    ]),
  );
}

// ---------------------------------------------------------------------------
// Validaciones de un envío: una fila por archivo (medio)
// ---------------------------------------------------------------------------

const ENCABEZADOS_VALIDACIONES = ['Unidad', 'Tipo de validación', 'Coordenadas', 'Fecha'] as const;

const FORMATO_FECHA_VALIDACION = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_MX,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * Fecha de captura como `YYYY-MM-DD HH:mm:ss` en zona de México. Vacía si el medio no
 * trae hora: la app rellena con la época (1970) cuando falta, igual que en el reporte de
 * unidad, y mostrarla sería un dato inventado.
 */
function fechaDeValidacion(instante: Date): string {
  if (instante.getTime() === 0) return '';
  const partes = FORMATO_FECHA_VALIDACION.formatToParts(instante);
  const parte = (tipo: Intl.DateTimeFormatPartTypes): string =>
    partes.find((p) => p.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')} ${parte('hour')}:${parte('minute')}:${parte('second')}`;
}

/**
 * Celdas comunes a una validación, sin el envío. El reporte por Shipment ID y el
 * concentrado del periodo comparten tipo, unidad, fecha y coordenadas: si cambia el
 * formato, cambia en los dos a la vez.
 */
function celdasDeValidacion(
  unidad: string,
  medio: Medio,
): {
  unidad: string;
  tipo: string;
  fecha: string;
  coordenadas: string;
} {
  return {
    unidad,
    tipo: TIPO_ARCHIVO[medio.tipo],
    fecha: fechaDeValidacion(medio.capturadoEn),
    coordenadas: medio.ubicacion ? `${medio.ubicacion.latitud}, ${medio.ubicacion.longitud}` : '',
  };
}

/**
 * Validaciones de un envío: una fila por archivo (medio) de cada seguimiento que no esté
 * descartado, en el orden recibido. Un descarte (`ciclo == 'DESCARTADO'`) no es una
 * validación del envío, igual que en `totalesDeEnvio`.
 *
 * La unidad es el nombre capturado en el medio; si no viene, el correo del seguimiento;
 * nunca el `uid`. Las coordenadas van en una sola celda `lat, lng`; la fecha, en zona de
 * México, y queda vacía cuando el medio no trae hora de captura (época).
 */
export function validacionesEnvioACsv(seguimientos: EnvioSeguimiento[]): string {
  const filas = seguimientos
    .filter((s) => s.ciclo !== 'DESCARTADO')
    .flatMap((s) =>
      s.medios.map((m): CeldaCsv[] => {
        const celdas = celdasDeValidacion(m.custodioNombre || s.custodioCorreo, m);
        return [celdas.unidad, celdas.tipo, celdas.coordenadas, celdas.fecha];
      }),
    );

  return tablaACsv(ENCABEZADOS_VALIDACIONES, filas);
}

// ---------------------------------------------------------------------------
// Concentrado de validaciones del periodo: una fila por archivo y su envío
// ---------------------------------------------------------------------------

const ENCABEZADOS_CONCENTRADO_VALIDACIONES = [
  'Envio ID',
  'Número Económico',
  'Línea transportista',
  'Unidad que tomó la validación',
  'Tipo de validación',
  'Fecha y hora de la validación',
  'Coordenadas',
] as const;

/** Una validación del concentrado: el archivo, su envío y el respaldo del nombre. */
export interface FilaConcentradoValidaciones {
  envioId: string;
  numeroEconomico: string;
  lineaTransportista: string;
  unidad: string;
  medio: Medio;
}

/**
 * Cruza los viajes del periodo con los archivos leídos y los envíos del rol. Un archivo
 * entra sólo si su seguimiento está vinculado a un envío y no está descartado; «Sin envío»
 * no es validación de ningún envío, igual que en el reporte por Shipment ID. Si el envío
 * se borró, el Shipment ID del seguimiento se conserva y económico y transportista quedan
 * vacíos. La unidad es el dueño del viaje (no quien capturó); si no se puede resolver, queda vacía.
 */
export function filasConcentradoValidaciones(
  viajes: FilaViaje[],
  medios: Medio[],
  envios: Envio[],
): FilaConcentradoValidaciones[] {
  const envioPorReporte = new Map<string, { envioId: string; custodios: FilaViaje['custodios'] }>();
  for (const viaje of viajes) {
    if (viaje.ciclo === 'DESCARTADO') continue;
    if (!viaje.shipmentId || viaje.shipmentId === SIN_ENVIO) continue;
    envioPorReporte.set(viaje.id, { envioId: viaje.shipmentId, custodios: viaje.custodios });
  }
  const envioPorId = new Map(envios.map((envio) => [envio.shipmentId, envio]));

  const filas: FilaConcentradoValidaciones[] = [];
  for (const medio of medios) {
    const viaje = envioPorReporte.get(medio.viajeId);
    if (!viaje) continue;
    const envio = envioPorId.get(viaje.envioId);
    const dueno = viaje.custodios[0];
    filas.push({
      envioId: viaje.envioId,
      numeroEconomico: envio?.numeroEconomico ?? '',
      lineaTransportista: envio?.lineaTransportista ?? '',
      // Dueño del viaje, no quien capturó; sin nombre resuelto queda vacío (nunca el uid).
      unidad: dueno && dueno.nombre !== dueno.uid ? dueno.nombre : '',
      medio,
    });
  }
  return filas;
}

/** CSV del concentrado: una fila por validación, con la cabecera del envío repetida. */
export function concentradoValidacionesACsv(filas: FilaConcentradoValidaciones[]): string {
  return tablaACsv(
    ENCABEZADOS_CONCENTRADO_VALIDACIONES,
    filas.map((f): CeldaCsv[] => {
      const celdas = celdasDeValidacion(f.unidad, f.medio);
      return [
        f.envioId,
        f.numeroEconomico,
        f.lineaTransportista,
        celdas.unidad,
        celdas.tipo,
        celdas.fecha,
        celdas.coordenadas,
      ];
    }),
  );
}
