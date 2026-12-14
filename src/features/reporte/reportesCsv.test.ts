import { describe, expect, it } from 'vitest';

import type {
  Envio,
  EnvioSeguimiento,
  EstadisticaCustodio,
  FilaViaje,
  Medio,
} from '@/lib/datos/tipos';

import { SIN_ENVIO } from './agregadosEnvios';
import {
  actividadPorDiaACsv,
  actividadPorUnidadACsv,
  concentradoValidacionesACsv,
  enviosPeriodoACsv,
  filasConcentradoValidaciones,
  filasCsvDeEnvios,
  nombreArchivoReporte,
  rankingNumerosEconomicosACsv,
  rankingUnidadesACsv,
  reporteUnidadACsv,
  validacionesEnvioACsv,
} from './reportesCsv';

function lineas(csv: string): string[] {
  return csv.split('\r\n');
}

function medio(parcial: Partial<Medio> = {}): Medio {
  return {
    id: 'm1',
    viajeId: 'v1',
    tipo: 'FOTO',
    etiquetas: [],
    rutaOriginal: '',
    rutaMiniatura: null,
    capturadoEn: new Date('2026-09-01T10:00:00Z'),
    recibidoEn: null,
    ubicacion: { latitud: 19.4295154, longitud: -99.2059598, precisionMetros: 10, antiguedadMs: 0 },
    ubicacionTexto: null,
    comentario: null,
    bytes: 0,
    duracionMs: null,
    placas: 'ABC-123',
    custodioUid: 'u1',
    fechaLocal: '2026-09-01',
    ...parcial,
  };
}

function viaje(parcial: Partial<FilaViaje>): FilaViaje {
  return {
    id: 'v',
    placas: 'ABC-123',
    custodios: [],
    fechaLocal: '2026-09-01',
    fotos: 0,
    audios: 0,
    ciclo: 'CERRADO',
    hayNovedad: false,
    shipmentId: null,
    ...parcial,
  };
}

function seguimiento(parcial: Partial<EnvioSeguimiento> = {}): EnvioSeguimiento {
  return {
    id: 's1',
    clienteId: 'Colgate',
    ciclo: 'CERRADO',
    fechaLocal: '2026-09-01',
    placas: 'ABC-123',
    custodioCorreo: 'ana@correo.mx',
    abiertoEn: new Date('2026-09-01T09:00:00Z'),
    medios: [],
    ...parcial,
  };
}

const rango = { desde: '2026-09-01', hasta: '2026-09-04' };

const viajes: FilaViaje[] = [
  viaje({
    id: 'v1',
    custodios: [{ uid: 'a', nombre: 'Ana' }],
    fechaLocal: '2026-09-01',
    fotos: 5,
    audios: 1,
  }),
  viaje({
    id: 'v2',
    placas: 'XYZ-789',
    custodios: [{ uid: 'b', nombre: 'Beto' }],
    fechaLocal: '2026-09-02',
    fotos: 4,
    hayNovedad: true,
  }),
  viaje({
    id: 'v3',
    custodios: [
      { uid: 'a', nombre: 'Ana' },
      { uid: 'b', nombre: 'Beto' },
    ],
    fechaLocal: '2026-09-03',
    fotos: 5,
    audios: 1,
  }),
  viaje({
    id: 'v4',
    placas: '',
    custodios: [{ uid: 'a', nombre: 'Ana' }],
    fechaLocal: '2026-09-03',
    fotos: 1,
  }),
  viaje({
    id: 'v5',
    placas: 'XYZ-789',
    custodios: [{ uid: 'b', nombre: 'Beto' }],
    fechaLocal: '2026-09-02',
  }),
  // Fuera del rango de los reportes de actividad (termina el 09-04).
  viaje({
    id: 'v6',
    placas: 'QQQ-1',
    custodios: [{ uid: 'a', nombre: 'Ana' }],
    fechaLocal: '2026-09-05',
  }),
];

