import { TriangleAlert } from 'lucide-react';

import type { Medio, Viaje } from '@/lib/datos/tipos';

import { ExpedienteGaleria } from './ExpedienteGaleria';
import { ExpedienteHeader } from './ExpedienteHeader';
import { ExpedienteResumenCards } from './ExpedienteResumenCards';

/**
 * El expediente completo: cabecera con acciones, tarjetas de resumen y la galería
 * agrupada por etiqueta. Presentacional — recibe el viaje y sus medios ya resueltos por
 * props. Cuando el seguimiento se cerró sin completar la subida de evidencia, o fue
 * descartado, lo avisa: la galería está incompleta o vacía por diseño, no por un error
 * de lectura.
 */
export interface ExpedienteDetalleProps {
  viaje: Viaje;
  medios: Medio[];
  mediosError?: string | null;
  cargandoMedios?: boolean;
  /** Abre el modal de corrección del vínculo (solo el Analista la recibe). */
  onAgregarEnvio?: (() => void) | undefined;
}

export function ExpedienteDetalle({
  viaje,
  medios,
  mediosError = null,
  cargandoMedios = false,
  onAgregarEnvio,
}: ExpedienteDetalleProps) {
  const subidaIncompleta = viaje.ciclo === 'CERRADO' && viaje.uploadedFiles < viaje.mediosEsperados;
  const descartado = viaje.ciclo === 'DESCARTADO';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ExpedienteHeader viaje={viaje} onAgregarEnvio={onAgregarEnvio} />

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        {descartado && (
          <div
            role="alert"
            className="border-danger/40 bg-danger/10 flex items-start gap-3 rounded-lg border px-4 py-3 text-xs text-red-300"
          >
            <TriangleAlert
              size={16}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p>
              Este seguimiento fue descartado: {viaje.motivoDescarte ?? 'Sin motivo registrado'}.
              Por eso no tiene evidencia.
            </p>
          </div>
        )}
        {subidaIncompleta && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-xs text-amber-300"
          >
            <TriangleAlert
              size={16}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p>
              {viaje.uploadedFiles === 0
                ? 'Este seguimiento se cerró sin evidencia subida: los archivos siguen en el equipo del custodio a la espera de subir.'
                : `Este seguimiento se cerró sin completar la subida de evidencia: ${viaje.uploadedFiles} de ${viaje.mediosEsperados} archivos están en el servidor.`}
            </p>
          </div>
        )}
        <ExpedienteResumenCards viaje={viaje} />
        <ExpedienteGaleria medios={medios} mediosError={mediosError} cargando={cargandoMedios} />
      </div>
    </div>
  );
}
