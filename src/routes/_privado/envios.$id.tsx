import { createFileRoute } from '@tanstack/react-router';

import { EnvioDetalle } from '@/features/envios/EnvioDetalle';

export const Route = createFileRoute('/_privado/envios/$id')({
  component: Pantalla_Envio,
});

/** Detalle de un envío desde la tab «Envíos»: la misma vista que monta el reporte con
 *  `?envio=` (comparte consulta y caché por el Shipment ID), con el header del expediente. */
function Pantalla_Envio() {
  const { id } = Route.useParams();
  return <EnvioDetalle shipmentId={id} />;
}