describe('nombreArchivoReporte', () => {
  it('arma prefijo, sujeto saneado y rango', () => {
    expect(nombreArchivoReporte('reporte_unidad', rango, 'Jesús Pérez')).toBe(
      'reporte_unidad_jesus_perez_2026-09-01_2026-09-04.csv',
    );
  });

  it('sin sujeto, o con sujeto que queda vacío, lo omite', () => {
    expect(nombreArchivoReporte('ranking_unidades', rango)).toBe(
      'ranking_unidades_2026-09-01_2026-09-04.csv',
    );
    expect(nombreArchivoReporte('ranking_unidades', rango, '***')).toBe(
      'ranking_unidades_2026-09-01_2026-09-04.csv',
    );
  });
});

describe('reporteUnidadACsv', () => {
  it('escribe sólo la tabla: encabezados en orden y una fila por archivo', () => {
    const csv = reporteUnidadACsv([
      medio({ id: 'm1', fechaLocal: '2026-09-02' }),
      medio({ id: 'm2', tipo: 'AUDIO', ubicacion: null }),
    ]);
    expect(lineas(csv)).toEqual([
      'Numero economico,Tipo de archivo,Fecha,Hora,Latitud,Longitud',
      // 10:00 UTC = 04:00 en America/Mexico_City (UTC-6).
      'ABC-123,Audio,2026-09-01,04:00:00,,',
      'ABC-123,Foto,2026-09-02,04:00:00,19.4295154,-99.2059598',
    ]);
  });

  it('no lleva título, línea en blanco ni ID del archivo', () => {
    const csv = reporteUnidadACsv([medio({ id: 'id-secreto' })]);
    expect(csv).not.toContain('Unidad:');
    expect(csv).not.toContain('id-secreto');
    expect(csv).not.toContain('ID del archivo');
    expect(lineas(csv).every((l) => l !== '')).toBe(true);
  });

  it('ordena por fecha y luego por hora de captura', () => {
    const csv = reporteUnidadACsv([
      medio({ id: 'tarde', capturadoEn: new Date('2026-09-01T18:00:00Z') }),
      medio({ id: 'temprano', capturadoEn: new Date('2026-09-01T08:00:00Z') }),
    ]);
    expect(
      lineas(csv)
        .slice(1)
        .map((l) => l.split(',')[3]),
    ).toEqual(['02:00:00', '12:00:00']);
  });

  it('la hora va en zona de México, en 24 horas y con segundos, incluida la medianoche', () => {
    const csv = reporteUnidadACsv([
      // 06:00:45 UTC = 00:00:45 en México: debe salir 00:00:45, no 24:00:45.
      medio({ capturadoEn: new Date('2026-09-01T06:00:45Z') }),
    ]);
    expect(lineas(csv)[1]).toContain(',00:00:45,');
  });

  it('conserva los segundos exactos de la captura', () => {
    const csv = reporteUnidadACsv([medio({ capturadoEn: new Date('2026-11-01T20:41:37Z') })]);
    expect(lineas(csv)[1]).toContain(',14:41:37,');
  });

  it('un medio sin hora de captura deja la hora vacía en lugar de inventarla', () => {
    const csv = reporteUnidadACsv([medio({ capturadoEn: new Date(0) })]);
    expect(lineas(csv)[1]).toBe('ABC-123,Foto,2026-09-01,,19.4295154,-99.2059598');
  });

  it('no antepone apóstrofo a una longitud negativa (es número)', () => {
    const csv = reporteUnidadACsv([medio()]);
    expect(csv).toContain(',-99.2059598');
    expect(csv).not.toContain("'-99");
  });

  it('neutraliza un número económico que parezca fórmula', () => {
    const csv = reporteUnidadACsv([medio({ placas: '=1+1' })]);
    expect(lineas(csv)[1]).toContain(`"'=1+1"`);
  });

  it('sin archivos deja sólo los encabezados', () => {
    expect(lineas(reporteUnidadACsv([]))).toEqual([
      'Numero economico,Tipo de archivo,Fecha,Hora,Latitud,Longitud',
    ]);
  });
});

