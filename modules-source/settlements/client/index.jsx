import { ArrowLeftRight } from 'lucide-react';
import { SettlementsPage } from './pages/Settlements';
import { BalanceWidget } from './widgets/BalanceWidget.jsx';

export default {
  id: 'settlements',
  name: 'Liquidaciones',
  register(ctx) {
    ctx.registerRoute({ path: '/settlements', element: <SettlementsPage /> });
    ctx.registerNavItem({ to: '/settlements', label: 'Liquidaciones', icon: ArrowLeftRight, order: 23 });
    ctx.registerDashboardWidget({ id: 'settlements.balance', render: BalanceWidget, order: 20 });
  },
};
