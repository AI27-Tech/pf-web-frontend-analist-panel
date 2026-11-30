import { Input } from '@ai27-tech/ui';
import { Search } from 'lucide-react';

import type { SeleccionPeriodo } from '@/lib/formato/fechas';

import { SelectorPeriodo } from '@/features/reporte/SelectorPeriodo';

export interface EnviosFiltersProps {
  /** Selección de periodo vigente (default de la pantalla: «Hoy»). */
  seleccion: SeleccionPeriodo;
  /** Texto libre del buscador, sin normalizar. */
  texto: string;
  onSeleccionChange: (seleccion: SeleccionPeriodo) => void;
  onTextoChange: (texto: string) => void;
}

/**
 * Filtros de la lista de envíos: el mismo selector de periodo del reporte y un buscador
 * por Shipment ID o línea transportista. Componente controlado, sin estado local.
 */
export function EnviosFilters({
  seleccion,
  texto,
  onSeleccionChange,
  onTextoChange,
}: EnviosFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <SelectorPeriodo seleccion={seleccion} onChange={onSeleccionChange} />
      <Input
        type="search"
        aria-label="Buscar envíos"
        placeholder="Buscar por Shipment ID o transportista…"
        autoComplete="off"
        value={texto}
        clearable
        startAdornment={<Search size={16} strokeWidth={1.75} />}
        onChange={(e) => onTextoChange(e.target.value)}
        className="max-w-xs"
      />
    </div>
  );
}
