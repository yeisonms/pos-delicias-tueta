import { useState, useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import { LogOut, ArrowLeft, Menu, RefreshCw, UtensilsCrossed, Monitor, Truck, DollarSign, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { DateTimeHeader } from "@/components/ui/DateTimeHeader";
import { DeliveryNotificationsBell } from "@/components/DeliveryNotificationsBell";
import {
  ROUTE_ROLE_GROUPS,
  hasAllowedRole,
  getAdminIndexRouteForRole,
} from "@/lib/roleAccess";

interface MobileNavItem {
  title: string;
  url: string;
  icon: typeof Monitor;
  emoji: string;
  allowedRoles?: readonly string[];
}

const desktopTabs = [
  { title: "Mostrador", url: "/restaurant/counter", icon: Monitor },
  { title: "Mesas", url: "/restaurant/tables", icon: UtensilsCrossed },
  { title: "Domicilio", url: "/restaurant/delivery", icon: Truck },
];

const mobileNavItems: MobileNavItem[] = [
  { title: "Mesas", url: "/restaurant/tables", icon: UtensilsCrossed, emoji: "🍽️" },
  { title: "Mostrador", url: "/restaurant/counter", icon: Monitor, emoji: "🛍️" },
  { title: "Domicilios", url: "/restaurant/delivery", icon: Truck, emoji: "🛵" },
  { title: "Ventas", url: "/admin/sales", icon: DollarSign, emoji: "💰", allowedRoles: ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN },
  { title: "Guía de Uso", url: "/admin/guia", icon: BookOpen, emoji: "📖" },
];

export default function RestaurantLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user, role } = useAuth();
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentTab = desktopTabs.find((t) => location.pathname.startsWith(t.url));
  const pageTitle = currentTab?.title ?? "Órdenes";

  const visibleMobileItems = useMemo(() =>
    mobileNavItems.filter(item => !item.allowedRoles || (role && item.allowedRoles.includes(role))),
    [role]
  );

  if (isMobile) {
    return (
      <div className="min-h-screen flex flex-col w-full bg-background">
        {/* Mobile Navbar */}
        <header className="bg-navbar text-navbar-foreground h-14 flex items-center px-4 justify-between shrink-0 z-50 shadow-sm">
          <div className="flex items-center gap-3">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-navbar-foreground hover:bg-white/10">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 flex flex-col">
                <div className="px-5 py-5 border-b border-border bg-pastel-pink/35 flex items-center gap-2.5">
                  <img
                    src="/logo-tueta.png"
                    alt="Las Delicias de Tueta"
                    className="w-9 h-9 rounded-full object-contain bg-white shadow-sm border border-pastel-pink/80 shrink-0"
                  />
                  <div>
                    <p className="font-headline text-sm font-bold text-primary">Las Delicias de Tueta</p>
                    <p className="text-xs text-muted-foreground">Punto de Venta</p>
                  </div>
                </div>
                <nav className="flex-1 py-2">
                  {visibleMobileItems.map((item) => {
                    const isActive = location.pathname.startsWith(item.url);
                    const Icon = item.icon;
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
                    onClick={async () => { await signOut(); navigate("/auth", { replace: true }); }}
                    className="flex items-center gap-2 text-sm text-muted-foreground mt-2 hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    Salir
                  </button>
                </div>
              </SheetContent>
            </Sheet>
            <h1 className="font-headline text-lg font-bold tracking-tight">Las Delicias de Tueta</h1>
          </div>
          <div className="flex items-center gap-1">
            <DeliveryNotificationsBell variant="dark" />
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={() => window.location.reload()}>
              <RefreshCw className="h-5 w-5" />
            </Button>
          </div>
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
      {/* Dynamic Date & Time Widget (image_0.png) */}
      <DateTimeHeader />

      {/* POS Sub-Navigation Bar (Deep Berry Plum) */}
      <header className="bg-navbar text-navbar-foreground shadow-sm">
        <div className="flex items-center h-12 px-4 justify-between">
          <div className="flex items-center gap-4">
            {hasAllowedRole(role, ROUTE_ROLE_GROUPS.OPERATIONS_ADMIN) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(getAdminIndexRouteForRole(role))}
                className="text-navbar-foreground/85 hover:bg-white/10 hover:text-navbar-foreground rounded-full"
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                <span className="text-xs">Admin</span>
              </Button>
            )}
            <div className="flex items-center gap-2">
              <img
                src="/logo-tueta.png"
                alt="Las Delicias de Tueta"
                className="w-8 h-8 rounded-full object-contain bg-white shadow-sm ring-1 ring-white/40 shrink-0"
              />
              <span className="font-headline text-lg font-bold tracking-tight">Las Delicias de Tueta</span>
            </div>
            <nav className="flex items-center gap-1 ml-4">
              {desktopTabs.map((tab) => {
                const isActive = location.pathname.startsWith(tab.url);
                return (
                  <NavLink
                    key={tab.url}
                    to={tab.url}
                    className={`px-5 py-1.5 rounded-full text-sm font-medium transition-colors ${isActive
                      ? "text-primary-foreground bg-primary shadow-sm"
                      : "text-navbar-foreground/75 hover:text-navbar-foreground hover:bg-white/10"
                      }`}
                    activeClassName=""
                  >
                    {tab.title}
                  </NavLink>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/admin/guia")}
              title="Guía de Utilización del Sistema"
              className="text-navbar-foreground/85 hover:text-pastel-pink hover:bg-white/10 rounded-full"
            >
              <BookOpen className="h-4 w-4 mr-1" />
              <span className="text-xs">Guía</span>
            </Button>
            <DeliveryNotificationsBell variant="dark" />
            <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/auth", { replace: true }); }} className="text-navbar-foreground/85 hover:text-pastel-pink hover:bg-white/10 rounded-full">
              <LogOut className="h-4 w-4 mr-1" />
              <span className="text-xs">Salir</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}