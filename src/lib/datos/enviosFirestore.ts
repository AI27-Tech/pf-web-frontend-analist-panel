/**
 * Lectura y escritura reales del reporte por Shipment ID, contra Firestore.
 *
 * Las lecturas sólo aplican igualdades en Firestore; el orden y el filtro de descartados
 * se resuelven en memoria en `envios.ts`, igual que en las consultas existentes del
 * panel. Los índices que necesita el Cliente (`reportes` y `medios` por `clienteId` +
 * igualdad) los entrega la issue 02 en `pf-infra-firebase/firestore.indexes.json`.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { firestore, funciones } from '@/lib/firebase/cliente';

import { cargarPerfil, alcanceLectura } from './accesoPanel';
import { finDelDiaMx, inicioDelDiaMx, type RangoFechas } from '@/lib/formato/fechas';
import { aMedio } from './medios';
import { esperarSesion } from './sesion';
import type { Envio, Medio, ReporteVinculado, ResultadoCorreccion, VistaEnvio } from './tipos';
import { TOPE_ENVIO, construirVistaEnvio, evaluarCorreccion } from './envios';
import type { CausaFalloEdicion, ResultadoEdicion } from './envios';

/** Documentos por página en la lectura de medios por lotes. */
const TAMANO_PAGINA = 500;

/** Reportes por lote en la consulta `reporteId in [...]`. */
const TAMANO_LOTE = 30;

function aEnvio(id: string, d: DocumentData): Envio {
  return {
    shipmentId: id,
    clienteId: d.clienteId ?? '',
    numeroEconomico: d.numeroEconomico ?? '',
    lineaTransportista: d.lineaTransportista ?? '',
    bitacoraLegacyId: d.bitacoraLegacyId ?? '',
    registradoPor: d.registradoPor ?? '',
    createdAtServer: d.createdAtServer?.toDate?.() ?? null,
    vigente: d.vigente === true,
  };
}

function aReporteVinculado(id: string, d: DocumentData): ReporteVinculado {
  return {
    id,
    clienteId: d.clienteId ?? '',
    ciclo: d.ciclo ?? 'ACTIVO',
    fechaLocal: d.fechaLocal ?? '',
    placas: d.placas ?? '',
    custodioCorreo: d.custodioCorreo ?? '',
    abiertoEn: d.createdAtServer?.toDate?.() ?? d.createdAtDevice?.toDate?.() ?? new Date(0),
  };
}

/** Cabecera de un envío. `null` si no existe o, para el Cliente, si es de otra empresa:
 *  la pantalla responde igual en ambos casos para no revelar que el envío existe. */
export async function obtenerEnvioFirestore(shipmentId: string): Promise<Envio | null> {
  const clienteId = await alcanceLectura();
  const envioDoc = await getDoc(doc(firestore, 'envios', shipmentId));
  if (!envioDoc.exists()) return null;
  const datosEnvio = envioDoc.data();
  // Defensa en profundidad: las reglas ya niegan el documento ajeno.
  if (clienteId !== null && datosEnvio.clienteId !== clienteId) return null;
  return aEnvio(envioDoc.id, datosEnvio);
}

/**
 * Envíos visibles para el rol, del más reciente al más antiguo. Sin `rango` alimenta el
 * dropdown «Envío» del reporte; con `rango` acota la lectura por `createdAtServer` para la
 * tab Envíos. El orden se resuelve en memoria para no exigir un índice ordenado. La
 * variante con rango del Cliente sí usa el compuesto `clienteId` + `createdAtServer`.
 */
export async function listarEnviosFirestore(
  clienteId: string | null,
  rango?: RangoFechas,
): Promise<Envio[]> {
  const restricciones: QueryConstraint[] = [];
  if (clienteId !== null) restricciones.push(where('clienteId', '==', clienteId));
  if (rango?.desde) {
    restricciones.push(
      where('createdAtServer', '>=', Timestamp.fromDate(inicioDelDiaMx(rango.desde))),
    );
  }
  if (rango?.hasta) {
    restricciones.push(
      where('createdAtServer', '<=', Timestamp.fromDate(finDelDiaMx(rango.hasta))),
    );
  }
  const resultado = await getDocs(query(collection(firestore, 'envios'), ...restricciones));
  return resultado.docs
    .map((documento) => aEnvio(documento.id, documento.data()))
    .sort((a, b) => (b.createdAtServer?.getTime() ?? 0) - (a.createdAtServer?.getTime() ?? 0));
}

