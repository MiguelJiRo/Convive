import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    username: '',
    password: '',
    displayName: '',
    avatarColor: '#6366f1',
  });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register(form);
      nav('/onboarding');
    } catch (err) {
      setError(err.message === 'username_taken' ? 'Usuario ocupado' : 'No se pudo registrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-svh grid place-items-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-card border rounded-lg p-6 space-y-4 shadow-sm"
      >
        <div>
          <div className="text-xl font-bold bg-gradient-to-br from-indigo-500 to-emerald-500 bg-clip-text text-transparent">
            Convive
          </div>
          <p className="text-sm text-muted-foreground">Crea tu cuenta.</p>
        </div>
        <div className="space-y-2">
          <Label>Nombre visible</Label>
          <Input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required />
        </div>
        <div className="space-y-2">
          <Label>Usuario</Label>
          <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required pattern="[A-Za-z0-9_.\-]+" />
        </div>
        <div className="space-y-2">
          <Label>Contraseña</Label>
          <Input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            minLength={8}
          />
        </div>
        <div className="space-y-2">
          <Label>Color de avatar</Label>
          <Input
            type="color"
            className="h-10 p-1 w-20"
            value={form.avatarColor}
            onChange={(e) => setForm({ ...form, avatarColor: e.target.value })}
          />
        </div>
        {error && <div className="text-sm text-destructive">{error}</div>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Creando…' : 'Crear cuenta'}
        </Button>
        <div className="text-sm text-muted-foreground text-center">
          ¿Ya tienes cuenta? <Link className="text-primary hover:underline" to="/login">Iniciar sesión</Link>
        </div>
      </form>
    </div>
  );
}
