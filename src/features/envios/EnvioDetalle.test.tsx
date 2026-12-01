import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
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

const perfilActual: { rol: 'analista' | 'cliente' } = { rol: 'analista' };
vi.mock('@/lib/datos/accesoPanel', () => ({
  observarPerfil: (escucha: (perfil: unknown) => void) => {
    escucha(perfilActual);
    return () => {};
  },
}));

const obtenerEnvio = vi.fn();
vi.mock('@/lib/datos/envios', () => ({ obtenerEnvio: (...a: unknown[]) => obtenerEnvio(...a) }));

const ENVIO = {
  shipmentId: '7001886000',
  clienteId: 'Colgate',
  numeroEconomico: '042',
  lineaTransportista: 'Transportes del Norte',
  bitacoraLegacyId: 'AB0000001',
  registradoPor: 'checklist@ai27.com',
  createdAtServer: new Date('2026-11-20T09:00:00-06:00'),
  vigente: true,
};

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <EnvioDetalle shipmentId="7001886000" />
    </QueryClientProvider>,
  );
}

describe('EnvioDetalle', () => {
  beforeEach(() => {
    vi.spyOn(window, 'print').mockImplementation(() => {});
    obtenerEnvio.mockReset();
  });

  it('muestra el breadcrumb hacia la lista, el Shipment ID como título y la vista del envío', () => {
    renderizar();

    expect(screen.getByRole('navigation', { name: 'Ruta de navegación' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Envíos' })).toBeInTheDocument();
    expect(screen.getByText('7001886000', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByTestId('vista-envio')).toHaveTextContent('7001886000');
  });

  it('el botón de PDF dispara la impresión del navegador', async () => {
    renderizar();

    await userEvent.click(screen.getByRole('button', { name: /exportar reporte pdf/i }));
    expect(window.print).toHaveBeenCalledTimes(1);
  });

  it('el Analista ve «Editar envío» y el modal abre con los datos vigentes', async () => {
    obtenerEnvio.mockResolvedValue(ENVIO);
    renderizar();

    await userEvent.click(screen.getByRole('button', { name: /editar envío/i }));
    await waitFor(() => expect(screen.getByLabelText('Número económico')).toHaveValue('042'));
    expect(screen.getByText(/Shipment ID/)).toBeInTheDocument();
  });

  it('un Cliente NO ve el botón de editar', () => {
    perfilActual.rol = 'cliente';
    renderizar();

    expect(screen.queryByRole('button', { name: /editar envío/i })).toBeNull();
    perfilActual.rol = 'analista';
  });
});
