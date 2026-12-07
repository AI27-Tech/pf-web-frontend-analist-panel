import { describe, expect, it, vi } from 'vitest';

// El módulo importa el SDK de Firestore y el cliente; se mockean para poder importar la
// función pura `conteoDeMedios` sin una conexión real. `conteoDeMedios` no usa nada del
// SDK, así que los mocks sólo evitan la carga del cliente.
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  count: vi.fn(() => ({})),
  doc: vi.fn(),
  documentId: vi.fn(() => 'documentId'),
  getAggregateFromServer: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  startAfter: vi.fn(),
  where: vi.fn(),
}));
vi.mock('@/lib/firebase/cliente', () => ({ firestore: {} }));
vi.mock('./custodios', () => ({
  enriquecerConNombres: vi.fn(),
  obtenerNombresCustodios: vi.fn(
    async (uids: string[]) => new Map(uids.map((uid) => [uid, `Nombre ${uid}`])),
  ),
}));
// El alcance de lectura lo resuelve la guarda; aquí el Analista lee sin filtro.
vi.mock('./accesoPanel', () => ({ alcanceLectura: vi.fn(async () => null) }));

import {
  getAggregateFromServer,
  getDocs,
  limit,
  orderBy,
  startAfter,
  where,
} from 'firebase/firestore';
import { enriquecerConNombres } from './custodios';
import {
  conteoDeMedios,
  contarViajesFirestore,
  listarOpcionesFiltrosViajes,
  listarPlacasFirestore,
  listarVentanaViajesFirestore,
  listarViajesPaginaFirestore,
} from './viajesFirestore';

describe('conteoDeMedios (resumenMedios como snapshot de cierre)', () => {
  it('viaje ACTIVO: reporta mediosSubidos como fotos, ignorando el resumen en cero', () => {
    const doc = { ciclo: 'ACTIVO', mediosSubidos: 6, resumenMedios: { fotos: 0, audios: 0 } };

    expect(conteoDeMedios(doc)).toEqual({ fotos: 6, audios: 0 });
  });

  it('viaje CERRADO: respeta el desglose de resumenMedios', () => {
    const doc = {
      ciclo: 'CERRADO',
      mediosSubidos: 3,
      resumenMedios: { fotos: 2, audios: 1, durationMsTotal: 60000 },
    };

    expect(conteoDeMedios(doc)).toEqual({ fotos: 2, audios: 1 });
  });

  it('viaje DESCARTADO: también usa resumenMedios (no es ACTIVO)', () => {
    const doc = { ciclo: 'DESCARTADO', mediosSubidos: 5, resumenMedios: { fotos: 4, audios: 0 } };

    expect(conteoDeMedios(doc)).toEqual({ fotos: 4, audios: 0 });
  });

  it('documento sin ciclo se trata como ACTIVO (fotos = mediosSubidos)', () => {
    expect(conteoDeMedios({ mediosSubidos: 2 })).toEqual({ fotos: 2, audios: 0 });
  });

  it('ACTIVO sin mediosSubidos cae a cero', () => {
    expect(conteoDeMedios({ ciclo: 'ACTIVO' })).toEqual({ fotos: 0, audios: 0 });
  });

  it('CERRADO sin resumenMedios cae a cero', () => {
    expect(conteoDeMedios({ ciclo: 'CERRADO', mediosSubidos: 3 })).toEqual({ fotos: 0, audios: 0 });
  });
});

describe('listarPlacasFirestore', () => {
  it('devuelve los números económicos distintos, ordenados y sin vacíos', async () => {
    const viaje = (placas: unknown) => ({ data: () => ({ placas }) });
    vi.mocked(getDocs).mockResolvedValue({
      docs: [
        viaje('807Y453REAL'),
        viaje('ABC123'),
        viaje('807Y453REAL'),
        viaje(''),
        viaje(undefined),
      ],
    } as never);

    expect(await listarPlacasFirestore({ desde: '', hasta: '' })).toEqual([
      '807Y453REAL',
      'ABC123',
    ]);
    // El selector acota la lectura aunque el rango esté abierto.
    expect(limit).toHaveBeenCalledWith(2000);
  });
});

