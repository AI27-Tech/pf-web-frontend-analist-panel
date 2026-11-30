import { Badge, Card } from '@ai27-tech/ui';
import { Calendar, ChevronRight, ClipboardList, Package, User } from 'lucide-react';

import { fechaHoraDeViaje } from '@/lib/formato/fechas';

import type { FilaEnvio } from './filasEnvios';

/**
 * El renglón de un envío dentro de `EnviosList`.
 */
export interface EnviosCardProps {
  fila: FilaEnvio;
  onAbrir: (shipmentId: string) => void;
}

export function EnviosCard({ fila, onAbrir }: EnviosCardProps) {
  const { envio, seguimientos, validaciones } = fila;

  return (
    <Card
      variant="outlined"
      onClick={() => onAbrir(envio.shipmentId)}
      className="w-full items-center gap-4 p-4 text-left"
      style={{ display: 'flex', flexDirection: 'row' }}
    >
      <div className="border-border flex size-12 shrink-0 items-center justify-center rounded border">
        <Package className="text-text-muted size-6" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        {/* Línea 1: económico (lo que reconoce la operación), Shipment ID y vigencia. */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-text font-mono font-bold">{envio.numeroEconomico}</span>
          <span className="text-text-muted font-mono text-xs">{envio.shipmentId}</span>
          {!envio.vigente && <Badge variant="neutral">Reemplazado</Badge>}
        </div>

        {/* Línea 2: hora de registro, registrante y conteos del periodo. */}
        <div className="text-text-muted mt-1 flex flex-wrap items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5">
            <Calendar className="size-4" aria-hidden="true" />
            {envio.createdAtServer
              ? fechaHoraDeViaje(envio.createdAtServer)
              : 'Sin hora de registro'}
          </span>
          <span className="flex items-center gap-1.5">
            <User className="size-4" aria-hidden="true" />
            Registrado por <span className="text-text font-semibold">{envio.registradoPor}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <ClipboardList className="size-4" aria-hidden="true" />
            <span className="cifras-tabulares">{seguimientos}</span> seguimientos ·{' '}
            <span className="cifras-tabulares">{validaciones}</span> validaciones
          </span>
        </div>
      </div>

      <ChevronRight className="text-text-muted size-5 shrink-0" aria-hidden="true" />
    </Card>
  );
}
