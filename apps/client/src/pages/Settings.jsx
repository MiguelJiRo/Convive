import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const [form, setForm] = useState({
    displayName: user?.displayName ?? '',
    avatarColor: user?.avatarColor ?? '#6366f1',
  });
  const [pwd, setPwd] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState(null);

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold">Ajustes</h1>

      <Card>
        <CardHeader><CardTitle>Apariencia</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-xs">
            <Label>Tema</Label>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto (sistema)</SelectItem>
                <SelectItem value="light">Claro</SelectItem>
                <SelectItem value="dark">Oscuro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Perfil</CardTitle></CardHeader>
        <CardContent>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setMsg(null);
              try {
                await updateProfile(form);
                setMsg({ type: 'ok', text: 'Perfil actualizado.' });
              } catch (err) {
                setMsg({ type: 'err', text: err.message });
              }
            }}
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nombre visible</Label>
                <Input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Color de avatar</Label>
                <Input
                  type="color"
                  className="h-10 p-1 w-20"
                  value={form.avatarColor}
                  onChange={(e) => setForm({ ...form, avatarColor: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit">Guardar</Button>
            {msg && (
              <div className={msg.type === 'ok' ? 'text-sm text-emerald-600' : 'text-sm text-destructive'}>
                {msg.text}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cambiar contraseña</CardTitle></CardHeader>
        <CardContent>
          <form
            className="space-y-3 max-w-sm"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await updateProfile({ currentPassword: pwd.current, password: pwd.next });
                setPwd({ current: '', next: '' });
                setMsg({ type: 'ok', text: 'Contraseña actualizada.' });
              } catch (err) {
                setMsg({ type: 'err', text: err.message });
              }
            }}
          >
            <div className="space-y-1.5">
              <Label>Contraseña actual</Label>
              <Input
                type="password"
                value={pwd.current}
                onChange={(e) => setPwd({ ...pwd, current: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Nueva contraseña</Label>
              <Input
                type="password"
                value={pwd.next}
                onChange={(e) => setPwd({ ...pwd, next: e.target.value })}
                required
                minLength={8}
              />
            </div>
            <Button type="submit" variant="outline">Actualizar contraseña</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
