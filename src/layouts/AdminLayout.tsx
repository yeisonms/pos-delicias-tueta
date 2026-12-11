import { useState, useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import {
  UtensilsCrossed,
  ShoppingCart,
  DollarSign,
  Store,
  Settings,
  LogOut,
  Menu,
  TrendingDown,
  Package,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { DeliveryNotificationsBell } from "@/components/DeliveryNotificationsBell";
import { ROUTE_ROLE_GROUPS, hasAllowedRole } from "@/lib/roleAccess";

interface NavSection {
  title: string;
  url: string;
  icon: typeof UtensilsCrossed;
  match: string[];
  allowedRoles?: readonly string[];
}

interface SubTabItem {
  title: string;
  url: string;
  allowedRoles?: readonly string[];
}

const allMainSections: NavSection[] = [
  { title: "Productos", url: "/admin/products", icon: UtensilsCrossed, match: ["/admin/products", "/admin/categories", "/admin/modifiers"], allowedRoles: ROUTE_ROLE_GROUPS.CATALOG_AND_FINANCE },
  { title: "Inventario", url: "/admin/insumos", icon: Package, match: ["/admin/insumos", "/admin/recetas"], allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Ventas", url: "/admin/sales", icon: DollarSign, match: ["/admin/sales"], allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Gastos", url: "/admin/gastos", icon: TrendingDown, match: ["/admin/gastos"], allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Órdenes", url: "/restaurant/counter", icon: ShoppingCart, match: ["/restaurant"] },
  { title: "Tienda Online", url: "/admin/online-store", icon: Store, match: ["/admin/online-store"], allowedRoles: ROUTE_ROLE_GROUPS.CATALOG_AND_FINANCE },
  { title: "Configuración", url: "/admin/tables", icon: Settings, match: ["/admin/tables", "/admin/settings", "/admin/team", "/admin/printers", "/admin/payment-methods", "/admin/permissions"], allowedRoles: ROUTE_ROLE_GROUPS.ADMIN_ONLY },
];

const subTabs: Record<string, SubTabItem[]> = {
  "/admin/products": [
    { title: "Productos", url: "/admin/products" },
    { title: "Cat. de Productos", url: "/admin/categories" },
    { title: "Modificadores", url: "/admin/modifiers" },
  ],
  "/admin/categories": [
    { title: "Productos", url: "/admin/products" },
    { title: "Cat. de Productos", url: "/admin/categories" },
    { title: "Modificadores", url: "/admin/modifiers" },
  ],
  "/admin/modifiers": [
    { title: "Productos", url: "/admin/products" },
    { title: "Cat. de Productos", url: "/admin/categories" },
    { title: "Modificadores", url: "/admin/modifiers" },
  ],
  "/admin/insumos": [
    { title: "Insumos y Kardex", url: "/admin/insumos" },
    { title: "Recetas", url: "/admin/recetas", allowedRoles: ROUTE_ROLE_GROUPS.CATALOG_AND_FINANCE },
  ],
  "/admin/recetas": [
    { title: "Insumos y Kardex", url: "/admin/insumos" },
    { title: "Recetas", url: "/admin/recetas", allowedRoles: ROUTE_ROLE_GROUPS.CATALOG_AND_FINANCE },
  ],
  "/admin/orders": [
    { title: "Pedidos", url: "/admin/orders" },
  ],
  "/admin/sales": [
    { title: "Ventas", url: "/admin/sales" },
  ],
  "/admin/gastos": [
    { title: "Gastos", url: "/admin/gastos" },
  ],
  "/admin/online-store": [
    { title: "Configuración", url: "/admin/online-store" },
  ],
  "/admin/settings": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/tables": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/team": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/printers": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/payment-methods": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/permissions": [
    { title: "General", url: "/admin/settings" },
    { title: "Salas y Mesas", url: "/admin/tables" },
    { title: "M. Pago", url: "/admin/payment-methods" },
    { title: "Equipo", url: "/admin/team" },
    { title: "Permisos", url: "/admin/permissions" },
    { title: "Impresoras", url: "/admin/printers" },
  ],
  "/admin/guia": [
    { title: "Guía de Utilización", url: "/admin/guia" },
  ],
};

const mobileNavItems = [
  { title: "Mostrador", url: "/restaurant/counter", icon: ShoppingCart, emoji: "🛍️" },
  { title: "Mesas", url: "/restaurant/tables", icon: UtensilsCrossed, emoji: "🍽️" },
  { title: "Domicilios", url: "/restaurant/delivery", icon: UtensilsCrossed, emoji: "🛵" },
  { title: "Inventario", url: "/admin/insumos", icon: Package, emoji: "📦", allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Ventas", url: "/admin/sales", icon: DollarSign, emoji: "💰", allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Guía de Uso", url: "/admin/guia", icon: BookOpen, emoji: "📖" },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, role } = useAuth();
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentPath = location.pathname;

  const visibleSections = useMemo(() =>
    allMainSections.filter(s => !s.allowedRoles || (role && s.allowedRoles.includes(role))),
    [role]
  );

  const visibleMobileItems = useMemo(() =>
    mobileNavItems.filter(item => !item.allowedRoles || (role && item.allowedRoles.includes(role))),
    [role]
  );

  const handleLogout = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };
  const currentTabs = (subTabs[currentPath] || []).filter((tab) =>
    hasAllowedRole(role, tab.allowedRoles)
  );

  const currentSection = allMainSections.find(s => s.match.some(m => currentPath.startsWith(m)));
  const pageTitle = currentPath.startsWith("/admin/guia")
    ? "Guía de Utilización"
    : currentSection?.title ?? "Admin";

  // Mobile layout: clean header + drawer only
  if (isMobile) {
    return (
      <div className="min-h-screen flex flex-col w-full bg-background">
        <header className="bg-navbar text-navbar-foreground h-14 flex items-center px-4 justify-between shrink-0 z-50">
          <div className="flex items-center gap-3">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-navbar-foreground hover:bg-white/10">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 flex flex-col">
                <div className="px-5 py-5 border-b border-border bg-pastel-pink/35">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/logo-tueta.png"
                      alt="Las Delicias de Tueta"
                      className="w-9 h-9 rounded-full object-contain bg-white shadow-sm border border-pastel-pink/80 shrink-0"
                    />
                    <div>
                      <p className="font-headline text-base font-bold text-primary leading-tight">Las Delicias de Tueta</p>
                      <p className="text-xs text-muted-foreground">Panel de gestión</p>
                    </div>
                  </div>
                </div>
                <nav className="flex-1 py-2 overflow-y-auto">
                  {visibleMobileItems.map((item) => {
                    const isActive = location.pathname.startsWith(item.url);
                    return (
                      <button
                        key={item.url}
                        onClick={() => { navigate(item.url); setDrawerOpen(false); }}
                        className={`w-full flex items-center gap-3 px-5 py-3.5 text-left text-base transition-colors ${isActive
                          ? "bg-primary text-primary-foreground font-semibold rounded-lg mx-2 w-auto"
                          : "text-foreground hover:bg-muted"
                          }`}
                      >
                        <span className="text-lg">{item.emoji}</span>
                        {item.title}
                      </button>
                    );
                  })}
                </nav>
                <div className="border-t border-border px-5 py-4">
                  <div className="text-sm font-medium">{user?.email ?? ""}</div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 text-sm text-muted-foreground mt-2 hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    Salir
                  </button>
                </div>
              </SheetContent>
            </Sheet>
            <h1 className="text-lg font-bold">{pageTitle}</h1>
          </div>
          <DeliveryNotificationsBell variant="dark" />
        </header>
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    );
  }

  // Desktop layout
  return (
    <div className="min-h-screen flex flex-col w-full bg-background">
      {/* Top Icon Bar */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/70 shadow-premium-soft sticky top-0 z-40">
        <div className="flex items-center h-16 px-6 gap-4 justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-tueta.png"
                alt="Las Delicias de Tueta"
                className="w-10 h-10 rounded-full object-contain bg-white shadow-sm border border-pastel-pink/80 shrink-0"
              />
              <span className="font-headline text-xl font-bold text-primary tracking-tight">
                Las Delicias de Tueta
              </span>
            </div>
            <nav className="flex items-center gap-1">
              {visibleSections.map((section) => {
                const isActive = section.match.some((m) => currentPath.startsWith(m));
                return (
                  <NavLink
                    key={section.url}
                    to={section.url}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all font-medium text-sm ${isActive
                      ? "text-primary bg-pastel-pink/75 font-semibold shadow-sm"
                      : "text-muted-foreground hover:text-primary hover:bg-secondary/80"
                      }`}
                    activeClassName=""
                  >
                    <section.icon className={`h-4 w-4 ${isActive ? 'text-primary' : ''}`} />
                    <span>{section.title}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <NavLink
              to="/admin/guia"
              title="Guía de Utilización del Sistema"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full transition-all text-sm font-medium ${
                currentPath.startsWith("/admin/guia")
                  ? "text-primary bg-pastel-pink/75 font-semibold shadow-sm"
                  : "text-muted-foreground hover:text-primary hover:bg-secondary/80"
              }`}
              activeClassName=""
            >
              <BookOpen className="h-4 w-4" />
              <span className="hidden xl:inline">Guía</span>
            </NavLink>
            <DeliveryNotificationsBell variant="light" />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl h-10 px-4"
            >
              <LogOut className="h-4 w-4 mr-2" />
              <span className="text-sm font-medium">Cerrar Sesión</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Sub-tabs Bar */}
      {currentTabs.length > 0 && (
        <div className="bg-background/80 backdrop-blur-md border-b border-border/50 sticky top-16 z-30">
          <div className="flex items-center h-12 px-6 gap-2">
            {currentTabs.map((tab) => {
              const isActive = currentPath === tab.url;
              return (
                <NavLink
                  key={tab.url}
                  to={tab.url}
                  className={`px-4 h-full flex items-center text-sm font-medium transition-all relative ${isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                  activeClassName=""
                >
                  {tab.title}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-t-full" />
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}