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
  Timestamp: { fromDate: (fecha: Date) => ({ toDate: () => fecha }) },
  where: vi.fn(),
}));
vi.mock('firebase/functions', () => ({ httpsCallable: vi.fn() }));
vi.mock('@/lib/firebase/cliente', () => ({ firestore: {}, funciones: {} }));

const cargarPerfilMock = vi.fn();
const alcanceLecturaMock = vi.fn<() => Promise<string | null>>(async () => null);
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

import { getDoc, getDocs, where } from 'firebase/firestore';

import { construirVistaEnvio, TOPE_ENVIO } from './envios';
import {
  corregirVinculacionFirestore,
  listarEnviosFirestore,
  obtenerValidacionesEnvioFirestore,
  obtenerVistaEnvioFirestore,
} from './enviosFirestore';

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

describe('obtenerVistaEnvioFirestore (recorte en el tope de archivos)', () => {
  const docMedio = (i: number) => ({
    id: `m-${i}`,
    data: () => ({
      reporteId: 'r-1',
      tipo: 'FOTO',
      storagePath: `medios/r-1/m-${i}.jpg`,
      fechaLocal: '2026-09-01',
      createdAtDevice: { toDate: () => new Date('2026-09-01T15:00:00Z') },
    }),
  });

  function prepararEnvio() {
    vi.mocked(getDoc).mockResolvedValue({
      exists: () => true,
      data: () => ({ clienteId: 'Colgate', numeroEconomico: '042', vigente: true }),
    } as never);
    vi.mocked(construirVistaEnvio).mockClear();
    // Primera lectura: los reportes del envío (uno).
    vi.mocked(getDocs).mockReset();
    vi.mocked(getDocs).mockResolvedValueOnce({
      docs: [{ id: 'r-1', data: () => ({ clienteId: 'Colgate' }) }],
    } as never);
  }

  it('con exactamente TOPE_ENVIO archivos no marca recorte', async () => {
    prepararEnvio();
    // 10 páginas llenas de 500 = 5000, y una página vacía que confirma que no hay más.
    for (let p = 0; p < TOPE_ENVIO / 500; p += 1) {
      vi.mocked(getDocs).mockResolvedValueOnce({
        docs: Array.from({ length: 500 }, (_, i) => docMedio(p * 500 + i)),
      } as never);
    }
    vi.mocked(getDocs).mockResolvedValueOnce({ docs: [] } as never);

    await obtenerVistaEnvioFirestore('7001886000');

    const args = vi.mocked(construirVistaEnvio).mock.calls[0];
    expect((args?.[2] as unknown[]).length).toBe(TOPE_ENVIO);
    expect(args?.[3]).toBe(false);
  });

  it('con más de TOPE_ENVIO archivos marca recorte y conserva solo el tope', async () => {
    prepararEnvio();
    for (let p = 0; p < TOPE_ENVIO / 500; p += 1) {
      vi.mocked(getDocs).mockResolvedValueOnce({
        docs: Array.from({ length: 500 }, (_, i) => docMedio(p * 500 + i)),
      } as never);
    }
    // Un archivo de más: hay más que el tope.
    vi.mocked(getDocs).mockResolvedValueOnce({ docs: [docMedio(TOPE_ENVIO)] } as never);

    await obtenerVistaEnvioFirestore('7001886000');

    const args = vi.mocked(construirVistaEnvio).mock.calls[0];
    expect((args?.[2] as unknown[]).length).toBe(TOPE_ENVIO);
    expect(args?.[3]).toBe(true);
  });
});

describe('obtenerValidacionesEnvioFirestore (lectura completa de validaciones)', () => {
  const docMedio = (i: number) => ({
    id: `m-${i}`,
    data: () => ({
      reporteId: 'r-1',
      tipo: 'FOTO',
      storagePath: `medios/r-1/m-${i}.jpg`,
      fechaLocal: '2026-09-01',
      createdAtDevice: { toDate: () => new Date('2026-09-01T15:00:00Z') },
    }),
  });

  function prepararEnvio(clienteId: string | null) {
    alcanceLecturaMock.mockResolvedValue(clienteId);
    vi.mocked(getDoc).mockResolvedValue({
      exists: () => true,
      data: () => ({ clienteId: 'Colgate', numeroEconomico: '042', vigente: true }),
    } as never);
    vi.mocked(construirVistaEnvio).mockClear();
    vi.mocked(where).mockClear();
    vi.mocked(getDocs).mockReset();
    vi.mocked(getDocs).mockResolvedValueOnce({
      docs: [{ id: 'r-1', data: () => ({ clienteId: 'Colgate', ciclo: 'CERRADO' }) }],
    } as never);
  }

  it('lee los 5001 medios sin tope y entrega recortado false', async () => {
    prepararEnvio(null);
    for (let p = 0; p < 10; p += 1) {
      vi.mocked(getDocs).mockResolvedValueOnce({
        docs: Array.from({ length: 500 }, (_, i) => docMedio(p * 500 + i)),
      } as never);
    }
    // 5001: diez páginas llenas y una última con un solo medio.
    vi.mocked(getDocs).mockResolvedValueOnce({ docs: [docMedio(5000)] } as never);

    await obtenerValidacionesEnvioFirestore('7001886000');

    const args = vi.mocked(construirVistaEnvio).mock.calls[0];
    expect((args?.[2] as unknown[]).length).toBe(5001);
    expect(args?.[3]).toBe(false);
  });

  it('para el rol Cliente filtra reportes y medios por su clienteId', async () => {
    prepararEnvio('Colgate');
    vi.mocked(getDocs).mockResolvedValueOnce({ docs: [docMedio(0)] } as never);

    await obtenerValidacionesEnvioFirestore('7001886000');

    const filtros = vi.mocked(where).mock.calls.filter(([campo]) => campo === 'clienteId');
    expect(filtros).toHaveLength(2);
    expect(filtros.every(([, op, valor]) => op === '==' && valor === 'Colgate')).toBe(true);
  });
});

describe('listarEnviosFirestore', () => {
  beforeEach(() => {
    vi.mocked(getDocs)
      .mockReset()
      .mockResolvedValue({ docs: [] } as never);
    vi.mocked(where).mockClear();
  });

  it('sin rango conserva la lectura completa del rol', async () => {
    await listarEnviosFirestore('Colgate');

    expect(where).toHaveBeenCalledWith('clienteId', '==', 'Colgate');
    expect(where).not.toHaveBeenCalledWith('createdAtServer', '>=', expect.anything());
  });

  it('con rango acota por createdAtServer en los límites del día de México', async () => {
    await listarEnviosFirestore(null, { desde: '2026-09-21', hasta: '2026-09-21' });

    expect(where).toHaveBeenCalledWith('createdAtServer', '>=', expect.anything());
    expect(where).toHaveBeenCalledWith('createdAtServer', '<=', expect.anything());
  });
});
