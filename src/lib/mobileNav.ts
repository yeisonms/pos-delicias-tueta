import {
  type AppRole,
  ROUTE_ROLE_GROUPS,
  hasAllowedRole,
} from "@/lib/roleAccess";

export interface MobileNavItem {
  title: string;
  url: string;
  emoji: string;
  allowedRoles?: readonly AppRole[];
  matchPaths?: readonly string[];
}

export const MOBILE_NAV_ITEMS: readonly MobileNavItem[] = [
  { title: "Mostrador", url: "/restaurant/counter", emoji: "🛍️" },
  { title: "Mesas", url: "/restaurant/tables", emoji: "🍽️" },
  { title: "Domicilios", url: "/restaurant/delivery", emoji: "🛵" },
  {
    title: "Inventario",
    url: "/admin/insumos",
    emoji: "📦",
    allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN,
    matchPaths: ["/admin/insumos", "/admin/recetas"],
  },
  {
    title: "Ventas",
    url: "/admin/sales",
    emoji: "💰",
    allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN,
  },
  { title: "Guía de Uso", url: "/admin/guia", emoji: "📖" },
];

export function getVisibleMobileNavItems(
  role: string | null | undefined
): MobileNavItem[] {
  return MOBILE_NAV_ITEMS.filter((item) =>
    hasAllowedRole(role, item.allowedRoles)
  );
}

export function isMobileNavItemActive(
  item: MobileNavItem,
  pathname: string
): boolean {
  const paths = item.matchPaths ?? [item.url];
  return paths.some((path) => pathname.startsWith(path));
}