describe('rankingUnidadesACsv', () => {
  const custodios: EstadisticaCustodio[] = [
    { uid: 'a', nombre: 'Ana', viajes: 3, fotos: 10, audios: 2 },
    { uid: 'b', nombre: 'Beto', viajes: 1, fotos: 10, audios: 5 },
    { uid: 'c', nombre: 'Carla', viajes: 0, fotos: 4, audios: 0 },
    { uid: 'd', nombre: 'Dani', viajes: 3, fotos: 2, audios: 2 },
  ];

  it('ordena por fotos (desempate por total) y calcula posiciones y promedio', () => {
    expect(lineas(rankingUnidadesACsv(custodios))).toEqual([
      'Unidad,Seguimientos,Fotos,Audios,Total de evidencias,Promedio de fotos por seguimiento,Posicion por seguimientos,Posicion por fotos,Posicion por audios,Posicion por total',
      'Beto,1,10,5,15,10,3,1,1,1',
      'Ana,3,10,2,12,3.33,1,1,2,2',
      // Sin viajes: el promedio queda vacío.
      'Carla,0,4,0,4,,4,3,4,3',
      'Dani,3,2,2,4,0.67,1,4,2,3',
    ]);
  });

  it('los empates comparten posición y la siguiente se salta', () => {
    // Ana y Dani empatan en viajes (1°); Beto queda en 3°, no en 2°.
    const filas = lineas(rankingUnidadesACsv(custodios)).slice(1);
    const posViajes = Object.fromEntries(filas.map((l) => [l.split(',')[0], l.split(',')[6]]));
    expect(posViajes).toEqual({ Ana: '1', Dani: '1', Beto: '3', Carla: '4' });
  });

  it('lista vacía devuelve sólo los encabezados', () => {
    expect(lineas(rankingUnidadesACsv([]))).toHaveLength(1);
  });
});

describe('rankingNumerosEconomicosACsv', () => {
  it('agrupa por placas, omite viajes sin placas y ordena por viajes', () => {
    expect(lineas(rankingNumerosEconomicosACsv(viajes))).toEqual([
      'Numero economico,Seguimientos,Fotos,Audios,Total de evidencias,Unidades distintas',
      // ABC-123 y XYZ-789 empatan en 2 viajes; ABC-123 gana por total (12 contra 4).
      'ABC-123,2,10,2,12,2',
      'XYZ-789,2,4,0,4,1',
      'QQQ-1,1,0,0,0,1',
    ]);
  });

  it('lista vacía devuelve sólo los encabezados', () => {
    expect(lineas(rankingNumerosEconomicosACsv([]))).toHaveLength(1);
  });
});

describe('actividadPorDiaACsv', () => {
  it('incluye todos los días del rango, con ceros, e ignora viajes fuera del rango', () => {
    expect(lineas(actividadPorDiaACsv(viajes, rango))).toEqual([
      'Fecha,Seguimientos,Fotos,Audios,Total de evidencias,Numeros economicos activos',
      '2026-09-01,1,5,1,6,1',
      '2026-09-02,2,4,0,4,1',
      // v3 (ABC-123) y v4 (sin placas): un solo número económico.
      '2026-09-03,2,6,1,7,1',
      '2026-09-04,0,0,0,0,0',
    ]);
  });

  it('un rango invertido devuelve sólo los encabezados', () => {
    expect(
      lineas(actividadPorDiaACsv(viajes, { desde: '2026-09-04', hasta: '2026-09-01' })),
    ).toHaveLength(1);
  });
});

