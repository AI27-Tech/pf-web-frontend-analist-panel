import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listarMediosMock = vi.fn();
const listarPlacasMock = vi.fn();

vi.mock('@/lib/datos/medios', () => ({
  listarMedios: (...args: unknown[]) => listarMediosMock(...args),
  urlOriginal: vi.fn(),
}));
vi.mock('@/lib/datos/viajes', () => ({
  listarPlacas: (...args: unknown[]) => listarPlacasMock(...args),
}));
vi.mock('@/lib/hooks/useResolvedMedia', () => ({
  useResolvedMedia: () => ({ miniatura: null }),
}));

import { GaleriaSection } from './GaleriaSection';

function renderGaleria() {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={cliente}>
      <GaleriaSection />
    </QueryClientProvider>,
  );
}

describe('GaleriaSection', () => {
  beforeEach(() => {
    listarMediosMock.mockReset().mockResolvedValue({ medios: [], recortado: false });
    listarPlacasMock.mockReset().mockResolvedValue([]);
  });

  it('no carga las placas hasta que el usuario interactúa con los filtros', async () => {
    renderGaleria();

    await waitFor(() => expect(listarMediosMock).toHaveBeenCalled());
    expect(listarMediosMock).toHaveBeenCalledWith(expect.objectContaining({ limite: 25 }));
    expect(listarPlacasMock).not.toHaveBeenCalled();

    const buscador = screen.getByPlaceholderText(/Buscar en etiqueta/);
    fireEvent.focus(buscador);

    await waitFor(() => expect(listarPlacasMock).toHaveBeenCalledTimes(1));
  });

  it('lee el corpus acotado cuando se activa una búsqueda de cliente', async () => {
    renderGaleria();

    const buscador = await screen.findByPlaceholderText(/Buscar en etiqueta/);
    fireEvent.focus(buscador);
    fireEvent.change(buscador, { target: { value: 'ABC-123' } });

    await waitFor(() => expect(listarMediosMock.mock.calls.length).toBeGreaterThan(1));
    const ultimaLlamada = listarMediosMock.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(ultimaLlamada).not.toHaveProperty('limite');
  });
});
