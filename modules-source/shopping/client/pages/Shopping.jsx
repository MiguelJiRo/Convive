import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Plus, Receipt, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { cn } from '@/lib/cn';
import { todayISO } from '@/lib/format';

export function ShoppingPage() {
  const { activeHousehold } = useAuth();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['shopping-lists', activeHousehold?.id],
    queryFn: () => api('/shopping-lists'),
    enabled: !!activeHousehold,
  });
  const lists = data?.lists ?? [];

  const activeId = Number(params.get('list')) || lists[0]?.id;
  useEffect(() => {
    if (!params.get('list') && lists[0]?.id) {
      setParams({ list: String(lists[0].id) }, { replace: true });
    }
  }, [lists, params, setParams]);

  const { data: itemsData } = useQuery({
    queryKey: ['shopping-items', activeId],
    queryFn: () => api(`/shopping-lists/${activeId}/items`),
    enabled: !!activeId,
  });

  const create = useMutation({
    mutationFn: (name) =>
      api('/shopping-lists', { method: 'POST', body: { name } }),
    onSuccess: ({ list }) => {
      qc.invalidateQueries({ queryKey: ['shopping-lists'] });
      setParams({ list: String(list.id) });
    },
  });

  const removeList = useMutation({
    mutationFn: (id) => api(`/shopping-lists/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shopping-lists'] }),
  });

  const addItem = useMutation({
    mutationFn: (item) =>
      api(`/shopping-lists/${activeId}/items`, { method: 'POST', body: item }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shopping-items', activeId] }),
  });

  const toggle = useMutation({
    mutationFn: (id) => api(`/shopping-items/${id}/toggle`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shopping-items', activeId] }),
  });
  const removeItem = useMutation({
    mutationFn: (id) => api(`/shopping-items/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shopping-items', activeId] }),
  });
  const clearPurchased = useMutation({
    mutationFn: () => api(`/shopping-lists/${activeId}/items/purchased`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shopping-items', activeId] }),
  });

  const [newItem, setNewItem] = useState('');
  const [newList, setNewList] = useState('');
  const [openNew, setOpenNew] = useState(false);
  const [buyItem, setBuyItem] = useState(null);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Compras</h1>
        <div className="flex items-center gap-2">
          {lists.length > 0 && (
            <Select value={activeId ? String(activeId) : ''} onValueChange={(v) => setParams({ list: v })}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {lists.map((l) => (
                  <SelectItem key={l.id} value={String(l.id)}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Dialog open={openNew} onOpenChange={setOpenNew}>
            <DialogTrigger asChild>
              <Button variant="outline"><Plus className="h-4 w-4"/> Nueva lista</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nueva lista</DialogTitle>
              </DialogHeader>
              <div className="space-y-2">
                <Label>Nombre</Label>
                <Input value={newList} onChange={(e) => setNewList(e.target.value)} />
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpenNew(false)}>Cancelar</Button>
                <Button
                  onClick={() => {
                    if (!newList.trim()) return;
                    create.mutate(newList.trim());
                    setNewList('');
                    setOpenNew(false);
                  }}
                >
                  Crear
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {!activeId && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            Crea tu primera lista para empezar.
          </CardContent>
        </Card>
      )}

      <BuyAsExpenseDialog
        item={buyItem}
        members={members?.members ?? []}
        categories={cats?.categories ?? []}
        onClose={() => setBuyItem(null)}
      />

      {activeId && (
        <Card>
          <CardContent className="p-3 space-y-2">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newItem.trim()) return;
                addItem.mutate({ name: newItem.trim(), priority: 2 });
                setNewItem('');
              }}
            >
              <Input
                placeholder="Añadir item…"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
              />
              <Button type="submit"><Plus className="h-4 w-4" /></Button>
            </form>

            <ul className="divide-y">
              {(itemsData?.items ?? []).map((it) => (
                <li key={it.id} className="flex items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={!!it.purchased}
                    onChange={() => toggle.mutate(it.id)}
                  />
                  <span className={cn('flex-1', it.purchased && 'line-through text-muted-foreground')}>
                    {it.name}
                    {it.quantity ? <span className="text-muted-foreground text-xs"> · {it.quantity}</span> : null}
                    {it.linkedExpenseId ? <span className="text-emerald-600 text-xs"> · ya creado como gasto</span> : null}
                  </span>
                  {!it.purchased && !it.linkedExpenseId && (
                    <Button size="sm" variant="ghost" onClick={() => setBuyItem(it)} aria-label="comprar como gasto" title="Comprar como gasto">
                      <Receipt className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => removeItem.mutate(it.id)} aria-label="eliminar">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
              {(itemsData?.items ?? []).length === 0 && (
                <li className="text-center text-sm text-muted-foreground py-6">Lista vacía.</li>
              )}
            </ul>

            <div className="flex justify-between pt-2">
              <Button variant="ghost" size="sm" onClick={() => clearPurchased.mutate()}>Limpiar comprados</Button>
              <Button variant="ghost" size="sm" onClick={() => removeList.mutate(activeId)}>Eliminar lista</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BuyAsExpenseDialog({ item, members, categories, onClose }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [form, setForm] = useState({
    amount: '',
    paidBy: '',
    categoryId: '',
    splitType: members.length === 2 ? '50_50' : 'equal',
    date: todayISO(),
  });
  const [error, setError] = useState(null);

  useEffect(() => {
    if (item && user) {
      setForm((f) => ({ ...f, paidBy: String(user.id) }));
    }
  }, [item, user]);

  const buy = useMutation({
    mutationFn: () =>
      api(`/shopping-items/${item.id}/buy-as-expense`, {
        method: 'POST',
        body: {
          amount: Number(form.amount),
          paidBy: Number(form.paidBy),
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          splitType: form.splitType,
          date: form.date,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => setError(e.message ?? 'error'),
  });

  return (
    <Dialog open={!!item} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Comprar &laquo;{item?.name}&raquo; como gasto</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            buy.mutate();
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
              <Label>Fecha</Label>
              <Input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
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
                <SelectTrigger><SelectValue placeholder="…" /></SelectTrigger>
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
            <Button type="submit" disabled={buy.isPending}>{buy.isPending ? 'Creando…' : 'Crear gasto'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
