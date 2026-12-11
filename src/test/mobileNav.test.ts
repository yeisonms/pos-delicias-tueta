import { describe, expect, it } from "vitest";
import {
  MOBILE_NAV_ITEMS,
  getVisibleMobileNavItems,
  isMobileNavItemActive,
} from "@/lib/mobileNav";

describe("mobileNav", () => {
  it("incluye Inventario y Ventas desde el inicio para admin, subadmin y cajero", () => {
    for (const role of ["admin", "subadmin", "cajero"] as const) {
      const items = getVisibleMobileNavItems(role);
      const titles = items.map((item) => item.title);

      expect(titles).toEqual([
        "Mostrador",
        "Mesas",
        "Domicilios",
        "Inventario",
        "Ventas",
        "Guía de Uso",
      ]);
      expect(items[3]?.url).toBe("/admin/insumos");
    }
  });

  it("oculta Inventario y Ventas para roles sin permisos operativos administrativos", () => {
    for (const role of ["mesero", "domiciliario", "cocina", null] as const) {
      const titles = getVisibleMobileNavItems(role).map((item) => item.title);

      expect(titles).toEqual([
        "Mostrador",
        "Mesas",
        "Domicilios",
        "Guía de Uso",
      ]);
      expect(titles).not.toContain("Inventario");
      expect(titles).not.toContain("Ventas");
    }
  });

  it("marca Inventario como activo tanto en insumos como en recetas", () => {
    const inventario = MOBILE_NAV_ITEMS.find((item) => item.url === "/admin/insumos");
    expect(inventario).toBeDefined();

    expect(isMobileNavItemActive(inventario!, "/admin/insumos")).toBe(true);
    expect(isMobileNavItemActive(inventario!, "/admin/recetas")).toBe(true);
    expect(isMobileNavItemActive(inventario!, "/admin/sales")).toBe(false);
  });
});
