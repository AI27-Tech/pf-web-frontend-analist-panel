import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { EnvioSeguimiento, EstadisticaCustodio, Medio } from '@/lib/datos/tipos';

import { ReportesModal } from './ReportesModal';

const descargarCsv = vi.fn();
vi.mock('./exportarCsv', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./exportarCsv')>();
  return { ...actual, descargarCsv: (...args: unknown[]) => descargarCsv(...args) };
});

const listarMediosDeCustodioEnPeriodo = vi.fn();
vi.mock('@/lib/datos/medios', () => ({
  listarMediosDeCustodioEnPeriodo: (...args: unknown[]) => listarMediosDeCustodioEnPeriodo(...args),
}));

const obtenerValidacionesEnvio = vi.fn();
vi.mock('@/lib/datos/envios', () => ({
  obtenerValidacionesEnvio: (...args: unknown[]) => obtenerValidacionesEnvio(...args),
}));

vi.mock('./graficas/GraficasReportes', () => ({
  GraficaArchivosPorDia: () => null,
  GraficaViajesPorDia: () => null,
}));

const porCustodio: EstadisticaCustodio[] = [
  { uid: 'u1', nombre: 'B2704', viajes: 2, fotos: 3, audios: 1 },
];

function renderizar(onExportarUnidades = vi.fn().mockResolvedValue(undefined)) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <ReportesModal
        open
        onClose={() => {}}
        rango={{ desde: '2026-09-01', hasta: '2026-09-04' }}
        porCustodio={porCustodio}
        porViaje={[]}
        envios={[]}
        custodioInicial={null}
        onExportarUnidades={onExportarUnidades}
      />
    </QueryClientProvider>,
  );
  return { onExportarUnidades };
}

describe('ReportesModal', () => {
  beforeEach(() => {
    descargarCsv.mockReset();
    obtenerValidacionesEnvio.mockReset();
    listarMediosDeCustodioEnPeriodo.mockReset();
  });
  it('muestra los cinco reportes en el orden pedido, con Actividad por día al final', () => {
    renderizar();

    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      'Reporte de envíos en general',
      'Reporte por Envío ID',
      'Reporte de Unidades en general',
      'Reporte por Unidad',
      'Actividad por día',
    ]);
  });

  it('Unidades en general conserva la descarga del viejo Exportar CSV', async () => {
    const onExportarUnidades = vi.fn().mockResolvedValue(undefined);
    const usuario = userEvent.setup();
    renderizar(onExportarUnidades);

    await usuario.click(screen.getByRole('button', { name: 'Descargar unidades en general' }));

    await waitFor(() => expect(onExportarUnidades).toHaveBeenCalledTimes(1));
  });

  it('por Shipment ID descarga el CSV de validaciones del envío', async () => {
    const medio: Medio = {
      id: 'm1',
      viajeId: 's1',
      tipo: 'FOTO',
      etiquetas: [],
      rutaOriginal: '',
      rutaMiniatura: null,
      capturadoEn: new Date('2026-09-01T10:00:00Z'),
      recibidoEn: null,
      ubicacion: {
        latitud: 19.4295154,
        longitud: -99.2059598,
        precisionMetros: 10,
        antiguedadMs: 0,
      },
      ubicacionTexto: null,
      comentario: null,
      bytes: 0,
      duracionMs: null,
      placas: '042',
      custodioUid: 'u1',
      fechaLocal: '2026-09-01',
    };
    const seguimientos: EnvioSeguimiento[] = [
      {
        id: 's1',
        clienteId: 'Colgate',
        ciclo: 'CERRADO',
        fechaLocal: '2026-09-01',
        placas: '042',
        custodioCorreo: 'ana@correo.mx',
        abiertoEn: new Date('2026-09-01T09:00:00Z'),
        medios: [medio],
      },
    ];
    obtenerValidacionesEnvio.mockResolvedValue(seguimientos);
    const usuario = userEvent.setup();
    renderizar();

    await usuario.type(screen.getByPlaceholderText('Ej. 7001886000'), '7001886000');
    await usuario.click(screen.getByRole('button', { name: 'Descargar validaciones' }));

    await waitFor(() => expect(obtenerValidacionesEnvio).toHaveBeenCalledWith('7001886000'));
    expect(descargarCsv).toHaveBeenCalledWith(
      'validaciones_7001886000.csv',
      'Unidad,Tipo de validación,Coordenadas,Fecha\r\nana@correo.mx,Foto,"19.4295154, -99.2059598",2026-09-01 04:00:00',
    );
  });

  it('un Shipment ID inexistente muestra el aviso y no descarga', async () => {
    obtenerValidacionesEnvio.mockResolvedValue(null);
    const usuario = userEvent.setup();
    renderizar();

    await usuario.type(screen.getByPlaceholderText('Ej. 7001886000'), 'S-999');
    await usuario.click(screen.getByRole('button', { name: 'Descargar validaciones' }));

    expect(await screen.findByText('No encontramos el envío.')).toBeInTheDocument();
    expect(descargarCsv).not.toHaveBeenCalled();
  });
});
