import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import { listarEnvios } from '@/lib/datos/envios';
import { obtenerEstadisticasDeEnvios } from '@/lib/datos/metricas';
import { resolverPeriodo, type SeleccionPeriodo } from '@/lib/formato/fechas';

import { AvisoCobertura } from '@/features/reporte/AvisoCobertura';
import { EnviosFilters } from '@/features/envios/EnviosFilters';
import { EnviosList } from '@/features/envios/EnviosList';
import { filasDeEnvios, type CriteriosEnvio } from '@/features/envios/filasEnvios';

export const Route = createFileRoute('/_privado/envios/')({
  component: Pantalla_Envios,
});

function Pantalla_Envios() {
  const navigate = useNavigate();

  // El periodo inicial es «Hoy» y los criterios de los selectores van vacíos.
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>({ atajo: 'hoy' });
  const [criterios, setCriterios] = useState<CriteriosEnvio>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const rango = resolverPeriodo(periodo);

  // Conteos por envío SIN leer el periodo completo directo: los días cerrados salen de
  // `metricas_diarias.porEnvio` y solo el día actual se lee de los reportes. Por eso la
  // lista no paga la lectura grande del dashboard ni su aviso de recorte salvo que el
  // día de hoy rebase el tope.
  const consultaEstadisticas = useQuery({
    queryKey: ['estadisticas-envios', rango],
    queryFn: () => obtenerEstadisticasDeEnvios(rango),
    staleTime: 5 * 60_000,
  });

  const consultaEnvios = useQuery({
    queryKey: ['envios', rango.desde, rango.hasta],
    queryFn: () => listarEnvios(rango),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const estado: 'cargando' | 'listo' | 'error' =
    consultaEstadisticas.isPending || consultaEnvios.isPending
      ? 'cargando'
      : consultaEstadisticas.isError || consultaEnvios.isError
        ? 'error'
        : 'listo';

  const estadisticas = useMemo(
    () => consultaEstadisticas.data?.envios ?? [],
    [consultaEstadisticas.data],
  );

  const filas = useMemo(() => {
    if (!consultaEnvios.data) return [];
    return filasDeEnvios(consultaEnvios.data, estadisticas, rango, criterios);
  }, [consultaEnvios.data, estadisticas, rango, criterios]);

  // Opciones de los selectores: los valores del periodo SIN los criterios de selección,
  // para no perder opciones al aplicar un filtro (igual que Seguimientos). Un `Set`
  // unifica transportistas repetidas entre envíos; el trim quita variantes con espacios.
  const opciones = useMemo(() => {
    if (!consultaEnvios.data) return { shipmentIds: [], transportistas: [] };
    const delPeriodo = filasDeEnvios(consultaEnvios.data, [], rango, {});
    return {
      shipmentIds: [...new Set(delPeriodo.map((fila) => fila.envio.shipmentId))],
      transportistas: [
        ...new Set(
          delPeriodo
            .map((fila) => fila.envio.lineaTransportista.trim())
            .filter((valor) => valor !== ''),
        ),
      ],
    };
  }, [consultaEnvios.data, rango]);

  const total = filas.length;
  const pagina = useMemo(
    () => filas.slice((page - 1) * pageSize, page * pageSize),
    [filas, page, pageSize],
  );

  function manejarFiltros(filtros: CriteriosEnvio & { desde: string; hasta: string }) {
    setPeriodo({ atajo: 'rango', desde: filtros.desde, hasta: filtros.hasta });
    setCriterios({
      ...(filtros.shipmentId !== undefined ? { shipmentId: filtros.shipmentId } : {}),
      ...(filtros.lineaTransportista !== undefined
        ? { lineaTransportista: filtros.lineaTransportista }
        : {}),
    });
    // Cualquier cambio de filtro reinicia la página a 1.
    setPage(1);
  }

  function limpiarFiltros() {
    setPeriodo({ atajo: 'hoy' });
    setCriterios({});
    setPage(1);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EncabezadoPagina titulo="Envíos" />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:overflow-visible sm:px-8 sm:py-6">
        <EnviosFilters
          desde={rango.desde}
          hasta={rango.hasta}
          criterios={criterios}
          onFiltrosChange={manejarFiltros}
          shipmentIds={opciones.shipmentIds}
          transportistas={opciones.transportistas}
        />
        {consultaEstadisticas.data && consultaEstadisticas.data.recortado && (
          <AvisoCobertura
            cobertura={{
              reportesRecortados: consultaEstadisticas.data.recortado,
              mediosRecortados: false,
            }}
            alcance="envios"
          />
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
            void consultaEstadisticas.refetch();
            void consultaEnvios.refetch();
          }}
          onLimpiarFiltros={limpiarFiltros}
          periodo={rango}
        />
      </div>
    </div>
  );
}
