# pf-web-frontend-analist-panel

`panel-analista`: el panel web con el que el equipo de AI27 y sus clientes revisan la evidencia que capturan los custodios con [`pf-app-custodio`](../pf-app-custodio) (Echo), y con el que se registran los envíos y se produce el reporte que se entrega al cliente.

Tres roles usan el panel (matriz en `src/lib/datos/accesoPanel.ts`):

| Rol         | Secciones                                                                            |
| ----------- | ------------------------------------------------------------------------------------ |
| `analista`  | Seguimientos, Envíos, Galería, Reporte, Sistema, Administración y Ajustes            |
| `cliente`   | Seguimientos, Envíos, Galería, Reporte y Ajustes, acotados a los datos de su empresa |
| `checklist` | Registrar envío y Ajustes                                                            |

Qué hace cada sección:

- **Seguimientos** (`/viajes`): lista con filtros y expediente de cada seguimiento, con visor de fotos con zoom. El visor es el centro del producto: lo que el cliente necesita es el contenido de la foto (un folio, un número de candado).
- **Envíos** (`/envios`): una tarjeta por envío, página de detalle con edición y vínculo de seguimientos a un Shipment ID.
- **Galería**: evidencia entre seguimientos, con filtros de periodo y número económico.
- **Reporte**: tablero de métricas, gráficas (incluido un mapa de calor de capturas), comparativa por Shipment ID y exportación a CSV desde el menú «Exportar CSV». El PDF se obtiene con la impresión del navegador.
- **Sistema** y **Administración** (solo analista): tablero de actividad y alta de custodios desde el panel.
- **Registrar envío** (solo checklist): formulario de alta de envíos.

El diseño vive en `docs/mock-web-analist/` (pantallas generadas en Stitch) y el plan original en [`docs/PLAN.md`](docs/PLAN.md); el plan es histórico en cuanto a fases y estado, y varias secciones de ese documento ya fueron superadas por el [`CHANGELOG.md`](CHANGELOG.md). **La carpeta del diseño no se versiona** (son unos 5.6 MB de PNG y HTML de referencia): si acabas de clonar el repo, pídela a quien la tenga.

---

## Arquitectura en una frase

**No hay backend propio.** El navegador habla directo con Firebase (Auth, Firestore, Storage y Cloud Functions callables) del proyecto `custodio-906e7268`, y la autorización vive en las reglas de seguridad y las funciones de [`pf-infra-firebase`](../pf-infra-firebase), no en este código. El razonamiento completo, y los límites reales de esa decisión, están en `docs/PLAN.md` §2.

La regla más importante del repo:

> Todo el acceso a Firebase vive en `src/lib/firebase/` y `src/lib/datos/`. **Ninguna pantalla importa el SDK de Firebase.** Las pantallas piden `listarViajes(filtros)`, no `getDocs(query(...))`.

Eso hace que migrar a un BFF en Go, el día que la identidad de la plataforma esté lista y este panel se absorba, sea un cambio contenido en una carpeta. Una regla de ESLint (`no-restricted-imports`) lo impone.

Stack: Vite 8, React 19, TypeScript 6, TanStack Router y Query, Tailwind 4, Recharts, Vitest. Versiones exactas en `package.json`; requiere Node 22 o superior.

---

## Arrancar

```bash
pnpm install             # necesita GH_PACKAGES_TOKEN, ver «@ai27-tech/ui» abajo
cp .env.example .env     # y llena VITE_FIREBASE_API_KEY y VITE_FIREBASE_APP_ID desde la consola de Firebase
pnpm dev
```

| Comando             | Qué hace                                                               |
| ------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`          | servidor de desarrollo                                                 |
| `pnpm dev:firebase` | Emulator Suite local de Auth (9099), Firestore (8080) y Storage (9199) |
| `pnpm build`        | genera el árbol de rutas, typechequea y compila                        |
| `pnpm typecheck`    | solo tipos (también genera el árbol de rutas)                          |
| `pnpm lint`         | ESLint, incluida la regla de la frontera de datos                      |
| `pnpm format`       | Prettier (`pnpm format:check` solo verifica)                           |
| `pnpm test`         | Vitest                                                                 |
| `pnpm routes`       | regenera `src/routeTree.gen.ts`                                        |

`src/routeTree.gen.ts` lo genera el CLI de TanStack Router y **no se versiona**.

### Variables de entorno

| Variable                                                                                | Para qué                                                                             |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID`                                         | Salen de la app web registrada en la consola de Firebase. No son secretos            |
| `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET` | Ya traen el valor del proyecto en `.env.example`                                     |
| `VITE_USAR_EMULADORES`                                                                  | `true` apunta Auth, Firestore, Storage y Functions (127.0.0.1:5001) a los emuladores |
| `VITE_DATOS_MOCK`                                                                       | `true` sirve datos estáticos en lugar de Firestore (solo desarrollo)                 |