/**
 * Vista completa de un envío: cabecera, seguimientos y medios, con el tope de lectura.
 *
 * `null` cuando el envío no existe o, para el Cliente, cuando es de otra empresa: la
 * pantalla responde igual en ambos casos para no revelar que el envío existe.
 */
export async function obtenerVistaEnvioFirestore(shipmentId: string): Promise<VistaEnvio | null> {
  const envio = await obtenerEnvioFirestore(shipmentId);
  if (!envio) return null;
  const clienteId = await alcanceLectura();
  const reportes = await leerReportesDelEnvio(shipmentId, clienteId);

  // Se lee hasta TOPE_ENVIO + 1 para distinguir «justo el tope» de «más que el tope»
  // (mismo criterio que listarMedios): con exactamente TOPE no hay recorte.
  const medios = await leerMediosPorLotes(
    reportes.map((reporte) => reporte.id),
    clienteId,
    TOPE_ENVIO,
  );
  const recortado = medios.length > TOPE_ENVIO;
  const dentroDelTope = recortado ? medios.slice(0, TOPE_ENVIO) : medios;
  return construirVistaEnvio(envio, reportes, dentroDelTope, recortado);
}

/**
 * Lectura COMPLETA de las validaciones de un envío: cabecera, seguimientos y TODOS los
 * medios de los reportes no descartados, sin tope de archivos. La vista acotada del
 * panel (`obtenerVistaEnvioFirestore`) no sirve para totales reales: aquí se paga la
 * lectura completa a propósito.
 *
 * `null` cuando el envío no existe o, para el Cliente, cuando es de otra empresa: misma
 * regla que `obtenerEnvioFirestore`.
 */
export async function obtenerValidacionesEnvioFirestore(
  shipmentId: string,
): Promise<VistaEnvio | null> {
  const envio = await obtenerEnvioFirestore(shipmentId);
  if (!envio) return null;
  const clienteId = await alcanceLectura();
  const reportes = await leerReportesDelEnvio(shipmentId, clienteId);
  const ids = reportes
    .filter((reporte) => reporte.ciclo !== 'DESCARTADO')
    .map((reporte) => reporte.id);
  const medios = await leerMediosPorLotes(ids, clienteId);
  return construirVistaEnvio(envio, reportes, medios, false);
}

/** Reportes vinculados a un envío, con el filtro de empresa del rol. */
async function leerReportesDelEnvio(
  shipmentId: string,
  clienteId: string | null,
): Promise<ReporteVinculado[]> {
  const reportesSnap = await getDocs(
    query(
      collection(firestore, 'reportes'),
      ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
      where('shipmentId', '==', shipmentId),
    ),
  );
  return reportesSnap.docs.map((documento) => aReporteVinculado(documento.id, documento.data()));
}

/**
 * Medios de los reportes indicados, en lotes de `TAMANO_LOTE` ids y páginas de
 * `TAMANO_PAGINA` con cursor. Con `tope` se lee hasta `tope + 1` para que quien llama
 * distinga «justo el tope» de «más que el tope»; sin `tope` se leen todos.
 */
async function leerMediosPorLotes(
  ids: string[],
  clienteId: string | null,
  tope?: number,
): Promise<Medio[]> {
  const medios: Medio[] = [];
  const dentroDeLectura = () => tope === undefined || medios.length <= tope;
  for (let inicio = 0; inicio < ids.length && dentroDeLectura(); inicio += TAMANO_LOTE) {
    const lote = ids.slice(inicio, inicio + TAMANO_LOTE);
    let cursor: QueryDocumentSnapshot | undefined;
    while (dentroDeLectura()) {
      const restricciones: QueryConstraint[] = [
        ...(clienteId !== null ? [where('clienteId', '==', clienteId)] : []),
        where('reporteId', 'in', lote),
        limit(TAMANO_PAGINA),
      ];
      if (cursor) restricciones.push(startAfter(cursor));
      const pagina = await getDocs(query(collection(firestore, 'medios'), ...restricciones));
      for (const documento of pagina.docs) {
        if (!dentroDeLectura()) break;
        medios.push(aMedio(documento.id, documento.data()));
      }
      const ultimo = pagina.docs[pagina.docs.length - 1];
      if (pagina.docs.length < TAMANO_PAGINA || !ultimo) break;
      cursor = ultimo;
    }
  }
  return medios;
}

