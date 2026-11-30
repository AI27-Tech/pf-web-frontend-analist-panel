import { TOPE_NUMERO_ECONOMICO, normalizarEconomico } from '@/lib/datos/reglasEnvio';

import { OpcionesCombobox } from './OpcionesCombobox';

export interface NumeroEconomicoComboboxProps {
  /** Valor vigente, ya normalizado (mayúsculas, solo letras y dígitos). */
  value: string;
  onChange: (valor: string) => void;
  onBlur?: () => void;
  /** Números económicos de la empresa, ya normalizados. */
  opciones: readonly string[];
  disabled?: boolean;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  /** `FormField` los completa: asocian la etiqueta, la ayuda y el error. */
  id?: string;
  'aria-describedby'?: string;
  invalid?: boolean;
}

/**
 * Campo de número económico: se elige de la lista de la empresa o se escribe a mano.
 *
 * No es el `Select` buscable de la librería porque ése solo emite valores de su lista y
 * aquí el texto libre es un requisito: una unidad que todavía no aparece en la lista debe
 * poder capturarse (la función de alta valida que exista en reportes). Por eso el valor del
 * campo ES el texto: elegir una opción lo reemplaza, y salir del campo lo conserva.
 *
 * Mientras se escribe, el texto se normaliza como lo hace el servidor (mayúsculas, sin
 * símbolos), así lo que se ve es lo que se guarda. Patrón ARIA «combobox con lista».
 */
export function NumeroEconomicoCombobox(props: NumeroEconomicoComboboxProps) {
  return (
    <OpcionesCombobox
      {...props}
      maxLength={TOPE_NUMERO_ECONOMICO}
      ariaLabelLista="Números económicos"
      transformar={normalizarEconomico}
      autoCapitalize="characters"
      spellCheck={false}
    />
  );
}