describe('actividadPorUnidadACsv', () => {
  const custodios: EstadisticaCustodio[] = [
    { uid: 'a', nombre: 'Ana', viajes: 3, fotos: 10, audios: 2 },
    { uid: 'b', nombre: 'Beto', viajes: 2, fotos: 4, audios: 0 },
    { uid: 'c', nombre: 'Carla', viajes: 0, fotos: 1, audios: 0 },
  ];

  it('cuenta días activos dentro del rango y deja vacío lo que no aplica', () => {
    expect(lineas(actividadPorUnidadACsv(custodios, viajes, rango))).toEqual([
      'Unidad,Dias activos,Dias sin actividad,Primera fecha,Ultima fecha,Seguimientos,Total de evidencias,Promedio evidencias por seguimiento',
      // Ana: días 09-01 y 09-03 (el viaje del 09-05 queda fuera del rango); 12 / 3 viajes = 4.
      'Ana,2,2,2026-09-01,2026-09-03,3,12,4',
      'Beto,2,2,2026-09-02,2026-09-03,2,4,2',
      // Sin días activos ni viajes: sin fechas ni promedio, y todo el rango como «sin actividad».
      'Carla,0,4,,,0,1,',
    ]);
  });

  it('lista vacía devuelve sólo los encabezados', () => {
    expect(lineas(actividadPorUnidadACsv([], viajes, rango))).toHaveLength(1);
  });

  it('dos custodios homónimos no mezclan sus días: el cruce es por uid', () => {
    const porCustodio: EstadisticaCustodio[] = [
      { uid: 'a', nombre: 'Jesús Pérez', viajes: 1, fotos: 0, audios: 0 },
      { uid: 'z', nombre: 'Jesús Pérez', viajes: 1, fotos: 0, audios: 0 },
    ];
    const porViaje: FilaViaje[] = [
      viaje({
        id: 'h1',
        custodios: [{ uid: 'a', nombre: 'Jesús Pérez' }],
        fechaLocal: '2026-09-01',
      }),
      viaje({
        id: 'h2',
        custodios: [{ uid: 'z', nombre: 'Jesús Pérez' }],
        fechaLocal: '2026-09-02',
      }),
    ];
    const filas = lineas(actividadPorUnidadACsv(porCustodio, porViaje, rango)).slice(1);
    // Cada homónimo tiene UN día activo (el suyo), no los dos del otro.
    expect(filas[0]).toContain('Jesús Pérez,1,3,2026-09-01,2026-09-01');
    expect(filas[1]).toContain('Jesús Pérez,1,3,2026-09-02,2026-09-02');
  });
});

describe('CSV de envíos del periodo', () => {
  const envios: Envio[] = [
    {
      shipmentId: 'S-100',
      clienteId: 'Colgate',
      numeroEconomico: '042',
      lineaTransportista: 'LT',
      bitacoraLegacyId: 'AB0000001',
      registradoPor: 'checklist@colgate.mx',
      createdAtServer: null,
      vigente: false,
    },
  ];

  it('arma una fila por envío con las siete columnas, con la hora de inicio resuelta', () => {
    const conHora: Envio = {
      ...envios[0]!,
      createdAtServer: new Date('2026-11-26T17:55:00-06:00'),
    };
    const filas = filasCsvDeEnvios(
      [
        { shipmentId: 'S-100', seguimientos: 2, validaciones: 4, unidades: ['Ana', 'Beto'] },
        { shipmentId: 'S-103', seguimientos: 1, validaciones: 3, unidades: ['Carla'] },
      ],
      [conHora],
    );

    expect(lineas(enviosPeriodoACsv(filas))).toEqual([
      'Envio ID,Hora de inicio,Numero economico,Registrado por,Cantidad de seguimientos,Total de validaciones,Unidades que hicieron Seguimiento',
      'S-100,2026-11-26 17:55,042,checklist@colgate.mx,2,4,Ana; Beto',
      'S-103,,,,1,3,Carla',
    ]);
  });

  it('los seguimientos sin envío no entran en el descargable', () => {
    const filas = filasCsvDeEnvios(
      [
        { shipmentId: SIN_ENVIO, seguimientos: 7, validaciones: 20, unidades: ['Ana'] },
        { shipmentId: 'S-100', seguimientos: 2, validaciones: 4, unidades: ['Beto'] },
      ],
      envios,
    );

    expect(lineas(enviosPeriodoACsv(filas))).toEqual([
      'Envio ID,Hora de inicio,Numero economico,Registrado por,Cantidad de seguimientos,Total de validaciones,Unidades que hicieron Seguimiento',
      'S-100,,042,checklist@colgate.mx,2,4,Beto',
    ]);
  });

  it('un envío sin documento queda con hora, económico y registrante vacíos', () => {
    const filas = filasCsvDeEnvios(
      [{ shipmentId: 'S-999', seguimientos: 1, validaciones: 0, unidades: [] }],
      envios,
    );

    expect(lineas(enviosPeriodoACsv(filas))).toEqual([
      'Envio ID,Hora de inicio,Numero economico,Registrado por,Cantidad de seguimientos,Total de validaciones,Unidades que hicieron Seguimiento',
      'S-999,,,,1,0,',
    ]);
  });

  it('lista vacía devuelve sólo los encabezados', () => {
    expect(lineas(enviosPeriodoACsv([]))).toEqual([
      'Envio ID,Hora de inicio,Numero economico,Registrado por,Cantidad de seguimientos,Total de validaciones,Unidades que hicieron Seguimiento',
    ]);
  });
});