`.env.production` está versionado a propósito: el build de CI/CD lo usa y no contiene secretos. `.env.test` trae valores ficticios para Vitest.

---

## Para el uso real

### Acceso: perfil `acceso_panel/{correo}`

El rol de cada cuenta sale del perfil `acceso_panel/{correo}` (correo en minúsculas como id), con `rol` (`analista`, `cliente` o `checklist`), `clienteId` (obligatorio para `cliente` y `checklist`) y `activo`. El panel lo escucha en vivo: un `activo: false` revoca el acceso durante la sesión. Las reglas de Firestore y Storage hacen la autorización real; la matriz del panel solo decide qué se pinta y qué consultas se acotan por empresa.

Los perfiles los escribe solo el Admin SDK con `provision/perfiles.js` de `pf-infra-firebase` (ver "Perfiles del panel" en su README). Mientras dure la transición, una cuenta sin perfil sigue siendo analista si su correo está en `config/analistas.correos`. Una cuenta con perfil manda sobre esa lista.

La cuenta de Authentication (correo + contraseña) se crea por la vía admin: la función `bloquearCorreoNoAutorizado` rechaza altas desde el cliente.

### Alta de custodios (Administración)

La sección Administración escribe una solicitud en `solicitudes_custodios` y la Cloud Function `procesarSolicitudCustodio` (en `pf-infra-firebase`) crea la cuenta de Authentication, `usuarios/{uid}` y la allowlist `correos_autorizados/{correo}`. Sin esa función desplegada, la solicitud se queda en PENDIENTE.

### Envíos de Checklist

El formulario de Envíos y la edición de un envío llaman a las Cloud Functions de `pf-infra-firebase` `registrarEnvio`, `editarEnvio`, `listarNumerosEconomicos` y `listarLineasTransportistas`. La cuenta debe tener un perfil `acceso_panel/{correo}` con el rol correspondiente y `activo: true`.

- **Sin backend:** `VITE_DATOS_MOCK=true` simula las respuestas.
- **Contra las funciones reales en local:** levanta los emuladores de Auth, Firestore y Functions desde `pf-infra-firebase` y pon `VITE_USAR_EMULADORES=true`. `pnpm dev:firebase` de este repo no incluye Functions: sirve para el resto del panel pero no para Envíos ni Administración. Sus reglas de emulador (`firestore.emulador.rules`, `storage.emulador.rules`) son abiertas y no se despliegan.
- **Producción:** despliega primero índices y funciones (`pf-infra-firebase/functions/DESPLIEGUE.md`) y después este panel.

### `@ai27-tech/ui` requiere acceso a GitHub Packages

La librería de componentes (`@ai27-tech/ui`, dependencia de `package.json`) no está en el registro público de npm: se publica en GitHub Packages. El `.npmrc` del repo ya apunta al registro y lee el token de la variable de entorno `GH_PACKAGES_TOKEN`, que debe tener `read:packages` sobre la organización `AI27-Tech`:

```bash
export GH_PACKAGES_TOKEN=tu_token_con_read_packages
pnpm install
```

El token nunca se versiona. En CI lo inyecta el secreto `GH_PACKAGES_TOKEN`. `pnpm-workspace.yaml` exime de la edad mínima de publicación a las versiones de la librería que el repo usa.

---

## CI y despliegue

- **CI** (`.github/workflows/ci.yml`): en cada PR y push a `pf-wfap-d` corre `format:check`, `lint`, `typecheck`, `test` y `build`, con Node 22 y pnpm.
- **Despliegue** (`.github/workflows/deploy.yml`): cada push a `pf-wfap-m` corre `test` y `build` y publica `dist/` en **Firebase Hosting** (canal `live`, proyecto `custodio-906e7268`) con el secreto `FIREBASE_SERVICE_ACCOUNT`. Es una SPA estática: `firebase.json` reescribe todo a `index.html`.
- Husky corre `lint-staged` (Prettier y ESLint) antes de cada commit.
- Ramas: `pf-wfap-d` (integración), `pf-wfap-q` y `pf-wfap-m`. El trabajo entra por PR hacia `pf-wfap-d`.

---

## Convenciones

Prosa y comentarios en español (México). Identificadores técnicos en inglés, **salvo los sustantivos de dominio**, que conservan su forma en español: `viaje`, `medio`, `custodio`, `placas`, `etiqueta`, `reporte`. Es la convención del workspace; ver `.kiro/steering/naming-conventions.md` y `decision-log.md` DEC-024.

Todo cambio se registra en [`CHANGELOG.md`](CHANGELOG.md), según `.kiro/steering/changelog.md`.
