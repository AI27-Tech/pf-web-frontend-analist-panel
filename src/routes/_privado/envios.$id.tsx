import { createFileRoute } from '@tanstack/react-router';

import { VistaEnvio } from '@/features/reporte/VistaEnvio';

export const Route = createFileRoute('/_privado/envios/$id')({
  component: Pantalla_Envio,
});

/** Detalle de un envío desde la tab «Envíos»: la misma vista que monta el reporte con
 *  `?envio=` (comparte consulta y caché por el Shipment ID). */
function Pantalla_Envio() {
  const { id } = Route.useParams();
  return (
    <div className="px-4 py-4 sm:px-8 sm:py-6">
      <VistaEnvio shipmentId={id} />
    </div>
  );
}
