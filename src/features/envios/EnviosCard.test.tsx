import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { EnviosCard } from './EnviosCard';
import type { FilaEnvio } from './filasEnvios';

function fila(parcial: Partial<FilaEnvio['envio']> = {}): FilaEnvio {
  return {
    envio: {
      shipmentId: 'S-100',
      clienteId: 'Colgate',
      numeroEconomico: '042',
      lineaTransportista: 'LT',
      bitacoraLegacyId: 'AB0000001',
      registradoPor: 'checklist@ai27.com',
      createdAtServer: new Date('2026-11-26T17:55:00-06:00'),
      vigente: true,
      ...parcial,
    },
    seguimientos: 2,
    validaciones: 4,
  };
}

describe('EnviosCard', () => {
  it('muestra Shipment ID, transportista, registrante y conteos; sin el económico', () => {
    render(<EnviosCard fila={fila()} onAbrir={vi.fn()} />);

    expect(screen.getByText('S-100')).toBeInTheDocument();
    expect(screen.getByText('LT')).toBeInTheDocument();
    expect(screen.getByText('checklist@ai27.com')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/seguimientos/)).toBeInTheDocument();
    expect(screen.getByText(/validaciones/)).toBeInTheDocument();
    expect(screen.queryByText('042')).toBeNull();
  });

  it('abre el envío al hacer clic', async () => {
    const onAbrir = vi.fn();
    render(<EnviosCard fila={fila()} onAbrir={onAbrir} />);

    await userEvent.click(screen.getByText('S-100'));
    expect(onAbrir).toHaveBeenCalledWith('S-100');
  });

  it('marca el envío reemplazado y la hora ausente', () => {
    render(<EnviosCard fila={fila({ vigente: false, createdAtServer: null })} onAbrir={vi.fn()} />);

    expect(screen.getByText('Reemplazado')).toBeInTheDocument();
    expect(screen.getByText('Sin hora de registro')).toBeInTheDocument();
  });
});
