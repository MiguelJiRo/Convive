import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpCircle, Download, Loader2, Power, ShieldCheck, Store, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { syncModulesFromBackend } from '@/plugins/loader';

export function ModulesPage() {
  const { activeHousehold } = useAuth();
  const qc = useQueryClient();

  const { data, refetch } = useQuery({
    queryKey: ['modules'],
    queryFn: () => api('/modules'),
    enabled: !!activeHousehold,
  });

  const { data: marketplaceData, refetch: refetchMarketplace } = useQuery({
    queryKey: ['marketplace'],
    queryFn: () => api('/modules/marketplace'),
    enabled: !!activeHousehold,
  });
  const marketplaceById = new Map((marketplaceData?.modules ?? []).map((m) => [m.id, m]));

  const toggle = useMutation({
    mutationFn: ({ id, enabled }) =>
      api(`/modules/${id}/toggle`, { method: 'POST', body: { enabled } }),
    onSuccess: async () => {
      await refetch();
      await syncModulesFromBackend();
      qc.invalidateQueries();
    },
  });

  const uninstall = useMutation({
    mutationFn: (id) => api(`/modules/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refetch();
      await refetchMarketplace();
      await syncModulesFromBackend();
      qc.invalidateQueries();
    },
  });

  const update = useMutation({
    mutationFn: (id) => api(`/modules/${id}/update`, { method: 'POST', body: {} }),
    onSuccess: async () => {
      await refetch();
      await refetchMarketplace();
      await syncModulesFromBackend();
      qc.invalidateQueries();
    },
  });

  const isOwner = activeHousehold?.role === 'owner';
  const items = data?.modules ?? [];

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Módulos</h1>
        <p className="text-sm text-muted-foreground">
          Tu Convive trae solo el núcleo (Tareas). Instala módulos para ampliarlo. Los datos
          se guardan en la base de datos local y se conservan al desinstalar.
        </p>
      </div>

      <Tabs defaultValue="installed">
        <TabsList>
          <TabsTrigger value="installed">Instalados ({items.length})</TabsTrigger>
          <TabsTrigger value="marketplace">Marketplace</TabsTrigger>
          <TabsTrigger value="custom">Origen personalizado</TabsTrigger>
        </TabsList>

        <TabsContent value="installed" className="space-y-3 mt-4">
          {items.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground text-sm">
                No tienes módulos instalados todavía. Ve a la pestaña Marketplace.
              </CardContent>
            </Card>
          ) : items.map((m) => {
            const market = marketplaceById.get(m.id);
            const updateAvailable = market?.updateAvailable;
            return (
              <Card key={m.id} className={updateAvailable ? 'border-amber-500/40' : ''}>
                <CardContent className="py-4 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{m.name}</span>
                      <Badge variant="secondary">v{m.version}</Badge>
                      {m.source === 'builtin' ? (
                        <Badge variant="default" className="gap-1">
                          <ShieldCheck className="h-3 w-3" /> núcleo
                        </Badge>
                      ) : (
                        <Badge variant="outline">externo</Badge>
                      )}
                      {updateAvailable && (
                        <Badge variant="default" className="gap-1 bg-amber-500/10 text-amber-700 border-amber-500/30">
                          Actualización: v{market.latestVersion}
                        </Badge>
                      )}
                      {m.depends?.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          depende de: {m.depends.join(', ')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{m.description}</p>
                    <div className="text-xs text-muted-foreground mt-1">
                      id: <code>{m.id}</code>
                      {m.installSource && <span> · origen: <code>{m.installSource}</code></span>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <Badge variant={m.loaded ? 'success' : 'secondary'}>
                      {m.loaded ? 'Activo' : 'Inactivo'}
                    </Badge>
                    {isOwner && (
                      <div className="flex gap-2">
                        {updateAvailable && (
                          <Button
                            size="sm"
                            onClick={() => update.mutate(m.id)}
                            disabled={update.isPending}
                          >
                            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpCircle className="h-4 w-4" />}
                            Actualizar
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={m.loaded ? 'outline' : 'default'}
                          onClick={() => toggle.mutate({ id: m.id, enabled: !m.loaded })}
                          disabled={toggle.isPending}
                        >
                          <Power className="h-4 w-4" />
                          {m.loaded ? 'Desactivar' : 'Activar'}
                        </Button>
                        {m.source === 'external' && !m.loaded && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (confirm(`¿Desinstalar "${m.name}"? Las tablas en la BD se conservarán.`)) {
                                uninstall.mutate(m.id);
                              }
                            }}
                            disabled={uninstall.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="marketplace" className="mt-4">
          {isOwner ? (
            <Marketplace
              onInstalled={async () => {
                await refetch();
                await syncModulesFromBackend();
              }}
            />
          ) : (
            <Card><CardContent className="py-6 text-sm text-muted-foreground">Solo el dueño del hogar puede instalar módulos.</CardContent></Card>
          )}
        </TabsContent>

        <TabsContent value="custom" className="mt-4">
          {isOwner ? (
            <CustomInstall onInstalled={async () => {
              await refetch();
              await syncModulesFromBackend();
            }} />
          ) : (
            <Card><CardContent className="py-6 text-sm text-muted-foreground">Solo el dueño del hogar puede instalar módulos.</CardContent></Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Marketplace({ onInstalled }) {
  const { data, refetch } = useQuery({
    queryKey: ['marketplace'],
    queryFn: () => api('/modules/marketplace'),
  });

  const install = useMutation({
    mutationFn: (source) => api('/modules/install', { method: 'POST', body: { source } }),
    onSuccess: async () => {
      await refetch();
      await onInstalled?.();
    },
  });

  const items = data?.modules ?? [];

  return (
    <div className="grid md:grid-cols-2 gap-3">
      <Card className="md:col-span-2 border-dashed">
        <CardContent className="py-3 flex items-center gap-3 text-sm">
          <Store className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">
            Catálogo de módulos oficiales. Cada uno se descarga al pulsar Instalar.
          </span>
        </CardContent>
      </Card>
      {items.map((m) => (
        <Card key={m.id}>
          <CardContent className="py-4 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{m.name}</span>
              <Badge variant="secondary">v{m.latestVersion ?? m.version}</Badge>
              {m.installed && m.installedVersion && m.installedVersion !== m.latestVersion && (
                <Badge variant="outline" className="text-amber-700 border-amber-500/40">
                  instalada: v{m.installedVersion}
                </Badge>
              )}
              {m.depends?.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  necesita: {m.depends.join(', ')}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{m.description}</p>
            <div className="flex items-center justify-between pt-2">
              <code className="text-xs text-muted-foreground">{m.source}</code>
              <Button
                size="sm"
                disabled={m.installed || install.isPending}
                onClick={() => install.mutate(m.source)}
              >
                {install.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {m.installed ? 'Instalado' : 'Instalar'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
      {install.isError && (
        <div className="md:col-span-2 text-sm text-destructive">
          Error: {humanizeError(install.error)}
        </div>
      )}
    </div>
  );
}

function CustomInstall({ onInstalled }) {
  const [source, setSource] = useState('');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [warning, setWarning] = useState(null);

  const install = useMutation({
    mutationFn: () => api('/modules/install', { method: 'POST', body: { source: source.trim() } }),
    onMutate: () => { setError(null); setSuccess(null); setWarning(null); },
    onSuccess: async (data) => {
      setSuccess(`${data.installed.id} v${data.installed.version}${data.installed.tag ? ` (release ${data.installed.tag})` : ''}`);
      if (data.warning) setWarning(data.warning);
      setSource('');
      await onInstalled?.();
    },
    onError: (err) => setError(humanizeError(err)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-4 w-4" /> Instalar desde origen personalizado
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!source.trim()) return;
            install.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label>Origen</Label>
            <Input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="convive/module-meal-plan, convive/module-meal-plan@v1.2.3, https://…/module.tar.gz"
              disabled={install.isPending}
            />
            <p className="text-xs text-muted-foreground">
              Acepta <code>owner/repo</code>, <code>owner/repo@tag</code> o una URL <code>.tar.gz</code> directa.
              Los datos en la base de datos no se tocan.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button type="submit" disabled={!source.trim() || install.isPending}>
              {install.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Instalar
            </Button>
            {success && <span className="text-sm text-emerald-600">Instalado: {success}</span>}
            {warning && <span className="text-sm text-amber-600">Aviso: {warning}</span>}
            {error && <span className="text-sm text-destructive">{error}</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function humanizeError(err) {
  if (!err) return 'error';
  const msg = err.message;
  const dep = err.details?.dep;
  switch (msg) {
    case 'invalid_source': return 'Formato no válido. Usa owner/repo o una URL .tar.gz.';
    case 'url_must_be_tar_gz': return 'La URL debe terminar en .tar.gz';
    case 'release_has_no_assets': return 'El último release no tiene archivos adjuntos.';
    case 'no_tarball_asset': return 'No se encontró un .tar.gz en el release.';
    case 'module_json_missing': return 'El paquete no contiene module.json en la raíz.';
    case 'module_json_invalid': return 'El module.json es inválido.';
    case 'incompatible_core': return `Este módulo requiere Convive ${err.details?.required}`;
    case 'dependency_disabled': return `Activa primero la dependencia: ${dep}`;
    case 'dependency_missing': return `Falta una dependencia: ${dep}. Instálala antes.`;
    default: return msg;
  }
}
