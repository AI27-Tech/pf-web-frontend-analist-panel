import { describe, expect, it } from 'vitest';

import { construirMapaGeo } from './metricas';

describe('construirMapaGeo', () => {
  it('agrupa en una sola celda los puntos del mismo cuadro de la retícula', () => {
    const mapa = construirMapaGeo(
      [
        { latitud: 19.4301, longitud: -99.2001 },
        { latitud: 19.4304, longitud: -99.2004 },
      ],
      2,
    );

    expect(mapa.celdas).toEqual([{ latitud: 19.43, longitud: -99.2, capturas: 2 }]);
    expect(mapa.conGps).toBe(2);
    expect(mapa.total).toBe(2);
  });

  it('separa en celdas distintas los puntos alejados más de la retícula', () => {
    const mapa = construirMapaGeo(
      [
        { latitud: 19.43, longitud: -99.2 },
        { latitud: 19.53, longitud: -99.3 },
      ],
      2,
    );

    expect(mapa.celdas).toHaveLength(2);
  });

  it('ignora coordenadas no finitas y las cuenta sólo en el total', () => {
    const mapa = construirMapaGeo(
      [
        { latitud: Number.NaN, longitud: -99.2 },
        { latitud: 19.43, longitud: -99.2 },
      ],
      3,
    );

    expect(mapa.celdas).toEqual([{ latitud: 19.43, longitud: -99.2, capturas: 1 }]);
    expect(mapa.conGps).toBe(1);
    expect(mapa.total).toBe(3);
  });
});
