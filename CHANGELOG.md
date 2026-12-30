# CHANGELOG

Registro de cambios del proyecto Panel del analista. Las entradas más recientes van primero.

## 2026:12:28 20:30

**Resumen:** Decisión del Lead sobre la revisión del PR #120. Cuando un alta termina bien con una línea transportista que no estaba en la lista, se invalida la consulta de líneas para que la línea aparezca de inmediato en la misma sesión. Sin esto, el `staleTime` de 15 minutos la ocultaba hasta ese plazo.

**Cambios:**

- `features/envios/FormularioEnvio.tsx`: tras un alta exitosa con una línea que no estaba en la lista, invalida `['envios', 'lineas-transportistas']`. Cuesta una lectura por alta con línea nueva. Los números económicos no lo necesitan: la lista sale de reportes, no del alta.
- `features/envios/FormularioEnvio.test.tsx`: tres casos. Con línea nueva se vuelve a pedir la lista; con una línea que ya estaba no se vuelve a pedir; si el alta falla no se vuelve a pedir. La prueba de línea nueva falla sin el cambio.
- **Verificación:** typecheck, lint, formato y 358 pruebas en verde.

**Archivos modificados:**

- `src/features/envios/FormularioEnvio.tsx`
- `src/features/envios/FormularioEnvio.test.tsx`
- `CHANGELOG.md`

## 2026:12:28 18:05

