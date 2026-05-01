import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { eur, monthOf } from '@/lib/format';

export function BudgetsPage() {
  const { activeHousehold } = useAuth();
  const qc = useQueryClient();
  const [month, setMonth] = useState(monthOf(new Date()));
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['budgets-status', activeHousehold?.id, month],
    queryFn: () => api(`/analytics/budget-status?monthYear=${month}`),
    enabled: !!activeHousehold,
  });

  const { data: cats } = useQuery({
    queryKey: ['categories', activeHousehold?.id, 'expense'],
    queryFn: () => api('/categories?kind=expense'),
    enabled: !!activeHousehold,
  });

  const remove = useMutation({
    mutationFn: (id) => api(`/budgets/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries(),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Presupuestos</h1>
          <p className="text-sm text-muted-foreground">{month}</p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value)} />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4"/> Nuevo</Button>
            </DialogTrigger>
            <BudgetDialog
              monthYear={month}
              categories={cats?.categories ?? []}
              onClose={() => setOpen(false)}
            />
          </Dialog>
        </div>
      </div>

      <div className="space-y-2">
        {(data?.status ?? []).length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground text-sm">
              No has definido presupuestos para este mes.
            </CardContent>
          </Card>
        )}
        {(data?.status ?? []).map((b) => (
          <Card key={b.id}>
            <CardContent className="py-3 space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: b.categoryColor ?? '#94a3b8' }}
                />
                <div className="font-medium">{b.categoryName ?? 'Global'}</div>
                <div className="ml-auto text-sm text-muted-foreground">
                  {eur(b.spent)} / <span className="font-semibold text-foreground">{eur(b.amount)}</span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(b.id)} aria-label="eliminar">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="h-2 rounded bg-muted overflow-hidden">
                <div
                  className={
                    b.percent >= 100
                      ? 'h-full bg-destructive'
                      : b.percent >= 80
                      ? 'h-full bg-amber-500'
                      : 'h-full bg-emerald-500'
                  }
                  style={{ width: `${Math.min(b.percent, 100)}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground">{b.percent}% consumido</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function BudgetDialog({ monthYear, categories, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ categoryId: '', amount: '' });
  const [error, setError] = useState(null);

  const create = useMutation({
    mutationFn: () =>
      api('/budgets', {
        method: 'POST',
        body: {
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          monthYear,
          amount: Number(form.amount),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => setError(e.message === 'budget_already_exists' ? 'Ya existe un presupuesto para esta categoría y mes' : e.message ?? 'error'),
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Nuevo presupuesto</DialogTitle>
      </DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label>Categoría</Label>
          <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
            <SelectTrigger><SelectValue placeholder="Global del hogar" /></SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Importe mensual</Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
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
