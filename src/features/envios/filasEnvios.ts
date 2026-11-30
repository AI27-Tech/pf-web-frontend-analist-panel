/**
 * Lista de envíos (tab «Envíos»): derivación pura de los renglones de la lista.
 *
 * Un renglón cruza el documento del envío (`envios/{shipmentId}`) con sus conteos del
 * periodo, que salen de `estadisticasDeEnvios` sobre el registro por viaje del dashboard:
 * la tab y el CSV «Envíos del periodo» comparten el mismo criterio y no pueden divergir.
 * Un envío sin actividad en el periodo aparece con conteos en cero.
 */

import { fechaLocalDe, type RangoFechas } from '@/lib/formato/fechas';
import type { Envio, EstadisticaEnvio } from '@/lib/datos/tipos';

/** Un renglón de la lista de envíos: el documento más sus conteos del periodo. */
export interface FilaEnvio {
  envio: Envio;
  seguimientos: number;
  validaciones: number;
}

/** Criterios de selección de la barra de filtros: coincidencia EXACTA, como los
 *  selectores de Seguimientos. Los campos ausentes no filtran. */
export interface CriteriosEnvio {
  shipmentId?: string;
  lineaTransportista?: string;
}

/**
 * Envíos del periodo con sus conteos, en el orden en que llegan (los más recientes
 * primero, que es como ordena `listarEnvios`). El rango se compara contra la hora de
 * registro en fecha local de México; los criterios se combinan con AND.
 */
export function filasDeEnvios(
  envios: Envio[],
  estadisticas: EstadisticaEnvio[],
  rango: RangoFechas,
  criterios: CriteriosEnvio = {},
): FilaEnvio[] {
  const porShipment = new Map(
    estadisticas.map((estadistica) => [estadistica.shipmentId, estadistica]),
  );

  return envios
    .filter((envio) => dentroDelRango(envio, rango))
    .filter((envio) => cumpleCriterios(envio, criterios))
    .map((envio) => {
      const conteos = porShipment.get(envio.shipmentId);
      return {
        envio,
        seguimientos: conteos?.seguimientos ?? 0,
        validaciones: conteos?.validaciones ?? 0,
      };
    });
}

function dentroDelRango(envio: Envio, rango: RangoFechas): boolean {
  // shortcut: un envío sin hora de registro no se puede ubicar en el tiempo; aparece en
  // cualquier periodo. Hoy todos los envíos la traen (la escribe la función de alta).
  if (!envio.createdAtServer) return true;
  const fecha = fechaLocalDe(envio.createdAtServer);
  return fecha >= rango.desde && fecha <= rango.hasta;
}

function cumpleCriterios(envio: Envio, criterios: CriteriosEnvio): boolean {
  if (criterios.shipmentId !== undefined && envio.shipmentId !== criterios.shipmentId) {
    return false;
  }
  if (
    criterios.lineaTransportista !== undefined &&
    // El trim iguala las variantes con espacios al borde, como hacen las opciones.
    envio.lineaTransportista.trim() !== criterios.lineaTransportista
  ) {
    return false;
  }
  return true;
}
