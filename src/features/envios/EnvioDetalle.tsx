import { Breadcrumb, Button } from '@ai27-tech/ui';
import { useNavigate } from '@tanstack/react-router';
import { FileText } from 'lucide-react';

import { VistaEnvio } from '@/features/reporte/VistaEnvio';

/**
 * Detalle de un envío desde la tab «Envíos»: cabecera con el mismo lenguaje del
 * expediente de un seguimiento (breadcrumb hacia la lista, Shipment ID como título y
 * exportar a PDF) y debajo la vista del envío que ya comparte con el reporte.
 *
 * «Exportar reporte PDF» dispara la impresión del navegador (Ctrl+P): el PDF del envío
 * ES la vista impresa, igual que en el expediente (`docs/PLAN.md` §8).
 */
export interface EnvioDetalleProps {
  shipmentId: string;
}

export function EnvioDetalle({ shipmentId }: EnvioDetalleProps) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-border flex flex-col gap-4 border-b px-4 py-4 sm:px-8 sm:py-6">
        <Breadcrumb
          aria-label="Ruta de navegación"
          items={[
            {
              label: 'Envíos',
              href: '/envios',
              // Renderiza como `<a>` real, pero navega con el router sin recargar la SPA.
              onClick: (evento) => {
                evento.preventDefault();
                void navigate({ to: '/envios' });
              },
            },
            { label: `Envío ${shipmentId}` },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-text font-mono text-xl font-bold">{shipmentId}</span>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            startIcon={<FileText size={16} strokeWidth={1.75} />}
          >
            Exportar reporte PDF
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        <VistaEnvio shipmentId={shipmentId} />
      </div>
    </div>
  );
}
