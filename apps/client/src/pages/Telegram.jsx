import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, CheckCircle2, Loader2, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export function TelegramPage() {
  const { activeHousehold } = useAuth();
  const isOwner = activeHousehold?.role === 'owner';
  const qc = useQueryClient();

  // Verifica que el módulo está cargado; si no, muestra aviso.
  const { data: modulesData } = useQuery({
    queryKey: ['modules'],
    queryFn: () => api('/modules'),
    enabled: !!activeHousehold,
  });
  const moduleLoaded = !!modulesData?.modules?.find(
    (m) => m.id === 'telegram-notifications' && m.loaded,
  );

  if (modulesData && !moduleLoaded) {
    return (
      <div className="space-y-4 max-w-3xl">
        <h1 className="text-2xl font-bold">Telegram</h1>
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-muted-foreground">
              El módulo "Notificaciones por Telegram" no está instalado o está inactivo.
            </p>
            <Button asChild variant="outline">
              <a href="/settings/modules">Ir a Módulos</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Telegram</h1>
        <p className="text-sm text-muted-foreground">
          Reenvía las notificaciones del hogar a tu Telegram.
        </p>
      </div>

      {isOwner && <BotSettingsCard onChange={() => qc.invalidateQueries({ queryKey: ['telegram'] })} />}
      <UserLinkCard />
    </div>
  );
}

function BotSettingsCard({ onChange }) {
  const qc = useQueryClient();
  const { data, refetch } = useQuery({
    queryKey: ['telegram', 'settings'],
    queryFn: () => api('/m/telegram-notifications/settings'),
  });
  const settings = data?.settings;
  const [token, setToken] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [verified, setVerified] = useState(null);

  useEffect(() => {
    if (settings) {
      setToken(settings.botToken ?? '');
      setEnabled(settings.enabled !== 0);
    } else {
      setToken('');
      setEnabled(true);
    }
  }, [settings]);

  const save = useMutation({
    mutationFn: () =>
      api('/m/telegram-notifications/settings', {
        method: 'PUT',
        body: { botToken: token.trim() || null, enabled },
      }),
    onSuccess: async () => {
      setFeedback({ type: 'ok', text: 'Token guardado.' });
      await refetch();
      onChange?.();
    },
    onError: (e) => setFeedback({ type: 'err', text: e.details?.detail ?? e.message }),
  });

  const remove = useMutation({
    mutationFn: () => api('/m/telegram-notifications/settings', { method: 'DELETE' }),
    onSuccess: async () => {
      setVerified(null);
      setFeedback({ type: 'ok', text: 'Token eliminado.' });
      await refetch();
      onChange?.();
    },
  });

  const verify = useMutation({
    mutationFn: () => api('/m/telegram-notifications/bot-info'),
    onMutate: () => { setVerified(null); setFeedback(null); },
    onSuccess: (data) => setVerified(data.bot),
    onError: (e) => setFeedback({ type: 'err', text: e.details?.detail ?? e.message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-4 w-4" /> Bot del hogar
          {settings?.botToken && <Badge variant="success" className="ml-2">configurado</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
        >
          <div className="space-y-1.5">
            <Label>Token del bot</Label>
            <Input
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="123456:AA…"
            />
            <p className="text-xs text-muted-foreground">
              Crea un bot con @BotFather en Telegram y pega aquí el token. Solo se guarda
              en tu instancia local.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Activar envíos por Telegram para todo el hogar
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Guardar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => verify.mutate()}
              disabled={!settings?.botToken || verify.isPending}
            >
              {verify.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Verificar bot
            </Button>
            {settings?.botToken && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (confirm('¿Eliminar el token del bot?')) remove.mutate();
                }}
              >
                <Trash2 className="h-4 w-4" />
                Eliminar
              </Button>
            )}
          </div>
          {verified && (
            <div className="text-sm text-emerald-600">
              Bot OK: <strong>{verified.first_name}</strong> (@{verified.username})
            </div>
          )}
          {feedback && (
            <div className={feedback.type === 'ok' ? 'text-sm text-emerald-600' : 'text-sm text-destructive'}>
              {feedback.text}
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

function UserLinkCard() {
  const { data, refetch } = useQuery({
    queryKey: ['telegram', 'me'],
    queryFn: () => api('/m/telegram-notifications/me'),
  });
  const link = data?.link;
  const [chatId, setChatId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (link) {
      setChatId(link.chatId ?? '');
      setEnabled(link.enabled !== 0);
    } else {
      setChatId('');
      setEnabled(true);
    }
  }, [link]);

  const save = useMutation({
    mutationFn: () =>
      api('/m/telegram-notifications/me', {
        method: 'PUT',
        body: { chatId: chatId.trim(), enabled },
      }),
    onSuccess: async () => {
      setFeedback({ type: 'ok', text: 'Vinculación guardada.' });
      await refetch();
    },
    onError: (e) => setFeedback({ type: 'err', text: e.details?.detail ?? e.message }),
  });

  const remove = useMutation({
    mutationFn: () => api('/m/telegram-notifications/me', { method: 'DELETE' }),
    onSuccess: async () => {
      setFeedback({ type: 'ok', text: 'Desvinculado.' });
      await refetch();
    },
  });

  const test = useMutation({
    mutationFn: () => api('/m/telegram-notifications/test', { method: 'POST', body: {} }),
    onMutate: () => setFeedback(null),
    onSuccess: () => setFeedback({ type: 'ok', text: '¡Mensaje enviado! Mira tu Telegram.' }),
    onError: (e) => setFeedback({ type: 'err', text: e.details?.detail ?? e.message }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="h-4 w-4" /> Tu cuenta
          {link?.chatId && <Badge variant="success" className="ml-2">vinculada</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
        >
          <div className="space-y-1.5">
            <Label>Tu chat_id de Telegram</Label>
            <Input
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="123456789"
            />
            <p className="text-xs text-muted-foreground">
              Para saber tu <code>chat_id</code>, abre Telegram y escribe a{' '}
              <a className="underline" href="https://t.me/userinfobot" target="_blank" rel="noreferrer">@userinfobot</a>.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Recibir notificaciones por Telegram
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!chatId.trim() || save.isPending}>
              Guardar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => test.mutate()}
              disabled={!link?.chatId || test.isPending}
            >
              {test.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Probar
            </Button>
            {link?.chatId && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (confirm('¿Desvincular tu Telegram?')) remove.mutate();
                }}
              >
                <X className="h-4 w-4" /> Desvincular
              </Button>
            )}
          </div>
          {feedback && (
            <div className={feedback.type === 'ok' ? 'text-sm text-emerald-600' : 'text-sm text-destructive'}>
              {feedback.text}
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
