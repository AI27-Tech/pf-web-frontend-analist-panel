import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  Envio,
  EnvioSeguimiento,
  EstadisticaCustodio,
  FilaViaje,
  Medio,
} from '@/lib/datos/tipos';

import { ReportesModal } from './ReportesModal';

const descargarCsv = vi.fn();
vi.mock('./exportarCsv', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./exportarCsv')>();
  return { ...actual, descargarCsv: (...args: unknown[]) => descargarCsv(...args) };
});

const listarMedios = vi.fn();
const listarMediosDeCustodioEnPeriodo = vi.fn();
vi.mock('@/lib/datos/medios', () => ({
  listarMediosParaConcentrado: (...args: unknown[]) => listarMedios(...args),
  listarMediosDeCustodioEnPeriodo: (...args: unknown[]) => listarMediosDeCustodioEnPeriodo(...args),
}));

const obtenerDetalleCompleto = vi.fn();
vi.mock('@/lib/datos/metricas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/datos/metricas')>()),
  obtenerDetalleViajes: (...args: unknown[]) => obtenerDetalleCompleto(...args),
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

function renderizar(
  onExportarUnidades = vi.fn().mockResolvedValue(undefined),
  datos: { cargarViajes?: () => Promise<FilaViaje[]>; cargarEnvios?: () => Promise<Envio[]> } = {},
) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Reportes() {
    const detalle = useQuery({
      queryKey: ['viajes'],
      queryFn: datos.cargarViajes ?? (async () => []),
    });
    const envios = useQuery({
      queryKey: ['envios'],
      queryFn: datos.cargarEnvios ?? (async () => []),
    });
    return (
      <ReportesModal
        open
        onClose={() => {}}
        rango={{ desde: '2026-09-01', hasta: '2026-09-04' }}
        porCustodio={porCustodio}
        detalle={detalle}
        envios={envios}
        custodioInicial={null}
        onExportarUnidades={onExportarUnidades}
      />
    );
  }
  render(
    <QueryClientProvider client={cliente}>
      <Reportes />
    </QueryClientProvider>,
  );
  return { onExportarUnidades };
}

describe('ReportesModal', () => {
  beforeEach(() => {
    descargarCsv.mockReset();
    obtenerValidacionesEnvio.mockReset();
    listarMedios.mockReset();
    listarMediosDeCustodioEnPeriodo.mockReset();
  });
  it('espera los viajes y envíos sin confundir consultas pendientes con listas vacías', async () => {
    let resolverViajes!: (viajes: FilaViaje[]) => void;
    let resolverEnvios!: (envios: Envio[]) => void;
    renderizar(undefined, {
      cargarViajes: () =>
        new Promise((resolve) => {
          resolverViajes = resolve;
        }),
      cargarEnvios: () =>
        new Promise((resolve) => {
          resolverEnvios = resolve;
        }),
    });
    const concentrado = screen.getByRole('button', {
      name: 'Descargar validaciones de los envíos',
    });
    const actividad = screen.getByRole('button', { name: 'Descargar actividad por día' });
    listarMedios.mockResolvedValue([]);
    await userEvent.click(concentrado);
    await userEvent.click(actividad);
    expect(descargarCsv).not.toHaveBeenCalled();
    expect(listarMedios).not.toHaveBeenCalled();
    resolverViajes([]);
    await waitFor(() => expect(actividad).toBeEnabled());
    expect(concentrado).toBeDisabled();
    resolverEnvios([]);
    await waitFor(() => expect(concentrado).toBeEnabled());
  });

  it('un error de envíos permite descargar la actividad y reintentar solo los envíos', async () => {
    const cargarViajes = vi.fn().mockResolvedValue([]);
    const cargarEnvios = vi
      .fn()
      .mockRejectedValueOnce(new Error('Sin conexión'))
      .mockResolvedValue([]);
    renderizar(undefined, { cargarViajes, cargarEnvios });
    const reintentar = await screen.findByRole('button', { name: 'Reintentar carga' });
    const concentrado = screen.getByRole('button', {
      name: 'Descargar validaciones de los envíos',
    });
    expect(concentrado).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descargar actividad por día' })).toBeEnabled();
    await userEvent.click(reintentar);
    await waitFor(() => expect(concentrado).toBeEnabled());
    expect(cargarViajes).toHaveBeenCalledTimes(1);
    expect(descargarCsv).not.toHaveBeenCalled();
  });
  it('muestra los cinco reportes en el orden pedido, con Actividad por día al final', () => {
    renderizar();

    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      'Reporte de envíos',
      'Reporte por Envío ID',
      'Reporte de Unidades en general',
      'Reporte por Unidad',
      'Actividad por día',
    ]);
  });

  it.each([1, 5000])(
    'exporta también las validaciones fuera de la muestra del tablero (%i viajes cargados)',
    async (cantidad) => {
      const medio: Medio = {
        id: 'm1',
        viajeId: 'v1',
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
        custodioNombre: 'Ana',
        fechaLocal: '2026-09-01',
      };
      const porViaje: FilaViaje[] = [
        {
          id: 'v1',
          placas: '042',
          custodios: [{ uid: 'u1', nombre: 'Ana' }],
          fechaLocal: '2026-09-01',
          fotos: 1,
          audios: 0,
          ciclo: 'CERRADO',
          hayNovedad: false,
          shipmentId: 'S-100',
        },
      ];
      const envios: Envio[] = [
        {
          shipmentId: 'S-100',
          clienteId: 'Colgate',
          numeroEconomico: '042',
          lineaTransportista: 'Transportes del Norte',
          bitacoraLegacyId: 'AB0000001',
          registradoPor: 'checklist@colgate.mx',
          createdAtServer: null,
          vigente: true,
        },
      ];
      listarMedios.mockResolvedValue([medio]);
      obtenerDetalleCompleto.mockResolvedValue(porViaje);
      const muestra =
        cantidad === 1
          ? porViaje
          : Array.from({ length: cantidad }, (_, i) => ({ ...porViaje[0]!, id: `otro-${i}` }));
      const usuario = userEvent.setup();
      renderizar(undefined, {
        cargarViajes: async () => muestra,
        cargarEnvios: async () => envios,
      });

      const boton = screen.getByRole('button', { name: 'Descargar validaciones de los envíos' });
      await waitFor(() => expect(boton).toBeEnabled());
      await usuario.click(boton);

      await waitFor(() =>
        expect(listarMedios).toHaveBeenCalledWith({ desde: '2026-09-01', hasta: '2026-09-04' }),
      );
      expect(descargarCsv).toHaveBeenCalledWith(
        'validaciones_envios_periodo_2026-09-01_2026-09-04.csv',
        'Envio ID,Número Económico,Línea transportista,Unidad que tomó la validación,Tipo de validación,Fecha y hora de la validación,Coordenadas\r\nS-100,042,Transportes del Norte,Ana,Foto,2026-09-01 04:00:00,"19.4295154, -99.2059598"',
      );
    },
  );

  it('si falla una página no descarga un archivo parcial y permite reintentar', async () => {
    listarMedios.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce([]);
    const usuario = userEvent.setup();
    renderizar();

    const boton = screen.getByRole('button', { name: 'Descargar validaciones de los envíos' });
    await waitFor(() => expect(boton).toBeEnabled());
    await usuario.click(boton);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo generar el reporte.');
    expect(descargarCsv).not.toHaveBeenCalled();
    await usuario.click(boton);
    await waitFor(() => expect(descargarCsv).toHaveBeenCalledTimes(1));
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
