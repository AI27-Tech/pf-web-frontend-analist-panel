import {
  collection,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { firestore } from '@/lib/firebase/cliente';
import type { RangoFechas } from '@/lib/formato/fechas';
import { alcanceLectura } from './accesoPanel';

/** Lee hasta la última página confirmada por el servidor; la caché sin red puede estar incompleta. */
export async function leerPeriodoCompleto<T>(
  coleccion: 'medios' | 'reportes',
  rango: RangoFechas,
  convertir: (id: string, datos: DocumentData) => T,
): Promise<T[]> {
  const clienteId = await alcanceLectura();
  const tamanoPagina = 500;
  const base = query(
    collection(firestore, coleccion),
    ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
    where('fechaLocal', '>=', rango.desde),
    where('fechaLocal', '<=', rango.hasta),
    orderBy('fechaLocal', 'desc'),
    limit(tamanoPagina),
  );
  const filas: T[] = [];
  let cursor: QueryDocumentSnapshot | undefined;
  do {
    const pagina = await getDocsFromServer(cursor ? query(base, startAfter(cursor)) : base);
    for (const doc of pagina.docs) filas.push(convertir(doc.id, doc.data()));
    cursor = pagina.docs.length === tamanoPagina ? pagina.docs.at(-1) : undefined;
  } while (cursor);
  return filas;
}
