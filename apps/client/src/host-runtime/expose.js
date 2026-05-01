// Inicializa `window.__convive_host` con todos los símbolos que los módulos
// pueden consumir vía `@convive/host` (ver public/host/runtime.js).
//
// Importante: este archivo se importa desde `main.jsx` ANTES de renderizar
// React, para garantizar que cuando un módulo cargue dinámicamente y resuelva
// `@convive/host` el global ya esté poblado.
//
// Las dependencias de React se importan UNA sola vez aquí, así que tanto el
// host como los módulos comparten la misma instancia (clave para que hooks
// y contextos funcionen entre tree boundaries).

import * as React from 'react';
import * as ReactJSXRuntime from 'react/jsx-runtime';
import * as ReactRouter from 'react-router-dom';
import * as ReactQuery from '@tanstack/react-query';
import * as Recharts from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from '@/components/ui/dropdown';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { eur, fmtDate, monthOf, todayISO } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const host = {
  // React + jsx-runtime
  React,
  ReactJSXRuntime,

  // React Router
  ReactRouter,

  // React Query
  ReactQuery,

  // Recharts
  Recharts,

  // UI components (planos para que el bridge los exporte por nombre)
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,

  // Helpers
  api,
  cn,
  eur,
  fmtDate,
  monthOf,
  todayISO,

  // Contextos del host (modules consumen useAuth/useTheme)
  useAuth,
  useTheme,
};

if (typeof globalThis !== 'undefined') {
  globalThis.__convive_host = host;
}
