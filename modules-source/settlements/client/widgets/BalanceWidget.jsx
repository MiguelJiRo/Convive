import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Wallet } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { eur } from '@/lib/format';

export function BalanceWidget() {
  const { activeHousehold } = useAuth();
  const { data } = useQuery({
    queryKey: ['balance', activeHousehold?.id],
    queryFn: () => api('/analytics/balance'),
    enabled: !!activeHousehold,
  });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><Wallet className="h-4 w-4"/> Balance del hogar</CardTitle>
        <Link className="text-xs text-primary inline-flex items-center" to="/settlements">
          Ver <ArrowRight className="h-3 w-3 ml-1"/>
        </Link>
      </CardHeader>
      <CardContent className="space-y-2">
        {data?.balance?.length ? data.balance.map((b) => (
          <div key={b.userId} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className="h-7 w-7 grid place-items-center rounded-full text-white text-xs font-semibold" style={{ backgroundColor: b.avatarColor }}>
                {b.displayName.slice(0, 1).toUpperCase()}
              </span>
              {b.displayName}
            </span>
            <span className={
              b.balance > 0.01 ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                : b.balance < -0.01 ? 'text-destructive font-medium'
                : 'text-muted-foreground'
            }>
              {b.balance > 0 ? '+' : ''}{eur(b.balance)}
            </span>
          </div>
        )) : <div className="text-sm text-muted-foreground">Sin movimientos.</div>}
      </CardContent>
    </Card>
  );
}
