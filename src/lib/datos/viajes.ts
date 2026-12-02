/**
 * SOLO DESARROLLO: `usarMock` selecciona el arreglo estático de `viajesMock.ts` en
 * lugar de Firestore mientras las reglas del proyecto no autorizan al analista a
 * leer nada (docs/PLAN.md §6, fase F1).
 *
 */

import {
  listarPlacasFirestore,
  listarVentanaViajesFirestore,
  obtenerViajeFirestore,
} from './viajesFirestore';
import { listarVentanaViajesMock, obtenerViajeMock, viajesEstaticos } from './viajesMock';
import type { Viaje } from './tipos';

const usarMock = import.meta.env.VITE_DATOS_MOCK === 'true';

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

export function obtenerViaje(id: string): Promise<Viaje | null> {
  return usarMock ? obtenerViajeMock(id) : obtenerViajeFirestore(id);
}
