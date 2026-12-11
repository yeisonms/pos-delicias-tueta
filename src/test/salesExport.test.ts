import { describe, it, expect } from "vitest";
import {
  buildSalesExportData,
  computeSalesPaymentBreakdown,
  type OrderPaymentSlice,
} from "@/lib/salesExport";
import type { Order } from "@/types/database";

describe("salesExport Excel builder", () => {
  it("builds accurate summary totals, payment breakdown, and detail rows", () => {
    const orders: Order[] = [
      {
        id: "o1",
        order_number: 1,
        table_id: "t1",
        waiter_id: "u1",
        customer_id: null,
        client_name: "Ana",
        general_notes: null,
        status: "cerrado",
        type: "mesa",
        total_amount: 18000,
        tip_amount: 2000,
        diner_count: 2,
        created_at: "2026-12-06T15:00:00Z",
        closed_at: "2026-12-06T15:30:00Z",
        invoice_status: "no_facturado",
        payment_method: "Efectivo",
        delivery_address: null,
        delivery_phone: null,
        delivery_fee: 0,
        rejection_reason: null,
        estimated_time: null,
      },
      {
        id: "o2",
        order_number: 2,
        table_id: null,
        waiter_id: "u2",
        customer_id: null,
        client_name: "Carlos",
        general_notes: null,
        status: "cerrado",
        type: "domicilio",
        total_amount: 25000,
        tip_amount: 0,
        diner_count: 1,
        created_at: "2026-12-06T16:00:00Z",
        closed_at: "2026-12-06T16:25:00Z",
        invoice_status: "no_facturado",
        payment_method: "Nequi",
        delivery_address: "Calle 10",
        delivery_phone: "3001234567",
        delivery_fee: 4000,
        rejection_reason: null,
        estimated_time: 30,
      },
    ];

    const data = buildSalesExportData({
      orders,
      profileMap: { u1: "Laura", u2: "Mateo" },
      tableMap: { t1: "Mesa 1" },
      periodLabel: "2026-12-06",
    });

    expect(data.totals.totalMoney).toBe(43000);
    expect(data.totals.efectivo).toBe(18000);
    expect(data.totals.transferencia).toBe(25000);
    expect(data.totals.credito).toBe(0);
    // Header + 2 detail rows
    expect(data.detailRows).toHaveLength(3);
    expect(data.detailRows[1][0]).toBe(1);
    expect(data.detailRows[1][5]).toBe("Mesa 1");
    expect(data.detailRows[1][7]).toBe("Laura");
    expect(data.detailRows[2][4]).toBe("Domicilio");
    expect(data.detailRows[2][12]).toBe(25000);
  });

  it("desglosa correctamente ventas con Pago Mixto usando las filas reales de payments (24k + 24k + 48k mixto = 48k Efectivo / 48k Transferencia)", () => {
    const baseOrder = {
      table_id: null,
      waiter_id: "u1",
      customer_id: null,
      client_name: "Cliente",
      general_notes: null,
      status: "cerrado" as const,
      type: "recoger" as const,
      tip_amount: 0,
      diner_count: 1,
      created_at: "2026-12-11T00:15:00Z",
      closed_at: "2026-12-11T00:16:00Z",
      invoice_status: "no_facturado",
      delivery_address: null,
      delivery_phone: null,
      delivery_fee: 0,
      rejection_reason: null,
      estimated_time: null,
    };

    const orders: Order[] = [
      { ...baseOrder, id: "v1", order_number: 41, total_amount: 24000, payment_method: "Efectivo" },
      { ...baseOrder, id: "v2", order_number: 42, total_amount: 24000, payment_method: "Transferencia" },
      {
        ...baseOrder,
        id: "v3",
        order_number: 43,
        total_amount: 48000,
        payment_method: "Mixto (Efectivo + Transferencia)",
      },
    ];

    const paymentsByOrderId: Record<string, OrderPaymentSlice[]> = {
      v1: [{ order_id: "v1", method: "Efectivo", amount: 24000 }],
      v2: [{ order_id: "v2", method: "Transferencia", amount: 24000 }],
      v3: [
        { order_id: "v3", method: "Efectivo", amount: 24000 },
        { order_id: "v3", method: "Transferencia", amount: 24000 },
      ],
    };

    const kpisBreakdown = computeSalesPaymentBreakdown(orders, paymentsByOrderId);
    expect(kpisBreakdown.efectivo).toBe(48000);
    expect(kpisBreakdown.transferencia).toBe(48000);
    expect(kpisBreakdown.credito).toBe(0);

    const exported = buildSalesExportData({
      orders,
      profileMap: { u1: "Laura" },
      tableMap: {},
      periodLabel: "2026-12-11",
      paymentsByOrderId,
    });
    expect(exported.totals.totalMoney).toBe(96000);
    expect(exported.totals.efectivo).toBe(48000);
    expect(exported.totals.transferencia).toBe(48000);
    expect(exported.totals.credito).toBe(0);
  });
});
