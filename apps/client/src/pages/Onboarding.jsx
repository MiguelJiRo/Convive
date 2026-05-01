import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export function OnboardingPage() {
  const { reloadHouseholds } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState('Mi hogar');
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);

  const create = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const data = await api('/households', { method: 'POST', body: { name } });
      await reloadHouseholds(data.household.id);
      nav('/');
    } catch {
      setError('No se pudo crear');
    }
  };

  const join = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const data = await api('/households/join', { method: 'POST', body: { inviteCode: code.trim() } });
      await reloadHouseholds(data.household.id);
      nav('/');
    } catch {
      setError('Código no válido');
    }
  };

  return (
    <div className="min-h-svh grid place-items-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center">
          <div className="text-2xl font-bold bg-gradient-to-br from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
            ¡Hola!
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Para empezar, crea un hogar o únete a uno con un código de invitación.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Crear hogar</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={create} className="space-y-3">
                <div className="space-y-2">
                  <Label>Nombre</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full">Crear</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Unirme a un hogar</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={join} className="space-y-3">
                <div className="space-y-2">
                  <Label>Código de invitación</Label>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                    minLength={4}
                  />
                </div>
                <Button type="submit" variant="outline" className="w-full">Unirme</Button>
              </form>
            </CardContent>
          </Card>
        </div>
        {error && <div className="text-center text-sm text-destructive">{error}</div>}
      </div>
    </div>
  );
}