**Resumen:** H10 de la auditoría de lecturas de Echo. Las listas de números económicos y de líneas transportistas del formulario de envíos se consideran vigentes 15 minutos en vez de 5, así que se piden a la función tres veces menos. Va junto con el PR de `pf-infra-firebase` que baja el costo de cada llamada (AI27-Tech/pf-infra-firebase#43).

**Cambios:**

- `features/envios/FormularioEnvio.tsx`: `staleTime` de las dos consultas de 5 a 15 minutos. Una línea registrada por otra sesión puede tardar hasta 15 minutos en aparecer en la lista de una sesión que ya la tenía cargada. Un económico nuevo aparece hasta 15 minutos después de su primer reporte, porque la lista sale de reportes y no del alta. El campo sigue admitiendo texto libre.
- **Verificación:** typecheck, lint, formato y 355 pruebas en verde. Verificado a mano contra los emuladores de Firebase.

**Archivos modificados:**

- `src/features/envios/FormularioEnvio.tsx`
- `CHANGELOG.md`

## 2026:12:14 12:33

**Resumen:** «Reporte de envíos» pasa a ser un concentrado de validaciones: una fila por foto o audio de los envíos del periodo, con las siete columnas pedidas. Sustituye al CSV de envíos agrupados.

**Cambios:**

- `features/reporte/reportesCsv.ts`: `celdasDeValidacion` comparte tipo, unidad, fecha y coordenadas entre el reporte por Envío ID y el concentrado; `filasConcentradoValidaciones` cruza viajes, medios y envíos; `concentradoValidacionesACsv` escribe las siete columnas. La columna «Unidad que tomó la validación» muestra al dueño del viaje, no al capturista. Los seguimientos sin envío y los descartados quedan fuera.
- El concentrado lee todas las páginas de medios del periodo y, si el detalle del tablero llega a su tope, también las de seguimientos. Si falla una página, permite reintentar sin descargar un CSV parcial. La galería conserva su límite de 2,000 medios.
- El concentrado espera a que carguen seguimientos y envíos. «Actividad por día» espera solo los seguimientos. Si una lectura falla, se puede reintentar desde el modal sin descargar cifras incompletas.
- Cambios compartidos de celda no alteran el CSV por Envío ID: conserva sus cuatro columnas y su orden.

## 2026:12:09 17:59

**Resumen:** El reporte gana un mapa de calor de las coordenadas de captura sobre el contorno de México, al final de la banda de gráficas. Es una demo de viabilidad: muestra dónde se captó evidencia y cuántas capturas cayeron en cada zona, no el recorrido de la unidad.

**Cambios:**

- `lib/datos/metricas.ts`: tipos `CeldaGeo` y `MapaGeo`, `construirMapaGeo()` (retícula fija de 0.01°) y el campo `graficas.mapaGeo`.
- `lib/datos/metricasFirestore.ts`: `MedioLite` lleva `gps` (contrato `lat`/`lng` de Echo) y el mapa usa una lectura de `medios` del periodo completo, porque `metricas_diarias` no guarda coordenadas. Las gráficas por hora y de GB siguen usando sólo los días leídos directo.
- `lib/datos/metricasMock.ts`: puntos sintéticos deterministas alrededor de CDMX para que la demo se vea en modo mock.
- `features/reporte/graficas/Graficas.tsx`: `GraficaMapaCalorGeo` en SVG propio sobre proyección equirectangular, con el país como fondo; recharts deformaba el contorno al estirar los ejes.
- `features/reporte/graficas/contornoMexico.ts`: contorno de México en 265 puntos, de Natural Earth 1:50m (dominio público), simplificado con Douglas-Peucker.
- `ReporteSection.tsx` pide `conMedios: true` y pasa `mapaGeo` a `GraficasReporteSection`.
- Pruebas de `construirMapaGeo` (agrupa, separa, ignora coordenadas no finitas) y ajuste de dos pruebas de `metricasFirestore` al nuevo número de lecturas.
- **Verificación:** 343 pruebas en 41 archivos, typecheck, ESLint y Prettier en verde.

**Archivos modificados:**

- `src/lib/datos/metricas.ts`
- `src/lib/datos/metricas.test.ts`
- `src/lib/datos/metricasFirestore.ts`
- `src/lib/datos/metricasFirestore.test.ts`
- `src/lib/datos/metricasMock.ts`
- `src/features/reporte/graficas/Graficas.tsx`
- `src/features/reporte/graficas/contornoMexico.ts`
- `src/features/reporte/graficas/tema.ts`
- `src/features/reporte/GraficasReporteSection.tsx`
- `src/features/reporte/ReporteSection.tsx`
- `CHANGELOG.md`

## 2026:12:07 18:18

**Resumen:** El botón «Exportar CSV» abre ahora el menú de reportes y el viejo botón «Reportes» desaparece. El menú queda ordenado así: envíos en general, envío por Shipment ID, unidades en general (la antigua descarga directa), unidad individual y actividad por día. El nuevo reporte por Shipment ID descarga una fila por validación (foto o audio), sin seguimientos descartados, con unidad, coordenadas y fecha de captura.

**Cambios:**

- `ReporteHeader.tsx`: se retira el botón «Reportes»; «Exportar CSV» abre el menú de exportación.
- `ReporteSection.tsx`: el callback del encabezado abre el modal y la antigua descarga directa pasa al reporte «Unidades en general».
- `ReportesModal.tsx`: cinco reportes en el orden acordado; nuevo formulario por Shipment ID con estados de carga, envío inexistente y error.
- `GraficasEnvio.tsx`: la gráfica de Envíos del periodo omite «Sin envío»; los CSV conservan su comportamiento.
- `reportesCsv.ts`: `validacionesEnvioACsv` genera `Unidad`, `Tipo de validación`, `Coordenadas` y `Fecha`; unidad con nombre/correo (nunca UID), GPS en una celda y captura en hora de México.
- `enviosFirestore.ts` / `envios.ts`: `obtenerValidacionesEnvio` lee todos los medios del envío sin el tope de 5,000 de la vista, en lotes y páginas, con aislamiento por empresa; enriquece nombres para el Analista.
- Pruebas nuevas de CSV, lectura completa, orden del modal, botón único y descargas.
- **Verificación:** 340 pruebas en 40 archivos, typecheck, ESLint y `npm run build` en verde.

**Archivos modificados:**

- `src/features/reporte/ReporteHeader.tsx`
- `src/features/reporte/ReporteSection.tsx`
- `src/features/reporte/ReportesModal.tsx`
- `src/features/reporte/graficas/GraficasEnvio.tsx`
- `src/features/reporte/graficas/GraficasEnvio.test.tsx`
- `src/features/reporte/reportesCsv.ts`
- `src/lib/datos/enviosFirestore.ts`
- `src/lib/datos/envios.ts`
- `src/features/reporte/ReporteHeader.test.tsx`
- `src/features/reporte/ReportesModal.test.tsx`
- `src/features/reporte/reportesCsv.test.ts`
- `src/lib/datos/enviosFirestore.test.ts`
- `CHANGELOG.md`

## 2026:12:07 15:38

**Resumen:** Se corrigió el orden de la paginación de Seguimientos. Los índices compuestos terminan en `__name__ DESC`, pero la consulta pedía el desempate por id ascendente; Firestore rechazaba la consulta por falta de índice.

**Cambios:**

- `viajesFirestore.ts`: el orden de la página usa `documentId()` descendente para coincidir con los índices desplegados.
- `viajesQuery.ts`: el desempate por id del mock y del camino en memoria también pasa a descendente, para que el orden no cambie según la fuente.
- `viajesQuery.test.ts`: se ajustó el desempate esperado.
- **Verificación:** la página y el conteo con filtros de placa y unidad se ejecutaron contra Firestore de producción sin error.

**Archivos modificados:**

- `src/lib/datos/viajesFirestore.ts`
- `src/lib/datos/viajesQuery.ts`
- `src/lib/datos/viajesQuery.test.ts`
- `CHANGELOG.md`

## 2026:12:07 15:19

**Resumen:** Seguimientos deja de descargar la ventana completa para paginar en memoria. Ahora consulta una página con filtros exactos y un total en el servidor; los selectores conservan las opciones de todo el periodo mediante `metricas_diarias`.

**Cambios:**

- `viajesFirestore.ts`: nuevas `contarViajesFirestore`, `listarViajesPaginaFirestore` y `listarOpcionesFiltrosViajes`. La página usa filtros exactos por `placas`/`custodioUid`, orden por `fechaLocal`, `createdAtServer` e id, y cursores para avanzar sin releer. Los saltos sin cursor reconstruyen las páginas intermedias porque el SDK web no expone `offset`.
- `viajes.ts`: wrappers con la misma forma para los tres caminos (Firestore y mock).
- `viajes.index.tsx`: tres consultas independientes para opciones, total y página. Los cursores se reinician al cambiar periodo, filtros o tamaño de página.
- `ViajesFilters.tsx`: el filtro de unidad usa `custodioUid` internamente y muestra el nombre; el de número económico conserva el valor exacto. Los selectores se alimentan con las opciones globales del periodo.
- `viajesFirestore.test.ts`: pruebas de conteo con filtros, cursor entre páginas y opciones desde agregados.
- **Verificación:** 328 pruebas en 37 archivos y typecheck en verde. Los índices de `reportes` para estas consultas se abrieron en `pf-infra-firebase` PR #35; su despliegue queda pendiente.

**Archivos modificados:**

- `src/lib/datos/viajesFirestore.ts`
- `src/lib/datos/viajes.ts`
- `src/lib/datos/viajesFirestore.test.ts`
- `src/features/viajes/ViajesFilters.tsx`
- `src/routes/_privado/viajes.index.tsx`
- `CHANGELOG.md`

## 2026:12:07 14:17

**Resumen:** Se redujeron las lecturas de Firestore del panel sin cambiar los datos que muestran las pantallas: Sistema y Reporte separan el detalle por viaje, la galería arranca con una página, las placas y los envíos se cargan bajo demanda, y la tab Envíos consulta sólo su periodo.

**Cambios:**

- `metricas.ts` / `metricasFirestore.ts`: nueva opción `conDetalleViajes` y función `obtenerDetalleViajes`. Sistema usa `conDetalleViajes: false`: con `metricas_diarias` completo evita leer los reportes del periodo y sólo consulta directo los días faltantes o el día actual. Se agregó `porEnvio` al paquete de métricas para que la gráfica de envíos no dependa del registro por viaje.
- `ReporteSection.tsx`: el resumen se carga sin `porViaje`; el detalle se pide al filtrar, exportar, abrir reportes o acercarse a Actividad/Registro. La gráfica de envíos usa el agregado `porEnvio`. Los envíos del selector se cargan al interactuar con los filtros.
- `GraficasReporteSection.tsx` / `GraficasEnvio.tsx`: consumen `EstadisticaEnvio[]` en vez de derivar la gráfica desde todos los viajes.
- `GaleriaSection.tsx`: primera carga con `limite` de una página; los filtros de cliente, la paginación y el visor activan la lectura acotada completa. Las placas se cargan al primer foco o toque en los filtros.
- `envios.ts` / `enviosFirestore.ts`: `listarEnvios(rango)` acota por `createdAtServer` en la tab Envíos. Se agregaron `inicioDelDiaMx` y `finDelDiaMx` para respetar el día local de México.
- `envios.index.tsx`: la consulta y su clave de caché incluyen el periodo.
- `metricasMock.ts`: se agregó `porEnvio` al mock para conservar la gráfica en modo desarrollo.
- **Verificación:** 325 pruebas en 37 archivos, typecheck, eslint (0 errores), prettier y build de producción limpios.

**Archivos modificados:**

- `src/features/galeria/GaleriaSection.tsx`
- `src/features/galeria/GaleriaSection.test.tsx`
- `src/features/reporte/GraficasReporteSection.tsx`
- `src/features/reporte/ReporteSection.tsx`
- `src/features/reporte/graficas/GraficasEnvio.tsx`
- `src/features/sistema/SistemaSection.tsx`
- `src/lib/datos/envios.ts`
- `src/lib/datos/enviosFirestore.ts`
- `src/lib/datos/enviosFirestore.test.ts`
- `src/lib/datos/metricas.ts`
- `src/lib/datos/metricasFirestore.ts`
- `src/lib/datos/metricasFirestore.test.ts`
- `src/lib/datos/metricasMock.ts`
- `src/lib/formato/fechas.ts`
- `src/lib/formato/fechas.test.ts`
- `src/routes/_privado/envios.index.tsx`
- `CHANGELOG.md`

## 2026:12:02 — Registro de envío: segundo número económico opcional

**Resumen:** el formulario de Checklist admite un segundo número económico, opcional y solo como dato del registro (Producto, 2026-12-02). El primero sigue siendo el que importa: el relevo, la vinculación y la edición no cambian. Espejo del backend (`pf-infra-firebase`, `numeroEconomico2` en `validarAlta`/`registrarEnvio`).

**Cambios:**

- `reglasEnvio.ts`: `DatosEnvio` gana `numeroEconomico2` (string; vacío = no capturado) y `normalizarDatosEnvio` lo normaliza con el mismo criterio que el primero. `validarEnvio` no lo exige: es opcional y puede repetir el primero.
- `FormularioEnvio.tsx`: segundo campo «Número económico 2 (opcional)» con el mismo combobox y la misma lista de la empresa; se envía junto con el alta.
- `EditarEnvioModal.tsx`: la validación local declara el segundo como ausente; la edición no lo toca.
- **Verificación:** 316 pruebas en 36 archivos, 0 fallos; typecheck, eslint (0 errores), prettier y build de producción limpios.

## 2026:12:02 — Auditoría del panel (lote 2: hallazgos 14–19)

**Resumen:** seis hallazgos más de la auditoría, en commits separados sobre la misma rama del lote 1. Detalles que evitan mensajes confusos, lecturas de más y un deploy sin probar.

**Cambios:**

- **Validación de destino (14):** `CorregirVinculoModal` avisa el fallo de red al validar un Shipment ID (antes quedaba el guardado deshabilitado sin mensaje) y descarta respuestas tardías con un contador de validación. Con prueba.
- **Formateadores de hora (15):** `horaDelDia`, `horaLocal`/`horaLocalConSegundos`, `formatoHoraInicio` y `fechaHoraDeViaje` construyen su `Intl.DateTimeFormat` una sola vez (módulo), no por cada elemento de un bucle de hasta miles.
- **Búsqueda de la galería (16):** reutiliza `normalizar` (sin acentos ni mayúsculas) vía el helper puro `coincideBusqueda`, igual que Seguimientos: «perez» encuentra «Pérez». Con pruebas.
- **Lectura de la galería por número económico (17):** acota la lectura de la unidad completa al tope de unidad (5000 documentos) y marca recorte; antes leía la historia completa de la unidad sin tope. Con prueba.
- **Recorte de la vista de envío (18):** distingue «justo el tope» de «más que el tope» (lee TOPE+1); un envío con exactamente 5000 archivos ya no avisa un recorte inexistente. Con pruebas.
- **Deploy (19):** `deploy.yml` corre `pnpm test` antes del build, así un push directo a `pf-wfap-m` no publica código sin probar.
- **Verificación:** suite completa, typecheck, prettier, eslint y build de producción limpios.

## 2026:12:02 — Registro de envío: Shipment ID de 9 o 10 dígitos y bitácora de texto libre

**Resumen:** el formulario de Registrar envío (Checklist) y la edición de envío aceptan Shipment IDs de 9 o 10 dígitos (antes exactamente 10) y el ID de bitácora pasa a texto libre de hasta 120 caracteres, sin el prefijo `AB` ni el formato de 7 dígitos. La bitácora conserva mayúsculas y minúsculas tal como se escribe; al enviar se recortan los espacios al borde y se colapsan los repetidos, igual que la línea transportista. Sigue siendo obligatoria. El servidor (`pf-infra-firebase`) repite estas mismas reglas.

**Cambios:**

- `lib/datos/reglasEnvio.ts` (+ pruebas): patrón de Shipment ID `9,10`; bitácora libre con tope de 120; `normalizarBitacora` conserva el texto; `normalizarDatosEnvio` recorta y colapsa espacios de la bitácora.
- `features/envios/FormularioEnvio.tsx` y `EditarEnvioModal.tsx` (+ pruebas): campo de bitácora sin `autoCapitalize`, contador `N/120 caracteres` y placeholder de texto libre.
- **Verificación:** 297 pruebas, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:12:01 — Remediación de la auditoría del panel (lote 1)

**Resumen:** doce hallazgos de la auditoría de código (bugs, riesgo, escala y limpieza), corregidos en commits separados. Lo que más cambia para el analista: las cifras del reporte ya no pierden días en silencio, paginar Seguimientos no vuelve a descargar el mes completo, y la galería y el expediente piden muchas menos URLs a Storage.

**Cambios:**

- **Datos correctos:** el dashboard y la tab Envíos llenan los días cerrados que aún no tienen agregado diario (la consolidación corre a las 06:15 MX; entre medianoche y esa hora ayer no la tiene) desde la lectura directa, en vez de dejarlos desaparecer de rankings y gráficas. El aviso de cobertura ya no afirma que los rankings son exactos cuando la lectura se recorta. `diasDelRango` se muda a `lib/formato/fechas`.
- **Cruce por uid:** `FilaViaje.custodios` trae uid y nombre; los filtros del tablero y el CSV de actividad por unidad cruzan por uid, así dos custodios homónimos no mezclan sus viajes ni sus días.
- **Escala de lectura:** Seguimientos cachea la ventana de fechas y filtra/pagina en memoria con `queryViajes` (cambiar de página no repite la lectura); los selectores salen de la misma ventana. El selector de la galería acota su lectura a 2000 documentos con el rango abierto.
- **Medios:** `urlOriginal`/`urlMiniatura` cachean la URL por ruta de Storage; `useResolvedMedia` resuelve solo la miniatura (el original lo pide el visor bajo demanda). La vista de envío dibuja hasta 12 miniaturas por seguimiento.
- **UI:** la búsqueda de la galería reinicia la página; al editar un envío o corregir un vínculo se invalidan las consultas dependientes para no mostrar cifras viejas.
- **Escritura segura:** la corrección del vínculo ocurre en una transacción (lee reporte y envío destino, escribe los cinco campos de auditoría) con prueba nueva del camino de escritura.
- **Limpieza:** −878 líneas de código muerto (visor local, medios de muestra, catálogo de etiquetas) y de gráficas duplicadas entre `sistema` y `reporte`.
- **Verificación:** 304 pruebas en 35 archivos, 0 fallos; typecheck, prettier, eslint y build de producción limpios.

## 2026:12:01 — El panel avisa cuando un seguimiento se cerró sin subir su evidencia o fue descartado

**Resumen:** un seguimiento puede cerrarse sin que la subida de evidencia haya terminado (contrato de la app: el cierre no espera la subida), y un descarte legítimo (p. ej. «Número económico equivocado») deja el expediente vacío. El panel ahora lo muestra: la tarjeta de la lista lleva el badge «Subida incompleta» o «Descartado», y el expediente un aviso con el conteo real («2 de 5 archivos están en el servidor») o el motivo del descarte. Sin estos avisos, el expediente vacío parecía un error de lectura o un cerrado sin evidencia.

**Cambios:**

- `features/viajes/ViajeCard.tsx` (+ pruebas nuevas): badges «Subida incompleta» y «Descartado».
- `features/expediente/ExpedienteDetalle.tsx` (+ pruebas): avisos de alerta para cerrado con subida incompleta y para descartado (con su motivo).
- **Verificación:** 296 pruebas en 35 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:12:01 — Corrección del vínculo con toggle y select de envíos

**Resumen:** el modal de corrección del vínculo cambia su control: «Mover a un envío» / «Sin envío» es ahora un toggle segmentado (el mismo lenguaje del selector de periodo) y el Shipment ID del destino se elige con el combobox doble de opciones (escribe o elige de la lista de envíos del rol). Elegir de la lista valida el destino al instante; un texto escrito a mano se valida al salir del campo. La regla de escritura auditada no cambia.

**Cambios:**

- `features/reporte/CorregirVinculoModal.tsx` (+ pruebas RTL nuevas): toggle segmentado y `OpcionesCombobox` con los Shipment IDs de `listarEnvios`; fuera el Input con botón «Buscar».
- `features/envios/OpcionesCombobox.tsx`: prop `onElegir` para distinguir elegir de la lista de escribir.
- **Verificación:** 287 pruebas en 33 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:12:01 — El expediente permite agregar el seguimiento a un envío

**Resumen:** la pantalla de cada Seguimiento gana el botón «Agregar a envío», solo para el Analista: abre la corrección del vínculo (elegir un Shipment ID o «Sin envío») desde el expediente, para movimientos manuales o errores. Reusa el modal y la regla de escritura auditada ya existentes; el pre-chequeo de empresa se salta en esta pantalla porque el expediente no conoce el `clienteId`, y lo valida el servidor al guardar con los datos reales del reporte.

**Cambios:**

- `features/reporte/CorregirVinculoModal.tsx`: acepta un seguimiento mínimo (`clienteId` opcional) para poderse abrir desde el expediente.
- `features/expediente/ExpedienteHeader.tsx` (+ tests) y `ExpedienteDetalle.tsx`: botón «Agregar a envío» con callback opcional.
- `routes/_privado/viajes.$id.tsx`: monta el modal solo para el Analista.
- **Verificación:** 284 pruebas en 32 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:12:01 — El CSV de envíos incluye las unidades que los siguieron y omite los sin envío

**Resumen:** el reporte «Envíos del periodo» suma una columna final «Unidades que hicieron Seguimiento»: los custodios distintos que participaron en los seguimientos de cada envío durante el periodo, sin repetir y en orden de aparición, separados por `; `. Los seguimientos sin envío ya no entran en el descargable (no son un envío; la gráfica del tablero sí los sigue mostrando).

**Cambios:**

- `lib/datos/tipos.ts` y `features/reporte/agregadosEnvios.ts`: `EstadisticaEnvio` gana `unidades: string[]` y la derivación las junta sin repetir. Con prueba nueva.
- `features/reporte/reportesCsv.ts` (+ tests): encabezado y columna nuevos; la fila «Sin envío» se excluye del CSV; `ReportesModal.tsx` actualiza la descripción del reporte.
- `lib/datos/metricasFirestore.ts` y `metricasMock.ts`: la lectura ligera de la tab Envíos llena `unidades: []` (no las muestra; el CSV las obtiene de la ruta del dashboard).
- **Verificación:** 282 pruebas en 32 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:11:30 — La página de un envío: header del expediente y edición

**Resumen:** la página de un envío (tab «Envíos», clic en una tarjeta) ahora comparte el lenguaje del expediente de un seguimiento: breadcrumb hacia la lista, el Shipment ID como título y el botón «Exportar reporte PDF» (impresión del navegador). Además, solo el Analista ve «Editar envío», que abre el modal de edición de los tres campos corregibles (línea transportista, número económico e ID de bitácora); el Shipment ID es la llave y no se edita. El contenido sigue siendo `VistaEnvio`, la misma vista del reporte por `?envio=`.

**Cambios:**

- `features/envios/EnvioDetalle.tsx` (nuevo): cabecera con breadcrumb, título, exportar PDF y el botón de editar solo para Analista; monta `VistaEnvio`. Con pruebas RTL.
- `features/envios/EditarEnvioModal.tsx` (nuevo): modal con los tres campos, validación local con las mismas reglas del formulario y mensajes por causa del callable (`editarEnvio` de `pf-infra-firebase`, PR #27). Con pruebas.
- `lib/datos/envios.ts`, `enviosFirestore.ts`, `enviosMock.ts`: `editarEnvio` con sus causas de dominio y el mapeo de códigos del callable.
- `routes/_privado/envios.$id.tsx`: la ruta monta `EnvioDetalle`.
- **Verificación:** 280 pruebas en 32 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:11:30 — Ajustes de la tab «Envíos» y sugerencias al formulario

**Resumen:** la tab «Envíos» madura con los ajustes de la revisión de Producto y el formulario del Checklist sugiere opciones para bajar errores de captura.

**Cambios:**

- **Barra de filtros como Seguimientos:** `FilterBar` con Periodo (default Hoy), Shipment ID y Línea transportista, ambos buscables con opciones del periodo; criterios exactos combinados con AND; opciones unificadas con `Set` y `trim`. Fuera el buscador de texto.
- **Lectura ligera de conteos:** los conteos por envío salen de `metricas_diarias.porEnvio` para los días cerrados y solo el día actual se lee directo de los reportes (`obtenerEstadisticasDeEnvios`). La tab ya no paga la lectura grande del dashboard; el aviso de recorte queda solo para el caso extremo de que hoy rebase el tope. Corrección colateral: el ranking por custodio contaba el día actual como 0 (llamaba `conteoDeMedios` sobre un reporte ya mapeado).
- **Sugerencias en el formulario:** el campo «Línea transportista» del Checklist es un combobox con las líneas que la empresa ya usó (callable `listarLineasTransportistas` de `pf-infra-firebase`); una nueva se escribe igual que antes. El combobox de número económico se generalizó en `OpcionesCombobox` y quedó como wrapper.
- **Verificación:** 271 pruebas en 30 archivos, 0 fallos; typecheck, prettier y eslint limpios.

## 2026:11:30 — Tab «Envíos» con la lista de envíos

**Resumen:** nueva tab «Envíos» para Analista y Cliente, espejo de la tab Seguimientos: filtros de periodo de registro y buscador, una tarjeta por envío (número económico, Shipment ID, hora de registro, registrado por, seguimientos y validaciones del periodo) y paginación. El clic abre el detalle del envío (`VistaEnvio`, la misma vista del reporte por `?envio=`, con su consulta y caché compartidas). La tab del Checklist pasa a llamarse «Registrar envío» y se mueve a `/registrar-envio`.

**Cambios:**

- `features/envios/filasEnvios.ts`: derivación pura de los renglones de la lista (cruce de documentos de `envios` con los conteos del periodo, rango sobre la hora de registro en fecha local, búsqueda normalizada). Con tests.
- `features/envios/EnviosFilters.tsx`, `EnviosCard.tsx`, `EnviosList.tsx`: filtros, tarjeta y lista con paginación; renglón probado con RTL.
- `routes/_privado/envios.index.tsx` y `envios.$id.tsx`: la lista y el detalle; `registrar-envio.tsx`: la ruta del Checklist renombrada.
- `lib/datos/accesoPanel.ts` y `app/shell/AppShell.tsx`: `envios` entra a Analista y Cliente; `registrar-envio` queda para Checklist (con su ruta inicial).
- `lib/formato/fechas.ts`: `periodoInicialDe` compartido entre los filtros de Viajes y Envíos (antes privado de `ViajesFilters`).
- `features/reporte/AvisoCobertura.tsx`: alcance `envios` para avisar conteos incompletos cuando el periodo rebasa el tope de lectura.
- **Verificación:** 267 pruebas en 30 archivos, 0 fallos; typecheck verde; lint-staged sin cambios.

## 2026:11:30 — El envío muestra quién lo registró

**Resumen:** el tipo `Envio` gana `registradoPor` (correo del perfil Checklist que dio de alta el envío, escrito por la función `registrarEnvio` de `pf-infra-firebase`). La tarjeta del envío lo muestra y el CSV «Envíos del periodo» suma la columna «Registrado por». Envíos anteriores al campo quedan vacíos.

**Cambios:**

- `lib/datos/tipos.ts` y `lib/datos/enviosFirestore.ts`: campo `registradoPor` en el tipo y el mapeo (`''` cuando el documento no lo trae).
- `features/reporte/VistaEnvio.tsx`: fila «Registrado por» en la cabecera del envío.
- `features/reporte/reportesCsv.ts` y `ReportesModal.tsx`: columna «Registrado por» en el CSV de envíos y descripción actualizada.
- Fixtures y pruebas: `enviosMock.ts`, `envios.test.ts` y `reportesCsv.test.ts` con el campo.
- **Verificación:** 259 pruebas en 28 archivos, 0 fallos; typecheck verde.

## 2026:11:27 — Tablero con métricas preagregadas (P2 de rendimiento)

**Resumen:** el tablero deriva rankings, gráficas y tablas de `metricas_diarias` para los días consolidados y solo lee directo el día actual (aún sin consolidar) y el registro por seguimiento. Sin agregados disponibles, cae a la lectura directa de siempre con su aviso de recorte. La lectura grande de medios del periodo desaparece de Sistema.

**Cambios:**

- `lib/datos/metricasFirestore.ts`: lectura de `metricas_diarias` del rango cerrado, derivación de `porCustodio`, `porUnidad`, descartes, capturas por hora y GB acumulados desde los agregados más el día actual, con los mismos criterios que la lectura directa. Fallback completo ante lectura fallida o colección vacía. `obtenerMetricasFirestore` mantiene la lectura de reportes para el registro por seguimiento (decisión de Producto) y los conteos de tarjetas de P0.
- `lib/datos/metricasFirestore.test.ts`: arnés con `metricas_diarias` encolables y dos casos nuevos de la rama agregada, incluido el día actual con reloj falso.
- Requiere `metricas_diarias` con la función de consolidación y las reglas de lectura de `pf-infra-firebase` (PRs #19 y #20), más el índice `(clienteId, fecha)`.
- **Verificación:** 262 pruebas en 28 archivos, 0 fallos; tsc, ESLint, Prettier y build verdes.

## 2026:11:27 — Tarjetas del tablero con conteos del servidor (P0 de rendimiento)

**Resumen:** las tarjetas de la cabecera y sus deltas pasan de derivarse de los documentos descargados a conteos del servidor con `getAggregateFromServer` + `count()`. Se elimina la descarga del periodo anterior (hasta 5,000 reportes menos por visita al tablero) y las tarjetas quedan exactas aunque el periodo rebase el tope de lectura. «Evidencias fotográficas» ahora cuenta documentos de `medios` con `tipo == 'FOTO'`, decisión de Producto.

**Cambios:**

- `lib/datos/metricasFirestore.ts`: `conteosDeTarjetas` hace seis conteos del servidor (seguimientos, incidencias y fotos, actual y anterior); `obtenerMetricasFirestore` ya no lee el periodo anterior y arma las tarjetas con `estadisticasDeConteos`. Los rankings, tablas y gráficas siguen leyendo el periodo actual.
- `features/reporte/AvisoCobertura.tsx`: el aviso de recorte aclara que las tarjetas son exactas y que solo tablas y rankings se recortan.
- `lib/datos/metricasFirestore.test.ts`: arnés nuevo con `getAggregateFromServer` y conteos encolables; se conserva la derivación en cliente para rankings, tablas y gráficas.
- Requiere el índice `medios (clienteId, tipo, fechaLocal)` para el Cliente, entregado en `pf-infra-firebase` (PR #16).
- **Verificación:** 257 pruebas en 28 archivos, 0 fallos; tsc, ESLint, Prettier y build verdes.

## 2026:11:27 — CSV de envíos del periodo

**Resumen:** el modal «Reportes» gana el reporte descargable de envíos: una fila por envío del periodo con Envío ID, número económico, cantidad de seguimientos y total de validaciones. Los reportes sin vínculo se agrupan en una fila «Sin envío» con el económico vacío. Cubre todo el periodo, sin los filtros de la página, igual que los demás reportes del modal.

**Cambios:**

- `features/reporte/reportesCsv.ts`: `filasCsvDeEnvios` (cruza las estadísticas de envíos con la colección `envios` para resolver el número económico) y `enviosPeriodoACsv`.
- `features/reporte/ReportesModal.tsx`: item «Envíos del periodo» con su descarga; recibe la prop `envios`.
- `features/reporte/ReporteSection.tsx`: pasa la lista de envíos al modal.
- Pruebas de las tres columnas de datos, el caso «Sin envío» y la lista vacía.
- **Verificación:** 257 pruebas en 28 archivos, 0 fallos; tsc, ESLint, Prettier y build verdes.

## 2026:11:27 — Gráfica «Envíos del periodo»

**Resumen:** la banda de gráficas del reporte gana una comparativa por Shipment ID: seguimientos y validaciones por envío, top 10, en barras apiladas horizontales. Un clic en una barra abre la vista del envío; «Sin envío» agrupa los reportes sin vínculo y no navega. Los descartados no cuentan.

**Cambios:**

- `lib/datos/tipos.ts`: `FilaViaje` lleva `shipmentId`; nuevo `EstadisticaEnvio`.
- `lib/datos/metricasFirestore.ts`: la lectura de reportes incluye `shipmentId` (viene de 03) y lo pasa a `porViaje`. Sin consultas nuevas: usa los datos que el tablero ya lee.
- `lib/datos/metricasMock.ts`: envíos sembrados para el mock.
- `features/reporte/agregadosEnvios.ts`: agregado puro (agrupa por envío, descartados fuera, «Sin envío» y orden por validaciones).
- `features/reporte/graficas/GraficasEnvio.tsx`: la gráfica, mismo patrón y tema que custodio y unidad.
- `features/reporte/GraficasReporteSection.tsx`, `ReporteSection.tsx`: la gráfica se integra en la banda 01; el clic navega a `?envio=`.
- Fixtures de pruebas con `shipmentId`.
- **Verificación:** 254 pruebas en 28 archivos, 0 fallos; tsc, ESLint y Prettier verdes.

## 2026:11:26 17:10 — Sección Envíos de Checklist: formulario de alta (Echo 06, rama `feat/checklist-frontend`)

**Resumen:** Checklist registra envíos desde su única sección. El formulario pide Shipment ID, línea transportista, número económico e ID de bitácora; la empresa no se pide, la asigna la función de alta desde el perfil. El número económico se elige de la lista de la empresa o se escribe a mano. La rama parte de `feat/acceso-y-consultas-panel` (PR #64), que aporta la ruta `/envios` y el rol.

**Cambios:**

- **Formulario** (`features/envios/FormularioEnvio.tsx`). Shipment ID: 10 dígitos. Bitácora: `AB` + 7 dígitos, en mayúsculas. Línea transportista: texto obligatorio. El botón se habilita con los cuatro datos válidos y los errores salen al salir de cada campo. La confirmación se muestra solo cuando la función confirma el alta; un duplicado y un error de conexión tienen mensajes distintos y, en ambos casos, la captura se conserva. Si un reintento sale duplicado después de un corte de conexión, el aviso dice que el envío pudo haber quedado registrado. Un segundo envío mientras se espera la respuesta se ignora.
- **Número económico** (`features/envios/NumeroEconomicoCombobox.tsx`). Combobox propio (patrón ARIA con lista): filtra mientras se escribe y ofrece «Usar lo escrito» cuando el valor no está en la lista. El texto se normaliza como `normalizarPlaca` de Echo (mayúsculas, solo letras y dígitos) y se envía como texto: `042` conserva el cero. No se usó el `Select` buscable de la librería porque solo emite valores de su lista. Si la lista no carga, el campo sigue admitiendo texto libre.
- **Registros recientes** (`features/envios/RegistrosRecientes.tsx`, `EnviosSection.tsx`). Lista de los envíos que esta sesión registró y la función confirmó (máximo 10). No lee `envios`: la interfaz del perfil (§5.5) dice que Checklist no lista registros. Se vacía al recargar.
- **Capa de datos** (`lib/datos/registroEnvios.ts`, `registroEnviosFirebase.ts`, `registroEnviosMock.ts`, `reglasEnvio.ts`). Conmutador real o simulado con `VITE_DATOS_MOCK=true`. `registrarEnvio` nunca lanza: devuelve `ok` o una causa (`duplicado`, `sin-conexion`, `economico-desconocido`, `datos-invalidos`, `sin-permiso`, `desconocida`). Solo cuenta como alta una respuesta cuyo `shipmentId` coincide con el enviado. La simulación responde duplicado a un Shipment ID repetido sin modificar el original y `sin-conexion` si el navegador está sin red.
- **Cliente de Firebase** (`lib/firebase/cliente.ts`). Se agrega `funciones` (Cloud Functions, primer callable del panel) y su conexión al emulador en el puerto 5001.
- **Ruta** (`routes/_privado/envios.tsx`). Sustituye el marcador «por construir» de 05 por `EnviosSection`.
- **Integración con las funciones reales.** Con el SDK web contra los emuladores de Auth, Firestore y Functions de `pf-infra-firebase`: el alta, el relevo, el duplicado, el económico sin reportes, el formato inválido y el rechazo a un Analista devuelven los códigos que el panel ya traduce. El mensaje de «sin conexión» ahora también cubre un servidor ocupado (`unavailable`). `README.md` documenta cómo probar Envíos en local.
- **Pruebas.** `reglasEnvio.test.ts`, `registroEnviosFirebase.test.ts` y `FormularioEnvio.test.tsx`; `pruebas/firebase.mock.ts` simula `firebase/functions`.

**Consecuencias:**

- **Contrato con 02, ya implementado en `pf-infra-firebase` (rama `feat/alta-de-envios`).** `listarNumerosEconomicos()` → `{ numerosEconomicos: string[] }`; `registrarEnvio({ shipmentId, lineaTransportista, numeroEconomico, bitacoraLegacyId })` → `{ ok: true, shipmentId, numeroEconomico }` y errores `already-exists` (duplicado), `failed-precondition` (económico sin reportes), `invalid-argument`, `permission-denied`, `unauthenticated` y `unavailable` (contención). La tabla vive en `CAUSA_POR_CODIGO` de `registroEnviosFirebase.ts`: si 02 elige otros códigos, es lo único que cambia.
- **Formato del Shipment ID.** Las capturas de Producto fijan 10 dígitos; los ejemplos de la issue (`S-100`) no cumplen. La función de alta debe validar lo mismo.
- El SDK reporta como `internal` tanto un `fetch` fallido como un 500 del servidor; ambos se tratan como «sin conexión».
- Un número económico sin reportes en la empresa lo rechaza la función; el panel muestra el motivo y conserva la captura.

**Verificación:** `tsc --build`, `eslint .`, `prettier --check .` y `vitest` (236 pruebas en 25 archivos) en verde. Revisión visual en el navegador con datos simulados (formulario vacío, lista abierta, texto libre y error de campo). No se probó contra la función real ni el emulador: 02 aún no la publica.

**Archivos modificados:**

- `CHANGELOG.md`
- `README.md`
- `src/features/envios/EnviosSection.tsx`
- `src/features/envios/FormularioEnvio.tsx`
- `src/features/envios/FormularioEnvio.test.tsx`
- `src/features/envios/NumeroEconomicoCombobox.tsx`
- `src/features/envios/RegistrosRecientes.tsx`
- `src/features/envios/index.ts`
- `src/lib/datos/reglasEnvio.ts`
- `src/lib/datos/reglasEnvio.test.ts`
- `src/lib/datos/registroEnvios.ts`
- `src/lib/datos/registroEnviosFirebase.ts`
- `src/lib/datos/registroEnviosFirebase.test.ts`
- `src/lib/datos/registroEnviosMock.ts`
- `src/lib/firebase/cliente.ts`
- `src/pruebas/firebase.mock.ts`
- `src/routes/_privado/envios.tsx`

## 2026:11:27 — Ajustes para Checklist

**Resumen:** el rol Checklist gana la sección Ajustes, que contiene el cierre de sesión. Sin ella, un Checklist no podía salir de su cuenta. La matriz de secciones, el menú y la guarda se actualizan en una sola fuente (`accesoPanel.ts`).

**Cambios:**

- `lib/datos/accesoPanel.ts`: `checklist: ['/envios', '/ajustes']`.
- `app/shell/AppShell.tsx`: el ítem Ajustes incluye el rol `checklist`.
- `lib/datos/accesoPanel.test.ts`: la matriz espera las dos secciones.
- **Verificación:** suite completa verde; ver `CHANGELOG.md`.

## 2026:11:26 15:30 — Capa de datos del reporte por Shipment ID (rama `feat/reporte-por-shipment-id`, apilada sobre `feat/acceso-y-consultas-panel`)

**Resumen:** el reporte por Shipment ID (Echo 04) queda implementado de punta a punta en el panel: dropdown «Envío» en la barra de filtros global del reporte, con los Shipment IDs visibles para el rol; al elegir uno, las secciones del envío se insertan arriba del tablero del periodo (cabecera, totales sin descartados y lista de seguimientos con sus medios). La URL `?envio=S-100` sigue funcionando como acceso directo. La corrección del vínculo es del Analista, con auditoría. La lectura y la escritura reales van contra Firestore; en desarrollo hay un mock con el ejemplo común del handoff (`S-100/042`, `S-101/037`, `S-103/042`).

**Cambios:**

- **Tipos** (`lib/datos/tipos.ts`). `Envio`, `ReporteVinculado`, `EnvioSeguimiento`, `VistaEnvio` y `ResultadoCorreccion`.
- **Dominio puro** (`lib/datos/envios.ts`). `construirVistaEnvio` (agrupa medios por seguimiento y ordena), `totalesDeEnvio` (los descartados no cuentan), `evaluarCorreccion` (destino inexistente o ajeno rechazado; al mismo valor no se escribe) y el conmutador de fuente con `TOPE_ENVIO`.
- **Lectura y escritura** (`lib/datos/enviosFirestore.ts`). `obtenerVistaEnvioFirestore` lee `envios/{shipmentId}`, sus `reportes` por igualdad y los `medios` en lotes de `reporteId in [...]` de 30 con tope. Un envío ajeno responde `null` igual que uno inexistente. `corregirVinculacionFirestore` escribe los cinco campos de auditoría y nada más; la autorización real es la regla de 01 (pendiente).
- **Mock de desarrollo** (`lib/datos/enviosMock.ts`). Los tres envíos del ejemplo más una empresa ajena, con un seguimiento descartado con medios que no debe contar.
- **Medios** (`lib/datos/medios.ts`). `aMedio` pasa a ser exportado para reusarlo en la lectura de envíos.
- **Vista** (`features/reporte/VistaEnvio.tsx`, `ReporteFiltros.tsx`). El dropdown «Envío» de la barra de filtros global lista los envíos del rol (`listarEnvios`, sin `orderBy` en servidor para no sumar índices); al elegir uno, las secciones del envío se insertan arriba del tablero del periodo, que sigue visible debajo. La lista de seguimientos enlaza al expediente y muestra miniaturas (omitidas en mock). Un envío inexistente y uno ajeno responden lo mismo: «No encontramos el envío».
- **Corrección del vínculo** (`features/reporte/CorregirVinculoModal.tsx`). Sólo el Analista la ve. Elige destino por Shipment ID o «Sin envío», valida que exista y sea de la misma empresa antes de guardar y advierte que los totales cambian. Escribe los cinco campos de auditoría y nada más; al mismo valor no escribe. La autorización real es la regla de 01 (pendiente).
- **Ruta** (`routes/_privado/reporte.tsx`, `features/reporte/ReporteSection.tsx`). `validateSearch` acepta `envio`; con el parámetro presente la vista de envío reemplaza el dashboard y el buscador sigue visible.
- **Tipos** (`lib/datos/tipos.ts`). El panel deja de ser «sólo lectura»: la corrección del vínculo es su primera escritura.
- **Pruebas.** 10 casos de dominio (`envios.test.ts`), 4 del mock (`enviosMock.test.ts`, incluye el orden de la lista) y las de regresión del resto del panel.

**Verificación:** `tsc --build --force`, ESLint, Prettier, `vitest run` con 202 pruebas en 25 archivos y `vite build` verdes.

**Pendientes de otras issues:** la regla de 01 que permite al Analista escribir esos cinco campos (sin ella la corrección falla en producción), los índices del Cliente (`reportes` y `medios` por `clienteId`) y la función de 03 que no sobrescriba un vínculo manual.

## 2026:11:26 12:40 — Acceso por rol y consultas del panel acotadas por empresa (rama `feat/acceso-y-consultas-panel`)

**Resumen:** el panel resuelve el perfil de la cuenta al restaurar la sesión y usa una sola matriz de secciones para el destino inicial, las rutas directas y el menú. El Cliente ve Seguimientos, Galería, Reporte y Ajustes, y sus consultas a `reportes` y `medios` se acotan a su empresa. Checklist entra sólo a Envíos. El Analista conserva las seis secciones. Una cuenta sin perfil válido va a `/sin-acceso`.

**Cambios:**

- **Perfil y matriz** (`lib/datos/accesoPanel.ts`). Escucha `acceso_panel/{correo}` con `onSnapshot`, con `rol`, `clienteId` y `activo`; expone `cargarPerfil`, `observarPerfil`, `alcanceLectura`, `seccionesDe`, `puedeAcceder` y `RUTA_INICIAL`. Sin perfil, con `activo: false` o con un rol desconocido no hay acceso. `alcanceLectura` devuelve `null` para Analista, el `clienteId` para Cliente y lanza para Checklist.
- **Baja a media sesión** (`routes/_privado.tsx`). Como el perfil se escucha, un `activo: false` saca la sesión a `/sin-acceso` sin esperar a que falle una consulta.
- **Guarda de ruta** (`routes/_privado.tsx`). Exige sesión y perfil válido; si la ruta no pertenece al rol, redirige a su sección inicial. El perfil viaja como contexto de la ruta hacia `AppShell`.
- **Destino inicial** (`routes/index.tsx`, `routes/login.tsx`). `/` y el login resuelven la sección inicial del rol; el login navega a `/`.
- **Sin perfil** (`routes/sin-acceso.tsx`). Pantalla con cierre de sesión; no hay rol por omisión.
- **Menú** (`app/shell/AppShell.tsx`). Cada ítem declara sus roles y la barra filtra por el perfil recibido.
- **Envíos** (`routes/_privado/envios.tsx`). Ruta montada para Checklist; el formulario llega con el ticket 06.
- **Consultas acotadas.** `viajesFirestore.ts` (listado, placas, unidades y detalle), `medios.ts` (galería, detalle y reporte de unidad) y `metricasFirestore.ts` (reportes y medios) agregan `where('clienteId', '==', clienteId)` cuando el rol es Cliente. `obtenerViajeFirestore` además descarta un documento de otra empresa como defensa en profundidad.
- **Directorio de custodios** (`custodios.ts`). El Cliente no lee `usuarios`; el nombre visible cae al correo del reporte o al uid. `obtenerNombresCustodios` acepta un respaldo por uid.

**Consecuencias:**

- El contrato con 01 es `acceso_panel/{correo}` con `rol` (`analista` | `cliente` | `checklist`), `clienteId` y `activo`; sin ese documento, o con `activo: false`, ninguna cuenta entra al panel.
- Revocar el acceso no borra el perfil: basta con `activo: false`, y el panel lo aplica durante la sesión.
- Las consultas del Cliente necesitan los índices compuestos de la tabla publicada en `.scratch/echo-roles-envios/issues/05-acceso-y-consultas-panel.md`. Sin ellos Firestore rechaza la consulta completa.
- En Galería y en el Reporte, un Cliente ve el uid o el correo del custodio, no su nombre: el directorio global queda fuera de su alcance.
- El menú y la guarda son UX; el aislamiento real depende de las reglas de 01 en Firestore y Storage.

**Verificación:** `tsc --build`, `eslint .`, `prettier --check .` y `vitest` (187 pruebas en 22 archivos) en verde. No se probó contra reglas reales ni en el emulador con dos empresas: eso queda para la integración con 01. No se revisó en el navegador.

## 2026:11:06 18:08 — Select buscable en número económico y unidad (Galería, Seguimientos y Reportes), librería `@ai27-tech/ui` 0.2.0-beta.8 (rama `feature/select-buscador`)

**Resumen:** la librería `@ai27-tech/ui` pasó a `0.2.0-beta.8`, que trae la variante `searchable` en `Select` y en `FilterBar`. Los filtros de número económico y unidad de Galería, Seguimientos y Reportes ahora permiten escribir para filtrar las opciones. En Seguimientos también se quitaron los filtros de Etiqueta y Novedad.

**Cambios:**

- **Librería.** `@ai27-tech/ui` pasa de `0.2.0-beta.6` a `0.2.0-beta.8` (`package.json`, `pnpm-lock.yaml`). `pnpm-workspace.yaml` agrega `beta.7` y `beta.8` a `minimumReleaseAgeExclude`, para que pnpm no bloquee su instalación por antigüedad.
- **Galería** (`GaleriaSection.tsx`). Los filtros «Número económico» y «Unidad» usan `variant: 'searchable'`.
- **Reportes** (`features/reporte/ReporteFiltros.tsx`). Los filtros «Unidad» y «Número económico» de la barra principal usan `variant: 'searchable'`. El modal «Reportes» tiene su propio buscador de unidad y no cambió.
- **Seguimientos** (`features/viajes/ViajesFilters.tsx`):
  - «Número económico» y «Unidad» pasan de texto libre con debounce a Select buscable. Sus opciones salen del periodo vigente.
  - Se quitaron los filtros «Etiqueta» y «Novedad». Los chips de `FiltrosActivos` siguen mostrándolos si el filtro llega por la ruta.
  - Si el valor vigente no está entre las opciones del periodo, se agrega a la lista para que el selector no lo pierda.
- **Datos de Seguimientos.** `routes/_privado/viajes.index.tsx` consulta las placas y las unidades del periodo con `keepPreviousData`.
  - `lib/datos/viajesFirestore.ts` agrega `listarUnidadesFirestore`. Lee los `reportes` del periodo y devuelve los nombres de custodio ordenados.
  - `lib/datos/viajes.ts` agrega `listarUnidades` con su rama mock.

**Consecuencias:**

- En Seguimientos, el filtro de número económico sigue siendo de coincidencia parcial normalizada (`queryViajes`). Elegir «AB-123» también incluye «AB-1234» si existe.
- En Seguimientos, la unidad filtra por nombre, no por UID. Dos custodios con el mismo nombre se filtran juntos.
- Cada cambio de periodo en Seguimientos lanza dos consultas más sobre `reportes`. Son lecturas adicionales de Firestore.

**Verificación:** `tsc --build`, `eslint` en las carpetas modificadas, `prettier --check` y `vitest` (173 pruebas en 21 archivos) en verde con `beta.8`. No hay pruebas de `ViajesFilters` ni de los filtros de Galería o Reportes, y no se revisó el buscador en el navegador.

**Archivos modificados:**

- `package.json`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `src/features/galeria/GaleriaSection.tsx`
- `src/features/reporte/ReporteFiltros.tsx`
- `src/features/viajes/ViajesFilters.tsx`
- `src/lib/datos/viajes.ts`
- `src/lib/datos/viajesFirestore.ts`
- `src/routes/_privado/viajes.index.tsx`
- `CHANGELOG.md`

---

## 2026:11:06 14:30 — Galería sin tope de 120 archivos, orden del más reciente al más antiguo y sección «Seguimientos» (rama `fix/platform-cleanup`)

**Resumen:** `listarMedios` leía como máximo 120 documentos sin orden (`limit(120)`, el total que mostraba la paginación) y todos los filtros corrían en el cliente sobre ese puñado. Ahora el periodo y el número económico acotan la lectura en Firestore. También se agregaron segundos a la hora de las tarjetas, se ordenaron los seguimientos y la galería del más reciente al más antiguo, y la sección «Viajes» pasó a llamarse «Seguimientos» en la interfaz.

**Cambios:**

- **Galería: lectura acotada en Firestore** (`lib/datos/medios.ts`, `listarMedios`). Lee por páginas de 500 hasta agotar los resultados o un tope de 2,000 archivos (`recortado` lo avisa y la pantalla muestra un aviso). Devuelve `{ medios, recortado }` en lugar de un arreglo. **No usa índices compuestos**, para no depender de que `pf-infra-firebase/firestore.indexes.json` esté desplegado: sin número económico filtra por rango de `fechaLocal` ordenado por `fechaLocal` ↓ (índice de un solo campo); con número económico consulta solo `placas ==` y aplica el periodo sobre los documentos de esa unidad. Una primera versión con `orderBy` de dos campos exigía un índice compuesto y dejó la galería vacía.
- **Galería: pantalla** (`GaleriaSection.tsx`, `routes/_privado/galeria.tsx`). La ruta ya no tiene `loader`; `GaleriaSection` consulta con `useQuery` y resuelve los estados de carga, error y vacío sin esconder la barra de filtros. Período y número económico se resuelven en Firestore; tipo, unidad y búsqueda de texto siguen en el cliente. El selector «Número económico» sale de los seguimientos del periodo (`listarPlacas`, nuevo en `viajes.ts`/`viajesFirestore.ts`) y no de los medios cargados. Si lo que se teclea en la búsqueda coincide exactamente con un número económico (sin importar mayúsculas, espacios ni guiones), se consulta en el servidor; una búsqueda parcial sigue buscando sobre lo ya cargado. El error de lectura se escribe en la consola.
- **Orden del más reciente al más antiguo.** `queryViajes` ordena por `fechaLocal` ↓, luego `abiertoEn` ↓ y, al final, `id` (antes desempataba solo por `id`, aleatorio). `listarMedios` ordena por `capturadoEn` ↓ con `id` de desempate. El Visor de la Galería ahora recorre los medios **filtrados**, en el mismo orden que la cuadrícula (antes recorría la lista completa).
- **Tarjetas de evidencia** (`ExpedienteGaleria.tsx`, `GaleriaSection.tsx`). La hora lleva segundos (`HH:MM:SS`, zona de México, `horaLocalConSegundos`). Se quitó el nombre del archivo / ID del título para dar más espacio a la imagen y el pie muestra solo el tamaño (`formatearBytes`). El título vacío de `ImageCard` se oculta con `[&_h3:empty]:hidden` y la tarjeta lleva un `aria-label` («Abrir foto capturada a las 09:07:23»). No cambió la librería `@ai27-tech/ui`.
- **Terminología.** Los textos visibles de la sección «Viajes» pasaron a «Seguimientos»: menú lateral, título de la página, enlaces de regreso, mensajes de la lista y del expediente, «Duración del seguimiento» y las gráficas de descartes de Sistema. La URL (`/viajes`) y los identificadores del código no cambiaron.
- **Interfaz.** El aviso del modal «Reportes» («Los reportes se generan con los datos disponibles hasta la fecha y hora de la descarga») es más visible: texto `text-sm`, fondo y borde de acento, barra lateral e ícono más grandes.

**Consecuencias:**

- Con periodo «Todos» y sin número económico, la Galería muestra los 2,000 archivos más recientes (el aviso lo indica); los más antiguos se ven acotando por periodo o número económico.
- Al elegir un número económico se lee todo el historial de esa unidad y el periodo se filtra después. Es más caro para una unidad con muchísimos archivos y un periodo corto; desplegar los índices (`firebase deploy --only firestore:indexes --project custodio-906e7268`) permitiría acotar también en el servidor.
- Al elegir un número económico, el selector «Unidad» solo ofrece los custodios de esa unidad (sus opciones salen de lo cargado).
- La búsqueda parcial («807Y») no se resuelve en el servidor, que solo compara por igualdad.

**Verificación:** `tsc --build`, `eslint` y `vitest` (173 pruebas) en verde; el build de Vite genera las clases nuevas. Pruebas nuevas: orden, filtros en el servidor, paginación, tope y periodo sobre la unidad en `medios.test.ts`; `listarPlacasFirestore` en `viajesFirestore.test.ts`; orden de seguimientos en `viajesQuery.test.ts`.

**Archivos modificados:**

- `src/lib/datos/medios.ts`
- `src/lib/datos/medios.test.ts`
- `src/lib/datos/viajes.ts`
- `src/lib/datos/viajesFirestore.ts`
- `src/lib/datos/viajesFirestore.test.ts`
- `src/lib/datos/viajesQuery.ts`
- `src/lib/datos/viajesQuery.test.ts` (nuevo)
- `src/lib/formato/tamano.ts`
- `src/features/galeria/GaleriaSection.tsx`
- `src/routes/_privado/galeria.tsx`
- `src/features/expediente/ExpedienteGaleria.tsx`
- `src/features/expediente/ExpedienteGaleria.test.tsx`
- `src/features/expediente/ExpedienteHeader.tsx`
- `src/features/expediente/ExpedienteResumenCards.tsx`
- `src/features/reporte/ReportesModal.tsx`
- `src/features/sistema/graficas/Graficas.tsx`
- `src/features/viajes/ViajesList.tsx`
- `src/routes/_privado/viajes.index.tsx`
- `src/routes/_privado/viajes.$id.tsx`
- `src/app/shell/AppShell.tsx`
- `CHANGELOG.md`

---

## 2026:11:05 17:50 — Reportes en CSV con gráficas, métricas desde `reportes` y terminología «Seguimientos» (rama `feat/export-cvs-file`)

**Resumen:** la sección Reporte ahora puede descargar datos en CSV: el registro por seguimiento (botón «Exportar CSV») y, desde un modal «Reportes», el reporte de una unidad (una fila por archivo) y la actividad por día, cada uno con una gráfica que resume lo mismo que su archivo. Al probarlo con datos reales apareció un problema que ya existía: las métricas leían como máximo 5,000 archivos de todas las unidades juntas, y con el volumen real (más de 5,000 archivos en 4 días) las cifras salían incompletas. Se corrigió calculando las métricas desde los `reportes` y se agregó un aviso en pantalla cuando una lectura se recorta. En la interfaz de la sección, «viaje» pasó a llamarse «seguimiento».

**Cambios:**

- **Exportar CSV (registro por seguimiento).** Descarga exactamente lo que muestra la tabla, con el periodo y los filtros activos y sin consultas nuevas. Columnas: `Unidad`, `Numero economico`, `Fecha`, `Cantidad de fotos`, `Cantidad de audios`, `Total de evidencias`. Nombre: `reporte_<desde>_<hasta>[_<placa>][_<custodio>].csv`. Usa `papaparse` con `escapeFormulae` para que Excel no ejecute como fórmula una celda que empiece con `=`, `+`, `-` o `@`. El archivo no lleva marca UTF-8 (BOM).
- **Modal «Reportes»** (botón junto a «Imprimir» y «Exportar CSV»), con un aviso de que los reportes se generan con los datos disponibles hasta la fecha y hora de la descarga:
  - **Reporte de unidad.** Buscador con lista de opciones para elegir la unidad (el custodio; no confundir con «Número económico», que son las placas). Al elegirla se leen sus archivos, se muestra la gráfica «Archivos por día» (fotos y audios apilados) y la descarga reutiliza esa lectura. CSV sin título ni líneas sueltas: `Numero economico`, `Tipo de archivo`, `Fecha`, `Hora` (HH:mm:ss, zona de México), `Latitud`, `Longitud`; las coordenadas quedan vacías si el archivo no trae GPS. Nombre: `reporte_unidad_<unidad>_<desde>_<hasta>.csv`.
  - **Actividad por día.** Gráfica «Seguimientos por día» y CSV con `Fecha`, `Seguimientos`, `Fotos`, `Audios`, `Total de evidencias`, `Numeros economicos activos`, incluidos los días sin actividad. Cubre todo el periodo, sin los filtros de la página. Nombre: `actividad_por-dia_<desde>_<hasta>.csv`.
  - El ranking de unidades, el ranking de números económicos y la actividad por unidad están programados y probados en `reportesCsv.ts`, pero no se exponen en el modal por decisión de producto.
- **Lectura de los archivos de una unidad** (`lib/datos/medios.ts`, `listarMediosDeCustodioEnPeriodo`). Filtra en el servidor por `custodioUid` y rango de `fechaLocal`, lee de 500 en 500 y se detiene en 5,000 archivos de la unidad (`recortado` lo avisa). Usa el índice compuesto que ya declara `pf-infra-firebase` (`custodioUid` ↑, `fechaLocal` ↑, `createdAtDevice` ↓) y la consulta pide exactamente ese orden: Firestore no recorre un índice compuesto al revés.
- **Métricas desde `reportes`** (`lib/datos/metricasFirestore.ts`). Las tarjetas, tablas y rankings se calculan con los reportes (un documento por seguimiento) y el conteo de fotos y audios sale de cada reporte con `conteoDeMedios`. Los `medios` solo se leen para las gráficas «Capturas por hora» y «GB acumulados» de la pantalla Sistema (`obtenerMetricas(periodo, { conMedios })`; la pantalla Reporte pide `conMedios: false`). La pantalla Reporte pasó de hasta 4 lecturas a 2.
- **Aviso de lectura incompleta** (`AvisoCobertura`, campo nuevo `Metricas.cobertura`). Cuando los reportes o los archivos rebasan el tope de 5,000, la pantalla Reporte y la pantalla Sistema lo avisan, en lugar de solo escribir una advertencia en la consola. El tope se conserva con los registros más recientes.
- **Interfaz.** Se retiró la tarjeta «Incidencias registradas» (el cálculo sigue en `EstadisticasReporte`). Los textos visibles de la sección pasaron de «Viajes» a «Seguimientos» (tarjeta, tablas, gráficas, avisos y encabezados de CSV); los identificadores del código no cambiaron. El «Registro por seguimiento» se pagina en cliente (10 por página, con selector de tamaño) y ordenar por una columna ordena todo el registro. El distintivo de la cabecera ahora dice «AI27 DATA ANALISIS».
- **Dependencias:** `papaparse` ^5.7.0 y `@types/papaparse` ^5.5.2.

**Consecuencias de calcular desde `reportes`:**

- Un seguimiento `ACTIVO` no separa fotos de audios: `resumenMedios` es un snapshot de cierre, así que se cuenta `mediosSubidos` como fotos y los audios quedan en 0 hasta el cierre.
- Los totales por unidad se atribuyen al custodio que abrió el seguimiento, no a quien sube cada archivo, y la columna de custodios del registro trae solo al dueño.
- «Capturas por hora» y «GB acumulados» (pantalla Sistema) cubren solo los 5,000 archivos más recientes del periodo; la pantalla lo avisa.
- Los reportes por encima de 5,000 seguimientos en un periodo también se recortan.

**Verificación:** `pnpm lint`, `pnpm test` (160 pruebas) y `pnpm format:check` en verde. `pnpm typecheck` conserva un error que ya existía y no es de estos cambios (`src/routes/reset-contrasena.tsx(203)`). En el navegador contra Firestore se probó el reporte de una unidad: con la lectura anterior salían 422 archivos, y con la consulta por unidad salen 530.
**Pendiente de verificar:** abrir los CSV en Excel (fórmulas neutralizadas y, al no llevar BOM, la lectura de los acentos), que `resumenMedios` esté poblado en los seguimientos cerrados de producción, y la pantalla Reporte con volumen real tras el cambio a `reportes`.

**Archivos modificados:**

- `src/features/reporte/exportarCsv.ts` (nuevo)
- `src/features/reporte/exportarCsv.test.ts` (nuevo)
- `src/features/reporte/reportesCsv.ts` (nuevo)
- `src/features/reporte/reportesCsv.test.ts` (nuevo)
- `src/features/reporte/seriesReporte.ts` (nuevo)
- `src/features/reporte/seriesReporte.test.ts` (nuevo)
- `src/features/reporte/buscarUnidades.ts` (nuevo)
- `src/features/reporte/buscarUnidades.test.ts` (nuevo)
- `src/features/reporte/ReportesModal.tsx` (nuevo)
- `src/features/reporte/AvisoCobertura.tsx` (nuevo)
- `src/features/reporte/graficas/GraficasReportes.tsx` (nuevo)
- `src/features/reporte/ReporteHeader.tsx`
- `src/features/reporte/ReporteSection.tsx`
- `src/features/reporte/TarjetasEstadistica.tsx`
- `src/features/reporte/TablaViajesSection.tsx`
- `src/features/reporte/TablaViajes.tsx`
- `src/features/reporte/TablaCustodios.tsx`
- `src/features/reporte/ActividadReporteSection.tsx`
- `src/features/reporte/GraficasReporteSection.tsx`
- `src/features/reporte/estados.tsx`
- `src/features/reporte/graficas/Graficas.tsx`
- `src/features/reporte/graficas/GraficasActividad.tsx`
- `src/features/reporte/graficas/GraficasCustodioUnidad.tsx`
- `src/features/sistema/SistemaSection.tsx`
- `src/lib/datos/medios.ts`
- `src/lib/datos/medios.test.ts`
- `src/lib/datos/metricas.ts`
- `src/lib/datos/metricasFirestore.ts`
- `src/lib/datos/metricasFirestore.test.ts`
- `src/lib/datos/metricasMock.ts`
- `package.json`
- `pnpm-lock.yaml`
- `CHANGELOG.md`

---

## 2026:10:15 — Pestaña «Administración»: alta de custodios desde el panel (rama `feature/add-unidad`)

**Resumen:** nueva pestaña «Administración» para que el analista dé de alta custodios desde la interfaz, en lugar de ejecutar scripts manuales. El panel escribe una solicitud en `solicitudes_custodios` y la Cloud Function `procesarSolicitudCustodio` (en `pf-infra-firebase`, Admin SDK) la procesa: crea la cuenta de Auth, el directorio `usuarios/{uid}` y la allowlist `correos_autorizados/{email}`. El panel escucha el resultado en tiempo real y mantiene el botón cargando hasta que la solicitud se resuelve (COMPLETADO o ERROR). El analista solo captura el ID de unidad (`B####`) y el teléfono; el correo (`b####@ai27.com`), la contraseña inicial (`Bravo-####-ai27`) y el nombre (`B####`) se derivan del patrón del CSV de provisión.

**Cambios:**

- `src/features/administracion/AdministracionSection.tsx`: pantalla con el formulario y la lista de solicitudes recientes, en dos columnas.
- `src/features/administracion/custodios/FormularioCustodio.tsx`: formulario de alta. Captura ID de unidad (`B` + 4 dígitos, con máscara) y teléfono (10 dígitos, prefijo `+52` fijo como adorno del input). Muestra en vivo el correo, contraseña y nombre derivados. Deshabilita el envío hasta que ambos campos son válidos.
- `src/features/administracion/custodios/ListaSolicitudes.tsx`: lista en tiempo real del estado de las solicitudes (PENDIENTE / COMPLETADO / ERROR), con skeleton de carga y estado vacío diferenciado.
- `src/lib/datos/administracion.ts`: capa de dominio. Valida el ID de unidad y el teléfono (E.164), deriva correo/contraseña/nombre, crea la solicitud y espera su resolución con timeout.
- `src/lib/firebase/administracion.ts`: capa de acceso a Firestore. Crea la solicitud, escucha en tiempo real (filtrada por `solicitadoPor` y ordenada en el cliente para no requerir índice compuesto) y espera la resolución de un documento concreto.
- `src/routes/_privado/administracion.tsx`: ruta de la pestaña.
- `src/app/shell/AppShell.tsx`: entrada «Administración» en el menú lateral.

**Verificación:** `eslint .` limpio; `tsr generate && tsc --build` sin errores nuevos. Flujo end-to-end verificado contra el Emulator Suite y contra producción (tras desplegar reglas de `solicitudes_custodios` y la Cloud Function): la solicitud pasa de PENDIENTE a COMPLETADO y se crean `usuarios/{uid}` y `correos_autorizados/{email}`.

**Archivos modificados:**

- `src/features/administracion/AdministracionSection.tsx` (nuevo)
- `src/features/administracion/index.ts` (nuevo)
- `src/features/administracion/custodios/FormularioCustodio.tsx` (nuevo)
- `src/features/administracion/custodios/ListaSolicitudes.tsx` (nuevo)
- `src/features/administracion/custodios/index.ts` (nuevo)
- `src/lib/datos/administracion.ts` (nuevo)
- `src/lib/firebase/administracion.ts` (nuevo)
- `src/routes/_privado/administracion.tsx` (nuevo)
- `src/app/shell/AppShell.tsx`
- `CHANGELOG.md`

---

## 2026:10:01 17:55 — Inyección de dependencias para resolución de URLs de media (Refactoring de arquitectura)

**Resumen:** Se refactorizó la resolución de URLs de media desde Firebase Storage, desacoplando los componentes de la dependencia directa a Firebase. Se creó un hook personalizado `useResolvedMedia` que encapsula toda la lógica asíncrona de carga de URLs. Esto mejora testabilidad, reutilización y mantenibilidad del código.

**Problema inicial:** Los componentes `MedioCard` (expediente) y `Miniatura` (galería) llamaban directamente a `urlMiniatura()` y `urlOriginal()` en `useEffect`, creando acoplamiento fuerte a Firebase Storage. Esto hacía que los tests dependieran de un mock completo de Firebase, y cualquier cambio de proveedor de storage requeriría actualizar múltiples lugares.

**Cambios:**

- **src/lib/hooks/useResolvedMedia.ts**: Nuevo hook que encapsula la lógica de resolución de URLs. Retorna un objeto `{ id, miniatura, original }` donde las URLs son `null` mientras se cargan y `string` cuando se resuelven exitosamente. El hook maneja el ciclo de vida completo (cleanup de requests en vuelo, dependencias correctas).

- **src/features/expediente/ExpedienteGaleria.tsx**:
  - Refactorizado `MedioCard` para usar `useResolvedMedia` en lugar de `useState` + `useEffect` + `urlMiniatura()` directo.
  - Removidas importaciones de `urlMiniatura`; conservada `urlOriginal` en `resolveUrl` (llamada cuando el usuario abre el visor).
  - El componente ahora solo renderiza; la carga de URLs ocurre en el hook.

- **src/features/galeria/GaleriaSection.tsx**:
  - Eliminado `useEffect` global que cargaba todas las URLs en paralelo en un mapa compartido (`urlsMiniatura`).
  - Creado componente interno `MiniaturaTarjeta` que usa `useResolvedMedia` para cargar su propia URL bajo demanda.
  - Actualizada la tabla de lista (vista de lista) para usar el hook también.
  - La galería ahora carga URLs de forma distribuida conforme se renderizan las tarjetas, en lugar de en bloque al montar.

- **src/pruebas/firebase.mock.ts**:
  - Agregadas exportaciones de `ref` y `getDownloadURL` en el mock de `firebase/storage`.
  - Nuevo mock del hook `useResolvedMedia` que retorna URLs de data URI (`data:image/svg+xml,...`) instantáneamente, sin delays.

**Beneficios:**

- **Testabilidad:** Los tests no necesitan mockeador Firebase completo. Solo mockeador el hook `useResolvedMedia`, que es una interfaz simple: `{ id, miniatura, original }`.
- **Reutilización:** Cualquier componente que necesite resolver URLs de media puede usar el hook sin depender de Firebase.
- **Mantenibilidad:** Si se cambia de Firebase a S3 (u otro proveedor), solo se modifica `urlMiniatura` y `urlOriginal` en `src/lib/datos/medios.ts`. Los componentes y tests no cambian.
- **Performance:** Las URLs se cargan bajo demanda conforme se renderiza cada tarjeta, no en bloque.
- **Separación de responsabilidades:** Los componentes tienen una única responsabilidad (renderizar); la carga de URLs vive en el hook.

**Verificación:**

- `npm test`: 97/97 tests pasan (16 archivos de test sin fallos).
- Los 4 tests de `ExpedienteGaleria.test.tsx` que fallaban antes (`presenta todos los medios en una sola sección`, `muestra el conteo real`, `muestra los medios sin etiqueta`, `renderiza una tarjeta por cada medio`) ahora pasan.
- `eslint .`: sin errores.
- `vite build`: compila sin errores.

**Archivos modificados:**

- `src/lib/hooks/useResolvedMedia.ts` (nuevo)
- `src/features/expediente/ExpedienteGaleria.tsx`
- `src/features/galeria/GaleriaSection.tsx`
- `src/pruebas/firebase.mock.ts`
- `CHANGELOG.md`

---

## 2026:10:01 11:14 — Retiro del etiquetado en galería y expediente (docs/PLAN_RETIRO_ETIQUETADO.md)

**Resumen:** la app `pf-app-custodio` retira el etiquetado y los `medios` llegan con `etiquetas` vacías. El panel filtraba por etiqueta en la galería y agrupaba por etiqueta en el expediente, dos puntos que se quedaban sin señal. Se retira esa UI dejando el código **comentado, no borrado**, y mostrando todo sin categoría. El contrato de lectura (`Medio.etiquetas`, `Viaje.etiquetas`, `FiltrosViaje.etiqueta`, `FiltrosMedio.etiqueta`, `etiquetaVisible`) se conserva inerte para reactivar descomentando, sin reconstruir tipos ni fuentes.

**Cambios:**

- `src/features/galeria/GaleriaSection.tsx`: se comentó la definición del filtro `'etiqueta'` ("Categoría") y la rama `filterValues.etiqueta` de `matchesFiltersAndSearch`. Se conservan los filtros de tipo, número económico y unidad, la búsqueda y el respaldo del badge (`etiquetas?.[0] || tipo`).
- `src/features/expediente/ExpedienteGaleria.tsx`: se comentó `agruparPorEtiqueta` (y la interfaz `GrupoEtiqueta`); el expediente pasa a una sola sección plana "Evidencias" con el conteo real de medios del viaje, conservando el visor. El sello derecho de la tarjeta cae al `tipo` del medio (antes `etiquetaVisible`); se retiraron las props `truncate`/`expandOnHover`/`tooltip` de ese badge.
- `src/lib/datos/tipos.ts`: notas de retiro inerte en `etiquetaVisible`, `FiltrosViaje.etiqueta` y `FiltrosMedio.etiqueta`. No se borró nada del contrato.
- `src/features/expediente/ExpedienteGaleria.test.tsx`: las aserciones de agrupación por etiqueta (`[01] salida`, `Sin etiqueta`) se reemplazaron por aserciones de sección única "Evidencias" con conteo real.
- Novedad e incidencias quedan **deliberadamente intactas** (decisión C del plan §6): el filtro de novedad y el cálculo de incidencias quedan inertes, no se tocan.

**Verificación:** `eslint .` limpio; `vitest run` 97/97; `vite build` compila sin errores. `tsc --build` reporta 2 errores **preexistentes** (`truncate` no existe en `BadgeConfig`/`BadgeProps` con los typings de `@ai27-tech/ui@0.2.0-beta.6`) en `GaleriaSection.tsx` (badge del grid, fuera del alcance de este cambio) y `TablaViajes.tsx`; eran 3 antes de este cambio y bajaron a 2 al retirar el badge con `truncate` del expediente. Ninguno fue introducido por esta tarea.

**Archivos modificados:**

- `src/features/galeria/GaleriaSection.tsx`
- `src/features/expediente/ExpedienteGaleria.tsx`
- `src/features/expediente/ExpedienteGaleria.test.tsx`
- `src/lib/datos/tipos.ts`
- `CHANGELOG.md`

## 2026:10:01 — Implementación de filtrado por fechas en galería

**Resumen:** Se implementó filtrado por fechas en la galería del panel analista, integrado dentro de la barra de filtros existente. Por defecto muestra todas las evidencias sin filtro, resolviendo el problema crítico donde al primer día del mes no aparecían evidencias en la galería.

**Cambios:**

- **src/features/galeria/GaleriaSection.tsx**: Se integró filtrado por fechas dentro de la `FilterBar` existente con nuevo filtro "Período" (opciones: "Todos", "Hoy", "Esta semana", "Este mes", "Rango personalizado"). Cuando se selecciona "Rango personalizado", aparecen controles de fecha `desde` y `hasta`. Se reutiliza la función `rangoDeAtajo()` para los atajos predefinidos.
- **src/routes/\_privado/galeria.tsx**: El loader ahora carga TODOS los medios por defecto (sin filtro de fechas), pasando `desde: ''` y `hasta: ''` a `listarMedios()`.
- **src/lib/datos/medios.ts**: La función `listarMedios()` ahora solo aplica filtros de fecha cuando los valores no están vacíos (`filtros.desde && filtros.desde.trim() !== ''`), permitiendo el comportamiento "sin filtro".
- **src/features/galeria/GaleriaFilters.tsx**: Eliminado (componente separado que se creó inicialmente pero se integró finalmente dentro de `GaleriaSection.tsx`).

**Verificación:** `pnpm run typecheck` limpio en archivos modificados, `pnpm run lint` sin errores, `pnpm run format:check` correcto, `pnpm run test` todas las pruebas pasan.

**Archivos modificados:**

- `src/features/galeria/GaleriaSection.tsx`
- `src/routes/_privado/galeria.tsx`
- `src/lib/datos/medios.ts`
- `src/features/galeria/GaleriaFilters.tsx` (eliminado)
- `CHANGELOG.md`

## 2026:09:30 17:35 — Agregar favicon del panel (rama `feat/add-favicon`)

**Resumen:** el panel no tenía favicon; el `index.html` no declaraba ningún ícono. Se agrega el ícono de AI27 (la "e" con las ondas) en `public/favicon.ico` y se referencia desde el `<head>`. Al ser un proyecto Vite, el archivo vive en `public/` y se sirve desde la raíz (`/favicon.ico`).

**Cambios:**

- Se agregó `public/favicon.ico` (el ícono de marca de AI27).
- `index.html`: se añadió `<link rel="icon" type="image/x-icon" href="/favicon.ico" />` en el `<head>`.

**Verificación:** `pnpm build` compila sin errores; `favicon.ico` se copia a `dist/`. Se comprobó por HTTP que tanto `pnpm dev` como `pnpm preview` sirven `/favicon.ico` con `200 image/x-icon` y que el HTML entrega la etiqueta del ícono intacta. Verificado en el navegador (ventana de incógnito).

**Nota:** el `.ico` contiene una sola imagen de 256×256. Se sirve correctamente; si a futuro se busca máxima compatibilidad de repintado en la pestaña, conviene un PNG grande o un `.ico` multi-tamaño (16/32/48). No bloqueante.

**Archivos modificados:**

- `public/favicon.ico` (agregado)
- `index.html`
- `CHANGELOG.md`

## 2026:09:28 18:44 — Contrato del custodio por correo (EMAIL_AUTH): `custodioTelefono` → `custodioCorreo`

**Resumen:** la identidad del custodio migró de teléfono (SMS OTP) a correo + contraseña en toda la plataforma. El reporte ahora trae `custodioCorreo` en vez de `custodioTelefono`, así que el panel se alinea al contrato nuevo: se renombra el campo del tipo `Viaje`, el mapeo de Firestore lee `custodioCorreo`, y la UI muestra el correo tal cual donde antes formateaba el teléfono. El teléfono deja de mostrarse (queda solo como dato informativo en `usuarios/{uid}`, que el panel no necesita surfacear), así que el formateo de teléfono se retira por código muerto.

**Cambios:**

- `Viaje.custodioTelefono` → `Viaje.custodioCorreo` en el tipo, el mapeo de Firestore (`aViaje` lee `d.custodioCorreo`) y el mock de desarrollo (24 entradas).
- `ExpedienteResumenCards` y `ViajeCard`: el respaldo del nombre del custodio es ahora el **correo sin formatear** (un correo no es un teléfono; formatearlo produciría basura). La tarjeta "Custodio asignado" muestra el correo como subtítulo.
- Se eliminó `src/lib/formato/telefono.ts` y su prueba: su único consumidor era `ExpedienteResumenCards`, y la identidad ya no es un teléfono.
- Se actualizaron las pruebas de `ExpedienteResumenCards`/`ExpedienteHeader` al contrato nuevo; el caso de respaldo verifica que el correo se muestra sin formatear.
- Comentarios de `custodios.ts` alineados (`custodioCorreo`, respaldo al correo).

**Verificación:** `npm test` 78/78 (14 archivos), `eslint` limpio en los archivos tocados. `npm run typecheck` reporta 2 errores preexistentes ajenos a este cambio (`ExpedienteGaleria.tsx` y `GaleriaSection.tsx`, `truncate` en `BadgeConfig`), en archivos no tocados por esta tarea.

**Archivos modificados:**

- `src/lib/datos/tipos.ts`
- `src/lib/datos/viajesFirestore.ts`
- `src/lib/datos/viajesMock.ts`
- `src/lib/datos/custodios.ts`
- `src/features/expediente/ExpedienteResumenCards.tsx`
- `src/features/expediente/ExpedienteResumenCards.test.tsx`
- `src/features/expediente/ExpedienteHeader.test.tsx`
- `src/features/viajes/ViajeCard.tsx`
- `src/lib/formato/telefono.ts` (eliminado)
- `src/lib/formato/telefono.test.ts` (eliminado)
- `CHANGELOG.md`

## 2026:09:25 19:30 — Desbloquear CI y normalizar finales de línea (rama `chore/format-check-ci-fix`)

**Resumen:** `pnpm run format:check` —el primer paso del workflow de CI— volvía a marcar archivos en rojo en cada rama nueva, aun después de correr `pnpm format` y mergear. La causa raíz es de finales de línea: en Windows, `core.autocrlf=true` materializa el árbol de trabajo como CRLF, mientras que Prettier exige LF por defecto (`endOfLine: "lf"`), así que cada checkout fresco reintroducía el rojo. Se agrega `.gitattributes` que fija `eol=lf` para todo el texto, se renormaliza el árbol y se moderniza el hook de pre-commit de husky.

**Cambios:**

- Se agregó `.gitattributes` con `* text=auto eol=lf` (más los binarios marcados como `binary`). Con esto git escribe LF en el árbol de trabajo sin importar `core.autocrlf`, así que Prettier y el runner Linux de CI ven exactamente el mismo contenido que el blob. Es la corrección permanente del rojo recurrente de `format:check`.
- `.husky/pre-commit` se reduce a una sola línea (`pnpm lint-staged`). Se retiraron el shebang `#!/bin/sh` y la línea `. "$(dirname "$0")/_/husky.sh"`, deprecadas en husky 9 y que en husky 10 hacen fallar el hook.
- Se renormalizaron los finales de línea del árbol de trabajo a LF (sin cambios de contenido: `git diff --ignore-cr-at-eol` no reporta diferencias reales fuera de los archivos anteriores).

**Archivos modificados:**

- `.gitattributes` (nuevo)
- `.husky/pre-commit`
- `CHANGELOG.md`

## 2026:09:25 18:02 — Corregir `auth/invalid-api-key`: versionar `.env.production`

**Resumen:** el sitio desplegado cargaba pero fallaba con `FirebaseError: auth/invalid-api-key`. Causa: la config del SDK web (`VITE_FIREBASE_*`) se inyecta en tiempo de build desde `.env`, que es por máquina y no se versiona, así que el build de GitHub Actions compilaba con `apiKey` vacío. Se agregó `.env.production` (versionado) con los valores del SDK web, que Vite carga automáticamente en `vite build`. Estos valores no son secretos: identifican el proyecto y viajan en el bundle del cliente de todos modos; la autorización vive en las reglas de Firestore/Storage.

**Cambios:**

- Se creó `.env.production` con la config del SDK web de Firebase del proyecto `custodio-906e7268`.
- Se desidignoró `.env.production` en `.gitignore` (junto a `.env.example` y `.env.test`).

**Verificación:** build de producción con el `.env` local apartado (simulando el runner de CI): el `apiKey` queda incrustado en `dist/assets/cliente-*.js`.

**Archivos modificados:**

- `.env.production`
- `.gitignore`

## 2026:09:25 17:41 — Eliminar la configuración muerta de App Hosting

**Resumen:** tras migrar el despliegue a Firebase Hosting y eliminar el backend de App Hosting (que fallaba esperando un servidor en `PORT=8080`), se elimina `apphosting.yaml` del repo por quedar sin uso. El `.npmrc` y su expansión del token se conservan porque siguen haciendo falta para instalar `@ai27-tech/ui` en el build local y en CI.

**Cambios:**

- Se eliminó `apphosting.yaml` (config del backend de App Hosting, ya borrado).

**Archivos modificados:**

- `apphosting.yaml` (eliminado)

## 2026:09:25 17:43 — CI/CD: despliegue automático a Firebase Hosting

**Resumen:** se agregó un workflow de GitHub Actions que compila y despliega el panel a Firebase Hosting (canal live) en cada push a `pf-wfap-m`, recuperando el despliegue automático que tenía App Hosting pero por la vía estática correcta. Usa la acción oficial `FirebaseExtended/action-hosting-deploy` con una cuenta de servicio guardada en el secreto `FIREBASE_SERVICE_ACCOUNT`. De paso se corrigió el workflow de CI, cuyo `pnpm install` también necesitaba `PNPM_CONFIG_NPMRC_AUTH_FILE` para autenticar contra GitHub Packages con pnpm 12.3.4.

**Cambios:**

- Se creó `.github/workflows/deploy.yml`: install (con auth de GitHub Packages) → build → deploy a Hosting canal live del proyecto `custodio-906e7268`.
- Se agregó `PNPM_CONFIG_NPMRC_AUTH_FILE=.npmrc` al paso de instalación de `.github/workflows/ci.yml`.

**Archivos modificados:**

- `.github/workflows/deploy.yml`
- `.github/workflows/ci.yml`

## 2026:09:25 17:34 — Migrar el despliegue a Firebase Hosting (SPA estática)

**Resumen:** el build de App Hosting ya compilaba, pero el rollout fallaba porque el contenedor no escuchaba en `PORT=8080`: el panel es una SPA de Vite sin servidor, y App Hosting (pensado para Angular/Next.js) esperaba un proceso servidor. Como el panel es 100% cliente, se migró el despliegue a Firebase Hosting, que sirve archivos estáticos desde CDN sin contenedor. Se agregó el bloque `hosting` a `firebase.json` con `public: dist` y un rewrite de SPA (todas las rutas → `/index.html`) para que el enrutado en cliente de TanStack Router resuelva los enlaces profundos.

**Cambios:**

- Se agregó el bloque `hosting` a `firebase.json`: `public: "dist"`, `ignore` estándar y rewrite `**` → `/index.html`.

**Verificación:** build local con pnpm 12.3.4 correcto; probado con el emulador de Hosting: `/` y rutas profundas como `/viajes/abc123` devuelven `index.html` (200), y los assets se sirven como archivo con su MIME correcto.

**Archivos modificados:**

- `firebase.json`

## 2026:09:25 17:30 — Causa raíz del 401 en el build: pnpm ignora ${VAR} en el .npmrc

**Resumen:** se identificó y corrigió la verdadera causa del `401 Unauthorized` al instalar `@ai27-tech/ui` en el build de App Hosting. Desde pnpm v11.5.3 (el repo usa 12.3.4), pnpm **no expande `${...}` en las líneas de credencial del `.npmrc` del proyecto** por seguridad (GHSA-3qhv-2rgh-x77r), así que el token se ignoraba en silencio y la petición viajaba sin autenticación. Se agregó la variable `PNPM_CONFIG_NPMRC_AUTH_FILE=.npmrc` en `apphosting.yaml`, que indica a pnpm que trate el `.npmrc` del repo como archivo de auth de confianza y vuelva a expandir el token. Verificado localmente con pnpm 12.3.4: sin la variable el install da 401; con ella instala correctamente.

**Cambios:**

- Se agregó `PNPM_CONFIG_NPMRC_AUTH_FILE=.npmrc` (availability BUILD) en `apphosting.yaml`.
- Se revirtieron las líneas `always-auth` del `.npmrc` (no aplicaban a este problema); el archivo vuelve a su forma mínima con la expansión de `${GH_PACKAGES_TOKEN}`.

**Archivos modificados:**

- `apphosting.yaml`
- `.npmrc`

## 2026:09:25 17:11 — Forzar always-auth en la descarga de GitHub Packages

**Resumen:** tras resolver el secreto, el build de App Hosting seguía dando `401 Unauthorized` al instalar `@ai27-tech/ui`. La causa: pnpm enviaba el token en la petición de metadata pero no en la descarga del tarball (`npm.pkg.github.com/download/...`). Se agregó `always-auth=true` al `.npmrc` para forzar el token en todas las peticiones al host. Se verificó instalando el paquete con el token real (descarga del tarball incluida).

**Cambios:**

- Se agregaron `//npm.pkg.github.com/:always-auth=true` y `always-auth=true` al `.npmrc` versionado.

**Archivos modificados:**

- `.npmrc`

## 2026:09:25 16:49 — Acceso a GitHub Packages en el build de Firebase App Hosting

**Resumen:** el despliegue en Firebase App Hosting fallaba con `401 Unauthorized` al instalar dependencias, porque el build en la nube no tenía credenciales para `@ai27-tech/ui` en GitHub Packages. Se agregó un `.npmrc` versionado sin token (lee la credencial de la variable de entorno `GH_PACKAGES_TOKEN`), un `apphosting.yaml` que inyecta esa variable desde Secret Manager durante el build, y se alineó el workflow de CI al mismo esquema.

**Cambios:**

- Se creó `apphosting.yaml` con la configuración de App Hosting: expone `GH_PACKAGES_TOKEN` (desde el secreto homónimo en Secret Manager) como variable de entorno disponible en el build.
- Se creó un `.npmrc` versionado que apunta el scope `@ai27-tech` a `https://npm.pkg.github.com` y lee el token de `${GH_PACKAGES_TOKEN}`. No contiene el token literal, por eso es seguro versionarlo.
- Se ajustó `.gitignore` para forzar la inclusión del `.npmrc` versionado (`.npmrc` seguido de `!.npmrc`), manteniendo la protección contra un token literal.
- Se simplificó el workflow de CI: en lugar de construir el `.npmrc` a mano, `pnpm install` recibe `GH_PACKAGES_TOKEN` como variable de entorno y usa el `.npmrc` del repo.

**Archivos modificados:**

- `apphosting.yaml`
- `.npmrc`
- `.gitignore`
- `.github/workflows/ci.yml`

## 2026:09:25 16:27 — Correcciones de UI (rama `chore/ui-bugs`)

**Resumen:** dos correcciones de interfaz. La pestaña «Viajes» del menú lateral se apagaba al entrar al detalle de un viaje, y el visor de la galería abría el archivo equivocado cuando había más de una página de resultados. La rama corrige ambos y deja el archivo de la galería con el formato de Prettier.

**Cambios — shell (`src/app/shell/AppShell.tsx`):**

- El resaltado del ítem activo del `Sidebar` pasa de `matchRoute({ to })` a `matchRoute({ to, fuzzy: true })`. Con el match exacto, «Viajes» se apagaba al navegar a la subruta de detalle `/viajes/$id`; el match difuso lo mantiene activo también en las subrutas. Es seguro porque ningún destino del nav es prefijo de otro (sólo `/viajes` tiene hijos), así que no se encienden dos pestañas a la vez.

**Cambios — galería (`src/features/galeria/GaleriaSection.tsx`):**

- Se corrigió el archivo que abría el `Visor`. El estado abierto se rastreaba por índice de la página (`openIndex = inicioGrid + index`), pero el `Visor` recibe el arreglo completo de `medios`, no la porción paginada; a partir de la segunda página, el índice apuntaba al medio equivocado. Ahora el estado guarda el **id** del medio (`openMedioId`) y el `initialIndex` del `Visor` se calcula buscando ese id en el arreglo completo (`initialVisibleIndex`). El mismo arreglo aplica a la apertura desde la vista de cuadrícula (`ImageCard.onClick`) y desde la vista de lista (`Table.onRowClick`), que antes también dependían del índice paginado.
- Sin cambios de comportamiento en el resto del componente; el `chore: format check` que acompaña a la rama sólo reaplicó Prettier sobre este archivo (imports multilínea, JSX y espacios en blanco).

**Archivos modificados:**

- `src/app/shell/AppShell.tsx`
- `src/features/galeria/GaleriaSection.tsx`
- `CHANGELOG.md`

## 2026:09:25 12:20 — Limpieza de UI (rama `chore/app-cleanup`)

**Resumen:** limpieza de la interfaz sobre elementos que aún no tenían función real. Se retiran del shell la barra de búsqueda y el botón de notificaciones, se hace colapsable la barra lateral, los rótulos de los filtros de viajes pasan de la estética monoespaciada en versalitas a etiquetas legibles, y el teléfono del custodio se muestra agrupado en el expediente mediante un nuevo formateador.

**Cambios — shell (`src/app/shell/AppShell.tsx`):**

- Se eliminó el `Input` de búsqueda («Buscar viajes, folios…») que ocupaba el `brand` del `Navbar` y el botón de `Notificaciones` (`Bell`); las importaciones de `Input`, `Bell` y `Search` se retiraron al quedar sin uso. El `Navbar` conserva sólo el botón de cuenta de usuario en `actions`.
- La `Sidebar` ahora es colapsable: nuevo estado `colapsada`, con `collapsed` y `onToggleCollapse`; al colapsar se oculta el encabezado «AI27» (`header` pasa a `undefined`).

**Cambios — filtros de viajes (`src/features/viajes/ViajesFilters.tsx`):**

- Los rótulos de los seis `FormField` dejan de usar el componente `RotuloFiltro` (monoespaciado, versalitas, `tracking-widest`) y pasan a etiquetas de texto simples: `FECHA [PERIODO]` → «Periodo», `DESDE` → «Desde», `HASTA` → «Hasta», `PLACA [UNIDAD]` → «Placa», `CUSTODIO [AGENTE]` → «Custodio», `ETIQUETA [TAG]` → «Etiqueta», `NOVEDAD [STATUS]` → «Novedad». Se eliminó el helper `RotuloFiltro`, ya sin uso.

**Cambios — expediente (`src/features/expediente/ExpedienteResumenCards.tsx`):**

- El teléfono del custodio se muestra agrupado con el nuevo `formatearTelefono` tanto en el valor de respaldo (cuando no hay `custodioName`) como en el contexto de la tarjeta.
- La tarjeta de archivos registrados dejó de mostrar el contexto «de {mediosEsperados} esperados»; ahora presenta sólo el conteo de archivos subidos.
- `ExpedienteResumenCards.test.tsx`: se ajustaron dos pruebas para esperar el teléfono agrupado (`+52 (556) 332 9999`) y para verificar que ya no aparece el texto «esperados».

**Cambios — formato (`src/lib/formato/telefono.ts`, nuevo):**

- `formatearTelefono(valor)`: agrupa un E.164 mexicano como `+XX (XXX) XXX XXXX` (código de país + nacional en 3-3-4). Es puramente cosmético: devuelve la cadena vacía para valores nulos o vacíos, y respeta tal cual cualquier valor que no empiece con `+` o cuya longitud no sea la esperada (12 dígitos), para no mutilar el dato.
- `telefono.test.ts` (nuevo): cubre el agrupado del E.164 mexicano, la normalización de separadores previos, los valores vacíos/nulos, y el respeto de valores sin prefijo `+` o de longitud atípica.

**Archivos modificados:**

- `src/app/shell/AppShell.tsx`
- `src/features/viajes/ViajesFilters.tsx`
- `src/features/expediente/ExpedienteResumenCards.tsx`
- `src/features/expediente/ExpedienteResumenCards.test.tsx`
- `src/lib/formato/telefono.ts`
- `src/lib/formato/telefono.test.ts`
- `CHANGELOG.md`

## 2026:09:23 18:00 — Integración con Firebase y corrección del contrato

**Resumen:** la capa de datos deja de leer campos que el productor no escribe y conecta las agregaciones reales del reporte. Se alinea el contrato con `pf-app-custodio` §5.1 verificado contra documentos reales, se corrige el modelo de autorización documentado (allowlist de correo, no custom claim) y se declaran los índices compuestos en `pf-infra-firebase`.

**Cambios — frontera de datos (`src/lib/datos/`):**

- `tipos.ts`: `Viaje.custodioCorreo` → `custodioTelefono` (E.164; el custodio se identifica por teléfono, no por correo). `Medio.etiqueta: string` → `etiquetas: string[]` (el contrato lleva un array). Nuevo helper `etiquetaVisible(medio)` (primera etiqueta o «Sin etiqueta»). `Etiqueta` gana `categoria?: 'SITUACION' | 'EVIDENCIA'`.
- `custodios.ts` (nuevo): `obtenerCustodios(uids)` y `enriquecerConNombres(viajes)` resuelven el **nombre** del custodio desde `usuarios/{uid}.nombre` (el reporte no lo trae), con deduplicado, en paralelo y con respaldo al teléfono. Se aplica en `listarViajesFirestore` y `obtenerViajeFirestore`.
- `viajesFirestore.ts`: mapea `custodioTelefono`; nuevo `conteoDeMedios(d)` que trata `resumenMedios` como **snapshot de cierre** (viaje `ACTIVO` → `fotos = mediosSubidos`, `audios = 0`; cerrado/descartado → `resumenMedios`).
- `medios.ts`: mapea `etiquetas` como array; el filtro de galería pasa a `where('etiquetas', 'array-contains', …)`.
- `catalogos.ts`: lee el documento único `catalogos/etiquetas` y mapea su array `valores` (`[{ id, nombre, categoria, orden, activo }]`), en vez de la colección provisional `catalogos_etiquetas`. Nuevo `mapearValores` puro.
- `metricasFirestore.ts` (nuevo): agregaciones reales del reporte. Cabecera con `getCountFromServer` (viajes, incidencias, evidencias fotográficas por `count` sobre `medios` tipo FOTO, efectividad), gráficas no agregables por lectura acotada (`descartesPorMotivo`, `capturasPorHora`, `gbAcumulados`), y `gigabytesAcumulados` con `sum(sizeBytes)`. `metricas.ts` conmuta a esta rama (import diferido) cuando `VITE_DATOS_MOCK` es false.

**Cambios — UI (consumen `etiquetaVisible`/`custodioTelefono`):** `Visor.tsx`, `Miniatura.tsx`, `GaleriaSection.tsx`, `ExpedienteGaleria.tsx`, `ViajeCard.tsx`, `ExpedienteResumenCards.tsx`, y los `provisional.ts` de galería y expediente.

**Cambios — infraestructura (`pf-infra-firebase`):** nuevo `firestore.indexes.json` con 10 índices compuestos para las consultas del panel, referenciado desde `firebase.json`. `test/reglas.test.js` gana dos regresiones de la allowlist (un correo fuera de `config/analistas.correos` no lee ni consulta).

**Cambios — documentación:** `docs/PLAN.md` §5/§6/§9 y `README.md` corregidos: `custodioTelefono`, `etiquetas` array, `resumenMedios` como snapshot, autorización por correo (no custom claim), e índices en `pf-infra-firebase`. `.env.example` describe el web appId y el modelo de allowlist.

**Verificación:** `pnpm typecheck`, `pnpm lint`, `pnpm build` y `pnpm test` (13 archivos, 64 pruebas) en verde. Las pruebas de reglas del emulador y el despliegue de índices quedan para CI/entorno con Java y credenciales del proyecto.

## 2026:09:23 13:19

**Resumen:** Pantalla de Expediente de un viaje (rama `feat/single-viaje-implementation`): la ruta `/viajes/$id` deja de ser inexistente y monta la vista real del expediente —cabecera con estados y exportación a PDF, cuatro tarjetas de resumen y la galería de evidencias agrupada por etiqueta—. La lista de viajes se movió a la ruta índice para dejar sitio al detalle, y el diseño de tarjeta del reporte se extrajo a un componente compartido que ahora usan reporte y expediente.

**Cambios — ruteo:**

- `src/routes/_privado/viajes.tsx` → `src/routes/_privado/viajes.index.tsx` (renombrado): `Pantalla_Viajes` pasa a ser la ruta índice `/_privado/viajes/` para convivir con la ruta de detalle. Sin cambios de comportamiento salvo que `onAbrirViaje` ahora **navega** a `/viajes/$id` con `useNavigate` en vez de sólo registrar en consola, ya que el destino ya existe.
- `src/routes/_privado/viajes.$id.tsx` (nuevo): `Pantalla_Expediente`. Lee `id` de los parámetros, consulta el viaje con `useQuery(['viaje', id], obtenerViaje)` y sus medios con `useQuery(['medios', id], …)`, esta última habilitada sólo cuando el viaje resolvió. Mientras el corpus real esté vacío o la lectura falle, la consulta de medios cae a `MEDIOS_MUESTRA_EXPEDIENTE`. Estados: esqueleto al cargar; tarjeta de error con enlace «Volver a viajes» cuando la consulta falla o el viaje es `null` (con textos distintos para «no encontrado» y «no se pudo cargar»); y `ExpedienteDetalle` con datos.

**Cambios — expediente (`src/features/expediente/`):**

- `ExpedienteDetalle.tsx` (nuevo): compone la pantalla presentacional —`ExpedienteHeader`, `ExpedienteResumenCards` y `ExpedienteGaleria`— recibiendo viaje y medios ya resueltos por props, con el cuerpo desplazable de altura acotada.
- `ExpedienteHeader.tsx` (nuevo): cabecera con breadcrumb hacia `/viajes`, las `placas` en monoespaciada, un `Badge` por cada `EstadoOperativo` (vía `presentacionDeEstado`, sin decidir color) y el botón «Exportar reporte PDF» que dispara `window.print()` —el PDF del expediente es la vista impresa, sin librería (docs/PLAN.md §8)—.
- `ExpedienteResumenCards.tsx` (nuevo): las cuatro tarjetas del expediente (fecha de registro con indicador En progreso/Cerrado, custodio asignado con respaldo `custodioName ?? custodioCorreo`, archivos registrados sobre `mediosEsperados`, y duración del viaje), todas sobre `TarjetaResumen` y usando sólo campos reales de `Viaje`.
- `ExpedienteGaleria.tsx` (nuevo): agrupa los medios por `etiqueta` y los presenta con `ImageCarousel`/`ImageCard` de `@ai27-tech/ui`, una sección por grupo con conteo real de evidencias, y abre cada archivo en el `Visor`. Las miniaturas de muestra usan el SVG local determinista; las reales resuelven `urlMiniatura`.
- `ExpedienteDetalleSkeleton.tsx` (nuevo): esqueleto de carga del expediente completo, para que la pantalla no salte al resolver la consulta.
- `provisional.ts` (nuevo): `MEDIOS_MUESTRA_EXPEDIENTE`, evidencias de muestra agrupadas en tres secciones (inspección de origen, incidencias en ruta, llegada y cotejo) como la maqueta, deterministas y sin red. Se borra cuando el expediente consuma medios reales.
- `ExpedienteGaleria.test.tsx`, `ExpedienteHeader.test.tsx`, `ExpedienteResumenCards.test.tsx` (nuevos): pruebas de agrupación/estado vacío de la galería, del breadcrumb/estados/acción de impresión de la cabecera, y del contenido de las cuatro tarjetas de resumen.

**Cambios — componente compartido y utilidades:**

- `src/components/TarjetaResumen.tsx` (nuevo) y `src/components/TarjetaResumen.test.tsx` (nuevo): el diseño de tarjeta que nació en la cabecera del reporte, extraído para compartirse entre reporte y expediente (rótulo en versalitas, ícono, valor con `tamanoValor` `grande`/`medio`, `contexto` y `delta` opcional con color por favorabilidad e `invertirColorDelta`). Sobre la `Card` de la librería.
- `src/features/reporte/TarjetaEstadistica.tsx`: se reescribió como adaptador delgado que traduce una `Estadistica` a las props de `TarjetaResumen`, en vez de dibujar la tarjeta a mano; el marcado y el formateo del delta se movieron al componente compartido.
- `src/lib/formato/fechas.ts`: se agregó `duracionEntre(inicio, fin, ahora?)`, que devuelve la duración como `HHh MMm` (o `MMm` si dura menos de una hora) y mide contra `ahora` cuando el viaje sigue abierto. Alimenta la tarjeta de duración del expediente.
- `src/features/galeria/provisional.ts`: se agregó `idCortoDe(medio)`, el sello hexadecimal corto y estable de la maqueta (`#4a8b9c1`) derivado del id con el mismo hash determinista, que la galería del expediente muestra bajo cada miniatura.

**Archivos modificados:**

- `src/routes/_privado/viajes.index.tsx` (renombrado desde `viajes.tsx`)
- `src/routes/_privado/viajes.$id.tsx`
- `src/features/expediente/ExpedienteDetalle.tsx`
- `src/features/expediente/ExpedienteDetalleSkeleton.tsx`
- `src/features/expediente/ExpedienteHeader.tsx`
- `src/features/expediente/ExpedienteHeader.test.tsx`
- `src/features/expediente/ExpedienteResumenCards.tsx`
- `src/features/expediente/ExpedienteResumenCards.test.tsx`
- `src/features/expediente/ExpedienteGaleria.tsx`
- `src/features/expediente/ExpedienteGaleria.test.tsx`
- `src/features/expediente/provisional.ts`
- `src/components/TarjetaResumen.tsx`
- `src/components/TarjetaResumen.test.tsx`
- `src/features/reporte/TarjetaEstadistica.tsx`
- `src/lib/formato/fechas.ts`
- `src/features/galeria/provisional.ts`
- `CHANGELOG.md`

## 2026:09:23 10:57

**Resumen:** Actualización de `@ai27-tech/ui` de `0.2.0-beta.1` a `0.2.0-beta.2`, que trae los componentes usados por el expediente (`ImageCarousel`, `ImageCard`, `Visor`).

**Cambios:**

- `package.json`: se subió `@ai27-tech/ui` de `0.2.0-beta.1` a `0.2.0-beta.2`.
- `pnpm-workspace.yaml`: se agregó `minimumReleaseAgeExclude` con `@ai27-tech/ui@0.2.0-beta.2`, para que la política de antigüedad mínima de publicación no bloquee la instalación de un beta recién publicado.
- `pnpm-lock.yaml`: se regeneró con la nueva versión.

**Archivos modificados:**

- `package.json`
- `pnpm-workspace.yaml`
- `pnpm-lock.yaml`
- `CHANGELOG.md`

## 2026:09:22 17:42

**Resumen:** Pantalla de Reporte completa (rama `feat/report-section-implementation`): la ruta `/reporte` deja de ser marcador y monta la vista real con cabecera, selector de periodo, cuatro tarjetas de estadística y tres gráficas de recharts, todo sobre una nueva frontera de datos `lib/datos/metricas` con fuente mock, y con soporte de impresión a PDF desde el navegador.

**Cambios — frontera de datos:**

- `src/lib/datos/metricas.ts` (nuevo): la FRONTERA de las métricas, mismo patrón que `viajes.ts`. Expone `obtenerMetricas(periodo)` seleccionando fuente por `VITE_DATOS_MOCK` (hoy sólo existe el mock; la rama real de agregaciones de Firestore se conecta en F5, cuando las reglas autoricen al analista) y `folioDePeriodo(periodo)`, que deriva el folio del corte (`EXP-2026-09-MX`, o `EXP-AAAA-MM_a_MM-MX` cuando el rango cruza meses). Define los tipos que consume la pantalla: `Estadistica` (`valor` ya formateado, `delta` como fracción o `null`, `contexto`), `EstadisticasReporte` (las cuatro tarjetas), `PuntoCategoria`/`PuntoSerie`, `GraficasReporte` (`descartesPorMotivo`, `capturasPorHora`, `gbAcumulados`) y `Metricas`. Deliberadamente sin métricas de volumen ni rankings de custodios por cantidad de fotos (`docs/PLAN.md` §8).
- `src/lib/datos/metricasMock.ts` (nuevo): implementación estática que calcula las mismas cifras sobre datos de desarrollo, para que la pantalla funcione mientras F1 sigue cerrada.

**Cambios — pantalla y componentes (`src/features/reporte/`):**

- `ReporteSection.tsx` (nuevo): orquesta la pantalla siguiendo el patrón de Viajes. El periodo vive en estado (`SeleccionPeriodo`, inicial `{ atajo: 'mes' }`), se resuelve con `resolverPeriodo` y es la clave de `useQuery(['metricas', rango], …)`, así cada periodo se cachea por separado. Mapea `isPending`/`isError`/`isSuccess` a los estados de carga, error y vacío; el vacío se detecta cuando `viajesAuditados.valor === '0'` y ofrece ampliar el rango al mes. El bloque con datos se envuelve en `.reporte-imprimible`.
- `ReporteHeader.tsx` (nuevo): cabecera con título, `Badge` «AI27 FORENSIC AUDIT», el folio en pastilla monoespaciada, subtítulo, el `SelectorPeriodo` y un botón Imprimir (`onImprimir ?? window.print`). La fila de controles lleva `no-imprimir` para no salir en el PDF.
- `SelectorPeriodo.tsx` (nuevo): grupo de atajos Hoy/Semana/Mes/Rango con `aria-pressed`; al elegir Rango aparecen dos `input type="date"` con validación por `esRangoValido` y aviso `role="alert"` cuando la fecha inicial es posterior a la final.
- `TarjetaEstadistica.tsx` (nuevo) y `TarjetasEstadistica.tsx` (nuevo): la tarjeta presentacional (valor grande, delta con signo y flecha, verde/rojo según favorabilidad, con `invertirColorDelta` para métricas donde subir es malo) y la fila de las cuatro tarjetas (viajes auditados, incidencias, evidencias fotográficas, efectividad de custodia) con sus iconos de lucide.
- `GraficasSection.tsx` (nuevo): banda «Operación y evidencia» que dispone `GraficaDescartes` y `GraficaCapturasPorHora` en dos columnas y `GraficaGbAcumulados` a lo ancho.
- `graficas/Graficas.tsx` (nuevo): las tres gráficas de recharts, cada una presentacional y con su propio estado vacío: descartes por motivo (barras horizontales), capturas por hora (línea sobre 24 h) y almacenamiento acumulado en GB (área con degradado).
- `graficas/PanelGrafica.tsx` (nuevo): marco común de una gráfica (título, subtítulo, `extra` opcional y cuerpo de alto fijo) sobre la `Card` de `@ai27-tech/ui`.
- `graficas/tema.ts` (nuevo): `COLORES` y `ESTILO_TOOLTIP` como cadenas `var(--…)` que recharts resuelve contra el DOM, para que el tema claro/oscuro se herede sin recalcular; no define ningún color propio.
- `estados.tsx` (nuevo): esqueletos de carga (tarjetas y gráficas), estado vacío (`ReporteVacio`) y estado de error (`ReporteError`), con el mismo encuadre que los estados de `ViajesList`.
- `SelectorPeriodo.test.tsx` y `TarjetaEstadistica.test.tsx` (nuevos): pruebas de los dos componentes con lógica propia —atajo activo, notificación de cambio, campos de Rango y aviso de rango inválido; y título/valor, formato del delta con color según favorabilidad y ausencia de delta sin periodo anterior.

**Cambios — ruta, estilos y dependencia:**

- `src/routes/_privado/reporte.tsx`: la ruta deja de renderizar `EncabezadoPagina` + `PorConstruir` y ahora monta `<ReporteSection />`.
- `src/styles/globales.css`: se amplió la hoja `@media print` para que el PDF abarque toda la información: se libera la altura/desbordes de `html`/`body`/`#root`/`main`, `.bloque-imprimible` evita cortes de página, la gráfica responsiva ocupa el 100 % y los SVG conservan sus colores (`print-color-adjust: exact`).
- `package.json`: se agregó `recharts` `^3.10.1` como dependencia (con su entrada en `pnpm-lock.yaml`).

**Archivos modificados:**

- `src/lib/datos/metricas.ts`
- `src/lib/datos/metricasMock.ts`
- `src/features/reporte/ReporteSection.tsx`
- `src/features/reporte/ReporteHeader.tsx`
- `src/features/reporte/SelectorPeriodo.tsx`
- `src/features/reporte/SelectorPeriodo.test.tsx`
- `src/features/reporte/TarjetaEstadistica.tsx`
- `src/features/reporte/TarjetaEstadistica.test.tsx`
- `src/features/reporte/TarjetasEstadistica.tsx`
- `src/features/reporte/GraficasSection.tsx`
- `src/features/reporte/estados.tsx`
- `src/features/reporte/graficas/Graficas.tsx`
- `src/features/reporte/graficas/PanelGrafica.tsx`
- `src/features/reporte/graficas/tema.ts`
- `src/routes/_privado/reporte.tsx`
- `src/styles/globales.css`
- `package.json`
- `pnpm-lock.yaml`
- `CHANGELOG.md`

## 2026:09:21 17:39

**Resumen:** Convenciones y documentación: registro de los sustantivos de dominio nuevos en el steering de nombres y corrección del README sobre el estado real de `@ai27-tech/ui`.

**Cambios:**

- `.kiro/steering/naming-conventions.md`: en §4 se agregaron `placas` a la lista de sustantivos de dominio canónicos, junto a `viaje`, `bitacora`, etc. En §6 se agregó `pf-web-frontend-analist-panel` a la lista de repos en el alcance de la convención, y el texto pasó de «los dos frontends» a «los tres frontends». El resto del archivo, incluida la excepción de los sustantivos de dominio y el criterio sobre inconsistencias existentes, quedó sin cambio.
- `README.md`: la sección «### 2. `@ai27-tech/ui` requiere acceso a GitHub Packages», que afirmaba que la librería no estaba en `package.json` y que el panel no tenía componentes prefabricados, ya no era cierta — `package.json` fija `@ai27-tech/ui` en `0.2.0-beta.1` y ya se construyeron componentes reales con ella (`Card`, `Badge`, `Select`, `Input`, `FormField`, `Pagination`, `Button`). Se reescribió como una sección propia «## `@ai27-tech/ui`» que declara la librería instalada y conserva la nota de que se publica en GitHub Packages y requiere un token con `read:packages` para instalarla o actualizarla. Como ese bloqueo quedó resuelto, la sección «## Dos cosas que hoy bloquean el uso real» pasó a «## Una cosa que hoy bloquea el uso real», dejando sólo el bloqueo de lectura de Firestore (fase F1), que no cambia. La sección `## Convenciones` no se tocó.

**Archivos modificados:**

- `.kiro/steering/naming-conventions.md`
- `README.md`
- `CHANGELOG.md`

## 2026:09:21 17:25

**Resumen:** Componentes de filtros (`FiltrosActivos.tsx`, `ViajesFilters.tsx`) y cableado de la pantalla (`Pantalla_Viajes` en `src/routes/_privado/viajes.tsx`).

**Cambios — filtros:**

- `src/features/viajes/FiltrosActivos.tsx` (nuevo): fila «FILTROS ACTIVOS:» con un chip `Badge pill` por criterio activo distinto del periodo (`placas`, `custodioName`, `etiqueta` —resuelto a su nombre buscando en `etiquetas` por `id`, o el id tal cual si no se encuentra—, `isUpdated`), cada uno con un botón de cierre (`Button variant="ghost" size="sm"`, `aria-label` que nombra el filtro) que llama `onQuitarFiltro(clave)`, y un control «Limpiar todo» al final. La fila completa se omite (`return null`) cuando no hay ningún criterio activo fuera del periodo. El periodo nunca aparece como chip.
- `src/features/viajes/ViajesFilters.tsx` (nuevo): Panel_Filtros. Componente controlado (`filtros` completo entra, `filtros` completo sale por `onFiltrosChange`), con estado local propio de `SeleccionPeriodo` inferido una sola vez al montar (comparando `filtros.desde`/`hasta` contra los tres atajos calculados para "ahora"; si no coincide con ninguno, se asume `{ atajo: 'rango', ... }`) y estado local del texto en vuelo de placas/custodio para el debounce de 300 ms. Cinco `FormField` con los rótulos exactos del diseño (`FECHA [PERIODO]`, `PLACA [UNIDAD]`, `CUSTODIO [AGENTE]`, `ETIQUETA [TAG]`, `NOVEDAD [STATUS]`): `Select` de periodo con cuatro opciones que resuelve y emite de inmediato para los tres atajos, o muestra dos `Input type="date"` para `'rango'` que validan con `esRangoValido` antes de emitir (si es inválido, ambos reciben `invalid` y no se emite, conservando el último rango válido); `Input` de placas y custodio con debounce y omisión de la clave cuando el campo queda vacío; `Select` de etiqueta con `''` → «Cualquier etiqueta» y una opción por cada elemento de la propiedad `etiquetas`; `Select` de novedad con la conversión a `boolean | undefined` en el manejador, no en el tipo. Se agregó un helper local `omitirClave` para quitar una clave de un objeto sin dejarla en `undefined` (`exactOptionalPropertyTypes` está activo en `tsconfig.app.json`) sin recurrir al patrón de desestructurar-para-descartar, que ESLint marca como variable sin uso bajo la configuración de este repo. Compone `FiltrosActivos` debajo de los controles; `onLimpiarTodo` restablece el periodo a `{ atajo: 'mes' }`, limpia los criterios sueltos y pone `page: 1` conservando `pageSize`. Sin el botón «+ Más filtros» y sin colores literales.
- Se verificaron las firmas reales de `Select`, `Input`, `FormField`, `Badge`, `Button`, `Card`/`CardBody` contra `node_modules/@ai27-tech/ui/dist/components/**/*.d.ts` antes de escribir ambos componentes.

**Cambios — cableado de la pantalla:**

- `src/routes/_privado/viajes.tsx` (reescrito): `Pantalla_Viajes` reemplaza a `PorConstruir`, conservando `<EncabezadoPagina titulo="Viajes" />`. Estado propio: `SeleccionPeriodo` (inicial `{ atajo: 'mes' }`), `criterios` (`placas`/`custodioName`/`etiqueta`/`isUpdated`, con spread condicional para respetar `exactOptionalPropertyTypes` al recibirlos de `ViajesFilters`), `page` (inicial 1) y `pageSize` (inicial 10). `filtros: FiltrosViaje` se deriva combinando `resolverPeriodo(periodo)` con `criterios`, `page` y `pageSize`, y es la clave completa de `useQuery(['viajes', filtros], () => listarViajes(filtros))`; `isPending`/`isError`/`refetch` se mapean a `estado: 'cargando' | 'error' | 'listo'` y a `onReintentar`. Un segundo `useQuery(['etiquetas'], listarEtiquetas)` alimenta la propiedad `etiquetas` de `ViajesFilters`. Cualquier cambio de filtro o de `pageSize` reinicia `page` a 1. `onAbrirViaje` sólo hace `console.info` con un comentario explícito de que la ruta de detalle no existe en esta entrega; no navega. Estructura raíz `<div className="flex h-full min-h-0 flex-col">` con `EncabezadoPagina` y un `<div className="flex min-h-0 flex-1 flex-col gap-4 px-8 py-6">` conteniendo `ViajesFilters` y `ViajesList`.

**Archivos modificados:**

- `src/features/viajes/FiltrosActivos.tsx`
- `src/features/viajes/ViajesFilters.tsx`
- `src/routes/_privado/viajes.tsx`
- `CHANGELOG.md`

## 2026:09:21 17:08

**Resumen:** Componentes de la lista: `ViajeCard.tsx`, `ViajesListSkeleton.tsx` y `ViajesList.tsx`.

**Cambios:**

- `src/features/viajes/ViajeCard.tsx` (nuevo): Renglon_Viaje. `Card variant="outlined"` de `@ai27-tech/ui` con `onClick`, que lo rinde como `button` enfocable con el teclado sin `tabIndex`/`onKeyDown` a mano. Mosaico con `Truck` de `lucide-react`; línea 1 con `placas` en `font-mono font-bold` y un `Badge` por cada elemento de `viaje.estados`, con `variant`/`dot`/`pulse`/etiqueta obtenidos de `presentacionDeEstado` (`./mapeoEstados`) — el componente no decide color; línea 2 con `Calendar` + `fechaHoraDeViaje(viaje.abiertoEn)`, `User` + «Custodio: {nombre}» (`custodioName ?? custodioCorreo`, R8.9), y `Files` + «{uploadedFiles} archivos» con `cifras-tabulares`; `ChevronRight` decorativo con `aria-hidden`. Sin tira de miniaturas ni paréntesis de detalle (fuera de alcance) y sin colores literales.
- `src/features/viajes/ViajesListSkeleton.tsx` (nuevo): `count` marcadores `bg-surface-high animate-pulse` con la altura aproximada de un `ViajeCard` real, para que la lista no salte al resolver la consulta (R11.1).
- `src/features/viajes/ViajesList.tsx` (nuevo): Lista_Viajes. Estructura de tres franjas (`<section className="flex min-h-0 flex-1 flex-col">` → header `shrink-0` con «EXPEDIENTES REGISTRADOS» + «Mostrando {n} de {total} viajes» en `Intl.NumberFormat('es-MX')`, `cifras-tabulares` y `aria-live="polite"` → `<ul ref className="min-h-0 flex-1 overflow-y-auto">` → pie `shrink-0 border-t` con `Pagination` de `@ai27-tech/ui`, `showInfo={false}`, `pageSizeOptions` implícito). Dentro del `<ul>`, según `estado`: `ViajesListSkeleton` al cargar; `SearchX` + texto con el periodo + botón «Limpiar filtros» en vacío; un `<li><ViajeCard /></li>` por viaje en listo; `AlertTriangle` + texto genérico + botón «Reintentar» en error. Un `useEffect` sobre `page` hace `scrollTo({ top: 0 })` en el nodo del `<ul>`, no en la ventana (R10.5).

**Archivos modificados:**

- `src/features/viajes/ViajeCard.tsx`
- `src/features/viajes/ViajesListSkeleton.tsx`
- `src/features/viajes/ViajesList.tsx`
- `CHANGELOG.md`

## 2026:09:21 16:57

**Resumen:** Layout de altura completa: sólo se agregó `shrink-0` al `<header>` de `EncabezadoPagina`. El resto del layout (altura acotada de `<main>`) ya lo resuelven `src/routes/_privado.tsx` y `src/app/shell/AppShell.tsx`, que no necesitan ningún cambio.

**Cambios:**

- `src/components/EncabezadoPagina.tsx`: se agregó `shrink-0` al `<header>` del componente `EncabezadoPagina`, para que no se comprima como primer hijo del `flex h-full min-h-0 flex-col` que fija el contenedor raíz de `Pantalla_Viajes`. El componente `PorConstruir`, en el mismo archivo, no se tocó: se verificó por lectura que su contenido quedó idéntico.
- **No se tocaron** `src/routes/_privado.tsx` ni `src/app/shell/AppShell.tsx`: `AppShell.tsx` ya tiene `<div className="flex h-screen">` como raíz y `<main className="min-w-0 flex-1 overflow-auto">`, dando a su contenido una altura acotada al 100% de la ventana. `_privado.tsx` sólo resuelve el guard de sesión y monta `AppShell`.
- **No se tocaron** las tres pantallas marcador (`galeria`, `reporte`, `ajustes`): no necesitan cambio en esta entrega.

**Archivos modificados:**

- `src/components/EncabezadoPagina.tsx`
- `CHANGELOG.md`

## 2026:09:21 16:44

**Resumen:** Nuevo módulo puro `mapeoEstados.ts` que traduce cada `EstadoOperativo` a la presentación de un `Badge` (rótulo, variante, punto, pulso). Es la primera pieza que crea algo en `src/features/viajes/`, que hasta ahora estaba vacío.

**Cambios:**

- `mapeoEstados.ts` (nuevo): `PresentacionEstado { etiqueta; variant; dot; pulse }` y `presentacionDeEstado(estado: EstadoOperativo | string): PresentacionEstado`, función pura sin React ni capa de datos. Se implementó la tabla de nueve renglones de `design.md` tal cual, con `variant: BadgeVariant` importado de `@ai27-tech/ui` (confirmado en `dist/index.d.ts`: `Badge`/`BadgeProps`/`BadgeVariant` se re-exportan desde la raíz del paquete). Cada renglón lleva su razón semántica en comentario (por qué `secure` en `activo` y `sellado_forense`, por qué `escort` en `en_ruta` y `sincronizacion_en_vivo`, etc.), y se documentaron los dos criterios que gobiernan la tabla completa: el pulso es escaso (sólo `alerta_desvio`, `sin_senal` y `sincronizacion_en_vivo` lo llevan, porque son los tres que ocurren mientras el analista mira) y el punto separa proceso (`activo`, `en_revision`, `sin_senal`, etc.) de resultado (`sellado_forense`, `sin_novedad`, `expedientes_registrados`). El respaldo de un valor fuera del catálogo devuelve `variant: 'neutral'`, sin punto ni pulso, con el rótulo igual al valor recibido, sin lanzar.

**Archivos modificados:**

- `src/features/viajes/mapeoEstados.ts`
- `CHANGELOG.md`

## 2026:09:21 16:31

**Resumen:** Capa de datos de viajes con dos fuentes seleccionables por `VITE_DATOS_MOCK` —Firestore y un arreglo estático de 24 viajes— más `catalogos.ts`/`catalogosMock.ts` para el catálogo de etiquetas con el mismo patrón.

**Cambios:**

- `viajesFirestore.ts` (nuevo): se movieron `aViaje`, `listarViajes` y `obtenerViaje` de `viajes.ts`, renombradas `listarViajesFirestore` y `obtenerViajeFirestore`. El mapper conserva la lectura de `d.hayNovedad` y `d.mediosSubidos` sin renombrarlos, con el comentario de que son del contrato de `pf-app-custodio` y este panel es sólo lectura. `estados: []` con el comentario `PENDIENTE (decisión D3)` y `etiquetas: d.etiquetas ?? []` con el comentario de la dependencia sobre el productor (decisión D8) se conservaron. `listarViajesFirestore` usa `limit(pageSize)`; se documentaron los cuatro límites conocidos de `design.md` §Riesgos, incluido que el `total` devuelto hoy es el conteo de la página traída y no el total real —eso exigiría `getCountFromServer`, que esta tarea no agrega— y que `page` no tiene efecto real porque Firestore pagina con cursores, no con desplazamiento.
- `viajesMock.ts` (nuevo): encabezado de archivo de desarrollo («ESTE ARCHIVO ES DE DESARROLLO. Se borra cuando la lista consuma Firestore.»). Arreglo `viajesEstaticos` con 24 viajes de fechas y valores literales, sin `Date.now()` ni aleatorios. Cobertura: al menos un viaje por cada uno de los nueve `EstadoOperativo`, un viaje (`viaje-11`) con dos estados a la vez, viajes con `isUpdated` verdadero y falso, un viaje (`viaje-04`) sin `custodioName` para ejercitar el respaldo al correo, viajes con varias etiquetas (`viaje-23` con tres) y viajes con `etiquetas: []`. Las etiquetas usadas —`salida`, `llegada`, `incidencia`, `documento`, `candado`— coinciden con los `id` del catálogo estático nuevo. `listarViajesMock` y `obtenerViajeMock` envuelven `queryViajes` y la búsqueda por id en una promesa resuelta, sin `setTimeout`.
- `vite-env.d.ts`: se agregó `readonly VITE_DATOS_MOCK?: string;` a `ImportMetaEnv`, junto a `VITE_USAR_EMULADORES`.
- `.env`: se agregó `VITE_DATOS_MOCK=true` con el mismo estilo de comentario «SOLO DESARROLLO» que ya usa `VITE_SALTAR_LOGIN` en ese archivo.
- `.env.example`: se agregó `VITE_DATOS_MOCK=false` (el valor conservador de ejemplo, siguiendo el patrón de `VITE_USAR_EMULADORES`).
- `viajes.ts`: reescrito como selector final de fuente. `usarMock = import.meta.env.VITE_DATOS_MOCK === 'true'`; `listarViajes` y `obtenerViaje` delegan en las implementaciones de `viajesFirestore.ts` o `viajesMock.ts` según ese flag. Ya no importa el SDK de Firebase directamente —eso ahora vive sólo en `viajesFirestore.ts`—; el archivo quedó corto: imports, la constante y las dos funciones. Se documentó que `VITE_DATOS_MOCK` mezcla español e inglés a propósito, por consistencia con `VITE_USAR_EMULADORES` y `VITE_SALTAR_LOGIN`, y que los tres se borran juntos cuando F1 cierre.
- `catalogosMock.ts` (nuevo): arreglo estático de `Etiqueta[]` con los mismos cinco identificadores usados en `viajesMock.ts`, ordenado por `orden` y filtrado por `activo`, con el mismo encabezado de archivo de desarrollo.
- `catalogos.ts` (nuevo): `listarEtiquetas()` selecciona por `VITE_DATOS_MOCK` igual que `viajes.ts`. La implementación de Firestore consulta una colección con nombre **provisional** `'catalogos_etiquetas'` —`docs/PLAN.md` §13.1 confirma que el catálogo real sigue pendiente de definición por Operación y no nombra la colección— filtrando por `activo` y ordenando por `orden`. Se anotó que por eso las opciones de etiqueta nunca se declaran dentro de un componente.

**Archivos modificados:**

- `src/lib/datos/viajesFirestore.ts`
- `src/lib/datos/viajesMock.ts`
- `src/lib/datos/viajes.ts`
- `src/lib/datos/catalogos.ts`
- `src/lib/datos/catalogosMock.ts`
- `src/vite-env.d.ts`
- `CHANGELOG.md`

## 2026:09:21 16:17

**Resumen:** `src/lib/formato/fechas.ts` gana `SeleccionPeriodo`, `resolverPeriodo`, `esRangoValido` y `fechaHoraDeViaje`, sin tocar `fechaLocalDe` ni `rangoDeAtajo`.

**Cambios:**

- `fechas.ts`: se agregó `SeleccionPeriodo` como unión `{ atajo: Atajo } | { atajo: 'rango'; desde; hasta }`. `'rango'` vive únicamente en esta unión nueva y no se agregó a `Atajo`: un rango explícito no se calcula a partir de "ahora" y meterlo en el `switch` de `rangoDeAtajo` habría exigido un valor de retorno para un caso que no aplica ahí.
- `fechas.ts`: se agregó `resolverPeriodo(seleccion, ahora?)`. Los tres atajos delegan tal cual en `rangoDeAtajo`, sin repetir su lógica; `'rango'` devuelve `{ desde, hasta }` exactamente como llegaron, ignorando `ahora` por completo.
- `fechas.ts`: se agregó `esRangoValido(desde, hasta)` con comparación lexicográfica `desde <= hasta`, documentado con el mismo razonamiento que ya usa `queryViajes` para el rango de fechas: el formato `YYYY-MM-DD` es de ancho fijo y de mayor a menor significancia, así que el orden de cadenas coincide con el orden cronológico.
- `fechas.ts`: se agregó `fechaHoraDeViaje(instante)` con el formato `24 Oct 2024, 08:30 hrs`, zona fijada a `America/Mexico_City` y hora de 24 horas. Se armó a mano con `formatToParts` y una tabla de doce rótulos abreviados en vez de un solo `Intl.DateTimeFormat` con `month: 'short'`, porque `es-MX` da el mes en minúscula y sin punto ("oct") y no hay opción de `Intl` que capitalice la inicial; se pidió el mes como `'numeric'` para poder indexar la tabla ya capitalizada. Se normalizó también el caso de `hour: '24'` que algunos motores ICU devuelven para la medianoche con `hour12: false`, para no romper el patrón `HH` de dos dígitos.
- `fechas.ts`: se conservaron intactas `rangoDeAtajo`, `Atajo` y `fechaLocalDe`; el archivo sólo creció al final.

**Archivos modificados:**

- `src/lib/formato/fechas.ts`
- `CHANGELOG.md`

## 2026:09:21 14:52

**Resumen:** Lógica pura de consulta de viajes —rango de fechas, igualdades, pertenencia, coincidencia parcial de texto, orden y corte de la página.

**Cambios:**

- `viajesQuery.ts` (nuevo): `normalizar(texto)` con `normalize('NFD')` + `replace(/\p{Diacritic}/gu, '')` + `toLocaleLowerCase('es-MX')`. Queda documentado por qué se usa la clase Unicode y no el rango `\u0300-\u036f` —el rango es sólo el bloque «Combining Diacritical Marks» y deja fuera las marcas de los bloques de extensión, así que un diacrítico de otro bloque sobreviviría a la limpieza— y por qué `ñ` → `n` es el comportamiento deseado para buscar y no un daño colateral.
- `viajesQuery.ts`: `queryViajes(viajes, filtros)` en cuatro pasos. Rango de fechas comparando las cadenas `YYYY-MM-DD` directamente, con la nota de que la comparación lexicográfica basta por ser un formato de ancho fijo y de mayor a menor significancia, y de que comparar `Date` reintroduciría la zona horaria que `fechaLocal` existe para eliminar. Igualdad de `custodioUid`, **pertenencia** de `etiqueta` con `includes` sobre `viaje.etiquetas` (decisión D8, no igualdad) e `isUpdated` comparado con `===` y no por veracidad, porque `false` es un filtro y no una ausencia. Coincidencia parcial normalizada de `placas` y `custodioName`. Orden por `fechaLocal` descendente con `id` ascendente de desempate, `total` tomado antes del corte y página por `slice`.
- `viajesQuery.ts`: se decidió y documentó que un `custodioName` ausente **no** coincide con ningún criterio de nombre. El campo es opcional porque el catálogo de custodios todavía no existe, y quien escribe «morales» pide los viajes de esa persona, no los de aquellos de los que no se sabe quién es; incluirlos convertiría el filtro en un «morales o desconocido» que el control no ofrece.
- `viajesQuery.ts`: un criterio de texto vacío cuenta como ausencia de criterio, que es lo que emite un campo en blanco y lo que emite la primera opción de los `Select` («Cualquier etiqueta»). El módulo no importa `firebase/*` ni React, y ordena sobre una copia para no mutar el arreglo del llamador.
- `CHANGELOG.md`: se reordenaron las entradas de `14:22` y `14:38` para que el archivo cumpla el orden de más reciente primero que declara su encabezado. Las dos marcas de tiempo se conservan tal como se registraron, así que la entrada de `14:22` queda debajo de la de la decisión D8 (`14:38`) aunque el trabajo se hizo después: el reloj de la máquina va atrasado y por eso la marca de tiempo no refleja el orden real. Por la misma razón el bloque de entradas fechadas `2026:09:22` sigue más abajo, sin reescribir marcas históricas.

**Archivos modificados:**

- `src/lib/datos/viajesQuery.ts`
- `CHANGELOG.md`

## 2026:09:21 14:22

**Resumen:** Los tipos del panel ya expresan lo que la pantalla de lista de viajes necesita —estados operativos, etiquetas desnormalizadas, nombre del custodio y paginación— y el mapper de Firestore traduce los nombres del contrato a los del panel.

**Cambios:**

- `tipos.ts`: se agregó `EstadoOperativo`, unión literal cerrada de los nueve valores en `snake_case`, con el comentario de por qué conserva su forma en español (`estado` es término ubicuo del steering §4) y de que no se traduce a `OperationalStatus`.
- `tipos.ts`: se agregó `ViajesPage { viajes; total }`, que es lo que la paginación necesita para saber cuántas páginas hay.
- `tipos.ts`: en `Viaje` se agregaron `custodioName?` (opcional, porque el catálogo de custodios no existe y el renglón cae al correo), `estados: EstadoOperativo[]` (decisión D3: varios a la vez, sin grupos excluyentes) y `etiquetas: string[]` (decisión D8: desnormalizado, no opcional, porque el criterio de filtro se resuelve por pertenencia y no por igualdad).
- `tipos.ts`: se renombró `hayNovedad` → `isUpdated` y `mediosSubidos` → `uploadedFiles`, cada uno con el comentario de por qué el nombre va en inglés y de cómo se llama el campo en Firestore. Los otros doce campos de `Viaje` y el nombre del tipo `FiltrosViaje` se conservan: es la deuda registrada en `requirements.md` §«Deuda de nombres aceptada».
- `tipos.ts`: en `FiltrosViaje` se agregaron `custodioName?`, `etiqueta?` y `page`/`pageSize` obligatorios, y se quitó `limite`. La paginación es obligatoria para que no exista un llamado sin ella que devuelva la colección entera por descuido.
- `viajes.ts`: ajuste mínimo para que el repo siga compilando. `aViaje` traduce `d.hayNovedad` → `isUpdated` y `d.mediosSubidos` → `uploadedFiles` —los nombres del contrato de `pf-app-custodio` no se renombran, y este mapper es el único lugar donde conviven ambos vocabularios—, lee `custodioName` con respaldo a `undefined`, devuelve `estados: []` con la nota de la decisión D3 pendiente y `etiquetas: d.etiquetas ?? []` con la nota de que depende de que el productor lo escriba.
- `viajes.ts`: `listarViajes` usa `filtros.isUpdated` donde usaba `hayNovedad` y `filtros.pageSize` donde usaba `limite`. El reparto en `viajesFirestore.ts` / `viajesMock.ts` / `viajesQuery.ts` no se adelantó.

**Archivos modificados:**

- `src/lib/datos/tipos.ts`
- `src/lib/datos/viajes.ts`
- `CHANGELOG.md`

## 2026:09:22 01:10

**Resumen:** Se implementó el visor —zoom, desplazamiento, rotación, ajustar a pantalla y navegación por teclado— y se normalizaron los identificadores técnicos a inglés según `.kiro/steering/naming-conventions.md`. Los sustantivos de dominio (`Visor`, `Medio`, `medios`) y la prosa/UI se mantienen en español.

**Cambios:**

- Se construyó el visor (`src/features/visor/Visor.tsx`): superposición a pantalla completa con zoom (rueda y botones), desplazamiento arrastrando, rotación de 90°, ajustar a pantalla y atajos de teclado (← → navegan, +/− zoom, r rota, 0 reinicia, Esc cierra). Los controles usan el `Button` de `@ai27-tech/ui` y los tokens de la librería.
- La barra de controles flotante sigue el patrón del mockup: alejar / porcentaje / acercar · rotar izquierda / derecha · ajustar a pantalla.
- Se normalizaron los identificadores técnicos a inglés: en `Visor.tsx` (`Transform`, `INITIAL_TRANSFORM`, `zoom`/`offsetX`/`offsetY`/`rotation`, `changeZoom`, `rotate`, `reset`, `previous`/`next`, `resolveUrl`, `dragging`, `canvasRef`, `onKeyDown`, `onWheel`, `onMouseDown/Move`, `endDrag`, las props `initialIndex`/`onClose`/`resolveUrl`); en la ruta de dev (`VisorTestbed`, `open`/`setOpen`); y en el degradado de sesión de `lib/firebase/cliente.ts` (`resolve`, `unsubscribe`, `user`).
- Se renombró `src/features/visor/datosDePrueba.ts` a `sampleData.ts`, con export `sampleMedios` y helper `svgImage`. El sustantivo de dominio `medios` se conserva; el resto va en inglés. Los textos de los datos (rótulos, folios) y los comentarios se mantienen en español.
- Verificado: `pnpm typecheck`, `pnpm lint` y `pnpm build` pasan.

**Archivos modificados:**

- `src/features/visor/Visor.tsx`
- `src/features/visor/sampleData.ts` (renombrado desde `datosDePrueba.ts`)
- `src/routes/_dev/visor.tsx`
- `src/lib/firebase/cliente.ts`
- `CHANGELOG.md`

## 2026:09:22 00:20

**Resumen:** Los tokens de la capa de estilos del panel pasan a nombres en inglés, alineados con el vocabulario de `@ai27-tech/ui`. Los sustantivos de dominio siguen en español; los nombres de tokens de UI no son dominio, así que van en inglés según la convención del workspace.

**Cambios:**

- Se renombraron los alias de color y radio de `src/styles/globales.css` a inglés espejeando la librería: `lienzo→canvas`, `superficie→surface` (con `-low`, `-high`, `-highest`), `borde→border` (`-strong`), `texto→text` (`-muted`, `-placeholder`), `acento→accent`, `exito→success`, `alerta→warning`, `peligro→danger`. Siguen siendo `var(--ui-*)`: la librería continúa siendo la única fuente de verdad.
- Se agregó el token `--color-on-accent: var(--ui-color-on-primary)` y se usó en el botón del login (`text-on-accent`), eliminando el hex `#0e1117` que estaba hardcodeado.
- Se actualizaron las clases Tailwind en los tres archivos que las usaban: `src/routes/_privado.tsx`, `src/routes/login.tsx` y `src/components/EncabezadoPagina.tsx`.
- Los comentarios de `globales.css` permanecen en español (prosa, no identificadores), según la convención del repo.
- Verificado: `pnpm typecheck`, `pnpm lint` y `pnpm build` pasan.

**Archivos modificados:**

- `src/styles/globales.css`
- `src/routes/_privado.tsx`
- `src/routes/login.tsx`
- `src/components/EncabezadoPagina.tsx`
- `CHANGELOG.md`

## 2026:09:22 00:00

**Resumen:** `@ai27-tech/ui` pasa a ser la única fuente de verdad de la paleta. El panel deja de duplicar los valores de Nocturne y ahora los consume de la librería.

**Cambios:**

- Se importa `@ai27-tech/ui/styles.css` en `src/main.tsx`, antes de `globales.css`: trae los tokens `--ui-*`, los estilos base y el CSS de los componentes de la librería.
- Se reescribió `src/styles/globales.css`: ya no define ningún color ni valor de geometría propio. Los nombres en español que usan las pantallas (`--color-lienzo`, `--color-superficie`, `--color-texto`, `--color-acento`, los radios…) ahora se mapean a los tokens `--ui-*` de la librería con `var()`. Si la librería cambia un valor, el panel lo hereda. Se conservó la hoja de impresión `@media print`, que es propia del panel.
- Se migró el control de tema de la clase `.dark` a `data-theme="dark"` en `index.html`, que es el mecanismo que entiende la librería. Nocturne sigue siendo dark-first.
- Verificado: `pnpm typecheck`, `pnpm lint` y `pnpm build` pasan. La paleta no cambia visualmente porque los valores hex de la librería y los que el panel duplicaba eran los mismos.

**Archivos modificados:**

- `src/main.tsx`
- `src/styles/globales.css`
- `index.html`
- `CHANGELOG.md`

## 2026:09:21 23:25

**Resumen:** Arranque del repositorio: plan de construcción, rama con la convención de nombres del proyecto y scaffold verificado de la aplicación web.

**Cambios:**

- Se escribió `docs/PLAN.md` con el plan completo: propósito, la decisión de arquitectura de no construir un backend, stack, estructura, contrato de lectura, autorización del rol del analista, pantallas, métricas del reporte, índices de Firestore, fases y pendientes.
- Se reinicializó el repositorio, cuyo `.git` se había perdido, y se restauró el remoto `AI27-Tech/pf-web-frontend-analist-panel`. La rama inicial se llama `pf-wfap-d`, siguiendo la convención `pf-<abreviatura>-{d,m,q}` de los otros repositorios del proyecto.
- Se montó el scaffold en paridad de stack con `pf-web-frontend-internal`: Vite 8, React 19, TypeScript, TanStack Router con ruteo por archivos, TanStack Query, Tailwind 4, Vitest, ESLint, Prettier y Husky.
- Se definieron los tokens de Nocturne en `src/styles/globales.css`, con la variante clara y la hoja de estilos de impresión del reporte. La paleta es la misma que usan la app de custodio, el panel interno y el portal del cliente.
- Se montó la frontera de datos: `src/lib/firebase/` inicializa el SDK y `src/lib/datos/` expone consultas con tipos propios del panel. Se agregó una regla de ESLint que **prohíbe importar el SDK de Firebase fuera de esas dos carpetas**, para que cambiar de fuente de datos en el futuro quede contenido en una carpeta.
- La regla detectó una violación en el propio scaffold —dos rutas importaban de `lib/firebase/`— y se corrigió moviendo el acceso a la sesión a `lib/datos/sesion.ts`.
- Se agregaron las rutas: inicio de sesión con Firebase Auth, layout privado con barra lateral de cuatro destinos y guard de sesión, y los marcadores de Viajes, Galería, Reporte y Ajustes.
- Se agregó el cálculo de rangos de fecha con sus pruebas: los atajos de hoy, semana y mes se calculan sobre el calendario y en zona de México, para que coincidan con los cortes semanal y mensual que entrega el analista.
- Se excluyó `@ai27-tech/ui` de las dependencias: se publica en GitHub Packages y requiere un token con permiso de lectura de paquetes, que no está configurado. Se documentó cómo habilitarla en `.npmrc.example`.
- Se aprobaron explícitamente los scripts de instalación de `protobufjs` y `@firebase/util` en `pnpm-workspace.yaml`, que el SDK de Firebase necesita.
- Se agregó el `README.md` con el arranque y los dos bloqueos vigentes: el rol del analista en las reglas de seguridad y el acceso a la librería de componentes.
- Se excluyó de git la carpeta `docs/mock-web-analist/`: son unos 5.6MB de PNG y HTML generados en Stitch, material de referencia para implementar y no código. Mismo criterio que `mock-app-design-language` en el repositorio de la app.

**Archivos modificados:**

- `docs/PLAN.md`
- `README.md`
- `CHANGELOG.md`
- `package.json`
- `pnpm-workspace.yaml`
- `pnpm-lock.yaml`
- `tsconfig.json`
- `tsconfig.app.json`
- `tsconfig.node.json`
- `vite.config.ts`
- `eslint.config.js`
- `index.html`
- `.gitignore`
- `.prettierrc`
- `.prettierignore`
- `.env.example`
- `.npmrc.example`
- `src/main.tsx`
- `src/vite-env.d.ts`
- `src/styles/globales.css`
- `src/lib/firebase/cliente.ts`
- `src/lib/datos/tipos.ts`
- `src/lib/datos/sesion.ts`
- `src/lib/datos/viajes.ts`
- `src/lib/datos/medios.ts`
- `src/lib/formato/fechas.ts`
- `src/lib/formato/fechas.test.ts`
- `src/components/EncabezadoPagina.tsx`
- `src/routes/__root.tsx`
- `src/routes/index.tsx`
- `src/routes/login.tsx`
- `src/routes/_privado.tsx`
- `src/routes/_privado/viajes.tsx`
- `src/routes/_privado/galeria.tsx`
- `src/routes/_privado/reporte.tsx`
- `src/routes/_privado/ajustes.tsx`
- `src/pruebas/setup.ts`
