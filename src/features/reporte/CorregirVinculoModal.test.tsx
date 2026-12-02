import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Envio } from '@/lib/datos/tipos';
import { CorregirVinculoModal, type SeguimientoParaCorregir } from './CorregirVinculoModal';

const corregirVinculacion = vi.fn();
const obtenerEnvio = vi.fn();
const listarEnvios = vi.fn();
vi.mock('@/lib/datos/envios', () => ({
  corregirVinculacion: (...a: unknown[]) => corregirVinculacion(...a),
  obtenerEnvio: (...a: unknown[]) => obtenerEnvio(...a),
  listarEnvios: (...a: unknown[]) => listarEnvios(...a),
}));

const SEGUIMIENTO: SeguimientoParaCorregir = {
  id: 'r-1',
  clienteId: 'Colgate',
  placas: '042',
  fechaLocal: '2026-11-26',
};

const ENVIO: Envio = {
  shipmentId: '7001886000',
  clienteId: 'Colgate',
  numeroEconomico: '042',
  lineaTransportista: 'Transportes del Norte',
  bitacoraLegacyId: 'AB0000001',
  registradoPor: 'checklist@ai27.com',
  createdAtServer: new Date('2026-11-20T09:00:00-06:00'),
  vigente: true,
};

function renderizar(onGuardado = vi.fn()) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <CorregirVinculoModal seguimiento={SEGUIMIENTO} onCerrar={vi.fn()} onGuardado={onGuardado} />
    </QueryClientProvider>,
  );
}

describe('CorregirVinculoModal', () => {
  beforeEach(() => {
    corregirVinculacion.mockReset();
    obtenerEnvio.mockReset();
    listarEnvios.mockReset();
    listarEnvios.mockResolvedValue([ENVIO]);
    obtenerEnvio.mockResolvedValue(ENVIO);
    corregirVinculacion.mockResolvedValue({ ok: true, cambio: true });
  });

  it('es un toggle: «Mover a un envío» inicia activo y «Sin envío» guarda sin destino', async () => {
    const onGuardado = vi.fn();
    renderizar(onGuardado);
    const usuario = userEvent.setup();

    const mover = screen.getByRole('button', { name: 'Mover a un envío' });
    expect(mover).toHaveAttribute('aria-pressed', 'true');

    await usuario.click(screen.getByRole('button', { name: 'Sin envío' }));
    expect(
      screen.getByText(/quedará sin envío y saldrá de los totales de su envío actual/),
    ).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /^Guardar$/ }));
    expect(corregirVinculacion).toHaveBeenCalledWith({ reporteId: 'r-1', shipmentId: null });
    expect(onGuardado).toHaveBeenCalledTimes(1);
  });

  it('elegir un Shipment ID de la lista valida el destino y guarda hacia él', async () => {
    renderizar();
    const usuario = userEvent.setup();

    await usuario.click(screen.getByRole('combobox', { name: /Shipment ID del destino/i }));
    const lista = screen.getByRole('listbox', { name: 'Shipment IDs' });
    await usuario.click(within(lista).getByRole('option', { name: '7001886000' }));

    expect(await screen.findByText(/Se moverá a/)).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: /^Guardar$/ }));

    expect(corregirVinculacion).toHaveBeenCalledWith({
      reporteId: 'r-1',
      shipmentId: '7001886000',
    });
  });

  it('un Shipment ID escrito a mano que no existe muestra el error y no habilita guardar', async () => {
    obtenerEnvio.mockResolvedValue(null);
    renderizar();
    const usuario = userEvent.setup();

    const campo = screen.getByRole('combobox', { name: /Shipment ID del destino/i });
    await usuario.type(campo, '7001999999');
    await usuario.tab();

    expect(await screen.findByText('No encontramos el envío.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Guardar$/ })).toBeDisabled();
  });

  it('un fallo de red al validar muestra el error y no habilita guardar', async () => {
    obtenerEnvio.mockRejectedValue(new Error('network'));
    renderizar();
    const usuario = userEvent.setup();

    const campo = screen.getByRole('combobox', { name: /Shipment ID del destino/i });
    await usuario.type(campo, '7001886000');
    await usuario.tab();

    expect(
      await screen.findByText('No se pudo validar el envío. Revisa tu red e inténtalo de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Guardar$/ })).toBeDisabled();
  });
});
