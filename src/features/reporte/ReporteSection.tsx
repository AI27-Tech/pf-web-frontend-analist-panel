import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { listarEnvios } from '@/lib/datos/envios';
import { folioDePeriodo, obtenerDetalleViajes, obtenerMetricas } from '@/lib/datos/metricas';
import { resolverPeriodo, type SeleccionPeriodo } from '@/lib/formato/fechas';

import { ActividadReporteSection } from './ActividadReporteSection';
import { AvisoCobertura } from './AvisoCobertura';
import { GraficasReporteSection } from './GraficasReporteSection';
import { ReporteFiltros } from './ReporteFiltros';
import { ReporteHeader } from './ReporteHeader';
import { ReportesModal } from './ReportesModal';
import { TablaCustodiosSection } from './TablaCustodiosSection';
import { TablaViajesSection } from './TablaViajesSection';
import { TarjetasEstadistica } from './TarjetasEstadistica';
import { VistaEnvio } from './VistaEnvio';
import { ReporteCargando, ReporteError, ReporteVacio } from './estados';
import { descargarCsv, nombreArchivoCsv, viajesACsv } from './exportarCsv';
import {
  FILTRO_VACIO,
  estadisticasDeViajes,
  filtrarCustodios,
  filtrarViajes,
  hayFiltroActivo,
  type FiltroReporte,
} from './filtros';

/**
 * Orquesta la pantalla de reporte como un DASHBOARD: una sola barra de filtros gobierna
 * toda la página. El periodo y el filtro viven aquí; el filtro se aplica una vez sobre
 * los agregados y los datos ya filtrados bajan a las tarjetas, las gráficas y las tablas.
 *
 * Por defecto (sin filtro) todo muestra el panorama global del periodo. Cuando hay un
 * filtro activo, las tarjetas se recalculan sobre la selección y ocultan su delta.
 *
 * Con un `envio` en la URL, el dashboard se reemplaza por la vista del envío por Shipment
 * ID (Echo 04); el buscador sigue visible arriba para cambiar de envío o volver.
 */
export interface ReporteSectionProps {
  /** Shipment ID en la URL; monta la vista de envío en lugar del tablero. */
  envio?: string | undefined;
}

