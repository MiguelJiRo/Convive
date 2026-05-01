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

const coreItems = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'Tareas', icon: ListChecks },
  { to: '/recurring-tasks', label: 'Tareas recurrentes', icon: RefreshCw },
  { to: '/notifications', label: 'Notificaciones', icon: Bell },
  { to: '/households', label: 'Hogares', icon: Users },
  { to: '/settings/modules', label: 'Módulos', icon: Boxes },
  { to: '/settings', label: 'Ajustes', icon: Settings },
];

// Items que aporta cada módulo del cliente cuando su backend está cargado.
const moduleItems = {
  'telegram-notifications': { to: '/telegram', label: 'Telegram', icon: Send },
};

function useNavItems() {
  const { activeHousehold } = useAuth();
  const { data } = useQuery({
    queryKey: ['modules'],
    queryFn: () => api('/modules'),
    enabled: !!activeHousehold,
    staleTime: 30_000,
  });
  const loaded = new Set((data?.modules ?? []).filter((m) => m.loaded).map((m) => m.id));
  const extras = [];
  for (const [id, item] of Object.entries(moduleItems)) {
    if (loaded.has(id)) extras.push(item);
  }
  // Insertamos los extras antes de Ajustes
  const settingsIdx = coreItems.findIndex((i) => i.to === '/settings');
  return [...coreItems.slice(0, settingsIdx), ...extras, ...coreItems.slice(settingsIdx)];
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
