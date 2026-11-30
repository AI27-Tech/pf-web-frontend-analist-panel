import { Button, Navbar, Sidebar, SidebarItem, SidebarTrigger } from '@ai27-tech/ui';
import { Outlet, useMatchRoute, useNavigate } from '@tanstack/react-router';
import {
  Images,
  User as UserIcon,
  Package,
  ClipboardPlus,
  Route,
  SquareText,
  SlidersHorizontal,
  Activity,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import type { PerfilPanel, RolPanel, SeccionPanel } from '@/lib/datos/accesoPanel';
import { observarSesion, type UsuarioSesion } from '@/lib/datos/sesion';

interface ItemNav {
  to: SeccionPanel;
  label: string;
  Icon: LucideIcon;
  roles: readonly RolPanel[];
}

/** Menú completo. La guarda de `_privado` usa la misma matriz para las rutas directas. */
const nav: readonly ItemNav[] = [
  { to: '/viajes', label: 'Seguimientos', Icon: Route, roles: ['analista', 'cliente'] },
  { to: '/envios', label: 'Envíos', Icon: Package, roles: ['analista', 'cliente'] },
  { to: '/galeria', label: 'Galería', Icon: Images, roles: ['analista', 'cliente'] },
  { to: '/reporte', label: 'Reporte', Icon: SquareText, roles: ['analista', 'cliente'] },
  { to: '/sistema', label: 'Sistema', Icon: Activity, roles: ['analista'] },
  {
    to: '/administracion',
    label: 'Administración',
    Icon: Settings,
    roles: ['analista'],
  },
  { to: '/registrar-envio', label: 'Registrar envío', Icon: ClipboardPlus, roles: ['checklist'] },
  {
    to: '/ajustes',
    label: 'Ajustes',
    Icon: SlidersHorizontal,
    roles: ['analista', 'cliente', 'checklist'],
  },
];

/**
 * Layout de las pantallas autenticadas: barra lateral, barra superior y el contenido.
 *
 * Vive fuera del archivo de ruta a propósito: `_privado.tsx` sólo resuelve la guarda y
 * monta este shell, así el layout queda reutilizable y aislado del enrutamiento.
 */
export function AppShell({ perfil }: { perfil: PerfilPanel }) {
  // La Sidebar de la librería es `height:100%`, así que el contenedor tiene que dar
  // la altura completa de la ventana para que ocupe todo el alto disponible.
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();

  // La barra superior muestra al usuario autenticado. Nos suscribimos al estado de la
  // sesión para reflejar login/logout en vivo, y nos damos de baja al desmontar.
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  useEffect(() => observarSesion(setUsuario), []);

  // En tablet (640 a 1023 px) la librería arranca la barra contraída solo si `collapsed` no
  // se controla desde fuera. Como aquí sí se controla (para que el botón de colapso funcione
  // también en escritorio), el estado inicial se toma del viewport.
  const [colapsada, setColapsada] = useState(
    () => window.matchMedia('(min-width: 40rem) and (max-width: 63.999rem)').matches,
  );
  // En móvil la barra es un panel que se abre con `SidebarTrigger` (en la `Navbar`).
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  return (
    <div className="flex h-dvh">
      <Sidebar
        className="no-imprimir shrink-0"
        mobileOpen={menuMovilAbierto}
        onMobileOpenChange={setMenuMovilAbierto}
        header={
          colapsada ? undefined : <span className="text-lg font-semibold tracking-tight">AI27</span>
        }
        collapsed={colapsada}
        onToggleCollapse={() => setColapsada((previa) => !previa)}
      >
        {nav
          .filter((item) => item.roles.includes(perfil.rol))
          .map(({ to, label, Icon }) => (
            <SidebarItem
              key={to}
              as="a"
              href={to}
              label={label}
              icon={<Icon size={18} strokeWidth={1.75} />}
              // `fuzzy` marca activo el item tambien en las subrutas: sin el, `matchRoute`
              // hace match EXACTO y "Viajes" se apaga al entrar al detalle `/viajes/$id`.
              // Es seguro porque ningun item del nav es prefijo de otro (solo `/viajes`
              // y `/envios` tienen hijos), asi que no se activan dos pestanas a la vez.
              active={Boolean(matchRoute({ to, fuzzy: true }))}
              onClick={(event) => {
                // Renderiza como `<a>` real (accesible, clic-derecho), pero navega con
                // el router para no recargar la SPA en el clic normal.
                event.preventDefault();
                void navigate({ to });
              }}
            >
              {label}
            </SidebarItem>
          ))}
      </Sidebar>

      {/* Columna de contenido: barra superior fija y, debajo, la vista con scroll. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          sticky
          className="no-imprimir"
          brand={
            <SidebarTrigger open={menuMovilAbierto} onClick={() => setMenuMovilAbierto(true)} />
          }
          actions={
            <Button
              variant="ghost"
              aria-label="Cuenta de usuario"
              title={usuario?.correo ?? undefined}
              startIcon={<UserIcon size={18} strokeWidth={1.75} />}
            >
              {usuario?.nombre ?? 'Cuenta'}
            </Button>
          }
        />

        <main className="min-w-0 flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
