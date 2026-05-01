import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Plus } from 'lucide-react';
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
import { eur, fmtDate, todayISO } from '@/lib/format';

export function SettlementsPage() {
  const { activeHousehold } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: history } = useQuery({
    queryKey: ['settlements', activeHousehold?.id],
    queryFn: () => api('/settlements'),
    enabled: !!activeHousehold,
  });

  const { data: suggest } = useQuery({
    queryKey: ['settlements-suggest', activeHousehold?.id],
    queryFn: () => api('/settlements/suggest'),
    enabled: !!activeHousehold,
  });

  const { data: members } = useQuery({
    queryKey: ['members', activeHousehold?.id],
    queryFn: () => api(`/households/${activeHousehold.id}/members`),
    enabled: !!activeHousehold,
  });

  const createS = useMutation({
    mutationFn: (body) => api('/settlements', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries(),
  });

  const remove = useMutation({
    mutationFn: (id) => api(`/settlements/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries(),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Liquidaciones</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4"/> Registrar pago</Button>
          </DialogTrigger>
          <SettleDialog
            members={members?.members ?? []}
            onClose={() => setOpen(false)}
            onSubmit={(b) => createS.mutate(b, { onSuccess: () => setOpen(false) })}
          />
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sugerencia óptima</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(suggest?.suggestions ?? []).length === 0 && (
            <div className="text-sm text-muted-foreground">Todo cuadrado 🎉</div>
          )}
          {(suggest?.suggestions ?? []).map((s, i) => {
            const from = members?.members?.find((m) => m.id === s.fromUserId);
            const to = members?.members?.find((m) => m.id === s.toUserId);
            return (
              <div key={i} className="flex items-center gap-3 text-sm border rounded-md px-3 py-2">
                <span>{from?.displayName ?? '#'}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
                <span>{to?.displayName ?? '#'}</span>
                <span className="ml-auto font-medium">{eur(s.amount)}</span>
                <Button
                  size="sm"
                  onClick={() =>
                    createS.mutate({
                      fromUser: s.fromUserId,
                      toUser: s.toUserId,
                      amount: s.amount,
                      date: todayISO(),
                      note: 'Liquidación sugerida',
                    })
                  }
                >
                  Registrar
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Histórico</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {(history?.settlements ?? []).map((s) => (
              <div key={s.id} className="py-2 flex items-center gap-3 text-sm">
                <span className="font-medium">{s.fromName}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{s.toName}</span>
                <span className="text-muted-foreground text-xs">{fmtDate(s.date)} {s.note ? `· ${s.note}` : ''}</span>
                <span className="ml-auto font-semibold">{eur(s.amount)}</span>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(s.id)}>Borrar</Button>
              </div>
            ))}
            {(history?.settlements ?? []).length === 0 && (
              <div className="text-sm text-muted-foreground py-6 text-center">Sin liquidaciones aún.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SettleDialog({ members, onClose, onSubmit }) {
  const [form, setForm] = useState({
    fromUser: members[0]?.id ? String(members[0].id) : '',
    toUser: members[1]?.id ? String(members[1].id) : '',
    amount: '',
    date: todayISO(),
    note: '',
  });

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Registrar pago</DialogTitle>
      </DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            fromUser: Number(form.fromUser),
            toUser: Number(form.toUser),
            amount: Number(form.amount),
            date: form.date,
            note: form.note || undefined,
          });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Paga</Label>
            <Select value={form.fromUser} onValueChange={(v) => setForm({ ...form, fromUser: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.displayName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Recibe</Label>
            <Select value={form.toUser} onValueChange={(v) => setForm({ ...form, toUser: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.displayName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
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
        <div className="space-y-1.5">
          <Label>Nota</Label>
          <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit">Guardar</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
