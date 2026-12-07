/**
 * SOLO DESARROLLO: `usarMock` selecciona el arreglo estático de `viajesMock.ts` en
 * lugar de Firestore mientras las reglas del proyecto no autorizan al analista a
 * leer nada (docs/PLAN.md §6, fase F1).
 *
 */

import {
  contarViajesFirestore,
  listarOpcionesFiltrosViajes as listarOpcionesFiltrosViajesFirestore,
  listarPlacasFirestore,
  listarVentanaViajesFirestore,
  listarViajesPaginaFirestore,
  obtenerViajeFirestore,
  type OpcionesFiltrosViajes,
  type PaginaViajes,
} from './viajesFirestore';
import { listarVentanaViajesMock, obtenerViajeMock, viajesEstaticos } from './viajesMock';
import type { FiltrosViaje, Viaje } from './tipos';
import { queryViajes } from './viajesQuery';
import type { QueryDocumentSnapshot } from 'firebase/firestore';

const usarMock = import.meta.env.VITE_DATOS_MOCK === 'true';

/** Cursor opaco para la paginación en servidor; el panel sólo lo almacena y lo devuelve. */
export type CursorViajes = QueryDocumentSnapshot;
export type { OpcionesFiltrosViajes, PaginaViajes };

/** Números económicos distintos de los viajes de un periodo (`desde`/`hasta` vacío = abierto). */
export function listarPlacas(rango: { desde: string; hasta: string }): Promise<string[]> {
  if (!usarMock) return listarPlacasFirestore(rango);
  const placas = new Set(
    viajesEstaticos
      .filter(
        (viaje) =>
          (!rango.desde || viaje.fechaLocal >= rango.desde) &&
          (!rango.hasta || viaje.fechaLocal <= rango.hasta),
      )
      .map((viaje) => viaje.placas),
  );
  return Promise.resolve([...placas].sort((a, b) => a.localeCompare(b, 'es')));
}

/** Todos los viajes de la ventana, sin paginar. La pantalla filtra y pagina en memoria
 *  con `queryViajes`, así que cambiar de página no repite la lectura. */
export function listarVentanaViajes(rango: { desde: string; hasta: string }): Promise<Viaje[]> {
  return usarMock ? listarVentanaViajesMock(rango) : listarVentanaViajesFirestore(rango);
}

/** Total de viajes del periodo que satisfacen los filtros exactos. */
export function contarViajes(
  rango: { desde: string; hasta: string },
  filtros: Pick<FiltrosViaje, 'placas' | 'custodioUid' | 'etiqueta' | 'isUpdated'>,
): Promise<number> {
  if (!usarMock) return contarViajesFirestore(rango, filtros);
  return Promise.resolve(
    queryViajes(viajesEstaticos, { ...filtros, ...rango, page: 1, pageSize: 1 }).total,
  );
}

/** Una página de viajes con filtros exactos y cursor para la página siguiente. */
export function listarViajesPagina(
  rango: { desde: string; hasta: string },
  filtros: Pick<FiltrosViaje, 'placas' | 'custodioUid' | 'etiqueta' | 'isUpdated'>,
  pagina: number,
  tamano: number,
  cursores: Map<number, CursorViajes>,
): Promise<PaginaViajes> {
  if (!usarMock) {
    return listarViajesPaginaFirestore(rango, filtros, pagina, tamano, cursores);
  }
  const resultado = queryViajes(viajesEstaticos, {
    ...filtros,
    ...rango,
    page: pagina,
    pageSize: tamano,
  });
  return Promise.resolve({ viajes: resultado.viajes, ultimoDocumento: null });
}

/** Opciones globales de los selectores de Seguimientos para el periodo. */
export function listarOpcionesFiltrosViajes(rango: {
  desde: string;
  hasta: string;
}): Promise<OpcionesFiltrosViajes> {
  if (!usarMock) return listarOpcionesFiltrosViajesFirestore(rango);
  const viajes = queryViajes(viajesEstaticos, {
    ...rango,
    page: 1,
    pageSize: Number.MAX_SAFE_INTEGER,
  }).viajes;
  const placas = [...new Set(viajes.map((viaje) => viaje.placas).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );
  const unidades = new Map<string, { uid: string; nombre: string }>();
  for (const viaje of viajes) {
    if (!viaje.custodioUid) continue;
    unidades.set(viaje.custodioUid, {
      uid: viaje.custodioUid,
      nombre: viaje.custodioName ?? viaje.custodioCorreo ?? viaje.custodioUid,
    });
  }
  return Promise.resolve({
    placas,
    unidades: [...unidades.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  });
}

export function obtenerViaje(id: string): Promise<Viaje | null> {
  return usarMock ? obtenerViajeMock(id) : obtenerViajeFirestore(id);
}
