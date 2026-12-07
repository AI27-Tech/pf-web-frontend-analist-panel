import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { EncabezadoPagina } from '@/components/EncabezadoPagina';
import type { FiltrosViaje } from '@/lib/datos/tipos';
import {
  contarViajes,
  listarOpcionesFiltrosViajes,
  listarViajesPagina,
  type CursorViajes,
} from '@/lib/datos/viajes';
import { resolverPeriodo, type SeleccionPeriodo } from '@/lib/formato/fechas';

import { ViajesFilters } from '@/features/viajes/ViajesFilters';
import { ViajesList } from '@/features/viajes/ViajesList';

export const Route = createFileRoute('/_privado/viajes/')({
  component: Pantalla_Viajes,
});

/** Los criterios exactos que entiende la consulta paginada de Firestore. */
type CriteriosSueltos = Pick<FiltrosViaje, 'placas' | 'custodioUid'>;

function Pantalla_Viajes() {
  const navigate = useNavigate();

  // El periodo inicial es «Este mes».
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>({ atajo: 'mes' });
  const [criterios, setCriterios] = useState<CriteriosSueltos>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { desde, hasta } = resolverPeriodo(periodo);
  const claveCursores = `${desde}|${hasta}|${criterios.placas ?? ''}|${
    criterios.custodioUid ?? ''
  }|${pageSize}`;
  const cursores = useRef<{ clave: string; docs: Map<number, CursorViajes> }>({
    clave: '',
    docs: new Map(),
  });

  // Los selectores conservan las opciones de todo el periodo sin descargar los viajes.
  const consultaOpciones = useQuery({
    queryKey: ['viajes-filtros', desde, hasta],
    queryFn: () => listarOpcionesFiltrosViajes({ desde, hasta }),
    placeholderData: keepPreviousData,
  });

  // El total se calcula en el servidor una vez por combinación de filtros.
  const consultaTotal = useQuery({
    queryKey: ['viajes-total', desde, hasta, criterios.placas ?? '', criterios.custodioUid ?? ''],
    queryFn: () => contarViajes({ desde, hasta }, criterios),
    placeholderData: keepPreviousData,
  });

  // La página se lee con filtros exactos y cursor. Cambiar de página no vuelve a leer
  // las anteriores; si se salta a una página sin cursor, Firestore usa offset.
  const consultaPagina = useQuery({
    queryKey: [
      'viajes-pagina',
      desde,
      hasta,
      criterios.placas ?? '',
      criterios.custodioUid ?? '',
      page,
      pageSize,
    ],
    queryFn: () => {
      if (cursores.current.clave !== claveCursores) {
        cursores.current = { clave: claveCursores, docs: new Map() };
      }
      return listarViajesPagina({ desde, hasta }, criterios, page, pageSize, cursores.current.docs);
    },
    placeholderData: keepPreviousData,
  });

  const placas = consultaOpciones.data?.placas ?? [];
  const unidades = consultaOpciones.data?.unidades ?? [];
  const total = consultaTotal.data ?? 0;
  const viajes = consultaPagina.data?.viajes ?? [];

  const estado: 'cargando' | 'listo' | 'error' =
    consultaPagina.isPending || consultaTotal.isPending
      ? 'cargando'
      : consultaPagina.isError || consultaTotal.isError
        ? 'error'
        : 'listo';

  function handleFiltrosChange(nuevosFiltros: FiltrosViaje) {
    if (nuevosFiltros.desde !== desde || nuevosFiltros.hasta !== hasta) {
      setPeriodo({ atajo: 'rango', desde: nuevosFiltros.desde, hasta: nuevosFiltros.hasta });
    }
    setCriterios({
      ...(nuevosFiltros.placas !== undefined ? { placas: nuevosFiltros.placas } : {}),
      ...(nuevosFiltros.custodioUid !== undefined
        ? { custodioUid: nuevosFiltros.custodioUid }
        : {}),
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

  function reintentar() {
    void consultaPagina.refetch();
    void consultaTotal.refetch();
    void consultaOpciones.refetch();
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
          viajes={viajes}
          total={total}
          estado={estado}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          onAbrirViaje={handleAbrirViaje}
          onReintentar={reintentar}
          onLimpiarFiltros={handleLimpiarFiltros}
          periodo={{ desde, hasta }}
        />
      </div>
    </div>
  );
}
