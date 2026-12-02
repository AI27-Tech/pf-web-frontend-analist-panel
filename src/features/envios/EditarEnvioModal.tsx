import { Button, FormField, Input, Modal } from '@ai27-tech/ui';
import { useState } from 'react';

import { editarEnvio, type CausaFalloEdicion } from '@/lib/datos/envios';
import type { Envio } from '@/lib/datos/tipos';
import {
  normalizarBitacora,
  normalizarEconomico,
  TOPE_BITACORA,
  TOPE_LINEA_TRANSPORTISTA,
  validarEnvio,
} from '@/lib/datos/reglasEnvio';

const MENSAJES_FALLO: Record<CausaFalloEdicion, string> = {
  'no-existe': 'El envío ya no existe. No se escribió nada.',
  'economico-en-uso': 'Ya hay un envío vigente con ese número económico. La edición no se guardó.',
  'datos-invalidos': 'Hay datos que el servidor no aceptó. Revisa los tres campos.',
  'sin-permiso': 'Solo un Analista puede editar un envío.',
  'sin-conexion': 'No se pudo confirmar la edición. Revisa tu red e inténtalo de nuevo.',
  desconocida: 'No se pudo confirmar la edición. Tu captura se conservó: inténtalo de nuevo.',
};

export interface EditarEnvioModalProps {
  /** Envío con los datos vigentes, o `null` mientras carga. */
  envio: Envio | null;
  onCerrar: () => void;
  onGuardado: () => void;
}

/**
 * Edición de los tres campos corregibles de un envío (Solo Analista). El Shipment ID es
 * la llave y no se edita: aparece como contexto. Los campos se validan localmente con las
 * mismas reglas del formulario de Checklist; la autorización y las reglas de negocio
 * (económico en uso) las confirma el callable `editarEnvio`.
 */
export function EditarEnvioModal({ envio, onCerrar, onGuardado }: EditarEnvioModalProps) {
  // El detalle monta el modal con `key = shipmentId`, así que estos estados nacen con los
  // datos vigentes y no necesitan sincronizarse con un efecto.
  const [linea, setLinea] = useState(() => envio?.lineaTransportista ?? '');
  const [economico, setEconomico] = useState(() => envio?.numeroEconomico ?? '');
  const [bitacora, setBitacora] = useState(() => envio?.bitacoraLegacyId ?? '');
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const errores = envio
    ? validarEnvio({
        shipmentId: envio.shipmentId,
        lineaTransportista: linea,
        numeroEconomico: economico,
        // El segundo número económico es solo del registro: la edición no lo toca.
        numeroEconomico2: '',
        bitacoraLegacyId: bitacora,
      })
    : {};
  const valido = envio !== null && Object.keys(errores).length === 0;

  function marcarTocado(campo: string) {
    setTocados((previos) => (previos.has(campo) ? previos : new Set(previos).add(campo)));
  }

  const errorVisible = (campo: string) =>
    tocados.has(campo) ? (errores as Record<string, string | undefined>)[campo] : undefined;

  async function guardar(): Promise<void> {
    if (!envio) return;
    setGuardando(true);
    setMensaje(null);
    const resultado = await editarEnvio({
      shipmentId: envio.shipmentId,
      lineaTransportista: linea,
      numeroEconomico: economico,
      bitacoraLegacyId: bitacora,
    });
    setGuardando(false);
    if (!resultado.ok) {
      setMensaje(MENSAJES_FALLO[resultado.causa]);
      return;
    }
    onGuardado();
  }

  return (
    <Modal
      open
      onClose={onCerrar}
      size="md"
      title="Editar envío"
      footer={
        <>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} disabled={guardando || !valido}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </>
      }
    >
      {!envio ? (
        <p className="text-text-muted text-sm">Cargando el envío…</p>
      ) : (
        <div className="mt-4 space-y-4">
          <p className="text-text-muted text-xs">
            Shipment ID <span className="font-mono">{envio.shipmentId}</span> · no se edita: es la
            llave del envío.
          </p>

          <FormField label="Línea transportista" error={errorVisible('lineaTransportista')}>
            <Input
              type="text"
              autoComplete="off"
              placeholder="Transportes del Norte S.A. de C.V."
              maxLength={TOPE_LINEA_TRANSPORTISTA}
              value={linea}
              state={errorVisible('lineaTransportista') ? 'error' : undefined}
              disabled={guardando}
              onChange={(e) => {
                setLinea(e.target.value);
                setMensaje(null);
              }}
              onBlur={() => marcarTocado('lineaTransportista')}
            />
          </FormField>

          <FormField label="Número económico" error={errorVisible('numeroEconomico')}>
            <Input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="042"
              value={economico}
              state={errorVisible('numeroEconomico') ? 'error' : undefined}
              disabled={guardando}
              onChange={(e) => {
                setEconomico(normalizarEconomico(e.target.value));
                setMensaje(null);
              }}
              onBlur={() => marcarTocado('numeroEconomico')}
            />
          </FormField>

          <FormField
            label="ID de la bitácora"
            error={errorVisible('bitacoraLegacyId')}
            helpText={
              <span className="cifras-tabulares">
                {bitacora.length}/{TOPE_BITACORA} caracteres
              </span>
            }
          >
            <Input
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="Referencia de bitácora"
              maxLength={TOPE_BITACORA}
              value={bitacora}
              state={errorVisible('bitacoraLegacyId') ? 'error' : undefined}
              disabled={guardando}
              onChange={(e) => {
                setBitacora(normalizarBitacora(e.target.value));
                setMensaje(null);
              }}
              onBlur={() => marcarTocado('bitacoraLegacyId')}
            />
          </FormField>

          {mensaje && (
            <p role="alert" className="text-xs text-amber-400">
              {mensaje}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
