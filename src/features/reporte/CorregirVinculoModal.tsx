import { Button, FormField, Modal } from '@ai27-tech/ui';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { corregirVinculacion, listarEnvios, obtenerEnvio } from '@/lib/datos/envios';
import type { Envio } from '@/lib/datos/tipos';

import { OpcionesCombobox } from '@/features/envios/OpcionesCombobox';

/**
 * Corrección del vínculo de un seguimiento, sólo para el Analista. Un toggle elige el
 * destino: «Mover a un envío» (Shipment ID elegido de la lista o escrito a mano) o «Sin
 * envío». Antes de guardar muestra a qué envío se mueve el seguimiento y advierte que los
 * totales de ambos cambian. El destino inexistente o de otra empresa deshabilita el
 * guardado; la autorización real la da la regla de 01.
 *
 * El seguimiento entra en su forma mínima: desde la vista del envío trae `clienteId` y el
 * pre-chequeo de empresa se hace al buscar; desde el expediente no lo conoce (`null`) y la
 * validación de empresa la hace el servidor al guardar, con los datos reales del reporte.
 */
export interface SeguimientoParaCorregir {
  id: string;
  clienteId: string | null;
  placas: string;
  fechaLocal: string;
}

export interface CorregirVinculoModalProps {
  seguimiento: SeguimientoParaCorregir;
  onCerrar: () => void;
  /** El vínculo ya se guardó: la vista del envío debe releer. */
  onGuardado: () => void;
}

const OPCIONES_DESTINO = [
  { id: 'envio', label: 'Mover a un envío' },
  { id: 'sin', label: 'Sin envío' },
] as const;

export function CorregirVinculoModal({
  seguimiento,
  onCerrar,
  onGuardado,
}: CorregirVinculoModalProps) {
  const [modo, setModo] = useState<'envio' | 'sin'>('envio');
  const [texto, setTexto] = useState('');
  const [destino, setDestino] = useState<Envio | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [errorDestino, setErrorDestino] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  // Identificador de la última validación de destino: una respuesta que llega tarde (de
  // un texto ya cambiado) se descarta, para no fijar un destino distinto al que se ve.
  const validacionRef = useRef(0);

  // Los envíos del rol alimentan el combobox; el texto libre sigue permitido por si el
  // analista conoce un Shipment ID que no salió en la lista.
  const enviosQuery = useQuery({
    queryKey: ['envios'],
    queryFn: () => listarEnvios(),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const opciones = (enviosQuery.data ?? []).map((envio) => envio.shipmentId);

  async function validarDestino(valor: string): Promise<void> {
    const id = ++validacionRef.current;
    setBuscando(true);
    setErrorDestino(null);
    setDestino(null);
    try {
      const envio = await obtenerEnvio(valor.trim());
      if (id !== validacionRef.current) return;
      if (!envio) {
        setErrorDestino('No encontramos el envío.');
        return;
      }
      if (seguimiento.clienteId !== null && envio.clienteId !== seguimiento.clienteId) {
        setErrorDestino('El envío es de otra empresa.');
        return;
      }
      setDestino(envio);
    } catch {
      if (id !== validacionRef.current) return;
      setErrorDestino('No se pudo validar el envío. Revisa tu red e inténtalo de nuevo.');
    } finally {
      if (id === validacionRef.current) setBuscando(false);
    }
  }

  // Al elegir de la lista el valor es un envío conocido: se valida de inmediato. Al
  // escribir, el destino se valida al salir del campo.
  function alEscribir(valor: string): void {
    setTexto(valor);
    setDestino(null);
    setErrorDestino(null);
    setMensaje(null);
  }

  function alSalirCampo(): void {
    if (texto.trim() === '' || texto === destino?.shipmentId) return;
    void validarDestino(texto);
  }

  async function guardar(): Promise<void> {
    setGuardando(true);
    setMensaje(null);
    const resultado = await corregirVinculacion({
      reporteId: seguimiento.id,
      shipmentId: modo === 'sin' ? null : (destino?.shipmentId ?? null),
    });
    setGuardando(false);
    if (!resultado.ok) {
      setMensaje(resultado.mensaje);
      return;
    }
    if (!resultado.cambio) {
      setMensaje('El seguimiento ya está vinculado a ese envío. No se escribió nada.');
      return;
    }
    onGuardado();
  }

  const puedeGuardar = modo === 'sin' || destino !== null;

  return (
    <Modal
      open
      onClose={onCerrar}
      size="lg"
      title="Corregir vínculo"
      footer={
        <>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} disabled={guardando || !puedeGuardar}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      <p className="text-text-muted text-xs">
        Seguimiento {seguimiento.id} · Número económico {seguimiento.placas || 'S/N.E.'} ·{' '}
        {seguimiento.fechaLocal}
      </p>

      {/* Toggle de destino: el mismo lenguaje del selector de periodo del reporte. */}
      <div
        role="group"
        aria-label="Destino del vínculo"
        className="border-border mt-4 flex w-fit items-center gap-0.5 rounded-md border p-0.5"
      >
        {OPCIONES_DESTINO.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setModo(id);
              setMensaje(null);
            }}
            aria-pressed={modo === id}
            className={
              modo === id
                ? 'bg-accent text-on-accent rounded px-3 py-1 text-sm font-medium'
                : 'text-text-muted hover:text-text rounded px-3 py-1 text-sm'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {modo === 'envio' ? (
        <div className="mt-4 space-y-3">
          <FormField label="Shipment ID del destino">
            <OpcionesCombobox
              value={texto}
              onChange={alEscribir}
              onBlur={alSalirCampo}
              onElegir={(valor) => {
                setTexto(valor);
                void validarDestino(valor);
              }}
              opciones={opciones}
              maxLength={10}
              ariaLabelLista="Shipment IDs"
              // Dentro del modal la lista crece en el flujo del cuerpo (el dropdown
              // flotante se recorta) y su scroll queda a la vista.
              listaEstatica
              placeholder={
                enviosQuery.isPending ? 'Cargando envíos…' : 'Busca o escribe un Shipment ID'
              }
            />
          </FormField>
          {buscando && <p className="text-text-muted text-xs">Buscando…</p>}
          {errorDestino && (
            <p role="alert" className="text-xs text-red-400">
              {errorDestino}
            </p>
          )}
          {destino && (
            <>
              <p className="text-text text-xs">
                Se moverá a{' '}
                <span className="font-mono">
                  {destino.shipmentId} · {destino.lineaTransportista} ({destino.numeroEconomico})
                </span>
                .
              </p>
              <p role="note" className="text-text-muted text-xs">
                Los totales del envío actual y de {destino.shipmentId} cambiarán.
              </p>
            </>
          )}
        </div>
      ) : (
        <p role="note" className="text-text-muted pt-4 text-xs">
          El seguimiento quedará sin envío y saldrá de los totales de su envío actual.
        </p>
      )}

      {mensaje && (
        <p role="alert" className="mt-3 text-xs text-amber-400">
          {mensaje}
        </p>
      )}
    </Modal>
  );
}
