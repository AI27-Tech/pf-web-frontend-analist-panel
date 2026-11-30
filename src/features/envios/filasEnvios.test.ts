import { describe, expect, it } from 'vitest';

import type { Envio, EstadisticaEnvio } from '@/lib/datos/tipos';
import { filasDeEnvios } from './filasEnvios';

const RANGO = { desde: '2026-11-01', hasta: '2026-11-30' };

function envio(parcial: Partial<Envio> & { shipmentId: string }): Envio {
  return {
    clienteId: 'Colgate',
    numeroEconomico: '042',
    lineaTransportista: 'LT',
    bitacoraLegacyId: 'AB0000001',
    registradoPor: 'checklist@ai27.com',
    createdAtServer: new Date('2026-11-10T12:00:00-06:00'),
    vigente: true,
    ...parcial,
  };
}

function estadistica(
  shipmentId: string,
  seguimientos: number,
  validaciones: number,
): EstadisticaEnvio {
  return { shipmentId, seguimientos, validaciones };
}

describe('filasDeEnvios', () => {
  it('cruza cada envío con sus conteos del periodo y completa con cero al que no tiene actividad', () => {
    const envios = [envio({ shipmentId: 'S-100' }), envio({ shipmentId: 'S-101' })];

    expect(filasDeEnvios(envios, [estadistica('S-100', 2, 4)], RANGO, '')).toEqual([
      { envio: envios[0], seguimientos: 2, validaciones: 4 },
      { envio: envios[1], seguimientos: 0, validaciones: 0 },
    ]);
  });

  it('omite el envío cuya hora de registro cae fuera del rango', () => {
    const fuera = envio({
      shipmentId: 'S-102',
      createdAtServer: new Date('2026-10-05T09:00:00-06:00'),
    });
    const dentro = envio({ shipmentId: 'S-103' });

    expect(filasDeEnvios([fuera, dentro], [], RANGO, '')).toHaveLength(1);
    expect(filasDeEnvios([fuera, dentro], [], RANGO, '')[0]?.envio.shipmentId).toBe('S-103');
  });

  it('un envío sin hora de registro aparece en cualquier periodo', () => {
    const sinFecha = envio({ shipmentId: 'S-104', createdAtServer: null });

    expect(filasDeEnvios([sinFecha], [], RANGO, '')).toHaveLength(1);
  });

  it('busca sin acentos ni mayúsculas sobre shipment, económico, registrante y transportista', () => {
    const envios = [
      envio({
        shipmentId: 'S-100',
        numeroEconomico: '042',
        registradoPor: 'checklist@ai27.com',
        lineaTransportista: 'Transportes Del Norte',
      }),
      envio({
        shipmentId: 'S-210',
        numeroEconomico: '971',
        registradoPor: 'otro@ejemplo.mx',
        lineaTransportista: 'Otra Linea',
      }),
    ];

    const porTexto = (texto: string) =>
      filasDeEnvios(envios, [], RANGO, texto).map((f) => f.envio.shipmentId);

    expect(porTexto('s-100')).toEqual(['S-100']);
    expect(porTexto('042')).toEqual(['S-100']);
    expect(porTexto('AI27')).toEqual(['S-100']);
    expect(porTexto('norte')).toEqual(['S-100']);
    expect(porTexto('no existe')).toEqual([]);
  });

  it('conserva el orden en que llegan los envíos', () => {
    const reciente = envio({
      shipmentId: 'S-106',
      createdAtServer: new Date('2026-11-25T08:00:00-06:00'),
    });
    const antigua = envio({
      shipmentId: 'S-107',
      createdAtServer: new Date('2026-11-02T08:00:00-06:00'),
    });

    expect(
      filasDeEnvios([reciente, antigua], [], RANGO, '').map((f) => f.envio.shipmentId),
    ).toEqual(['S-106', 'S-107']);
  });
});
