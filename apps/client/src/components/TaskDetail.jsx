import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

export function TaskDetailDialog({ task, members, open, onOpenChange }) {
  const qc = useQueryClient();
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [closeComment, setCloseComment] = useState('');
  const [newSub, setNewSub] = useState('');

  const { data: subs } = useQuery({
    queryKey: ['subtasks', task?.id],
    queryFn: () => api(`/tasks/${task.id}/subtasks`),
    enabled: open && !!task,
  });

  const patch = useMutation({
    mutationFn: (body) => api(`/tasks/${task.id}`, { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
  const assign = useMutation({
    mutationFn: (userId) => api(`/tasks/${task.id}/assign`, { method: 'PATCH', body: { userId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
  const unassign = useMutation({
    mutationFn: () => api(`/tasks/${task.id}/unassign`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
  const closeTask = useMutation({
    mutationFn: (comment) => api(`/tasks/${task.id}/close`, { method: 'PATCH', body: { comment } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setCloseDialogOpen(false);
      onOpenChange(false);
    },
  });
  const reopen = useMutation({
    mutationFn: () => api(`/tasks/${task.id}/reopen`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  });
  const remove = useMutation({
    mutationFn: () => api(`/tasks/${task.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      onOpenChange(false);
    },
  });

  const addSub = useMutation({
    mutationFn: (title) => api(`/tasks/${task.id}/subtasks`, { method: 'POST', body: { title } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subtasks', task.id] }),
  });
  const toggleSub = useMutation({
    mutationFn: ({ id, done }) => api(`/subtasks/${id}`, { method: 'PATCH', body: { done } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subtasks', task.id] }),
  });
  const removeSub = useMutation({
    mutationFn: (id) => api(`/subtasks/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subtasks', task.id] }),
  });

  if (!task) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="pr-6 break-words">{task.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {task.description && (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{task.description}</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Estado</Label>
                <Select value={task.status} onValueChange={(v) => patch.mutate({ status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Nueva</SelectItem>
                    <SelectItem value="in_progress">En curso</SelectItem>
                    <SelectItem value="done">Hecha</SelectItem>
                    <SelectItem value="closed">Cerrada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Prioridad</Label>
                <Select
                  value={String(task.priority)}
                  onValueChange={(v) => patch.mutate({ priority: Number(v) })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Alta</SelectItem>
                    <SelectItem value="2">Normal</SelectItem>
                    <SelectItem value="3">Baja</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Asignación</Label>
              <div className="flex gap-2">
                <Select
                  value={task.assignedTo ? String(task.assignedTo) : ''}
                  onValueChange={(v) => assign.mutate(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin asignar" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>{m.displayName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {task.assignedTo && (
                  <Button variant="outline" onClick={() => unassign.mutate()}>Quitar</Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Subtareas</Label>
                {subs?.subtasks?.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {subs.subtasks.filter((s) => s.done).length}/{subs.subtasks.length}
                  </span>
                )}
              </div>
              <ul className="space-y-1">
                {(subs?.subtasks ?? []).map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={!!s.done}
                      onChange={() => toggleSub.mutate({ id: s.id, done: !s.done })}
                    />
                    <span className={cn('flex-1', s.done && 'line-through text-muted-foreground')}>
                      {s.title}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => removeSub.mutate(s.id)} aria-label="eliminar">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSub.trim()) return;
                  addSub.mutate(newSub.trim());
                  setNewSub('');
                }}
              >
                <Input
                  placeholder="Añadir subtarea…"
                  value={newSub}
                  onChange={(e) => setNewSub(e.target.value)}
                />
                <Button type="submit" size="icon"><Plus className="h-4 w-4" /></Button>
              </form>
            </div>

            {task.status === 'closed' && task.closeComment && (
              <div className="border rounded-md p-3 text-sm bg-muted/40">
                <div className="text-xs text-muted-foreground mb-1">Comentario de cierre</div>
                {task.closeComment}
              </div>
            )}
          </div>
          <DialogFooter className="!justify-between sm:!justify-between">
            <Button variant="ghost" className="text-destructive" onClick={() => remove.mutate()}>
              <Trash2 className="h-4 w-4" /> Eliminar
            </Button>
            <div className="flex gap-2">
              {task.status !== 'closed' ? (
                <Button variant="outline" onClick={() => setCloseDialogOpen(true)}>Cerrar</Button>
              ) : (
                <Button variant="outline" onClick={() => reopen.mutate()}>Reabrir</Button>
              )}
              <Button onClick={() => onOpenChange(false)}>Listo</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar tarea</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Comentario (opcional)</Label>
            <Input value={closeComment} onChange={(e) => setCloseComment(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCloseDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => closeTask.mutate(closeComment || undefined)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
