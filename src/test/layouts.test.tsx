import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import RestaurantLayout from "@/layouts/RestaurantLayout";
import AdminLayout from "@/layouts/AdminLayout";

const mockUseIsMobile = vi.fn();

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => mockUseIsMobile(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    role: "admin",
    user: { email: "admin@tueta.com" },
    signOut: vi.fn(),
  }),
}));

vi.mock("@/components/DeliveryNotificationsBell", () => ({
  DeliveryNotificationsBell: () => <div data-testid="notifications-bell" />,
}));

describe("RestaurantLayout & AdminLayout", () => {
  it("renderiza RestaurantLayout sin errores en modo desktop (primer render en móvil) y móvil", () => {
    for (const isMobile of [false, true]) {
      mockUseIsMobile.mockReturnValue(isMobile);

      const { unmount } = render(
        <MemoryRouter initialEntries={["/restaurant/counter"]}>
          <Routes>
            <Route path="/restaurant" element={<RestaurantLayout />}>
              <Route path="counter" element={<div>Contenido Mostrador</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText("Las Delicias de Tueta")).toBeInTheDocument();
      expect(screen.getByText("Contenido Mostrador")).toBeInTheDocument();
      unmount();
    }
  });

  it("renderiza AdminLayout sin errores en modo desktop y móvil", () => {
    for (const isMobile of [false, true]) {
      mockUseIsMobile.mockReturnValue(isMobile);

      const { unmount } = render(
        <MemoryRouter initialEntries={["/admin/insumos"]}>
          <Routes>
            <Route path="/admin" element={<AdminLayout />}>
              <Route path="insumos" element={<div>Contenido Inventario</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText("Contenido Inventario")).toBeInTheDocument();
      if (!isMobile) {
        expect(screen.getByText("Las Delicias de Tueta")).toBeInTheDocument();
      } else {
        expect(screen.getByText("Inventario")).toBeInTheDocument();
      }
      unmount();
    }
  });
});