/**
 * Corre el vínculo de un seguimiento (sólo Analista). Escribe los cinco campos de la
 * auditoría y nada más, dentro de una TRANSACCIÓN: la lectura del reporte y del envío
 * destino y la escritura ocurren juntas, así dos correcciones concurrentes del mismo
 * reporte no se pisan (el check-then-write anterior podía dejar la última escritura como
 * ganadora silenciosa). La AUTORIZACIÓN real es la regla de 01 que permite al Analista
 * actualizar exactamente esos campos; aquí se pre-chequea el destino para dar el mensaje.
 */
export async function corregirVinculacionFirestore(opciones: {
  reporteId: string;
  shipmentId: string | null;
}): Promise<ResultadoCorreccion> {
  const usuario = await esperarSesion();
  if (!usuario) return { ok: false, mensaje: 'No hay una sesión iniciada.' };
  const perfil = await cargarPerfil();
  if (!perfil || perfil.rol !== 'analista') {
    return { ok: false, mensaje: 'Solo un Analista puede corregir el vínculo.' };
  }

  const destino = (opciones.shipmentId ?? '').trim() || null;
  const reporteRef = doc(firestore, 'reportes', opciones.reporteId);

  return runTransaction(firestore, async (transaccion) => {
    const reporteSnap = await transaccion.get(reporteRef);
    if (!reporteSnap.exists()) return { ok: false, mensaje: 'El seguimiento no existe.' };
    const datos = reporteSnap.data();

    const envioSnap =
      destino !== null ? await transaccion.get(doc(firestore, 'envios', destino)) : null;
    const decision = evaluarCorreccion({
      vinculacionActual: (datos.vinculacion ?? null) as string | null,
      shipmentIdActual: (datos.shipmentId ?? null) as string | null,
      destino,
      envioDestino: envioSnap?.exists()
        ? { clienteId: String(envioSnap.data()?.clienteId ?? '') }
        : null,
      clienteReporte: String(datos.clienteId ?? ''),
    });
    if (!decision.ok || !decision.cambio) return decision;

    transaccion.update(reporteRef, {
      shipmentId: destino,
      vinculacion: destino === null ? 'SIN_ENVIO' : 'VINCULADO',
      vinculacionOrigen: 'MANUAL',
      vinculacionActualizadaPor: usuario.uid,
      vinculacionActualizadaEn: serverTimestamp(),
    });
    return decision;
  });
}

/** Código de error del callable `editarEnvio` → causa de dominio. Lo demás es `desconocida`. */
const CAUSA_EDICION_POR_CODIGO: Record<string, CausaFalloEdicion> = {
  'functions/not-found': 'no-existe',
  'functions/failed-precondition': 'economico-en-uso',
  'functions/invalid-argument': 'datos-invalidos',
  'functions/permission-denied': 'sin-permiso',
  'functions/unauthenticated': 'sin-permiso',
  'functions/unavailable': 'sin-conexion',
  'functions/deadline-exceeded': 'sin-conexion',
  'functions/internal': 'sin-conexion',
};

/**
 * Edita los tres campos corregibles de un envío con el callable `editarEnvio`. Solo
 * confirma `ok: true` cuando la función responde con el Shipment ID editado; una
 * respuesta vacía o de otro envío no es una confirmación.
 */
export async function editarEnvioFirestore(datos: {
  shipmentId: string;
  lineaTransportista: string;
  numeroEconomico: string;
  bitacoraLegacyId: string;
}): Promise<ResultadoEdicion> {
  try {
    const editar = httpsCallable<typeof datos, { shipmentId?: unknown }>(funciones, 'editarEnvio');
    const { data } = await editar(datos);
    if (data?.shipmentId !== datos.shipmentId) return { ok: false, causa: 'desconocida' };
    return { ok: true };
  } catch (error) {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    return { ok: false, causa: CAUSA_EDICION_POR_CODIGO[codigo] ?? 'desconocida' };
  }
}
