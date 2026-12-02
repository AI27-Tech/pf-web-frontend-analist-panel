import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';

import { observarPerfil, type PerfilPanel } from '@/lib/datos/accesoPanel';
import { listarMediosDelViaje } from '@/lib/datos/medios';
import { obtenerViaje } from '@/lib/datos/viajes';

import { ExpedienteDetalle } from '@/features/expediente/ExpedienteDetalle';
import { ExpedienteDetalleSkeleton } from '@/features/expediente/ExpedienteDetalleSkeleton';
import { CorregirVinculoModal } from '@/features/reporte/CorregirVinculoModal';

export const Route = createFileRoute('/_privado/viajes/$id')({
  component: Pantalla_Expediente,
});

function Pantalla_Expediente() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const [perfil, setPerfil] = useState<PerfilPanel | null>(null);
  const [agregando, setAgregando] = useState(false);

  useEffect(() => observarPerfil(setPerfil), []);

  const consultaViaje = useQuery({
    queryKey: ['viaje', id],
    queryFn: () => obtenerViaje(id),
  });

  const consultaMedios = useQuery({
    queryKey: ['medios', id],
    queryFn: async () => {
      try {
        const medios = await listarMediosDelViaje(id);
        return { medios, error: null };
      } catch (error) {
        console.error('[Expediente] Error al listar medios del viaje:', error);
        const errorMsg =
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los medios de este seguimiento.';
        return { medios: [], error: errorMsg };
      }
    },
    enabled: consultaViaje.data != null,
  });

  if (consultaViaje.isPending) {
    return <ExpedienteDetalleSkeleton />;
  }

  if (consultaViaje.isError || consultaViaje.data === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center sm:px-8 sm:py-24">
        <AlertTriangle className="text-danger size-8" aria-hidden="true" />
        <p className="text-text-muted text-sm">
          {consultaViaje.data === null
            ? 'No se encontró el expediente solicitado.'
            : 'No se pudo cargar el expediente.'}
        </p>
        <Link to="/viajes" className="text-accent text-sm hover:underline">
          Volver a seguimientos
        </Link>
      </div>
    );
  }

  const viaje = consultaViaje.data;
  const esAnalista = perfil?.rol === 'analista';

  return (
    <>
      <ExpedienteDetalle
        viaje={viaje}
        medios={consultaMedios.data?.medios ?? []}
        mediosError={consultaMedios.data?.error ?? null}
        cargandoMedios={consultaMedios.isPending}
        onAgregarEnvio={esAnalista ? () => setAgregando(true) : undefined}
      />

      {agregando && (
        <CorregirVinculoModal
          seguimiento={{
            id: viaje.id,
            // El expediente no conoce la empresa del reporte: la valida el servidor al
            // guardar, con los datos reales del documento.
            clienteId: null,
            placas: viaje.placas,
            fechaLocal: viaje.fechaLocal,
          }}
          onCerrar={() => setAgregando(false)}
          onGuardado={() => {
            setAgregando(false);
            // El vínculo del reporte cambió: los conteos por envío del tablero y de la
            // tab Envíos deben releer, no quedar con la asignación anterior.
            void queryClient.invalidateQueries({ queryKey: ['envio'] });
            void queryClient.invalidateQueries({ queryKey: ['metricas'] });
            void queryClient.invalidateQueries({ queryKey: ['estadisticas-envios'] });
          }}
        />
      )}
    </>
  );
}
