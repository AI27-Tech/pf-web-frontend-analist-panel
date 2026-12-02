import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type DocumentData,
  type QueryConstraint,
} from 'firebase/firestore';

import { firestore } from '@/lib/firebase/cliente';

import { alcanceLectura } from './accesoPanel';
import { enriquecerConNombres } from './custodios';
import type { Viaje } from './tipos';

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
