import { RefreshCw } from 'lucide-react';
import { RecurringExpensesPage } from './pages/RecurringExpenses';

export default {
  id: 'recurring-expenses',
  name: 'Gastos recurrentes',
  register(ctx) {
    ctx.registerRoute({ path: '/recurring-expenses', element: <RecurringExpensesPage /> });
    ctx.registerNavItem({ to: '/recurring-expenses', label: 'Recurrentes', icon: RefreshCw, order: 21 });
  },
};
