import { Input } from '@ai27-tech/ui';
import { ChevronDown } from 'lucide-react';
import { useId, useMemo, useState, type KeyboardEvent, type Ref } from 'react';

import { normalizar } from '@/lib/datos/viajesQuery';

export interface OpcionesComboboxProps {
  /** Valor vigente, ya con la transformación del campo (si hay una). */
  value: string;
  onChange: (valor: string) => void;
  onBlur?: () => void;
  /** Opciones del campo. */
  opciones: readonly string[];
  disabled?: boolean;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** `FormField` los completa: asocian la etiqueta, la ayuda y el error. */
  id?: string;
  'aria-describedby'?: string;
  invalid?: boolean;
  /** Tope de caracteres del campo. */
  maxLength: number;
  /** Etiqueta accesible de la lista de opciones. */
  ariaLabelLista: string;
  /** Transforma lo escrito antes de emitirlo (p. ej. normalizar a mayúsculas). */
  transformar?: (texto: string) => string;
  /** `autoCapitalize` del campo (p. ej. `characters` para económicos). */
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Corregir ortografía en el campo; desactivarlo para códigos normalizados. */
  spellCheck?: boolean;
  /** Se invoca SOLO al elegir una opción de la lista (nunca con «Usar lo escrito»). */
  onElegir?: (valor: string) => void;
  /** Lista en flujo normal (empuja el contenido) en lugar de flotar: para usos dentro
   *  de un modal, donde el dropdown flotante se recorta contra el borde del cuerpo. */
  listaEstatica?: boolean;
}

/**
 * Campo de texto con lista de opciones que ADEMÁS admite texto libre: elegir una opción
 * reemplaza el valor y salir del campo lo conserva. Patrón ARIA «combobox con lista».
 *
 * El filtrado es por coincidencia parcial normalizada (sin acentos ni mayúsculas).
 * Mientras se escribe, el texto pasa por `transformar` (si hay), así lo que se ve es lo
 * que se guarda.
 */