describe('validacionesEnvioACsv', () => {
  it('escribe los encabezados exactos y una fila por medio de cada seguimiento no descartado, en orden', () => {
    const seguimientos: EnvioSeguimiento[] = [
      seguimiento({
        id: 's1',
        custodioCorreo: 'ana@correo.mx',
        medios: [
          medio({ id: 'm1', tipo: 'FOTO', custodioNombre: 'Ana' }),
          // Audio sin GPS y sin nombre: la unidad cae al correo y la fecha cruza de día.
          medio({
            id: 'm2',
            tipo: 'AUDIO',
            ubicacion: null,
            capturadoEn: new Date('2026-09-01T02:30:00Z'),
          }),
        ],
      }),
      // Un seguimiento descartado no aporta filas aunque tenga medios.
      seguimiento({
        id: 's2',
        ciclo: 'DESCARTADO',
        custodioCorreo: 'descarte@correo.mx',
        medios: [medio({ id: 'm3', custodioNombre: 'Descartado' })],
      }),
      seguimiento({
        id: 's3',
        ciclo: 'ACTIVO',
        custodioCorreo: 'beto@correo.mx',
        medios: [
          medio({
            id: 'm4',
            tipo: 'AUDIO',
            custodioNombre: '',
            capturadoEn: new Date('2026-11-01T20:41:37Z'),
          }),
        ],
      }),
    ];

    expect(lineas(validacionesEnvioACsv(seguimientos))).toEqual([
      'Unidad,Tipo de validación,Coordenadas,Fecha',
      'Ana,Foto,"19.4295154, -99.2059598",2026-09-01 04:00:00',
      'ana@correo.mx,Audio,,2026-08-31 20:30:00',
      'beto@correo.mx,Audio,"19.4295154, -99.2059598",2026-11-01 14:41:37',
    ]);
  });

  it('sin nombre ni correo deja la unidad vacía, nunca el uid', () => {
    const csv = validacionesEnvioACsv([
      seguimiento({
        custodioCorreo: '',
        medios: [medio({ custodioUid: 'uid-secreto' })],
      }),
    ]);

    expect(lineas(csv)[1]).toBe(',Foto,"19.4295154, -99.2059598",2026-09-01 04:00:00');
    expect(csv).not.toContain('uid-secreto');
  });

  it('un medio sin hora de captura deja la fecha vacía en lugar de la época', () => {
    const csv = validacionesEnvioACsv([
      seguimiento({ medios: [medio({ capturadoEn: new Date(0) })] }),
    ]);

    expect(lineas(csv)[1]).toBe('ana@correo.mx,Foto,"19.4295154, -99.2059598",');
  });

  it('lista vacía devuelve sólo los encabezados', () => {
    expect(lineas(validacionesEnvioACsv([]))).toEqual([
      'Unidad,Tipo de validación,Coordenadas,Fecha',
    ]);
  });
});

