import { describe, expect, it } from 'vitest';

import type { Medio } from '@/lib/datos/tipos';

import { coincideBusqueda } from './buscarMedios';

function medio(sobrescribir: Partial<Medio> = {}): Medio {
  return {
    id: 'm-1',
    viajeId: 'r-1',
    tipo: 'FOTO',
    etiquetas: [],
    rutaOriginal: 'medios/r-1/m-1.jpg',
    rutaMiniatura: null,
    capturadoEn: new Date('2026-09-01T15:00:00Z'),
    recibidoEn: null,
    ubicacion: null,
    ubicacionTexto: null,
    comentario: null,
    bytes: 0,
    duracionMs: null,
    placas: '807Y453REAL',
    custodioUid: 'custodio-01',
    custodioNombre: 'Cap. Jesús Pérez R.',
    fechaLocal: '2026-09-01',
    ...sobrescribir,
  };
}

describe('coincideBusqueda (texto libre de la galería, normalizado)', () => {
  it('encuentra al custodio sin acentos ni mayúsculas, como en Seguimientos', () => {
    expect(coincideBusqueda(medio(), 'perez')).toBe(true);
    expect(coincideBusqueda(medio(), 'PÉREZ')).toBe(true);
    expect(coincideBusqueda(medio(), 'jesus')).toBe(true);
  });

  it('busca por placas, comentario, etiquetas y uid', () => {
    expect(coincideBusqueda(medio(), '807y453')).toBe(true);
    expect(coincideBusqueda(medio({ comentario: 'Sello roto en KM 44' }), 'km 44')).toBe(true);
    expect(coincideBusqueda(medio({ etiquetas: ['sin-novedad'] }), 'novedad')).toBe(true);
    expect(coincideBusqueda(medio(), 'custodio-01')).toBe(true);
  });

  it('un texto que no aparece en ningún campo no coincide', () => {
    expect(coincideBusqueda(medio(), 'zzz')).toBe(false);
  });

  it('campos vacíos o nulos no revientan', () => {
    const sinNombre: Medio = { ...medio(), comentario: null, etiquetas: [] };
    delete sinNombre.custodioNombre;
    expect(coincideBusqueda(sinNombre, 'perez')).toBe(false);
  });
});
