import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, ListChecks } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { fmtDate, monthOf } from '@/lib/format';

export function DashboardPage() {
  const { user, activeHousehold } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hola, {user?.displayName} 👋</h1>
        <p className="text-muted-foreground text-sm">{activeHousehold?.name}</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MyTasksWidget />
        <RecurringTasksWidget />
        <ModulesPromoWidget />
      </div>

      <p className="text-xs text-muted-foreground text-right">{fmtDate(new Date())}</p>
    </div>
  );
}

function MyTasksWidget() {
  const { user, activeHousehold } = useAuth();
  const month = monthOf(new Date());
  const { data } = useQuery({
    queryKey: ['my-tasks', activeHousehold?.id, user?.id],
    queryFn: () => api(`/tasks?monthYear=${month}&assignedTo=${user.id}&status=new`),
    enabled: !!activeHousehold && !!user,
  });
  const tasks = data?.tasks ?? [];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><ListChecks className="h-4 w-4"/> Mis tareas pendientes</CardTitle>
        <Link className="text-xs text-primary inline-flex items-center" to="/tasks">
          Ver todas <ArrowRight className="h-3 w-3 ml-1"/>
        </Link>
      </CardHeader>
      <CardContent className="space-y-2">
        {tasks.length ? tasks.slice(0, 6).map((t) => (
          <div key={t.id} className="flex items-center justify-between text-sm">
            <span className="truncate">{t.title}</span>
            <Badge variant={t.priority === 1 ? 'destructive' : t.priority === 2 ? 'default' : 'secondary'}>
              P{t.priority}
            </Badge>
          </div>
        )) : <div className="text-sm text-muted-foreground">Sin tareas asignadas este mes.</div>}
      </CardContent>
    </Card>
  );
}

function RecurringTasksWidget() {
  const { activeHousehold } = useAuth();
  const { data } = useQuery({
    queryKey: ['recurring-tasks', activeHousehold?.id],
    queryFn: () => api('/recurring-tasks'),
    enabled: !!activeHousehold,
  });
  const items = data?.recurring ?? [];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm">Próximas tareas recurrentes</CardTitle>
        <Link className="text-xs text-primary inline-flex items-center" to="/recurring-tasks">
          Ver <ArrowRight className="h-3 w-3 ml-1"/>
        </Link>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length ? items.slice(0, 4).map((r) => (
          <div key={r.id} className="flex items-center justify-between text-sm">
            <span className="truncate">{r.title}</span>
            <span className="text-xs text-muted-foreground">{r.nextRun}</span>
          </div>
        )) : <div className="text-sm text-muted-foreground">Sin tareas recurrentes aún.</div>}
      </CardContent>
    </Card>
  );
}

function ModulesPromoWidget() {
  return (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Boxes className="h-4 w-4" /> Amplía tu Convive
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          Tu instalación trae solo el módulo de Tareas. Instala módulos para
          gastos compartidos, lista de compra, presupuestos y más.
        </p>
        <Link className="text-primary inline-flex items-center" to="/settings/modules">
          Ir a Módulos <ArrowRight className="h-3 w-3 ml-1"/>
        </Link>
      </CardContent>
    </Card>
  );
}
