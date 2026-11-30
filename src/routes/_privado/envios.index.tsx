import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { listarEnvios } from '@/lib/datos/envios';
import { obtenerMetricas } from '@/lib/datos/metricas';
import { resolverPeriodo, type SeleccionPeriodo } from '@/lib/formato/fechas';

import { AvisoCobertura } from '@/features/reporte/AvisoCobertura';
import { estadisticasDeEnvios } from '@/features/reporte/agregadosEnvios';
import { EnviosFilters } from '@/features/envios/EnviosFilters';
import { EnviosList } from '@/features/envios/EnviosList';
import { filasDeEnvios } from '@/features/envios/filasEnvios';

export const Route = createFileRoute('/_privado/envios/')({
  component: Pantalla_Envios,
});

function Pantalla_Envios() {
  const navigate = useNavigate();

  // El periodo inicial es «Hoy», igual que el selector del reporte.
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>({ atajo: 'hoy' });
  const [texto, setTexto] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const rango = resolverPeriodo(periodo);

  // Los conteos por envío salen del registro por viaje del periodo: el mismo criterio
  // (y la misma consulta, con su caché) que el dashboard y el CSV «Envíos del periodo».
  const consultaMetricas = useQuery({
    queryKey: ['metricas', rango, 'sin-medios'],
    queryFn: () => obtenerMetricas(rango, { conMedios: false }),
    staleTime: 5 * 60_000,
  });

  const consultaEnvios = useQuery({
    queryKey: ['envios'],
    queryFn: () => listarEnvios(),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const estado: 'cargando' | 'listo' | 'error' =
    consultaMetricas.isPending || consultaEnvios.isPending
      ? 'cargando'
      : consultaMetricas.isError || consultaEnvios.isError
        ? 'error'
        : 'listo';

  const filas = useMemo(() => {
    if (!consultaMetricas.data || !consultaEnvios.data) return [];
    return filasDeEnvios(
      consultaEnvios.data,
      estadisticasDeEnvios(consultaMetricas.data.porViaje),
      rango,
      texto,
    );
  }, [consultaMetricas.data, consultaEnvios.data, rango, texto]);

  const total = filas.length;
  const pagina = useMemo(
    () => filas.slice((page - 1) * pageSize, page * pageSize),
    [filas, page, pageSize],
  );

  function manejarSeleccion(seleccion: SeleccionPeriodo) {
    // Cambiar de periodo limpia el texto: un criterio del periodo anterior puede no
    // aplicar al nuevo (mismo comportamiento del reporte).
    setPeriodo(seleccion);
    setTexto('');
    setPage(1);
  }

  function manejarTexto(nuevoTexto: string) {
    setTexto(nuevoTexto);
    setPage(1);
  }

  function limpiarFiltros() {
    setPeriodo({ atajo: 'hoy' });
    setTexto('');
    setPage(1);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EncabezadoPagina titulo="Envíos" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:overflow-visible sm:px-8 sm:py-6">
        <EnviosFilters
          seleccion={periodo}
          texto={texto}
          onSeleccionChange={manejarSeleccion}
          onTextoChange={manejarTexto}
        />
        {consultaMetricas.data && (
          <AvisoCobertura cobertura={consultaMetricas.data.cobertura} alcance="envios" />
        )}
        <EnviosList
          filas={pagina}
          total={total}
          estado={estado}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nuevoPageSize) => {
            setPageSize(nuevoPageSize);
            setPage(1);
          }}
          onAbrirEnvio={(shipmentId) =>
            void navigate({ to: '/envios/$id', params: { id: shipmentId } })
          }
          onReintentar={() => {
            void consultaMetricas.refetch();
            void consultaEnvios.refetch();
          }}
          onLimpiarFiltros={limpiarFiltros}
          periodo={rango}
        />
      </div>
    </div>
  );
}
