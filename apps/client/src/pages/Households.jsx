import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export function HouseholdsPage() {
  const { households, activeHousehold, selectHousehold, reloadHouseholds, user } = useAuth();
  const qc = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [openJoin, setOpenJoin] = useState(false);

  const { data: members, refetch } = useQuery({
    queryKey: ['members', activeHousehold?.id],
    queryFn: () => api(`/households/${activeHousehold.id}/members`),
    enabled: !!activeHousehold,
  });

  const newCode = useMutation({
    mutationFn: () => api(`/households/${activeHousehold.id}/invite`, { method: 'POST' }),
    onSuccess: () => reloadHouseholds(activeHousehold.id),
  });

  const removeMember = useMutation({
    mutationFn: (uid) => api(`/households/${activeHousehold.id}/members/${uid}`, { method: 'DELETE' }),
    onSuccess: () => refetch(),
  });

  const isOwner = activeHousehold?.role === 'owner';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Hogares</h1>
        <div className="flex gap-2">
          <Dialog open={openCreate} onOpenChange={setOpenCreate}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4"/> Crear</Button></DialogTrigger>
            <CreateHouseholdDialog onClose={() => setOpenCreate(false)} qc={qc} />
          </Dialog>
          <Dialog open={openJoin} onOpenChange={setOpenJoin}>
            <DialogTrigger asChild><Button variant="outline"><Plus className="h-4 w-4"/> Unirme</Button></DialogTrigger>
            <JoinHouseholdDialog onClose={() => setOpenJoin(false)} qc={qc} />
          </Dialog>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {households.map((h) => (
          <Card
            key={h.id}
            className={h.id === activeHousehold?.id ? 'ring-2 ring-primary' : 'cursor-pointer'}
            onClick={() => selectHousehold(h.id)}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="font-medium">{h.name}</div>
                <div className="text-xs text-muted-foreground">Código: {h.inviteCode}</div>
              </div>
              <Badge variant={h.role === 'owner' ? 'default' : 'secondary'}>{h.role}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {activeHousehold && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Miembros de {activeHousehold.name}</CardTitle>
            {isOwner && (
              <Button variant="outline" size="sm" onClick={() => newCode.mutate()}>
                <RefreshCw className="h-4 w-4" /> Renovar código
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {(members?.members ?? []).map((m) => (
                <div key={m.id} className="flex items-center gap-3 py-2">
                  <span className="h-8 w-8 grid place-items-center rounded-full text-white text-xs font-semibold" style={{ backgroundColor: m.avatarColor }}>
                    {m.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{m.displayName}</div>
                    <div className="text-xs text-muted-foreground">@{m.username}</div>
                  </div>
                  <Badge variant={m.role === 'owner' ? 'default' : 'secondary'}>{m.role}</Badge>
                  {(isOwner && m.id !== user.id) && (
                    <Button size="sm" variant="ghost" onClick={() => removeMember.mutate(m.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function CreateHouseholdDialog({ onClose, qc }) {
  const { reloadHouseholds } = useAuth();
  const [name, setName] = useState('');
  const m = useMutation({
    mutationFn: () => api('/households', { method: 'POST', body: { name } }),
    onSuccess: ({ household }) => {
      reloadHouseholds(household.id);
      qc.invalidateQueries();
      onClose();
    },
  });
  return (
    <DialogContent>
      <DialogHeader><DialogTitle>Crear hogar</DialogTitle></DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label>Nombre</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit">Crear</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function JoinHouseholdDialog({ onClose, qc }) {
  const { reloadHouseholds } = useAuth();
  const [code, setCode] = useState('');
  const m = useMutation({
    mutationFn: () => api('/households/join', { method: 'POST', body: { inviteCode: code.trim() } }),
    onSuccess: ({ household }) => {
      reloadHouseholds(household.id);
      qc.invalidateQueries();
      onClose();
    },
  });
  return (
    <DialogContent>
      <DialogHeader><DialogTitle>Unirse a un hogar</DialogTitle></DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label>Código</Label>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit">Unirme</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
