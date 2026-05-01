import { Bell, ChevronDown, LogOut, Moon, Sun, User as UserIcon } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from '@/components/ui/dropdown';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { api } from '@/lib/api';

export function Topbar() {
  const { user, households, activeHousehold, selectHousehold, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const nav = useNavigate();
  const qc = useQueryClient();

  const { data: counts } = useQuery({
    queryKey: ['notif-count'],
    queryFn: () => api('/notifications/unread-count'),
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const unread = counts?.count ?? 0;

  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 h-14">
        <div className="md:hidden text-base font-bold bg-gradient-to-br from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
          Convive
        </div>
        <div className="flex-1" />
        {households.length > 0 && (
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <span className="font-medium truncate max-w-[12rem]">
                  {activeHousehold?.name ?? 'Sin hogar'}
                </span>
                <ChevronDown className="h-4 w-4 opacity-60" />
              </Button>
            </DropdownTrigger>
            <DropdownContent align="end">
              <DropdownLabel>Cambiar de hogar</DropdownLabel>
              {households.map((h) => (
                <DropdownItem
                  key={h.id}
                  onSelect={() => {
                    selectHousehold(h.id);
                    qc.invalidateQueries();
                  }}
                >
                  <span className="truncate">{h.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{h.role}</span>
                </DropdownItem>
              ))}
              <DropdownSeparator />
              <DropdownItem onSelect={() => nav('/households')}>Gestionar hogares</DropdownItem>
            </DropdownContent>
          </Dropdown>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="tema"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        >
          {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          onClick={() => nav('/notifications')}
          aria-label="notificaciones"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid place-items-center h-4 min-w-4 px-1 text-[10px] rounded-full bg-destructive text-destructive-foreground">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
        <Dropdown>
          <DropdownTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" aria-label="usuario">
              <span
                className="grid place-items-center h-8 w-8 rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: user?.avatarColor ?? '#6366f1' }}
              >
                {(user?.displayName ?? '?').slice(0, 1).toUpperCase()}
              </span>
            </Button>
          </DropdownTrigger>
          <DropdownContent align="end">
            <DropdownLabel className="text-foreground">{user?.displayName}</DropdownLabel>
            <DropdownLabel>@{user?.username}</DropdownLabel>
            <DropdownSeparator />
            <DropdownItem onSelect={() => nav('/settings')}>
              <UserIcon className="h-4 w-4" /> Perfil y ajustes
            </DropdownItem>
            <DropdownItem
              onSelect={async () => {
                await logout();
                nav('/login');
              }}
            >
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </header>
  );
}
