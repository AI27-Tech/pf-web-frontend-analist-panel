import { Breadcrumb, Button } from '@ai27-tech/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { FileText, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';

import { observarPerfil, type PerfilPanel } from '@/lib/datos/accesoPanel';
import { obtenerEnvio } from '@/lib/datos/envios';

import { VistaEnvio } from '@/features/reporte/VistaEnvio';

import { EditarEnvioModal } from './EditarEnvioModal';

/**
 * Detalle de un envío desde la tab «Envíos»: cabecera con el mismo lenguaje del
 * expediente de un seguimiento (breadcrumb hacia la lista, Shipment ID como título y
 * exportar a PDF) y debajo la vista del envío que ya comparte con el reporte.
 *
 * «Exportar reporte PDF» dispara la impresión del navegador (Ctrl+P): el PDF del envío
 * ES la vista impresa, igual que en el expediente (`docs/PLAN.md` §8).
 *
 * «Editar envío» solo lo ve el Analista: abre el modal de edición de los tres campos
 * corregibles; al guardar, la vista del envío se invalida y se refresca.
 */
export interface EnvioDetalleProps {
  shipmentId: string;
}

export function EnvioDetalle({ shipmentId }: EnvioDetalleProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [perfil, setPerfil] = useState<PerfilPanel | null>(null);
  const [editando, setEditando] = useState(false);

  useEffect(() => observarPerfil(setPerfil), []);

  // El modal necesita los datos vigentes del envío; se consultan solo al abrirlo.
  const consultaEnvio = useQuery({
    queryKey: ['envio-edicion', shipmentId],
    queryFn: () => obtenerEnvio(shipmentId),
    enabled: editando,
    staleTime: 5 * 60_000,
  });

  const esAnalista = perfil?.rol === 'analista';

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

          <div className="flex flex-wrap items-center gap-2">
            {esAnalista && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditando(true)}
                startIcon={<Pencil size={16} strokeWidth={1.75} />}
              >
                Editar envío
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              startIcon={<FileText size={16} strokeWidth={1.75} />}
            >
              Exportar reporte PDF
            </Button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        <VistaEnvio shipmentId={shipmentId} />
      </div>

      {editando && (
        <EditarEnvioModal
          // Remonta el modal cuando llega (o cambia) el envío: sus campos nacen con los
          // datos vigentes sin efecto de sincronización.
          key={consultaEnvio.data?.shipmentId ?? 'cargando'}
          envio={consultaEnvio.data ?? null}
          onCerrar={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false);
            // La vista del envío, la lista/dropdown de envíos y el propio modal de edición
            // releen: si no, la tab y el selector conservan los datos viejos hasta 5 min.
            void queryClient.invalidateQueries({ queryKey: ['envio', shipmentId] });
            void queryClient.invalidateQueries({ queryKey: ['envios'] });
            void queryClient.invalidateQueries({ queryKey: ['envio-edicion', shipmentId] });
          }}
        />
      )}
    </div>
  );
}
