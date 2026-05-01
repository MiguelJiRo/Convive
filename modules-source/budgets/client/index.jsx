import { Target } from 'lucide-react';
import { BudgetsPage } from './pages/Budgets';

export default {
  id: 'budgets',
  name: 'Presupuestos',
  register(ctx) {
    ctx.registerRoute({ path: '/budgets', element: <BudgetsPage /> });
    ctx.registerNavItem({ to: '/budgets', label: 'Presupuestos', icon: Target, order: 22 });
  },
};
