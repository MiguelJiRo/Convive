import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import { Bell, Trash2 } from 'lucide-react';

export function NotificationsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api('/notifications'),
  });

  const markAll = useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const markOne = useMutation({
    mutationFn: (id) => api(`/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const remove = useMutation({
    mutationFn: (id) => api(`/notifications/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const items = data?.notifications ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notificaciones</h1>
        <Button variant="outline" onClick={() => markAll.mutate()}>Marcar todas leídas</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <ul className="divide-y">
            {items.length === 0 && (
              <li className="text-center text-sm text-muted-foreground py-10">Sin notificaciones.</li>
            )}
            {items.map((n) => (
              <li key={n.id} className="flex items-start gap-3 px-4 py-3">
                <Bell className={n.isRead ? 'h-4 w-4 text-muted-foreground mt-0.5' : 'h-4 w-4 text-primary mt-0.5'} />
                <div className="flex-1 min-w-0">
                  <div className={n.isRead ? 'text-sm text-muted-foreground' : 'text-sm font-medium'}>
                    {n.message}
                  </div>
                  <div className="text-xs text-muted-foreground">{fmtDate(n.createdAt)} · {n.type}</div>
                </div>
                {!n.isRead && (
                  <Button size="sm" variant="ghost" onClick={() => markOne.mutate(n.id)}>Leído</Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(n.id)} aria-label="eliminar">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
