import { DateInput, FilterBar, FormField, Grid, Stack, type FilterDefinition } from '@ai27-tech/ui';
import { useState } from 'react';

import {
  esRangoValido,
  periodoInicialDe,
  resolverPeriodo,
  type Atajo,
  type SeleccionPeriodo,
} from '@/lib/formato/fechas';

export interface EnviosFiltersProps {
  /** `YYYY-MM-DD` del periodo vigente; inicializa el selector. */
  desde: string;
  hasta: string;
  /** Texto libre del buscador, sin normalizar. */
  texto: string;
  onRangoChange: (desde: string, hasta: string) => void;
  onTextoChange: (texto: string) => void;
  onLimpiar: () => void;
}

// «Este mes» es el periodo por defecto: se representa con valor vacío para que FilterBar
// no lo cuente como filtro activo (ni muestre su chip) mientras no se cambie de periodo.
const OPCIONES_PERIODO = [
  { value: '', label: 'Este mes' },
  { value: 'hoy', label: 'Hoy' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'rango', label: 'Rango de fechas' },
];

/**
 * Filtros de la lista de envíos: periodo de registro y buscador de texto. El periodo
 * mantiene su estado local (como `ViajesFilters`) y emite el rango ya resuelto.
 */
export function EnviosFilters({
  desde,
  hasta,
  texto,
  onRangoChange,
  onTextoChange,
  onLimpiar,
}: EnviosFiltersProps) {
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>(() => periodoInicialDe(desde, hasta));

  function manejarCambioPeriodo(valorFilterBar: string) {
    const valor = valorFilterBar === '' ? 'mes' : valorFilterBar;
    if (valor === 'rango') {
      // El rango vigente se conserva como valor inicial de los dos `Input` de fecha.
      setPeriodo({ atajo: 'rango', desde, hasta });
      return;
    }

    const atajo = valor as Atajo;
    const nuevoPeriodo: SeleccionPeriodo = { atajo };
    setPeriodo(nuevoPeriodo);
    const rango = resolverPeriodo(nuevoPeriodo, new Date());
    onRangoChange(rango.desde, rango.hasta);
  }

  function manejarCambioRango(campo: 'desde' | 'hasta', valor: string) {
    if (periodo.atajo !== 'rango') return;
    const nuevoPeriodo: SeleccionPeriodo = { ...periodo, [campo]: valor };
    setPeriodo(nuevoPeriodo);

    if (esRangoValido(nuevoPeriodo.desde, nuevoPeriodo.hasta)) {
      onRangoChange(nuevoPeriodo.desde, nuevoPeriodo.hasta);
    }
    // Si el rango es inválido, no se emite: la lista sigue mostrando el último válido.
  }

  function limpiarTodo() {
    const nuevoPeriodo: SeleccionPeriodo = { atajo: 'mes' };
    setPeriodo(nuevoPeriodo);
    onLimpiar();
  }

  const rangoInvalido = periodo.atajo === 'rango' && !esRangoValido(periodo.desde, periodo.hasta);

  const definiciones: FilterDefinition[] = [
    { key: 'periodo', label: 'Periodo', options: OPCIONES_PERIODO },
  ];

  return (
    <Stack gap={3}>
      <FilterBar
        searchValue={texto}
        onSearchChange={onTextoChange}
        searchPlaceholder="Buscar por envío, económico o transportista…"
        filters={definiciones}
        filterValues={{ periodo: periodo.atajo === 'mes' ? '' : periodo.atajo }}
        onFilterChange={(clave, valor) => {
          if (clave === 'periodo') manejarCambioPeriodo(valor);
        }}
        onClear={limpiarTodo}
        collapsibleOnMobile
      />
      {periodo.atajo === 'rango' && (
        <Grid gap={4} minItemWidth="14rem">
          <FormField label="Desde">
            <DateInput
              value={periodo.desde}
              invalid={rangoInvalido}
              onChange={(valor) => manejarCambioRango('desde', valor)}
            />
          </FormField>
          <FormField label="Hasta">
            <DateInput
              value={periodo.hasta}
              invalid={rangoInvalido}
              onChange={(valor) => manejarCambioRango('hasta', valor)}
            />
          </FormField>
        </Grid>
      )}
    </Stack>
  );
}