describe('concentrado de validaciones del periodo', () => {
  const CABECERA = [
    'Envio ID,Número Económico,Línea transportista,Unidad que tomó la validación,Tipo de validación,Fecha y hora de la validación,Coordenadas',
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

  it('usa el dueño del viaje como unidad aunque otro custodio haya capturado', () => {
    const filas = filasConcentradoValidaciones(
      [
        viaje({
          id: 'v1',
          shipmentId: 'S-100',
          custodios: [{ uid: 'dueno', nombre: 'Dueño Viaje' }],
        }),
      ],
      [
        medio({
          id: 'm1',
          viajeId: 'v1',
          custodioUid: 'capturista',
          custodioNombre: 'Capturista',
          ubicacion: { latitud: 19.4, longitud: -99.2, precisionMetros: 10, antiguedadMs: 0 },
        }),
      ],
      envios,
    );

    expect(filas).toHaveLength(1);
    expect(filas[0]?.unidad).toBe('Dueño Viaje');
    expect(concentradoValidacionesACsv(filas)).toContain('Dueño Viaje');
    expect(concentradoValidacionesACsv(filas)).not.toContain('Capturista');
  });

  it('escribe una fila por validación con las siete columnas, sin sin envío ni descartados, e incluye coordenadas (también rol cliente)', () => {
    const filas = filasConcentradoValidaciones(
      [
        viaje({ id: 'v1', shipmentId: 'S-100', custodios: [{ uid: 'a', nombre: 'Ana' }] }),
        viaje({ id: 'v2', shipmentId: SIN_ENVIO }),
        viaje({ id: 'v3', shipmentId: 'S-DES', ciclo: 'DESCARTADO' }),
      ],
      [
        medio({ id: 'm1', viajeId: 'v1', custodioNombre: 'Ana' }),
        medio({
          id: 'm2',
          viajeId: 'v1',
          tipo: 'AUDIO',
          custodioUid: 'a',
          custodioNombre: '',
          ubicacion: null,
          capturadoEn: new Date('2026-09-01T02:30:00Z'),
        }),
        medio({ id: 'm3', viajeId: 'v2' }),
        medio({ id: 'm4', viajeId: 'v3' }),
      ],
      envios,
    );

    expect(lineas(concentradoValidacionesACsv(filas))).toEqual([
      ...CABECERA,
      'S-100,042,Transportes del Norte,Ana,Foto,2026-09-01 04:00:00,"19.4295154, -99.2059598"',
      'S-100,042,Transportes del Norte,Ana,Audio,2026-08-31 20:30:00,',
    ]);
  });

  it('si el dueño no tiene nombre resuelto deja la unidad vacía y nunca expone el uid', () => {
    const filas = filasConcentradoValidaciones(
      [
        viaje({
          id: 'v1',
          shipmentId: 'S-100',
          custodios: [{ uid: 'uid-sin-nombre', nombre: 'uid-sin-nombre' }],
        }),
      ],
      [medio({ viajeId: 'v1', custodioUid: 'otro', custodioNombre: 'Capturista' })],
      envios,
    );
    const csv = concentradoValidacionesACsv(filas);
    expect(lineas(csv)[1]).toBe(
      'S-100,042,Transportes del Norte,,Foto,2026-09-01 04:00:00,"19.4295154, -99.2059598"',
    );
    expect(csv).not.toContain('uid-sin-nombre');
  });

  it('conserva el envío si su documento no existe y nunca expone el uid', () => {
    const filas = filasConcentradoValidaciones(
      [
        viaje({
          id: 'v1',
          shipmentId: 'S-404',
          custodios: [{ uid: 'uid-secreto', nombre: 'Ana' }],
        }),
      ],
      [medio({ viajeId: 'v1', custodioUid: 'uid-secreto', custodioNombre: '' })],
      [],
    );
    const csv = concentradoValidacionesACsv(filas);

    expect(lineas(csv)[1]).toBe('S-404,,,Ana,Foto,2026-09-01 04:00:00,"19.4295154, -99.2059598"');
    expect(csv).not.toContain('uid-secreto');
  });

  it('sin filas devuelve sólo los encabezados', () => {
    expect(lineas(concentradoValidacionesACsv([]))).toEqual(CABECERA);
  });
});
