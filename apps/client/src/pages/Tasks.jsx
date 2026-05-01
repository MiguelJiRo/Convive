import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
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
import { monthOf } from '@/lib/format';
import { cn } from '@/lib/cn';
import { TaskDetailDialog } from '@/components/TaskDetail';

const COLUMNS = [
  { key: 'new', label: 'Nuevas' },
  { key: 'in_progress', label: 'En curso' },
  { key: 'done', label: 'Hechas' },
  { key: 'closed', label: 'Cerradas' },
];

export function TasksPage() {
  const { activeHousehold } = useAuth();
  const qc = useQueryClient();
  const [month, setMonth] = useState(monthOf(new Date()));
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  const { data } = useQuery({
    queryKey: ['tasks', activeHousehold?.id, month],
    queryFn: () => api(`/tasks?monthYear=${month}`),
    enabled: !!activeHousehold,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeHousehold?.id],
    queryFn: () => api(`/households/${activeHousehold.id}/members`),
    enabled: !!activeHousehold,
  });

  const move = useMutation({
    mutationFn: ({ id, status }) => api(`/tasks/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const tasks = data?.tasks ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Tareas</h1>
          <p className="text-sm text-muted-foreground">{month}</p>
        </div>
        <div className="flex gap-2">
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-40"
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4"/> Nueva tarea</Button>
            </DialogTrigger>
            <TaskDialog
              month={month}
              members={members?.members ?? []}
              onClose={() => setOpen(false)}
            />
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {COLUMNS.map((col) => {
          const items = tasks.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className="bg-muted/40 border rounded-lg p-2 min-h-[12rem]"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = Number(e.dataTransfer.getData('text/task-id'));
                if (id) move.mutate({ id, status: col.key });
              }}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <span className="font-medium text-sm">{col.label}</span>
                <Badge variant="secondary">{items.length}</Badge>
              </div>
              <div className="space-y-2 p-1">
                {items.map((t) => (
                  <Card
                    key={t.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/task-id', String(t.id))}
                    onClick={() => setSelected(t)}
                    className="cursor-pointer hover:bg-accent/50 transition"
                  >
                    <CardContent className="p-3 space-y-1">
                      <div className="flex items-start gap-2">
                        <span className={cn(
                          'h-2 w-2 mt-1.5 rounded-full shrink-0',
                          t.priority === 1 ? 'bg-destructive' : t.priority === 2 ? 'bg-amber-500' : 'bg-emerald-500',
                        )} />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium leading-tight truncate">{t.title}</div>
                          {t.description && <div className="text-xs text-muted-foreground line-clamp-2">{t.description}</div>}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{t.dueDate ?? ''}</span>
                        {t.assignedName ? (
                          <span
                            className="px-1.5 py-0.5 rounded text-white text-[10px]"
                            style={{ backgroundColor: t.assignedColor ?? '#6366f1' }}
                          >
                            {t.assignedName}
                          </span>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {items.length === 0 && (
                  <div className="text-center text-xs text-muted-foreground py-6">Suelta aquí</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <TaskDetailDialog
        task={selected}
        members={members?.members ?? []}
        open={!!selected}
        onOpenChange={(v) => !v && setSelected(null)}
      />
    </div>
  );
}

function TaskDialog({ month, members, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: '2',
    assignedTo: '',
    dueDate: '',
  });
  const [error, setError] = useState(null);

  const create = useMutation({
    mutationFn: () =>
      api('/tasks', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description || undefined,
          priority: Number(form.priority),
          monthYear: month,
          assignedTo: form.assignedTo ? Number(form.assignedTo) : null,
          dueDate: form.dueDate || null,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      onClose();
    },
    onError: (e) => setError(e.message ?? 'error'),
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Nueva tarea</DialogTitle>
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
        <div className="grid grid-cols-2 gap-3">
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
            <Label>Asignar a</Label>
            <Select value={form.assignedTo} onValueChange={(v) => setForm({ ...form, assignedTo: v })}>
              <SelectTrigger><SelectValue placeholder="(nadie)" /></SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.displayName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Fecha límite</Label>
          <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
        {error && <div className="text-sm text-destructive">{error}</div>}
        <DialogFooter>
          <Button variant="ghost" type="button" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={create.isPending}>{create.isPending ? 'Guardando…' : 'Guardar'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
