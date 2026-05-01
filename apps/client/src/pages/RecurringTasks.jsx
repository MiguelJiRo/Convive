import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pause, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { fmtDate, todayISO } from '@/lib/format';

const FREQ_LABEL = { daily: 'Diaria', weekly: 'Semanal', monthly: 'Mensual', yearly: 'Anual' };

export function RecurringTasksPage() {
  const { activeHousehold } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['recurring-tasks', activeHousehold?.id],
    queryFn: () => api('/recurring-tasks'),
    enabled: !!activeHousehold,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeHousehold?.id],
    queryFn: () => api(`/households/${activeHousehold.id}/members`),
    enabled: !!activeHousehold,
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, active }) => api(`/recurring-tasks/${id}`, { method: 'PATCH', body: { active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring-tasks'] }),
  });
  const remove = useMutation({
    mutationFn: (id) => api(`/recurring-tasks/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring-tasks'] }),
  });
  const runDue = useMutation({
    mutationFn: () => api('/recurring-tasks/run-due', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries(),
  });

  const items = data?.recurring ?? [];
  const isOwner = activeHousehold?.role === 'owner';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Tareas recurrentes</h1>
          <p className="text-sm text-muted-foreground">
            Generan tareas automáticamente. La rotación reparte entre los miembros seleccionados.
          </p>
        </div>
        <div className="flex gap-2">
          {isOwner && (
            <Button variant="outline" onClick={() => runDue.mutate()} disabled={runDue.isPending}>
              <RefreshCw className="h-4 w-4" /> Ejecutar pendientes
            </Button>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4"/> Nueva</Button>
            </DialogTrigger>
            <RecurringTaskDialog
              members={members?.members ?? []}
              onClose={() => setOpen(false)}
            />
          </Dialog>
        </div>
      </div>

      <div className="space-y-2">
        {items.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground text-sm">
              Sin tareas recurrentes aún.
            </CardContent>
          </Card>
        )}
        {items.map((r) => (
          <Card key={r.id}>
            <CardContent className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{r.title}</div>
                <div className="text-xs text-muted-foreground">
                  {FREQ_LABEL[r.frequency]} · próx. {fmtDate(r.nextRun)}
                  {r.nextAssignee && <span> · le toca a {r.nextAssignee.displayName}</span>}
                </div>
                {r.rotationMembers?.length > 0 && (
                  <div className="mt-1 flex gap-1 flex-wrap">
                    {r.rotationMembers.map((m, i) => (
                      <span
                        key={m.id}
                        className="px-1.5 py-0.5 rounded text-white text-[10px]"
                        style={{ backgroundColor: m.avatarColor }}
                      >
                        {m.displayName}{i === r.rotationIndex ? ' (siguiente)' : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <Badge variant={r.active ? 'success' : 'secondary'}>
                {r.active ? 'Activa' : 'Pausada'}
              </Badge>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => toggleActive.mutate({ id: r.id, active: !r.active })}
                  aria-label="alternar"
                >
                  {r.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(r.id)} aria-label="eliminar">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function RecurringTaskDialog({ members, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: '2',
    frequency: 'weekly',
    nextRun: todayISO(),
    rotation: members.map((m) => m.id),
  });
  const [error, setError] = useState(null);

  const toggleUser = (id) => {
    setForm((f) => ({
      ...f,
      rotation: f.rotation.includes(id) ? f.rotation.filter((x) => x !== id) : [...f.rotation, id],
    }));
  };

  const create = useMutation({
    mutationFn: () =>
      api('/recurring-tasks', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description || undefined,
          priority: Number(form.priority),
          frequency: form.frequency,
          nextRun: form.nextRun,
          rotationUsers: form.rotation,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-tasks'] });
      onClose();
    },
    onError: (e) => setError(e.message ?? 'error'),
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Nueva tarea recurrente</DialogTitle>
      </DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label>Título</Label>
          <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Descripción</Label>
          <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label>Prioridad</Label>
            <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Alta</SelectItem>
                <SelectItem value="2">Normal</SelectItem>
                <SelectItem value="3">Baja</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Frecuencia</Label>
            <Select value={form.frequency} onValueChange={(v) => setForm({ ...form, frequency: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Diaria</SelectItem>
                <SelectItem value="weekly">Semanal</SelectItem>
                <SelectItem value="monthly">Mensual</SelectItem>
                <SelectItem value="yearly">Anual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Próxima</Label>
            <Input
              type="date"
              required
              value={form.nextRun}
              onChange={(e) => setForm({ ...form, nextRun: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Rotación entre miembros</Label>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => toggleUser(m.id)}
                className={`px-2 py-1 rounded text-xs border ${form.rotation.includes(m.id) ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground'}`}
              >
                {m.displayName}
              </button>
            ))}
          </div>
        </div>
        {error && <div className="text-sm text-destructive">{error}</div>}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={create.isPending}>{create.isPending ? 'Guardando…' : 'Guardar'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
