import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvioDetalle } from './EnvioDetalle';

// La vista del envío tiene su propia consulta y sus propias pruebas; aquí solo interesa
// que la cabecera la monte con el Shipment ID de la ruta.
vi.mock('@/features/reporte/VistaEnvio', () => ({
  VistaEnvio: ({ shipmentId }: { shipmentId: string }) => (
    <div data-testid="vista-envio">{shipmentId}</div>
  ),
}));

describe('EnvioDetalle', () => {
  beforeEach(() => {
    vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  it('muestra el breadcrumb hacia la lista, el Shipment ID como título y la vista del envío', () => {
    render(<EnvioDetalle shipmentId="S-100" />);

    expect(screen.getByRole('navigation', { name: 'Ruta de navegación' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Envíos' })).toBeInTheDocument();
    expect(screen.getByText('S-100', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByTestId('vista-envio')).toHaveTextContent('S-100');
  });

  it('el botón de PDF dispara la impresión del navegador', async () => {
    render(<EnvioDetalle shipmentId="S-100" />);

    await userEvent.click(screen.getByRole('button', { name: /exportar reporte pdf/i }));
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
