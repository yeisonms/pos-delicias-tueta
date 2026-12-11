import { Package, Grid3X3, ShoppingCart, LayoutGrid, Settings } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const menuItems = [
  { title: "Productos", url: "/admin/products", icon: Package },
  { title: "Categorías", url: "/admin/categories", icon: Grid3X3 },
  { title: "Pedidos", url: "/admin/orders", icon: ShoppingCart },
  { title: "Mesas", url: "/admin/tables", icon: LayoutGrid },
  { title: "Configuración", url: "/admin/settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        {!collapsed && (
          <div className="px-4 py-5 border-b border-border bg-pastel-pink/30">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-tueta.png"
                alt="Las Delicias de Tueta"
                className="w-9 h-9 rounded-full object-contain bg-white shadow-sm border border-pastel-pink/80 shrink-0"
              />
              <div>
                <h2 className="font-headline text-base font-bold tracking-tight text-primary leading-tight">
                  Las Delicias de Tueta
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">Panel Administrativo</p>
              </div>
            </div>
          </div>
        )}

        <SidebarGroup>
          <SidebarGroupLabel>Menú</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                      activeClassName="bg-primary/10 text-primary font-medium"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
