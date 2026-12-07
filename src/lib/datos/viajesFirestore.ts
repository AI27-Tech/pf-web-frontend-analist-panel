import {
  collection,
  count,
  doc,
  documentId,
  getAggregateFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { firestore } from '@/lib/firebase/cliente';

import { alcanceLectura } from './accesoPanel';
import { enriquecerConNombres, obtenerNombresCustodios } from './custodios';
import { diasDelRango, fechaLocalDe, type RangoFechas } from '@/lib/formato/fechas';
import type { FiltrosViaje, Viaje } from './tipos';

/**
 * Conteo de fotos y audios de un viaje, respetando que `resumenMedios` es un SNAPSHOT
 * DE CIERRE.
 *
 * El productor computa `resumenMedios` (`{fotos, audios, durationMsTotal}`) al cerrar el
 * viaje; mientras el viaje está `ACTIVO` ese resumen queda en cero aunque ya haya medios
 * subidos —lo autoritativo en abierto es `mediosSubidos`..
 *
 * Por eso:
 *  - Cerrado/descartado (`ciclo != 'ACTIVO'`): `resumenMedios` es la fuente y separa
 *    fotos de audios.
 *  - Abierto (`ciclo == 'ACTIVO'`): no hay separación fiable por tipo, así que el total
 *    subido (`mediosSubidos`) se reporta como `fotos` —el tipo dominante de la evidencia—
 *    y `audios` queda en 0 hasta el cierre. Producto puede pedir un conteo en vivo de la
 *    colección `medios` si necesita el desglose real en abierto; se difiere.
 */
export function conteoDeMedios(d: DocumentData): { fotos: number; audios: number } {
  const activo = (d.ciclo ?? 'ACTIVO') === 'ACTIVO';
  if (activo) {
    return { fotos: d.mediosSubidos ?? 0, audios: 0 };
  }
  return {
    fotos: d.resumenMedios?.fotos ?? 0,
    audios: d.resumenMedios?.audios ?? 0,
  };
}

/** Traduce un documento de Firestore al tipo del panel. Es el único lugar que conoce
 *  los nombres de campo del contrato de la app.*/
function aViaje(id: string, d: DocumentData): Viaje {
  const { fotos, audios } = conteoDeMedios(d);
  return {
    id,
    placas: d.placas ?? '',
    // Contrato real (EMAIL_AUTH): el reporte trae `custodioCorreo`, no `custodioTelefono`.
    custodioCorreo: d.custodioCorreo ?? '',
    // El nombre no vive en el reporte, sino en `usuarios/{uid}.nombre`.
    custodioName: d.custodioName ?? undefined,
    custodioUid: d.custodioUid ?? '',
    fechaLocal: d.fechaLocal ?? '',
    abiertoEn: d.createdAtServer?.toDate?.() ?? d.createdAtDevice?.toDate?.() ?? new Date(0),
    cerradoEn: d.closedAt?.toDate?.() ?? null,
    comentario: d.comentario ?? null,
    isUpdated: d.hayNovedad === true,
    uploadedFiles: d.mediosSubidos ?? 0,
    ciclo: d.ciclo ?? 'ACTIVO',
    motivoDescarte: d.motivoDescarte ?? null,
    subida: d.subida ?? 'PENDIENTE',
    completo: d.completo === true,
    mediosEsperados: d.mediosEsperados ?? 0,
    estados: Array.isArray(d.estados) ? d.estados : [],
    etiquetas: d.etiquetas ?? [],
    fotos,
    audios,
  };
}

/**
 * Todos los viajes de una ventana de fechas, enriquecidos con nombres, SIN paginar.
 *
 * Sólo el RANGO DE FECHAS se resuelve en Firestore (es el recorte grande y es el único
 * criterio por el que la colección está indexada de forma barata). La pantalla cachea
 * esta ventana por `desde`/`hasta` y aplica filtros, orden y página EN MEMORIA con
 * `queryViajes`, así que cambiar de página no vuelve a leer Firestore.
 *
 * Nota: el filtrado por fecha ya recorta el universo. Si una ventana creciera más allá
 * de lo razonable, el recorte tendría que paginarse en servidor, pero eso excede el
 * alcance V1 (lectura acotada por periodo).
 */
export async function listarVentanaViajesFirestore(rango: {
  desde: string;
  hasta: string;
}): Promise<Viaje[]> {
  const clienteId = await alcanceLectura();
  const restricciones: QueryConstraint[] = [
    // El Cliente sólo puede consultar su empresa. Sin esta igualdad, las reglas
    // rechazan la consulta completa (Firestore exige que el filtro sea demostrable).
    ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
    where('fechaLocal', '>=', rango.desde),
    where('fechaLocal', '<=', rango.hasta),
    orderBy('fechaLocal', 'desc'),
  ];

  const resultado = await getDocs(query(collection(firestore, 'reportes'), ...restricciones));
  const viajes = resultado.docs.map((documento) => aViaje(documento.id, documento.data()));
  return enriquecerConNombres(viajes);
}

/** Tope de documentos que el selector de números económicos lee de una vez. Acota la
 *  lectura cuando el rango está abierto («Todos»): el selector solo necesita valores
 *  distintos, no el corpus completo. Se leen los más recientes. */
const TOPE_SELECTOR_PLACAS = 2000;

/**
 * Números económicos (`placas`) distintos de los viajes de un periodo, ordenados.
 *
 * Alimenta el selector «Número económico» de la galería. Sale de `reportes` y no de los
 * `medios` ya cargados porque la galería consulta los medios por número económico en
 * Firestore: si el selector se armara con lo cargado, al elegir uno quedaría sólo ese y no
 * se podría cambiar a otro. Un `desde`/`hasta` vacío deja ese extremo abierto. La lectura
 * se acota a `TOPE_SELECTOR_PLACAS` documentos (los más recientes) para que «Todos» no
 * descargue el historial completo.
 */
export async function listarPlacasFirestore(rango: {
  desde: string;
  hasta: string;
}): Promise<string[]> {
  const clienteId = await alcanceLectura();
  const restricciones: QueryConstraint[] = [];
  if (clienteId !== null) restricciones.push(where('clienteId', '==', clienteId));
  if (rango.desde) restricciones.push(where('fechaLocal', '>=', rango.desde));
  if (rango.hasta) restricciones.push(where('fechaLocal', '<=', rango.hasta));
  restricciones.push(orderBy('fechaLocal', 'desc'), limit(TOPE_SELECTOR_PLACAS));

  const resultado = await getDocs(query(collection(firestore, 'reportes'), ...restricciones));
  const placas = new Set<string>();
  for (const documento of resultado.docs) {
    const valor: unknown = documento.data().placas;
    if (typeof valor === 'string' && valor.length > 0) placas.add(valor);
  }
  return [...placas].sort((a, b) => a.localeCompare(b, 'es'));
}

export interface OpcionesFiltrosViajes {
  placas: string[];
  unidades: { uid: string; nombre: string }[];
}

export interface PaginaViajes {
  viajes: Viaje[];
  ultimoDocumento: QueryDocumentSnapshot | null;
}

function restriccionesViajes(
  clienteId: string | null,
  rango: RangoFechas,
  filtros: Pick<FiltrosViaje, 'placas' | 'custodioUid' | 'etiqueta' | 'isUpdated'>,
): QueryConstraint[] {
  const restricciones: QueryConstraint[] = [];
  if (clienteId !== null) restricciones.push(where('clienteId', '==', clienteId));
  if (rango.desde) restricciones.push(where('fechaLocal', '>=', rango.desde));
  if (rango.hasta) restricciones.push(where('fechaLocal', '<=', rango.hasta));
  if (filtros.placas) restricciones.push(where('placas', '==', filtros.placas));
  if (filtros.custodioUid) restricciones.push(where('custodioUid', '==', filtros.custodioUid));
  if (filtros.etiqueta) {
    restricciones.push(where('etiquetas', 'array-contains', filtros.etiqueta));
  }
  if (filtros.isUpdated !== undefined) {
    restricciones.push(where('hayNovedad', '==', filtros.isUpdated));
  }
  return restricciones;
}

/** Total de viajes que satisfacen los filtros, sin descargar sus documentos. */
export async function contarViajesFirestore(
  rango: RangoFechas,
  filtros: Pick<FiltrosViaje, 'placas' | 'custodioUid' | 'etiqueta' | 'isUpdated'>,
): Promise<number> {
  const clienteId = await alcanceLectura();
  const consulta = query(
    collection(firestore, 'reportes'),
    ...restriccionesViajes(clienteId, rango, filtros),
  );
  const resultado = await getAggregateFromServer(consulta, { total: count() });
  return resultado.data().total;
}

/**
 * Una página de viajes con el mismo orden que `queryViajes` (día, apertura e id). El
 * cursor de cada página se guarda en `cursores`; un salto sin cursor previo reconstruye
 * las páginas intermedias para no depender de `offset` (que el SDK web no expone).
 */
export async function listarViajesPaginaFirestore(
  rango: RangoFechas,
  filtros: Pick<FiltrosViaje, 'placas' | 'custodioUid' | 'etiqueta' | 'isUpdated'>,
  pagina: number,
  tamano: number,
  cursores: Map<number, QueryDocumentSnapshot>,
): Promise<PaginaViajes> {
  const clienteId = await alcanceLectura();
  const base: QueryConstraint[] = [
    ...restriccionesViajes(clienteId, rango, filtros),
    orderBy('fechaLocal', 'desc'),
    orderBy('createdAtServer', 'desc'),
    orderBy(documentId(), 'desc'),
    limit(tamano),
  ];

  let cursor = pagina > 1 ? cursores.get(pagina - 1) : undefined;
  if (pagina > 1 && !cursor) {
    let previa: QueryDocumentSnapshot | undefined = cursores.get(1);
    if (!previa) {
      const primera = await getDocs(query(collection(firestore, 'reportes'), ...base));
      previa = primera.docs[primera.docs.length - 1];
      if (previa) cursores.set(1, previa);
    }
    for (let p = 2; p < pagina && previa; p += 1) {
      const intermedia = await getDocs(
        query(collection(firestore, 'reportes'), ...base, startAfter(previa)),
      );
      previa = intermedia.docs[intermedia.docs.length - 1];
      if (previa) cursores.set(p, previa);
    }
    cursor = previa;
  }

  const restricciones = cursor ? [...base, startAfter(cursor)] : base;
  const resultado = await getDocs(query(collection(firestore, 'reportes'), ...restricciones));
  const docs = resultado.docs;
  const ultimoDocumento = docs.length > 0 ? docs[docs.length - 1]! : null;
  if (ultimoDocumento) cursores.set(pagina, ultimoDocumento);

  const viajes = docs.map((documento) => aViaje(documento.id, documento.data()));
  return { viajes: await enriquecerConNombres(viajes), ultimoDocumento };
}

interface MetricaDiariaFiltro {
  fecha?: unknown;
  porUnidad?: unknown;
  porCustodio?: unknown;
}

function claves(objeto: unknown): string[] {
  return objeto !== null && typeof objeto === 'object' ? Object.keys(objeto) : [];
}

function opcionesDesdeReportes(docs: DocumentData[]): OpcionesFiltrosViajes {
  const placas = new Set<string>();
  const unidades = new Map<string, { uid: string; nombre: string }>();
  for (const d of docs) {
    if (typeof d.placas === 'string' && d.placas !== '') placas.add(d.placas);
    if (typeof d.custodioUid !== 'string' || d.custodioUid === '') continue;
    const nombre =
      typeof d.custodioName === 'string' && d.custodioName !== ''
        ? d.custodioName
        : typeof d.custodioCorreo === 'string' && d.custodioCorreo !== ''
          ? d.custodioCorreo
          : d.custodioUid;
    unidades.set(d.custodioUid, { uid: d.custodioUid, nombre });
  }
  return {
    placas: [...placas].sort((a, b) => a.localeCompare(b, 'es')),
    unidades: [...unidades.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}

/**
 * Opciones globales de los selectores de Seguimientos. El Analista las toma de
 * `metricas_diarias` y sólo lee directo los días faltantes o el día actual; el Cliente
 * conserva su lectura directa porque no puede leer `usuarios` para resolver nombres.
 */
export async function listarOpcionesFiltrosViajes(
  rango: RangoFechas,
): Promise<OpcionesFiltrosViajes> {
  const clienteId = await alcanceLectura();

  if (clienteId !== null) {
    const resultado = await getDocs(
      query(collection(firestore, 'reportes'), ...restriccionesViajes(clienteId, rango, {})),
    );
    return opcionesDesdeReportes(resultado.docs.map((documento) => documento.data()));
  }

  const hoy = fechaLocalDe(new Date());
  const ayer = fechaLocalDe(new Date(Date.now() - 86_400_000));
  const hastaAgregados = rango.hasta <= ayer ? rango.hasta : ayer;
  const hayDiasAgregados = hastaAgregados >= rango.desde;

  let agregados: MetricaDiariaFiltro[] = [];
  if (hayDiasAgregados) {
    try {
      const resultado = await getDocs(
        query(
          collection(firestore, 'metricas_diarias'),
          where('fecha', '>=', rango.desde),
          where('fecha', '<=', hastaAgregados),
        ),
      );
      agregados = resultado.docs.map((documento) => documento.data() as MetricaDiariaFiltro);
    } catch {
      agregados = [];
    }
  }

  const diasDirectos = new Set<string>();
  if (agregados.length > 0) {
    const fechasAgregadas = new Set(
      agregados.map((a) => a.fecha).filter((fecha): fecha is string => typeof fecha === 'string'),
    );
    for (const dia of diasDelRango({ desde: rango.desde, hasta: hastaAgregados })) {
      if (!fechasAgregadas.has(dia)) diasDirectos.add(dia);
    }
    if (hoy >= rango.desde && hoy <= rango.hasta) diasDirectos.add(hoy);
  }

  let docs: DocumentData[] = [];
  if (agregados.length === 0) {
    const resultado = await getDocs(
      query(collection(firestore, 'reportes'), ...restriccionesViajes(null, rango, {})),
    );
    docs = resultado.docs.map((documento) => documento.data());
  } else if (diasDirectos.size > 0) {
    const dias = [...diasDirectos].sort();
    const resultado = await getDocs(
      query(
        collection(firestore, 'reportes'),
        ...restriccionesViajes(null, { desde: dias[0]!, hasta: dias[dias.length - 1]! }, {}),
      ),
    );
    docs = resultado.docs
      .map((documento) => documento.data())
      .filter((d) => typeof d.fechaLocal === 'string' && diasDirectos.has(d.fechaLocal));
  }

  const placas = new Set<string>();
  const uids = new Set<string>();
  for (const agregado of agregados) {
    for (const placa of claves(agregado.porUnidad)) placas.add(placa);
    for (const uid of claves(agregado.porCustodio)) uids.add(uid);
  }
  const respaldo = new Map<string, string>();
  for (const d of docs) {
    if (typeof d.placas === 'string' && d.placas !== '') placas.add(d.placas);
    if (typeof d.custodioUid !== 'string' || d.custodioUid === '') continue;
    uids.add(d.custodioUid);
    if (typeof d.custodioCorreo === 'string' && d.custodioCorreo !== '') {
      respaldo.set(d.custodioUid, d.custodioCorreo);
    }
  }
  const nombres = await obtenerNombresCustodios([...uids], respaldo);
  return {
    placas: [...placas].sort((a, b) => a.localeCompare(b, 'es')),
    unidades: [...uids]
      .map((uid) => ({ uid, nombre: nombres.get(uid) ?? respaldo.get(uid) ?? uid }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}

export async function obtenerViajeFirestore(id: string): Promise<Viaje | null> {
  const documento = await getDoc(doc(firestore, 'reportes', id));
  if (!documento.exists()) return null;
  const datos = documento.data();
  const clienteId = await alcanceLectura();
  // Defensa en profundidad: las reglas ya niegan el documento ajeno, pero un entorno
  // sin reglas (emulador abierto) no debe pintar datos de otra empresa.
  if (clienteId !== null && datos.clienteId !== clienteId) return null;
  const viaje = aViaje(documento.id, datos);
  const [enriquecido] = await enriquecerConNombres([viaje]);
  return enriquecido ?? viaje;
}
