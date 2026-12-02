import { beforeEach, describe, expect, it, vi } from 'vitest';

// El camino de escritura de la corrección del vínculo: rol, transacción y los cinco
// campos exactos de auditoría. `evaluarCorreccion` (la decisión pura) se prueba aparte
// en envios.test.ts; aquí se controla su resultado para aislar el cableado de escritura.
const runTransactionMock = vi.fn();
const docMock = vi.fn((_db: unknown, coleccion: string, id: string) => ({ coleccion, id }));
const serverTimestampMock = vi.fn(() => 'SERVER_TS');

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  doc: (db: unknown, coleccion: string, id: string) => docMock(db, coleccion, id),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  limit: vi.fn(),
  query: vi.fn(),
  runTransaction: (...args: unknown[]) => runTransactionMock(...args),
  serverTimestamp: () => serverTimestampMock(),
  startAfter: vi.fn(),
  where: vi.fn(),
}));
vi.mock('firebase/functions', () => ({ httpsCallable: vi.fn() }));
vi.mock('@/lib/firebase/cliente', () => ({ firestore: {}, funciones: {} }));

const cargarPerfilMock = vi.fn();
const alcanceLecturaMock = vi.fn(async () => null);
vi.mock('./accesoPanel', () => ({
  cargarPerfil: (...args: unknown[]) => cargarPerfilMock(...args),
  alcanceLectura: () => alcanceLecturaMock(),
}));

const esperarSesionMock = vi.fn();
vi.mock('./sesion', () => ({ esperarSesion: (...args: unknown[]) => esperarSesionMock(...args) }));

const evaluarCorreccionMock = vi.fn();
vi.mock('./envios', () => ({
  TOPE_ENVIO: 5000,
  construirVistaEnvio: vi.fn(),
  evaluarCorreccion: (...args: unknown[]) => evaluarCorreccionMock(...args),
}));

import { corregirVinculacionFirestore } from './enviosFirestore';

/** Transacción falsa: `get` devuelve lo encolado y `update` se registra para inspección. */
function transaccionFalsa() {
  const gets: unknown[] = [];
  const updates: { ref: unknown; datos: Record<string, unknown> }[] = [];
  return {
    gets,
    updates,
    tx: {
      get: vi.fn(async () => gets.shift()),
      update: vi.fn((ref: unknown, datos: Record<string, unknown>) => {
        updates.push({ ref, datos });
      }),
    },
  };
}

const snapReporte = (datos: Record<string, unknown>) => ({
  exists: () => true,
  data: () => datos,
});

beforeEach(() => {
  runTransactionMock.mockReset();
  docMock.mockClear();
  serverTimestampMock.mockClear();
  cargarPerfilMock.mockReset();
  esperarSesionMock.mockReset();
  evaluarCorreccionMock.mockReset();
  esperarSesionMock.mockResolvedValue({ uid: 'analista-1' });
  cargarPerfilMock.mockResolvedValue({ rol: 'analista', clienteId: null });
});

describe('corregirVinculacionFirestore (camino de escritura)', () => {
  it('sin sesión no escribe', async () => {
    esperarSesionMock.mockResolvedValue(null);

    const r = await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: 'S-100' });

    expect(r).toEqual({ ok: false, mensaje: 'No hay una sesión iniciada.' });
    expect(runTransactionMock).not.toHaveBeenCalled();
  });

  it('un rol que no es Analista no escribe', async () => {
    cargarPerfilMock.mockResolvedValue({ rol: 'cliente', clienteId: 'Colgate' });

    const r = await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: 'S-100' });

    expect(r).toEqual({ ok: false, mensaje: 'Solo un Analista puede corregir el vínculo.' });
    expect(runTransactionMock).not.toHaveBeenCalled();
  });

  it('un reporte inexistente no escribe', async () => {
    const { tx, updates } = transaccionFalsa();
    tx.get.mockResolvedValue({ exists: () => false });
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (t: unknown) => unknown) =>
      cb(tx),
    );

    const r = await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: 'S-100' });

    expect(r).toEqual({ ok: false, mensaje: 'El seguimiento no existe.' });
    expect(updates).toHaveLength(0);
  });

  it('escribe exactamente los cinco campos de auditoría dentro de la transacción', async () => {
    const { tx, updates } = transaccionFalsa();
    tx.get
      .mockResolvedValueOnce(
        snapReporte({ clienteId: 'Colgate', vinculacion: 'SIN_ENVIO', shipmentId: null }),
      )
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ clienteId: 'Colgate' }) });
    evaluarCorreccionMock.mockReturnValue({ ok: true, cambio: true });
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (t: unknown) => unknown) =>
      cb(tx),
    );

    const r = await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: 'S-100' });

    expect(r).toEqual({ ok: true, cambio: true });
    expect(updates).toHaveLength(1);
    expect(updates[0]?.ref).toEqual({ coleccion: 'reportes', id: 'r-1' });
    expect(updates[0]?.datos).toEqual({
      shipmentId: 'S-100',
      vinculacion: 'VINCULADO',
      vinculacionOrigen: 'MANUAL',
      vinculacionActualizadaPor: 'analista-1',
      vinculacionActualizadaEn: 'SERVER_TS',
    });
  });

  it('dejar sin envío escribe SIN_ENVIO y shipmentId null', async () => {
    const { tx, updates } = transaccionFalsa();
    tx.get.mockResolvedValueOnce(
      snapReporte({ clienteId: 'Colgate', vinculacion: 'VINCULADO', shipmentId: 'S-100' }),
    );
    evaluarCorreccionMock.mockReturnValue({ ok: true, cambio: true });
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (t: unknown) => unknown) =>
      cb(tx),
    );

    await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: null });

    expect(updates[0]?.datos).toMatchObject({ shipmentId: null, vinculacion: 'SIN_ENVIO' });
    // Sin destino no se lee ningún envío.
    expect(tx.get).toHaveBeenCalledTimes(1);
  });

  it('cuando la decisión dice que no hay cambio, no escribe', async () => {
    const { tx, updates } = transaccionFalsa();
    tx.get
      .mockResolvedValueOnce(
        snapReporte({ clienteId: 'Colgate', vinculacion: 'VINCULADO', shipmentId: 'S-100' }),
      )
      .mockResolvedValueOnce({ exists: () => true, data: () => ({ clienteId: 'Colgate' }) });
    evaluarCorreccionMock.mockReturnValue({ ok: true, cambio: false });
    runTransactionMock.mockImplementation(async (_db: unknown, cb: (t: unknown) => unknown) =>
      cb(tx),
    );

    const r = await corregirVinculacionFirestore({ reporteId: 'r-1', shipmentId: 'S-100' });

    expect(r).toEqual({ ok: true, cambio: false });
    expect(updates).toHaveLength(0);
  });
});
