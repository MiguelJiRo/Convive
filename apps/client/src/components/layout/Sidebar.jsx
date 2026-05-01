import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  ListChecks,
  Settings,
  RefreshCw,
  Boxes,
  Bell,
  Users,
  Send,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRegisteredNavItems } from '@/plugins/registry';

const coreItems = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, end: true, order: 0 },
  { to: '/tasks', label: 'Tareas', icon: ListChecks, order: 10 },
  { to: '/recurring-tasks', label: 'Tareas recurrentes', icon: RefreshCw, order: 15 },
  { to: '/notifications', label: 'Notificaciones', icon: Bell, order: 80 },
  { to: '/households', label: 'Hogares', icon: Users, order: 90 },
  { to: '/settings/modules', label: 'Módulos', icon: Boxes, order: 95 },
  { to: '/settings', label: 'Ajustes', icon: Settings, order: 100 },
];

// Módulos que aún no migraron a UI dinámica pero traen una página fija en
// el host (ej: telegram-notifications). Cuando estén bundleados como módulos
// dinámicos, este mapa se vacía.
const STATIC_MODULE_NAV = {
  'telegram-notifications': { to: '/telegram', label: 'Telegram', icon: Send, order: 60 },
};

function useNavItems() {
  const { activeHousehold } = useAuth();
  const dynamicItems = useRegisteredNavItems();
  const { data } = useQuery({
    queryKey: ['modules'],
    queryFn: () => api('/modules'),
    enabled: !!activeHousehold,
    staleTime: 30_000,
  });
  const loaded = new Set((data?.modules ?? []).filter((m) => m.loaded).map((m) => m.id));
  const staticItems = Object.entries(STATIC_MODULE_NAV)
    .filter(([id]) => loaded.has(id))
    .map(([, item]) => item);
  return [...coreItems, ...dynamicItems, ...staticItems].sort(
    (a, b) => (a.order ?? 50) - (b.order ?? 50),
  );
}

export function Sidebar() {
  const items = useNavItems();
  return (
    <aside className="hidden md:block w-60 shrink-0 border-r bg-card/40">
      <div className="p-4">
        <div className="text-lg font-bold tracking-tight bg-gradient-to-br from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
          Convive
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">núcleo · módulos opcionales</p>
      </div>
      <nav className="px-2 space-y-0.5">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )
            }
          >
            <it.icon className="h-4 w-4" />
            {it.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

export function MobileNav() {
  const items = useNavItems();
  const mobile = items.slice(0, 5);
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t bg-background/95 backdrop-blur">
      <div className="grid grid-cols-5">
        {mobile.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 py-2 text-[11px]',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <it.icon className="h-5 w-5" />
            {it.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