export function OpcionesCombobox({
  value,
  onChange,
  onBlur,
  opciones,
  disabled,
  placeholder,
  inputRef,
  id,
  'aria-describedby': describedBy,
  invalid,
  maxLength,
  ariaLabelLista,
  transformar,
  autoCapitalize,
  spellCheck,
  onElegir,
  listaEstatica,
}: OpcionesComboboxProps) {
  const idLista = useId();
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);

  // Con el campo vacío se ve la lista completa; al escribir, solo lo que contiene el texto.
  const filtradas = useMemo(() => {
    const criterio = normalizar(value);
    return value
      ? opciones.filter((opcion) => normalizar(opcion).includes(criterio))
      : [...opciones];
  }, [opciones, value]);
  const existe = opciones.includes(value);
  // Fila final para usar lo escrito. No aparece si ya coincide con una opción de la lista.
  const ofreceTextoLibre = value !== '' && !existe;
  const total = filtradas.length + (ofreceTextoLibre ? 1 : 0);
  // La lista puede encogerse (llegan opciones, cambia el texto) con una fila ya resaltada.
  const activoVigente = activo < total ? activo : -1;
  const idOpcion = (indice: number) => `${idLista}-opcion-${indice}`;

  function abrir() {
    if (!disabled) setAbierto(true);
  }

  function cerrar() {
    setAbierto(false);
    setActivo(-1);
  }

  function confirmar(indice: number) {
    // La fila de texto libre no cambia el valor: ya es el que está en el campo.
    const elegida = filtradas[indice];
    if (elegida !== undefined) {
      onChange(elegida);
      onElegir?.(elegida);
    }
    cerrar();
  }

  function alEscribir(texto: string) {
    onChange(transformar ? transformar(texto) : texto);
    setAbierto(true);
    setActivo(-1);
  }

  function alTeclear(evento: KeyboardEvent<HTMLInputElement>) {
    switch (evento.key) {
      case 'ArrowDown':
        evento.preventDefault();
        if (!abierto) abrir();
        else if (total > 0) setActivo((activoVigente + 1) % total);
        break;
      case 'ArrowUp':
        evento.preventDefault();
        if (!abierto) abrir();
        else if (total > 0) setActivo(activoVigente <= 0 ? total - 1 : activoVigente - 1);
        break;
      case 'Enter':
        // Con la lista abierta, Enter resuelve la lista y no envía el formulario.
        if (abierto) {
          evento.preventDefault();
          if (activoVigente >= 0) confirmar(activoVigente);
          else cerrar();
        }
        break;
      case 'Escape':
        if (abierto) {
          // Solo cierra la lista; no debe cerrar un modal ni limpiar nada más.
          evento.stopPropagation();
          cerrar();
        }
        break;
      case 'Tab':
        cerrar();
        break;
    }
  }

  const mostrarLista = abierto && !disabled && total > 0;

  return (
    <div className="relative">
      <Input
        id={id}
        {...(inputRef ? { inputRef } : {})}
        type="text"
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={
          mostrarLista && activoVigente >= 0 ? idOpcion(activoVigente) : undefined
        }
        aria-describedby={describedBy}
        autoComplete="off"
        autoCapitalize={autoCapitalize}
        spellCheck={spellCheck}
        state={invalid ? 'error' : undefined}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        value={value}
        onChange={(evento) => alEscribir(evento.target.value)}
        onFocus={abrir}
        onClick={abrir}
        onBlur={() => {
          cerrar();
          onBlur?.();
        }}
        onKeyDown={alTeclear}
        endAdornment={<ChevronDown className="size-4" aria-hidden="true" />}
      />
      {mostrarLista && (
        <ul
          id={idLista}
          role="listbox"
          aria-label={ariaLabelLista}
          // `mousedown` se detiene para que el campo no pierda el foco (y cierre la lista)
          // antes de que el clic llegue a la opción.
          onMouseDown={(evento) => evento.preventDefault()}
          className={
            listaEstatica
              ? 'bg-surface-high border-border mt-1 max-h-72 w-full overflow-y-auto rounded border py-1'
              : 'bg-surface-high border-border absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded border py-1 shadow-lg'
          }
        >
          {filtradas.map((opcion, indice) => (
            <Opcion
              key={opcion}
              id={idOpcion(indice)}
              activa={indice === activoVigente}
              seleccionada={opcion === value}
              onElegir={() => confirmar(indice)}
              onResaltar={() => setActivo(indice)}
            >
              {opcion}
            </Opcion>
          ))}
          {ofreceTextoLibre && (
            <Opcion
              id={idOpcion(filtradas.length)}
              activa={activoVigente === filtradas.length}
              seleccionada={false}
              onElegir={() => confirmar(filtradas.length)}
              onResaltar={() => setActivo(filtradas.length)}
            >
              Usar lo escrito: «<span className="font-mono">{value}</span>»
            </Opcion>
          )}
        </ul>
      )}
    </div>
  );
}

function Opcion({
  id,
  activa,
  seleccionada,
  onElegir,
  onResaltar,
  children,
}: {
  id: string;
  activa: boolean;
  seleccionada: boolean;
  onElegir: () => void;
  onResaltar: () => void;
  children: React.ReactNode;
}) {
  return (
    // Las opciones se operan con el teclado desde el campo (flechas y Enter); el clic es la
    // vía del ratón, por eso no llevan su propio manejador de teclado.
    <li
      id={id}
      role="option"
      aria-selected={seleccionada}
      onClick={onElegir}
      onMouseEnter={onResaltar}
      className={`text-text cursor-pointer px-3 py-2 text-sm ${
        activa ? 'bg-surface-highest' : ''
      } ${seleccionada ? 'font-semibold' : ''}`}
    >
      {children}
    </li>
  );
}
