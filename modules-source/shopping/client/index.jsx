import { ShoppingCart } from 'lucide-react';
import { ShoppingPage } from './pages/Shopping';
import { ShoppingWidget } from './widgets/ShoppingWidget.jsx';

export default {
  id: 'shopping',
  name: 'Lista de compra',
  register(ctx) {
    ctx.registerRoute({ path: '/shopping', element: <ShoppingPage /> });
    ctx.registerNavItem({ to: '/shopping', label: 'Compras', icon: ShoppingCart, order: 40 });
    ctx.registerDashboardWidget({ id: 'shopping.lists', render: ShoppingWidget, size: 'lg', order: 50 });
  },
};
