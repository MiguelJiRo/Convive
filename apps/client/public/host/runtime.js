// Bridge de @convive/host. Re-exporta lo que el host coloca en
// `window.__convive_host` durante su arranque (ver src/host-runtime/expose.js).
// Este archivo es servido tal cual; NO se procesa por Vite.

const h = globalThis.__convive_host;
if (!h) {
  throw new Error(
    '[convive] host runtime no inicializado. Asegúrate de que el host se ha cargado antes de importar @convive/host.',
  );
}

// React (namespace + hooks comunes)
export const React = h.React;
export const {
  Children,
  Fragment,
  StrictMode,
  Suspense,
  createContext,
  createElement,
  forwardRef,
  isValidElement,
  lazy,
  memo,
  useCallback,
  useContext,
  useDebugValue,
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} = h.React;

// React Router
export const {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} = h.ReactRouter;

// React Query
export const {
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} = h.ReactQuery;

// Recharts (para module-analytics)
export const {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} = h.Recharts;

// UI components
export const Badge = h.Badge;
export const Button = h.Button;
export const Card = h.Card;
export const CardContent = h.CardContent;
export const CardHeader = h.CardHeader;
export const CardTitle = h.CardTitle;
export const Dialog = h.Dialog;
export const DialogContent = h.DialogContent;
export const DialogFooter = h.DialogFooter;
export const DialogHeader = h.DialogHeader;
export const DialogTitle = h.DialogTitle;
export const DialogTrigger = h.DialogTrigger;
export const Dropdown = h.Dropdown;
export const DropdownContent = h.DropdownContent;
export const DropdownItem = h.DropdownItem;
export const DropdownLabel = h.DropdownLabel;
export const DropdownSeparator = h.DropdownSeparator;
export const DropdownTrigger = h.DropdownTrigger;
export const Input = h.Input;
export const Label = h.Label;
export const Select = h.Select;
export const SelectContent = h.SelectContent;
export const SelectGroup = h.SelectGroup;
export const SelectItem = h.SelectItem;
export const SelectTrigger = h.SelectTrigger;
export const SelectValue = h.SelectValue;
export const Tabs = h.Tabs;
export const TabsContent = h.TabsContent;
export const TabsList = h.TabsList;
export const TabsTrigger = h.TabsTrigger;

// Helpers del host
export const api = h.api;
export const cn = h.cn;
export const eur = h.eur;
export const fmtDate = h.fmtDate;
export const monthOf = h.monthOf;
export const todayISO = h.todayISO;

// Contextos del host
export const useAuth = h.useAuth;
export const useTheme = h.useTheme;
