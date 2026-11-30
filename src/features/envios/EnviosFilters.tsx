import { DateInput, FilterBar, FormField, Grid, Stack, type FilterDefinition } from '@ai27-tech/ui';
import { useState } from 'react';

import {
  esRangoValido,
  periodoInicialDe,
  resolverPeriodo,
  type Atajo,
  type SeleccionPeriodo,
} from '@/lib/formato/fechas';
import type { CriteriosEnvio } from './filasEnvios';

export interface EnviosFiltersProps {
  /** `YYYY-MM-DD` del periodo vigente. */
  desde: string;
  hasta: string;
  criterios: CriteriosEnvio;
  onFiltrosChange: (filtros: CriteriosEnvio & { desde: string; hasta: string }) => void;
  /** Shipment IDs del periodo, para el selector buscable. */
  shipmentIds: string[];
  /** Líneas transportistas del periodo, para el selector buscable. */
  transportistas: string[];
}

// «Hoy» es el periodo por defecto: se representa con valor vacío para que FilterBar no lo
// cuente como filtro activo (ni muestre su chip) mientras no se cambie de periodo.
const OPCIONES_PERIODO = [
  { value: '', label: 'Hoy' },
  { value: 'semana', label: 'Esta semana' },
  { value: 'mes', label: 'Este mes' },
  { value: 'rango', label: 'Rango de fechas' },
];

function omitirClave<T extends object, K extends keyof T>(objeto: T, clave: K): Omit<T, K> {
  const copia = { ...objeto };
  delete copia[clave];
  return copia;
}

/**
 * Filtros de la lista de envíos: periodo, Shipment ID y línea transportista sobre
 * `FilterBar`, igual que `ViajesFilters`. Componente controlado: recibe el estado
 * completo y emite el estado completo por `onFiltrosChange`; el periodo mantiene su
 * propio estado local de selección, como en Seguimientos.
 */
export function EnviosFilters({
  desde,
  hasta,
  criterios,
  onFiltrosChange,
  shipmentIds,
  transportistas,
}: EnviosFiltersProps) {
  const [periodo, setPeriodo] = useState<SeleccionPeriodo>(() => periodoInicialDe(desde, hasta));

  function manejarCambioPeriodo(valorFilterBar: string) {
    const valor = valorFilterBar === '' ? 'hoy' : valorFilterBar;
    if (valor === 'rango') {
      // El rango vigente se conserva como valor inicial de los dos `Input` de fecha.
      setPeriodo({ atajo: 'rango', desde, hasta });
      return;
    }

    const atajo = valor as Atajo;
    const nuevoPeriodo: SeleccionPeriodo = { atajo };
    setPeriodo(nuevoPeriodo);
    const rango = resolverPeriodo(nuevoPeriodo, new Date());
    onFiltrosChange({ ...criterios, desde: rango.desde, hasta: rango.hasta });
  }

  function manejarCambioRango(campo: 'desde' | 'hasta', valor: string) {
    if (periodo.atajo !== 'rango') return;
    const nuevoPeriodo: SeleccionPeriodo = { ...periodo, [campo]: valor };
    setPeriodo(nuevoPeriodo);

    if (esRangoValido(nuevoPeriodo.desde, nuevoPeriodo.hasta)) {
      onFiltrosChange({
        ...criterios,
        desde: nuevoPeriodo.desde,
        hasta: nuevoPeriodo.hasta,
      });
    }
    // Si el rango es inválido, no se emite: la lista sigue mostrando el último válido.
  }

  // Cambiar un selector reemplaza su criterio; elegir la opción vacía lo quita.
  function manejarCambioCriterio(clave: 'shipmentId' | 'lineaTransportista', valor: string) {
    const resto = omitirClave(criterios, clave);
    onFiltrosChange({
      ...resto,
      ...(valor ? { [clave]: valor } : {}),
      desde,
      hasta,
    });
  }

  // Las opciones salen del periodo. Si el criterio vigente no está entre ellas (por
  // ejemplo, tras cambiar de periodo), se agrega para que el selector no pierda su valor.
  function opcionesConVigente(lista: string[], vigente: string | undefined) {
    const nombres = vigente && !lista.includes(vigente) ? [...lista, vigente] : lista;
    return [
      { value: '', label: 'Todos' },
      ...nombres.map((nombre) => ({ value: nombre, label: nombre })),
    ];
  }

  function limpiarTodo() {
    const nuevoPeriodo: SeleccionPeriodo = { atajo: 'hoy' };
    setPeriodo(nuevoPeriodo);
    const rango = resolverPeriodo(nuevoPeriodo, new Date());
    onFiltrosChange({ desde: rango.desde, hasta: rango.hasta });
  }

  const rangoInvalido = periodo.atajo === 'rango' && !esRangoValido(periodo.desde, periodo.hasta);

  const definiciones: FilterDefinition[] = [
    { key: 'periodo', label: 'Periodo', options: OPCIONES_PERIODO },
    {
      key: 'shipmentId',
      label: 'Shipment ID',
      placeholder: 'Todos',
      variant: 'searchable',
      searchPlaceholder: 'Buscar Shipment ID...',
      options: opcionesConVigente(shipmentIds, criterios.shipmentId),
    },
    {
      key: 'lineaTransportista',
      label: 'Línea transportista',
      placeholder: 'Todas',
      variant: 'searchable',
      searchPlaceholder: 'Buscar transportista...',
      options: opcionesConVigente(transportistas, criterios.lineaTransportista),
    },
  ];

  function manejarCambioFiltro(clave: string, valor: string) {
    if (clave === 'periodo') {
      manejarCambioPeriodo(valor);
    } else if (clave === 'shipmentId' || clave === 'lineaTransportista') {
      manejarCambioCriterio(clave, valor);
    }
  }

  return (
    <Stack gap={3}>
      <FilterBar
        filters={definiciones}
        filterValues={{
          periodo: periodo.atajo === 'hoy' ? '' : periodo.atajo,
          shipmentId: criterios.shipmentId ?? '',
          lineaTransportista: criterios.lineaTransportista ?? '',
        }}
        onFilterChange={manejarCambioFiltro}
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
