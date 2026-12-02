import type { Medio } from '@/lib/datos/tipos';
import { normalizar } from '@/lib/datos/viajesQuery';

/**
 * Coincidencia parcial del texto libre de la galería contra un medio: etiquetas,
 * comentario, placas y custodio (nombre o UID). El criterio se normaliza sin acentos ni
 * mayúsculas, el mismo criterio que el filtro de Seguimientos (`viajesQuery`), para que
 * «perez» encuentre «Pérez» en las dos pantallas.
 */
export function coincideBusqueda(medio: Medio, busqueda: string): boolean {
  const criterio = normalizar(busqueda);
  const coincide = (valor: string | null | undefined) =>
    valor != null && normalizar(valor).includes(criterio);
  return (
    coincide((medio.etiquetas || []).join(', ')) ||
    coincide(medio.comentario) ||
    coincide(medio.placas) ||
    coincide(medio.custodioNombre) ||
    coincide(medio.custodioUid)
  );
}
