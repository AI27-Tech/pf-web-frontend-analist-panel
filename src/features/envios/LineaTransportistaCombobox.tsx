import { TOPE_LINEA_TRANSPORTISTA } from '@/lib/datos/reglasEnvio';

import { OpcionesCombobox } from './OpcionesCombobox';

export interface LineaTransportistaComboboxProps {
  value: string;
  onChange: (valor: string) => void;
  onBlur?: () => void;
  /** Líneas transportistas que la empresa ya usó en envíos. */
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
 * Campo de línea transportista: sugiere las opciones que la empresa ya usó y admite
 * texto libre para una nueva. El nombre se conserva tal cual se escribe (sin transformar);
 * el filtrado ignora acentos y mayúsculas.
 */
export function LineaTransportistaCombobox(props: LineaTransportistaComboboxProps) {
  return (
    <OpcionesCombobox
      {...props}
      maxLength={TOPE_LINEA_TRANSPORTISTA}
      ariaLabelLista="Líneas transportistas"
      autoCapitalize="words"
    />
  );
}
