/**
 * Reglas puras del alta de envíos (Echo 06): formato de cada campo, normalización y
 * validación. No toca Firebase ni el DOM, así que se prueba sin ellos.
 *
 * Los cuatro campos y sus formatos salen de la ficha técnica legacy y de las capturas de
 * Producto:
 * - Shipment ID: 9 o 10 dígitos.
 * - ID de bitácora: texto libre (hasta 120 caracteres), sin formato impuesto.
 * - Número económico: se compara con el mismo criterio con que Echo guarda `placas`
 *   (`normalizarPlaca` en `Fechas.kt` de la app): mayúsculas, solo letras y dígitos.
 * - Número económico 2: opcional, mismo formato. Solo dato del registro (Producto,
 *   2026-12-02); el relevo y la vinculación siguen usando el primero.
 * - Línea transportista: texto libre, obligatorio.
 *
 * El servidor repite estas reglas: lo de aquí evita viajes de red inútiles y da mensajes
 * junto al campo; no es la barrera de seguridad.
 */

/** Los datos que captura Checklist. La empresa no está aquí: la asigna el perfil. */
export interface DatosEnvio {
  shipmentId: string;
  lineaTransportista: string;
  numeroEconomico: string;
  /** Segundo número económico, opcional y solo dato del registro (Producto, 2026-12-02).
   *  Vacío = no se capturó. El relevo y la vinculación siguen usando el primero. */
  numeroEconomico2: string;
  bitacoraLegacyId: string;
}

export type CampoEnvio = keyof DatosEnvio;
export type ErroresEnvio = Partial<Record<CampoEnvio, string>>;

/** El Shipment ID admite 9 o 10 dígitos; 10 es el máximo que deja escribir el campo. */
export const LONGITUD_MIN_SHIPMENT_ID = 9;
export const LONGITUD_SHIPMENT_ID = 10;
/** Tope de la bitácora libre. Tope de cordura, no regla de negocio: evita guardar un párrafo. */
export const TOPE_BITACORA = 120;
/** Tope de la línea transportista. Evita pegar un párrafo; no es una regla de negocio. */
export const TOPE_LINEA_TRANSPORTISTA = 120;
/** Tope del número económico escrito a mano. Igual que el anterior: solo limita el campo. */
export const TOPE_NUMERO_ECONOMICO = 20;

const PATRON_SHIPMENT_ID = /^\d{9,10}$/;

/**
 * Número económico en la forma en que se guarda: mayúsculas, solo letras y dígitos. Es el
 * mismo criterio de `normalizarPlaca` de Echo. Conserva los ceros iniciales: es texto,
 * nunca un número (`042` sigue siendo `042`).
 */
export function normalizarEconomico(texto: string): string {
  return texto.toUpperCase().replace(/[^\p{L}\p{Nd}]/gu, '');
}

/** Lo que se acepta al escribir el Shipment ID: solo dígitos, hasta 10. */
export function normalizarShipmentId(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, LONGITUD_SHIPMENT_ID);
}

/**
 * Lo que se acepta al escribir la bitácora: texto libre, hasta 120 caracteres. Conserva
 * mayúsculas, minúsculas y símbolos tal como se escriben; el recorte de espacios al borde
 * y el colapso de espacios repetidos se hacen al normalizar los datos para enviar.
 */
export function normalizarBitacora(texto: string): string {
  return texto.slice(0, TOPE_BITACORA);
}

export function esShipmentIdValido(valor: string): boolean {
  return PATRON_SHIPMENT_ID.test(valor);
}

/** Mensajes de error por campo. Vacío (`{}`) significa que los cuatro datos son válidos. */
export function validarEnvio(datos: DatosEnvio): ErroresEnvio {
  const errores: ErroresEnvio = {};
  if (datos.shipmentId === '') {
    errores.shipmentId = 'Captura el Shipment ID.';
  } else if (!esShipmentIdValido(datos.shipmentId)) {
    errores.shipmentId = `El Shipment ID son 9 o 10 dígitos y llevas ${datos.shipmentId.length}.`;
  }
  if (datos.lineaTransportista.trim() === '') {
    errores.lineaTransportista = 'Captura la línea transportista.';
  }
  if (normalizarEconomico(datos.numeroEconomico) === '') {
    errores.numeroEconomico = 'Elige o escribe el número económico.';
  }
  const bitacora = datos.bitacoraLegacyId.trim().replace(/\s+/g, ' ');
  if (bitacora === '') {
    errores.bitacoraLegacyId = 'Captura el ID de la bitácora.';
  } else if (bitacora.length > TOPE_BITACORA) {
    errores.bitacoraLegacyId = `El ID de la bitácora admite hasta ${TOPE_BITACORA} caracteres.`;
  }
  return errores;
}

/**
 * Forma canónica de la captura: es lo que se envía a la función de alta. La línea
 * transportista y la bitácora se recortan y se colapsan los espacios repetidos; el resto ya
 * llega normalizado desde el formulario, pero se vuelve a aplicar para que quien llame a la
 * capa de datos no dependa de eso.
 */
export function normalizarDatosEnvio(datos: DatosEnvio): DatosEnvio {
  return {
    shipmentId: datos.shipmentId.trim(),
    lineaTransportista: datos.lineaTransportista.trim().replace(/\s+/g, ' '),
    numeroEconomico: normalizarEconomico(datos.numeroEconomico),
    numeroEconomico2: normalizarEconomico(datos.numeroEconomico2),
    bitacoraLegacyId: datos.bitacoraLegacyId.trim().replace(/\s+/g, ' '),
  };
}

/**
 * Lista de números económicos lista para el selector: solo textos normalizados, sin
 * repetidos ni vacíos, en orden natural (`2` antes que `10`). Una respuesta con otra forma
 * no rompe el formulario: se interpreta como lista vacía y el usuario puede escribir el
 * número a mano.
 */
export function limpiarNumerosEconomicos(crudo: unknown): string[] {
  if (!Array.isArray(crudo)) return [];
  const unicos = new Set<string>();
  for (const elemento of crudo) {
    if (typeof elemento !== 'string') continue;
    const normalizado = normalizarEconomico(elemento);
    if (normalizado) unicos.add(normalizado);
  }
  return [...unicos].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
}
