import type { Role } from '@prisma/client';
import {
  BarChart3,
  Fuel,
  LayoutDashboard,
  Route,
  Settings,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';

const pages = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    name: 'Fleet',
    href: '/fleet',
    icon: Truck,
    roles: ['FLEET_MANAGER', 'DISPATCHER', 'FINANCIAL_ANALYST'],
  },
  {
    name: 'Drivers',
    href: '/drivers',
    icon: Users,
    roles: ['FLEET_MANAGER', 'DISPATCHER', 'SAFETY_OFFICER'],
  },
  {
    name: 'Trips',
    href: '/trips',
    icon: Route,
    roles: ['FLEET_MANAGER', 'DISPATCHER', 'SAFETY_OFFICER'],
  },
  { name: 'Maintenance', href: '/maintenance', icon: Wrench },
  { name: 'Fuel & Expenses', href: '/fuel', icon: Fuel, roles: ['FINANCIAL_ANALYST'] },
  {
    name: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
    roles: ['FLEET_MANAGER', 'FINANCIAL_ANALYST'],
  },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function navigationFor(role: Role) {
  return pages.filter((page) => role === 'ADMIN' || !page.roles || page.roles.includes(role));
}

export function roleLabel(role: Role) {
  return role
    .toLowerCase()
    .split('_')
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}
