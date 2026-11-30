import { Button, Pagination } from '@ai27-tech/ui';
import { AlertTriangle, SearchX } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { ViajesListSkeleton } from '@/features/viajes/ViajesListSkeleton';

import { EnviosCard } from './EnviosCard';
import type { FilaEnvio } from './filasEnvios';

/** Rango de fechas del periodo vigente. */
interface RangoFechas {
  desde: string;
  hasta: string;
}

export interface EnviosListProps {
  filas: FilaEnvio[];
  total: number;
  estado: 'cargando' | 'listo' | 'error';
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onAbrirEnvio: (shipmentId: string) => void;
  onReintentar: () => void;
  onLimpiarFiltros: () => void;
  periodo: RangoFechas;
}

export function EnviosList({
  filas,
  total,
  estado,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onAbrirEnvio,
  onReintentar,
  onLimpiarFiltros,
  periodo,
}: EnviosListProps) {
  const areaRenglones = useRef<HTMLUListElement>(null);

  useEffect(() => {
    areaRenglones.current?.scrollTo({ top: 0 });
  }, [page]);

  return (
    <section className="flex shrink-0 flex-col sm:min-h-0 sm:flex-1 sm:shrink">
      <header className="shrink-0 pb-3">
        <h2 className="text-text-muted font-mono text-xs tracking-widest uppercase">
          Envíos registrados
        </h2>
        <p className="text-text-muted cifras-tabulares text-xs" aria-live="polite">
          Mostrando {filas.length} de {new Intl.NumberFormat('es-MX').format(total)} envíos
        </p>
      </header>

      <ul ref={areaRenglones} className="space-y-3 sm:min-h-0 sm:flex-1 sm:overflow-y-auto">
        {estado === 'cargando' && <ViajesListSkeleton count={pageSize} />}

        {estado === 'listo' && filas.length === 0 && (
          <li className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
            <SearchX className="text-text-muted size-8" aria-hidden="true" />
            <p className="text-text-muted text-sm">
              No hay envíos registrados entre el {periodo.desde} y el {periodo.hasta} con los
              filtros actuales.
            </p>
            <Button variant="outline" size="sm" onClick={onLimpiarFiltros}>
              Limpiar filtros
            </Button>
          </li>
        )}

        {estado === 'listo' &&
          filas.length > 0 &&
          filas.map((fila) => (
            <li key={fila.envio.shipmentId}>
              <EnviosCard fila={fila} onAbrir={onAbrirEnvio} />
            </li>
          ))}

        {estado === 'error' && (
          <li className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
            <AlertTriangle className="text-danger size-8" aria-hidden="true" />
            <p className="text-text-muted text-sm">No se pudo cargar la lista de envíos.</p>
            <Button variant="outline" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </li>
        )}
      </ul>

      <div className="border-border shrink-0 border-t pt-3">
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          showInfo={false}
        />
      </div>
    </section>
  );
}
