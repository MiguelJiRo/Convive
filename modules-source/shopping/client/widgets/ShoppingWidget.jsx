import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export function ShoppingWidget() {
  const { activeHousehold } = useAuth();
  const { data } = useQuery({
    queryKey: ['shopping-lists', activeHousehold?.id],
    queryFn: () => api('/shopping-lists'),
    enabled: !!activeHousehold,
  });
  const lists = data?.lists ?? [];
  return (
    <Card className="lg:col-span-2">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><ShoppingCart className="h-4 w-4"/> Listas de compra</CardTitle>
        <Link className="text-xs text-primary inline-flex items-center" to="/shopping">
          Abrir <ArrowRight className="h-3 w-3 ml-1"/>
        </Link>
      </CardHeader>
      <CardContent>
        {lists.length ? (
          <div className="grid sm:grid-cols-2 gap-3">
            {lists.map((l) => (
              <Link
                key={l.id}
                to={`/shopping?list=${l.id}`}
                className="flex items-center justify-between border rounded-md px-3 py-2 hover:bg-accent transition"
              >
                <span className="font-medium">{l.name}</span>
                <Badge variant="secondary">{l.pendingCount}/{l.totalCount}</Badge>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">Sin listas todavía.</div>
        )}
      </CardContent>
    </Card>
  );
}
