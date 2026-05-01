import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pause, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { eur, fmtDate, todayISO } from '@/lib/format';

const FREQ_LABEL = {
  daily: 'Diaria',
  weekly: 'Semanal',
  monthly: 'Mensual',
  yearly: 'Anual',
};

export function RecurringExpensesPage() {
  const { activeHousehold, user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['recurring-expenses', activeHousehold?.id],
    queryFn: () => api('/recurring-expenses'),
    enabled: !!activeHousehold,
  });

  const { data: cats } = useQuery({
    queryKey: ['categories', activeHousehold?.id, 'expense'],
    queryFn: () => api('/categories?kind=expense'),
    enabled: !!activeHousehold,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeHousehold?.id],
    queryFn: () => api(`/households/${activeHousehold.id}/members`),
    enabled: !!activeHousehold,
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, active }) => api(`/recurring-expenses/${id}`, { method: 'PATCH', body: { active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring-expenses'] }),
  });
  const remove = useMutation({
    mutationFn: (id) => api(`/recurring-expenses/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring-expenses'] }),
  });
  const runDue = useMutation({
    mutationFn: () => api('/recurring-expenses/run-due', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries(),
  });

  const items = data?.recurring ?? [];
  const isOwner = activeHousehold?.role === 'owner';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Gastos recurrentes</h1>
          <p className="text-sm text-muted-foreground">Se generan automáticamente cada noche.</p>
        </div>
        <div className="flex gap-2">
          {isOwner && (
            <Button variant="outline" onClick={() => runDue.mutate()} disabled={runDue.isPending}>
              <RefreshCw className="h-4 w-4" /> Ejecutar pendientes
            </Button>
          )}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4"/> Nuevo</Button>
            </DialogTrigger>
            <RecurringExpenseDialog
              categories={cats?.categories ?? []}
              members={members?.members ?? []}
              currentUserId={user.id}
              onClose={() => setOpen(false)}
            />
          </Dialog>
        </div>
      </div>

      <div className="space-y-2">
        {items.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground text-sm">
              Sin gastos recurrentes todavía.
            </CardContent>
          </Card>
        )}
        {items.map((r) => (
          <Card key={r.id}>
            <CardContent className="py-3 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{r.description}</div>
                <div className="text-xs text-muted-foreground">
                  {FREQ_LABEL[r.frequency]} · próx. {fmtDate(r.nextRun)} · pagará {r.paidByName}
                  {r.categoryName && <span> · {r.categoryName}</span>}
                </div>
              </div>
              <Badge variant={r.active ? 'success' : 'secondary'}>
                {r.active ? 'Activo' : 'Pausado'}
              </Badge>
              <div className="text-right font-semibold">{eur(r.amount)}</div>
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

function RecurringExpenseDialog({ categories, members, currentUserId, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    amount: '',
    description: '',
    categoryId: '',
    paidBy: String(currentUserId),
    splitType: members.length === 2 ? '50_50' : 'equal',
    frequency: 'monthly',
    dayOfPeriod: '',
    nextRun: todayISO(),
  });
  const [error, setError] = useState(null);

  const create = useMutation({
    mutationFn: () =>
      api('/recurring-expenses', {
        method: 'POST',
        body: {
          amount: Number(form.amount),
          description: form.description,
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          paidBy: Number(form.paidBy),
          splitType: form.splitType,
          frequency: form.frequency,
          dayOfPeriod: form.dayOfPeriod ? Number(form.dayOfPeriod) : null,
          nextRun: form.nextRun,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-expenses'] });
      onClose();
    },
    onError: (e) => setError(e.message ?? 'error'),
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Nuevo gasto recurrente</DialogTitle>
      </DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Importe</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Próxima ejecución</Label>
            <Input
              type="date"
              required
              value={form.nextRun}
              onChange={(e) => setForm({ ...form, nextRun: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Descripción</Label>
          <Input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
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
            <Label>Día (opcional)</Label>
            <Input
              type="number"
              min="1"
              max="31"
              value={form.dayOfPeriod}
              onChange={(e) => setForm({ ...form, dayOfPeriod: e.target.value })}
              placeholder="día del mes"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Categoría</Label>
            <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
              <SelectTrigger><SelectValue placeholder="(ninguna)" /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Pagado por</Label>
            <Select value={form.paidBy} onValueChange={(v) => setForm({ ...form, paidBy: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.displayName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>División</Label>
          <Select value={form.splitType} onValueChange={(v) => setForm({ ...form, splitType: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {members.length === 2 && <SelectItem value="50_50">50/50</SelectItem>}
              <SelectItem value="equal">Equitativo</SelectItem>
            </SelectContent>
          </Select>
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