export function ReporteSection({ envio }: ReporteSectionProps) {
  const navigate = useNavigate();
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>({ atajo: 'mes' });
  const [filtro, setFiltro] = useState<FiltroReporte>(FILTRO_VACIO);
  const [reportesAbiertos, setReportesAbiertos] = useState(false);
  // Los envíos sólo se leen al abrir el selector o el reporte de exportaciones.
  const [cargarEnvios, setCargarEnvios] = useState(false);
  // El detalle por viaje se pide al filtrar, exportar o acercarse a sus secciones.
  const [detalleHabilitado, setDetalleHabilitado] = useState(false);
  const refDetalle = useRef<HTMLDivElement>(null);

  const rango = resolverPeriodo(periodo);

  const consulta = useQuery({
    // Con `medios`: el mapa de calor del periodo los necesita. Sin `porViaje`: el detalle se
    // carga aparte sólo cuando se necesita.
    queryKey: ['metricas', rango, 'con-medios'],
    queryFn: () => obtenerMetricas(rango, { conMedios: true, conDetalleViajes: false }),
  });

  const detalle = useQuery({
    queryKey: ['metricas-detalle', rango],
    queryFn: () => obtenerDetalleViajes(rango),
    enabled: detalleHabilitado,
  });
  const porViaje = useMemo(() => detalle.data ?? [], [detalle.data]);

  // Envíos del rol para el dropdown «Envío». Sin reglas de 02 desplegadas la consulta
  // falla en producción; el dropdown queda vacío y la página sigue funcionando.
  const envios = useQuery({
    queryKey: ['envios'],
    queryFn: () => listarEnvios(),
    enabled: cargarEnvios || Boolean(envio),
    retry: false,
  });

  const folio = consulta.data?.folio ?? folioDePeriodo(rango);
  const sinDatos = consulta.isSuccess && consulta.data.estadisticas.viajesAuditados.valor === '0';

  // Datos filtrados: se calculan una sola vez y se comparten con los tres bloques. Las
  // opciones de los dropdowns salen de los datos GLOBALES (no filtrados), para no perder
  // opciones al aplicar un filtro.
  const datos = consulta.data;
  const filtroActivo = hayFiltroActivo(filtro);

  // Carga el detalle cuando la sección entra en pantalla. El botón queda como respaldo
  // para entornos sin IntersectionObserver (y para quien prefiera no esperar al scroll).
  useEffect(() => {
    if (detalleHabilitado || !consulta.isSuccess) return;
    const elemento = refDetalle.current;
    if (!elemento || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) {
          setDetalleHabilitado(true);
          observador.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [consulta.isSuccess, detalleHabilitado]);

  function cambiarFiltro(nuevo: FiltroReporte) {
    setFiltro(nuevo);
    if (hayFiltroActivo(nuevo)) setDetalleHabilitado(true);
  }

  const custodiosFiltrados = useMemo(
    () => (datos ? filtrarCustodios(datos.porCustodio, filtro, porViaje) : []),
    [datos, filtro, porViaje],
  );
  const viajesFiltrados = useMemo(
    () => (datos ? filtrarViajes(porViaje, filtro) : []),
    [datos, filtro, porViaje],
  );

  // Exporta exactamente lo que muestra «Registro por viaje». Si el detalle aún no se cargó,
  // se pide en ese momento para no obligar a descargarlo en cada visita.
  const puedeExportar = consulta.isSuccess && !sinDatos;
  async function exportarUnidades(): Promise<void> {
    if (!datos) return;
    const viajes = detalle.data ?? (await obtenerDetalleViajes(rango));
    const filtrados = filtroActivo ? filtrarViajes(viajes, filtro) : viajes;
    // `filtro.custodio` es un uid; el nombre se resuelve igual que en `filtrarViajes`.
    const nombreCustodio = datos.porCustodio.find((c) => c.uid === filtro.custodio)?.nombre ?? null;
    descargarCsv(nombreArchivoCsv(rango, filtro, nombreCustodio), viajesACsv(filtrados));
  }

  // Tarjetas: globales por defecto; recalculadas sobre la selección cuando hay filtro.
  const estadisticas = useMemo(() => {
    if (!datos) return null;
    return filtroActivo ? estadisticasDeViajes(viajesFiltrados) : datos.estadisticas;
  }, [datos, filtroActivo, viajesFiltrados]);

  const detalleRequerido = filtroActivo && !detalle.isSuccess;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ReporteHeader
        folio={folio}
        seleccion={periodo}
        onExportarCsv={
          puedeExportar
            ? () => {
                setCargarEnvios(true);
                setDetalleHabilitado(true);
                setReportesAbiertos(true);
              }
            : undefined
        }
        onPeriodoChange={(seleccion) => {
          // Cambiar de periodo limpia el filtro: un custodio o placa del periodo anterior
          // puede no existir en el nuevo.
          setFiltro(FILTRO_VACIO);
          setDetalleHabilitado(false);
          setReportesAbiertos(false);
          setPeriodo(seleccion);
        }}
      />

      {reportesAbiertos && datos && (
        <ReportesModal
          open
          onClose={() => setReportesAbiertos(false)}
          rango={rango}
          porCustodio={datos.porCustodio}
          porViaje={porViaje}
          envios={envios.data ?? []}
          custodioInicial={filtro.custodio}
          onExportarUnidades={exportarUnidades}
        />
      )}

      {consulta.isPending && <ReporteCargando />}

      {consulta.isError && <ReporteError onReintentar={() => consulta.refetch()} />}

      {consulta.isSuccess && sinDatos && (
        <ReporteVacio onAmpliarRango={() => setPeriodo({ atajo: 'mes' })} />
      )}

      {consulta.isSuccess && !sinDatos && datos && estadisticas && (
        <div className="reporte-imprimible space-y-8 px-4 py-4 sm:px-8 sm:py-6">
          {detalleRequerido ? (
            detalle.isError ? (
              <ReporteError onReintentar={() => void detalle.refetch()} />
            ) : (
              <ReporteCargando />
            )
          ) : (
            <>
              <div
                onFocusCapture={() => setCargarEnvios(true)}
                onPointerDownCapture={() => setCargarEnvios(true)}
              >
                <ReporteFiltros
                  filtro={filtro}
                  onFiltroChange={cambiarFiltro}
                  custodios={datos.porCustodio}
                  unidades={datos.porUnidad}
                  envios={envios.data ?? []}
                  envioSeleccionado={envio ?? ''}
                  onEnvioChange={(shipmentId) =>
                    void navigate({
                      to: '/reporte',
                      search: { envio: shipmentId || undefined },
                    })
                  }
                />
              </div>
              {/* Secciones del envío elegido, arriba del tablero del periodo. */}
              {envio && <VistaEnvio shipmentId={envio} />}
              <AvisoCobertura cobertura={datos.cobertura} alcance="reporte" />
              <TarjetasEstadistica estadisticas={estadisticas} />
              {/* 01 — Custodios y unidades */}
              <GraficasReporteSection
                porCustodio={custodiosFiltrados}
                porUnidad={porUnidadFiltrada(datos.porUnidad, viajesFiltrados, filtroActivo)}
                porEnvio={datos.porEnvio}
                mapaGeo={datos.graficas.mapaGeo}
                filtro={filtro}
                onFiltroChange={cambiarFiltro}
                envioSeleccionado={envio ?? null}
                onSeleccionarEnvio={(shipmentId) =>
                  void navigate({
                    to: '/reporte',
                    // Alterna como las otras gráficas: el mismo envío o «Sin envío» cierra.
                    search: { envio: shipmentId && shipmentId !== envio ? shipmentId : undefined },
                  })
                }
              />
              {/* 02 — Estadísticas por custodio */}
              <TablaCustodiosSection porCustodio={custodiosFiltrados} />
              {/* 03 y 04 — Detalle por viaje, cargado al acercarse o al filtrar. */}
              <div ref={refDetalle}>
                {detalle.isSuccess ? (
                  <>
                    <ActividadReporteSection porViaje={viajesFiltrados} />
                    <TablaViajesSection porViaje={viajesFiltrados} />
                  </>
                ) : detalle.isError ? (
                  <div className="flex flex-col items-center gap-2 py-8 text-center">
                    <p className="text-text-muted text-sm">
                      No se pudo cargar el detalle del periodo.
                    </p>
                    <button
                      type="button"
                      onClick={() => void detalle.refetch()}
                      className="text-accent text-xs font-semibold hover:underline"
                    >
                      Reintentar
                    </button>
                  </div>
                ) : detalleHabilitado ? (
                  <p className="text-text-muted py-8 text-center text-sm" role="status">
                    Cargando actividad y registro…
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDetalleHabilitado(true)}
                    className="text-accent py-8 text-center text-xs font-semibold hover:underline"
                  >
                    Cargar actividad y registro
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Viajes por unidad recalculados sobre la selección filtrada. Sin filtro, se usa el
 * agregado global tal cual; con filtro, se recuenta por placa desde los viajes visibles,
 * para que la gráfica de unidades responda igual que el resto de la página.
 */
function porUnidadFiltrada(
  global: { placas: string; viajes: number }[],
  viajesFiltrados: { placas: string }[],
  filtroActivo: boolean,
) {
  if (!filtroActivo) return global;
  const porPlaca = new Map<string, number>();
  for (const v of viajesFiltrados) {
    if (v.placas === '') continue;
    porPlaca.set(v.placas, (porPlaca.get(v.placas) ?? 0) + 1);
  }
  return [...porPlaca.entries()]
    .map(([placas, viajes]) => ({ placas, viajes }))
    .sort((a, b) => b.viajes - a.viajes);
}
