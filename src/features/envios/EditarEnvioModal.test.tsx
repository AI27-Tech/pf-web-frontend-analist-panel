import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Envio } from '@/lib/datos/tipos';
import { EditarEnvioModal } from './EditarEnvioModal';

const editarEnvio = vi.fn();
vi.mock('@/lib/datos/envios', () => ({
  editarEnvio: (...a: unknown[]) => editarEnvio(...a),
}));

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
  return render(<EditarEnvioModal envio={ENVIO} onCerrar={vi.fn()} onGuardado={onGuardado} />);
}

describe('EditarEnvioModal', () => {
  beforeEach(() => {
    editarEnvio.mockReset();
  });

  it('arranca con los datos vigentes y el Shipment ID como contexto no editable', () => {
    renderizar();

    expect(screen.getByLabelText('Línea transportista')).toHaveValue('Transportes del Norte');
    expect(screen.getByLabelText('Número económico')).toHaveValue('042');
    expect(screen.getByLabelText('ID de la bitácora')).toHaveValue('AB0000001');
    expect(screen.getByText(/no se edita: es la llave del envío/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Shipment ID')).toBeNull();
  });

  it('guarda los tres campos editados y cierra al confirmar', async () => {
    editarEnvio.mockResolvedValue({ ok: true });
    const onGuardado = vi.fn();
    renderizar(onGuardado);
    const usuario = userEvent.setup();

    await usuario.clear(screen.getByLabelText('Línea transportista'));
    await usuario.type(screen.getByLabelText('Línea transportista'), 'Transportes del Sur');
    await usuario.clear(screen.getByLabelText('Número económico'));
    await usuario.type(screen.getByLabelText('Número económico'), '043');
    await usuario.clear(screen.getByLabelText('ID de la bitácora'));
    await usuario.type(screen.getByLabelText('ID de la bitácora'), 'AB1111111');
    await usuario.click(screen.getByRole('button', { name: /guardar/i }));

    expect(editarEnvio).toHaveBeenCalledWith({
      shipmentId: '7001886000',
      lineaTransportista: 'Transportes del Sur',
      numeroEconomico: '043',
      bitacoraLegacyId: 'AB1111111',
    });
    expect(onGuardado).toHaveBeenCalledTimes(1);
  });

  it('un fallo del servidor conserva la captura y muestra el mensaje de la causa', async () => {
    editarEnvio.mockResolvedValue({ ok: false, causa: 'economico-en-uso' });
    renderizar();
    const usuario = userEvent.setup();

    await usuario.clear(screen.getByLabelText('Número económico'));
    await usuario.type(screen.getByLabelText('Número económico'), '037');
    await usuario.click(screen.getByRole('button', { name: /guardar/i }));

    expect(
      await screen.findByText(/Ya hay un envío vigente con ese número económico/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Número económico')).toHaveValue('037');
  });
});