describe('listarVentanaViajesFirestore', () => {
  it('devuelve la ventana completa enriquecida, sin paginar', async () => {
    vi.mocked(enriquecerConNombres).mockImplementation(async (viajes) => [...viajes]);
    vi.mocked(getDocs).mockResolvedValue({
      docs: [
        { id: 'r1', data: () => ({ placas: 'A', fechaLocal: '2026-09-01' }) },
        { id: 'r2', data: () => ({ placas: 'B', fechaLocal: '2026-09-02' }) },
      ],
    } as never);

    const viajes = await listarVentanaViajesFirestore({
      desde: '2026-09-01',
      hasta: '2026-09-30',
    });

    expect(viajes.map((v) => v.id)).toEqual(['r1', 'r2']);
  });
});

describe('contarViajesFirestore', () => {
  it('cuenta con los mismos filtros exactos que la página', async () => {
    vi.mocked(getAggregateFromServer).mockResolvedValue({
      data: () => ({ total: 42 }),
    } as never);

    const total = await contarViajesFirestore(
      { desde: '2026-09-01', hasta: '2026-09-30' },
      { placas: 'ABC123', custodioUid: 'u1' },
    );

    expect(total).toBe(42);
    expect(where).toHaveBeenCalledWith('placas', '==', 'ABC123');
    expect(where).toHaveBeenCalledWith('custodioUid', '==', 'u1');
  });
});

describe('listarViajesPaginaFirestore', () => {
  it('lee una página y reutiliza su cursor para la siguiente', async () => {
    vi.mocked(enriquecerConNombres).mockImplementation(async (viajes) => [...viajes]);
    const doc1 = { id: 'r1', data: () => ({ placas: 'A', fechaLocal: '2026-09-02' }) };
    const doc2 = { id: 'r2', data: () => ({ placas: 'B', fechaLocal: '2026-09-01' }) };
    const doc3 = { id: 'r3', data: () => ({ placas: 'C', fechaLocal: '2026-08-31' }) };
    const cursores = new Map();
    vi.mocked(getDocs)
      .mockResolvedValueOnce({ docs: [doc1, doc2] } as never)
      .mockResolvedValueOnce({ docs: [doc3] } as never);

    const primera = await listarViajesPaginaFirestore(
      { desde: '2026-09-01', hasta: '2026-09-30' },
      {},
      1,
      2,
      cursores,
    );
    const segunda = await listarViajesPaginaFirestore(
      { desde: '2026-09-01', hasta: '2026-09-30' },
      {},
      2,
      2,
      cursores,
    );

    expect(primera.viajes.map((v) => v.id)).toEqual(['r1', 'r2']);
    expect(segunda.viajes.map((v) => v.id)).toEqual(['r3']);
    expect(cursores.get(1)).toBe(doc2);
    expect(startAfter).toHaveBeenCalledWith(doc2);
    expect(orderBy).toHaveBeenCalledWith('createdAtServer', 'desc');
  });
});

describe('listarOpcionesFiltrosViajes', () => {
  it('toma placas y unidades de los agregados sin leer reportes del periodo', async () => {
    vi.mocked(getDocs).mockResolvedValueOnce({
      docs: [
        {
          data: () => ({
            fecha: '2026-09-01',
            porUnidad: { 'ABC-123': { reportes: 2 } },
            porCustodio: { u1: { reportes: 2, fotos: 1, audios: 0 } },
          }),
        },
      ],
    } as never);

    const opciones = await listarOpcionesFiltrosViajes({
      desde: '2026-09-01',
      hasta: '2026-09-01',
    });

    expect(getDocs).toHaveBeenCalledTimes(1);
    expect(opciones).toEqual({
      placas: ['ABC-123'],
      unidades: [{ uid: 'u1', nombre: 'Nombre u1' }],
    });
  });
});
