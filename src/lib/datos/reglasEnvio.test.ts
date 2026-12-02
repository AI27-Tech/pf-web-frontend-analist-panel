import { describe, expect, it } from 'vitest';
import {
  limpiarNumerosEconomicos,
  normalizarBitacora,
  normalizarDatosEnvio,
  normalizarEconomico,
  normalizarShipmentId,
  validarEnvio,
  type DatosEnvio,
} from './reglasEnvio';

const VALIDO: DatosEnvio = {
  shipmentId: '7001886000',
  lineaTransportista: 'Transportes del Norte S.A. de C.V.',
  numeroEconomico: '042',
  numeroEconomico2: '',
  bitacoraLegacyId: 'AB8398334',
};

describe('normalizarEconomico', () => {
  it('conserva el cero inicial: es texto, no número', () => {
    expect(normalizarEconomico('042')).toBe('042');
    expect(typeof normalizarEconomico('042')).toBe('string');
  });

  it('pone mayúsculas y quita todo lo que no sea letra o dígito (criterio de normalizarPlaca)', () => {
    expect(normalizarEconomico(' ab-12 3 ')).toBe('AB123');
    expect(normalizarEconomico('a.b/c_1')).toBe('ABC1');
  });

  it('conserva letras con acento y la eñe, como `isLetterOrDigit` en Echo', () => {
    expect(normalizarEconomico('ñu-7')).toBe('ÑU7');
  });

  it('un texto sin letras ni dígitos queda vacío', () => {
    expect(normalizarEconomico(' - . ')).toBe('');
  });
});

describe('normalizarShipmentId', () => {
  it('deja solo dígitos y corta en 10', () => {
    expect(normalizarShipmentId('70-018 86000999')).toBe('7001886000');
    expect(normalizarShipmentId('abc')).toBe('');
  });

  it('conserva ceros iniciales', () => {
    expect(normalizarShipmentId('0012345678')).toBe('0012345678');
  });
});

describe('normalizarBitacora', () => {
  it('conserva el texto libre (mayúsculas, minúsculas y símbolos) y corta en 120', () => {
    expect(normalizarBitacora('ab-8398334xx')).toBe('ab-8398334xx');
    expect(normalizarBitacora('Ref. Libre / 123')).toBe('Ref. Libre / 123');
    expect(normalizarBitacora('x'.repeat(130))).toHaveLength(120);
  });
});

describe('validarEnvio', () => {
  it('acepta un envío completo', () => {
    expect(validarEnvio(VALIDO)).toEqual({});
  });

  it('pide los cuatro campos cuando están vacíos', () => {
    const errores = validarEnvio({
      shipmentId: '',
      lineaTransportista: '',
      numeroEconomico: '',
      numeroEconomico2: '',
      bitacoraLegacyId: '',
    });
    expect(Object.keys(errores).sort()).toEqual([
      'bitacoraLegacyId',
      'lineaTransportista',
      'numeroEconomico',
      'shipmentId',
    ]);
  });

  it('el Shipment ID exige 9 o 10 dígitos', () => {
    // 9 dígitos: válido.
    expect(validarEnvio({ ...VALIDO, shipmentId: '700188600' }).shipmentId).toBeUndefined();
    // 10 dígitos: válido.
    expect(validarEnvio({ ...VALIDO, shipmentId: '7001886000' }).shipmentId).toBeUndefined();
    // 8 dígitos, 11 dígitos y con letras: inválidos.
    expect(validarEnvio({ ...VALIDO, shipmentId: '70018860' }).shipmentId).toMatch(
      /9 o 10 dígitos/,
    );
    expect(validarEnvio({ ...VALIDO, shipmentId: '70018860001' }).shipmentId).toBeDefined();
    expect(validarEnvio({ ...VALIDO, shipmentId: '70018860AB' }).shipmentId).toBeDefined();
  });

  it('la bitácora es texto libre obligatorio, con tope de 120', () => {
    // Cualquier texto no vacío cuenta, sin formato impuesto.
    for (const libre of ['AB8398334', 'XY8398334', 'ab8398334', 'Ref. Libre / 123']) {
      expect(validarEnvio({ ...VALIDO, bitacoraLegacyId: libre }).bitacoraLegacyId).toBeUndefined();
    }
    // Vacía o solo espacios: obligatoria.
    expect(validarEnvio({ ...VALIDO, bitacoraLegacyId: '' }).bitacoraLegacyId).toBeDefined();
    expect(validarEnvio({ ...VALIDO, bitacoraLegacyId: '   ' }).bitacoraLegacyId).toBeDefined();
    // Más de 120 caracteres: fuera del tope.
    expect(validarEnvio({ ...VALIDO, bitacoraLegacyId: 'x'.repeat(121) }).bitacoraLegacyId).toMatch(
      /120 caracteres/,
    );
  });

  it('una línea transportista de solo espacios no cuenta', () => {
    expect(validarEnvio({ ...VALIDO, lineaTransportista: '   ' }).lineaTransportista).toBeDefined();
  });

  it('un número económico sin letras ni dígitos no cuenta', () => {
    expect(validarEnvio({ ...VALIDO, numeroEconomico: '--' }).numeroEconomico).toBeDefined();
  });

  it('el segundo número económico es opcional: vacío o capturado, nunca es error', () => {
    expect(validarEnvio(VALIDO)).toEqual({});
    expect(validarEnvio({ ...VALIDO, numeroEconomico2: '037' })).toEqual({});
    // Puede repetir el primero: no hay regla de negocio sobre el segundo.
    expect(validarEnvio({ ...VALIDO, numeroEconomico2: '042' })).toEqual({});
  });
});

describe('normalizarDatosEnvio', () => {
  it('manda el económico normalizado como texto y recorta la línea', () => {
    const resultado = normalizarDatosEnvio({
      ...VALIDO,
      lineaTransportista: '  Transportes   del Norte ',
      numeroEconomico: ' 042 ',
    });
    expect(resultado.numeroEconomico).toBe('042');
    expect(resultado.lineaTransportista).toBe('Transportes del Norte');
  });

  it('la bitácora conserva mayúsculas/minúsculas y recorta y colapsa espacios', () => {
    const resultado = normalizarDatosEnvio({ ...VALIDO, bitacoraLegacyId: '  Ref   Libre / 123 ' });
    expect(resultado.bitacoraLegacyId).toBe('Ref Libre / 123');
  });

  it('el segundo número económico se normaliza como el primero; vacío queda vacío', () => {
    expect(normalizarDatosEnvio({ ...VALIDO, numeroEconomico2: ' ab-37 ' }).numeroEconomico2).toBe(
      'AB37',
    );
    expect(normalizarDatosEnvio(VALIDO).numeroEconomico2).toBe('');
  });
});

describe('limpiarNumerosEconomicos', () => {
  it('normaliza, quita repetidos y ordena en orden natural', () => {
    expect(limpiarNumerosEconomicos(['042', '001', ' 42 ', '10', '2', '001'])).toEqual([
      '001',
      '2',
      '10',
      '042',
      '42',
    ]);
  });

  it('ignora lo que no sea texto y devuelve vacío si no es un arreglo', () => {
    expect(limpiarNumerosEconomicos(['001', 7, null, '', '--'])).toEqual(['001']);
    expect(limpiarNumerosEconomicos(undefined)).toEqual([]);
    expect(limpiarNumerosEconomicos({ numerosEconomicos: ['001'] })).toEqual([]);
  });
});
