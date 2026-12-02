import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import type { FiltrosViaje } from '@/lib/datos/tipos';
import { listarVentanaViajes } from '@/lib/datos/viajes';
import { queryViajes } from '@/lib/datos/viajesQuery';
import { resolverPeriodo, type SeleccionPeriodo } from '@/lib/formato/fechas';

import { ViajesFilters } from '@/features/viajes/ViajesFilters';
import { ViajesList } from '@/features/viajes/ViajesList';

export const Route = createFileRoute('/_privado/viajes/')({
  component: Pantalla_Viajes,
});

/** Los criterios de `FiltrosViaje`. */
type CriteriosSueltos = Pick<FiltrosViaje, 'placas' | 'custodioName' | 'etiqueta' | 'isUpdated'>;

function Pantalla_Viajes() {
  const navigate = useNavigate();

  // El periodo inicial es «Este mes».
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>({ atajo: 'mes' });
  const [criterios, setCriterios] = useState<CriteriosSueltos>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { desde, hasta } = resolverPeriodo(periodo);

  // Una sola lectura por ventana de fechas: la clave NO incluye la página ni los
  // criterios, así que paginar o filtrar no vuelve a leer Firestore. El filtro, el orden
  // y el corte se aplican en memoria con la misma función pura `queryViajes`.
  const consultaVentana = useQuery({
    queryKey: ['viajes-ventana', desde, hasta],
    queryFn: () => listarVentanaViajes({ desde, hasta }),
    placeholderData: keepPreviousData,
  });
  const ventana = consultaVentana.data;

  const pagina = useMemo(
    () =>
      ventana
        ? queryViajes(ventana, { desde, hasta, ...criterios, page, pageSize })
        : { viajes: [], total: 0 },
    [ventana, desde, hasta, criterios, page, pageSize],
  );

  // Opciones de los selectores: los valores de la MISMA ventana ya cargada, sin lecturas
  // extra. El nombre de unidad es el que muestra la tabla (`custodioName` o el correo).
  const placas = useMemo(
    () =>
      [...new Set((ventana ?? []).map((v) => v.placas).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [ventana],
  );
  const unidades = useMemo(
    () =>
      [
        ...new Set((ventana ?? []).map((v) => v.custodioName ?? v.custodioCorreo).filter(Boolean)),
      ].sort((a, b) => a.localeCompare(b, 'es')),
    [ventana],
  );

  const estado: 'cargando' | 'listo' | 'error' = consultaVentana.isPending
    ? 'cargando'
    : consultaVentana.isError
      ? 'error'
      : 'listo';

  function handleFiltrosChange(nuevosFiltros: FiltrosViaje) {
    setPeriodo({ atajo: 'rango', desde: nuevosFiltros.desde, hasta: nuevosFiltros.hasta });
    setCriterios({
      ...(nuevosFiltros.placas !== undefined ? { placas: nuevosFiltros.placas } : {}),
      ...(nuevosFiltros.custodioName !== undefined
        ? { custodioName: nuevosFiltros.custodioName }
        : {}),
      ...(nuevosFiltros.etiqueta !== undefined ? { etiqueta: nuevosFiltros.etiqueta } : {}),
      ...(nuevosFiltros.isUpdated !== undefined ? { isUpdated: nuevosFiltros.isUpdated } : {}),
    });
    // Cualquier cambio de filtro reinicia la página a 1.
    setPage(1);
  }

  function handlePageSizeChange(nuevoPageSize: number) {
    setPageSize(nuevoPageSize);
    setPage(1);
  }

  function handleAbrirViaje(id: string) {
    void navigate({ to: '/viajes/$id', params: { id } });
  }

  function handleLimpiarFiltros() {
    const nuevoPeriodo: SeleccionPeriodo = { atajo: 'mes' };
    setPeriodo(nuevoPeriodo);
    setCriterios({});
    setPage(1);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EncabezadoPagina titulo="Seguimientos" />
      {/* En móvil los filtros ocupan varias filas: la pantalla entera hace scroll. Desde tablet,
          los filtros quedan fijos y solo la lista hace scroll. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:overflow-visible sm:px-8 sm:py-6">
        <ViajesFilters
          filtros={{ desde, hasta, ...criterios, page, pageSize }}
          onFiltrosChange={handleFiltrosChange}
          placas={placas}
          unidades={unidades}
        />
        <ViajesList
          viajes={pagina.viajes}
          total={pagina.total}
          estado={estado}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          onAbrirViaje={handleAbrirViaje}
          onReintentar={() => consultaVentana.refetch()}
          onLimpiarFiltros={handleLimpiarFiltros}
          periodo={{ desde, hasta }}
        />
      </div>
    </div>
  );
}
