import * as XLSX from "xlsx";
import { format } from "date-fns";
import { classifyPaymentMethod } from "@/lib/deliveryUtils";
import type { Order } from "@/types/database";

const TYPE_LABELS: Record<string, string> = {
  mesa: "Mesas",
  domicilio: "Domicilio",
  recoger: "Mostrador",
};

function getStatusLabel(status: string): string {
  if (["cerrado", "entregado"].includes(status)) return "Cerrada";
  if (status === "cancelado" || status === "rechazado") return "Cancelada";
  return "En curso";
}

export interface OrderPaymentSlice {
  order_id?: string | null;
  method: string | null;
  amount: number;
}

export interface SalesPaymentBreakdown {
  efectivo: number;
  transferencia: number;
  credito: number;
}

/**
 * Calcula los totales reales de Efectivo, Transferencias y Crédito sobre órdenes
 * cerradas/entregadas usando las filas reales de `payments` (soporta pagos mixtos).
 * Si una orden heredada no tiene filas en `payments`, usa `o.payment_method` como respaldo.
 */
export function computeSalesPaymentBreakdown(
  orders: Order[],
  paymentsByOrderId?: Record<string, OrderPaymentSlice[]>
): SalesPaymentBreakdown {
  let efectivo = 0;
  let transferencia = 0;
  let credito = 0;

  for (const o of orders) {
    if (!["cerrado", "entregado"].includes(o.status)) continue;

    const orderPayments = paymentsByOrderId?.[o.id];
    if (orderPayments && orderPayments.length > 0) {
      for (const p of orderPayments) {
        const amt = Number(p.amount || 0);
        const cat = classifyPaymentMethod(p.method);
        if (cat === "efectivo") efectivo += amt;
        else if (cat === "credito") credito += amt;
        else transferencia += amt;
      }
    } else {
      const amt = Number(o.total_amount || 0);
      const cat = classifyPaymentMethod(o.payment_method);
      if (cat === "efectivo") efectivo += amt;
      else if (cat === "credito") credito += amt;
      else transferencia += amt;
    }
  }

  return { efectivo, transferencia, credito };
}

export interface SalesExportOptions {
  orders: Order[];
  profileMap: Record<string, string>;
  tableMap: Record<string, string>;
  periodLabel: string;
  paymentsByOrderId?: Record<string, OrderPaymentSlice[]>;
}

export function buildSalesExportData({
  orders,
  profileMap,
  tableMap,
  periodLabel,
  paymentsByOrderId,
}: SalesExportOptions) {
  let totalMoney = 0;
  let totalTips = 0;
  let totalDeliveryFees = 0;
  let totalPeople = 0;

  const byType: Record<string, { count: number; total: number }> = {
    mesa: { count: 0, total: 0 },
    recoger: { count: 0, total: 0 },
    domicilio: { count: 0, total: 0 },
  };

  for (const o of orders) {
    const amount = Number(o.total_amount || 0);
    totalMoney += amount;
    totalTips += Number(o.tip_amount || 0);
    totalDeliveryFees += Number(o.delivery_fee || 0);
    totalPeople += Number(o.diner_count || 0);

    if (byType[o.type]) {
      byType[o.type].count += 1;
      byType[o.type].total += amount;
    }
  }

  const { efectivo, transferencia, credito } = computeSalesPaymentBreakdown(
    orders,
    paymentsByOrderId
  );

  const avgSale = orders.length > 0 ? totalMoney / orders.length : 0;

  const summaryRows: (string | number)[][] = [
    ["REPORTE DE VENTAS — LAS DELICIAS DE TUETA", ""],
    ["Período", periodLabel],
    ["Fecha exportación", format(new Date(), "dd/MM/yyyy HH:mm")],
    ["", ""],
    ["INDICADOR", "VALOR"],
    ["Cantidad de órdenes", orders.length],
    ["Personas atendidas", totalPeople],
    ["Ticket promedio (COP)", Math.round(avgSale)],
    ["Total Ventas (COP)", Math.round(totalMoney)],
    ["Total Propinas (COP)", Math.round(totalTips)],
    ["Total Domicilios (COP)", Math.round(totalDeliveryFees)],
    ["", ""],
    ["DESGLOSE POR MEDIO DE PAGO (CERRADAS)", "VALOR (COP)"],
    ["Efectivo", Math.round(efectivo)],
    ["Transferencias / Digital", Math.round(transferencia)],
    ["Crédito", Math.round(credito)],
    ["", ""],
    ["DESGLOSE POR CANAL", "ÓRDENES / TOTAL (COP)"],
    ["Mesas", `${byType.mesa.count} · $${Math.round(byType.mesa.total).toLocaleString("es-CO")}`],
    ["Mostrador", `${byType.recoger.count} · $${Math.round(byType.recoger.total).toLocaleString("es-CO")}`],
    ["Domicilio", `${byType.domicilio.count} · $${Math.round(byType.domicilio.total).toLocaleString("es-CO")}`],
  ];

  const detailRows: (string | number)[][] = [
    [
      "# Orden",
      "Fecha Inicio",
      "Fecha Cierre",
      "Estado",
      "Canal",
      "Mesa",
      "Cliente",
      "Atendido por",
      "Medio de Pago",
      "Personas",
      "Propina (COP)",
      "Domicilio (COP)",
      "Total (COP)",
    ],
    ...orders.map((o) => {
      const staffId = o.delivery_person_id || o.waiter_id;
      const staffName = staffId ? profileMap[staffId] || "" : "";
      const tableName = o.table_id ? tableMap[o.table_id] || "" : "";
      const createdFmt = o.created_at
        ? format(new Date(o.created_at), "dd/MM/yyyy HH:mm")
        : "";
      const closedFmt =
        o.status === "cerrado" && o.closed_at
          ? format(new Date(o.closed_at), "dd/MM/yyyy HH:mm")
          : "";

      return [
        o.order_number,
        createdFmt,
        closedFmt,
        getStatusLabel(o.status),
        TYPE_LABELS[o.type] || o.type,
        tableName,
        o.client_name || "",
        staffName,
        o.payment_method || "",
        Number(o.diner_count || 1),
        Math.round(Number(o.tip_amount || 0)),
        Math.round(Number(o.delivery_fee || 0)),
        Math.round(Number(o.total_amount || 0)),
      ];
    }),
  ];

  return { summaryRows, detailRows, totals: { totalMoney, efectivo, transferencia, credito } };
}

export function exportSalesToExcel(options: SalesExportOptions): void {
  const { summaryRows, detailRows } = buildSalesExportData(options);
  const wb = XLSX.utils.book_new();

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 42 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen_Ventas");

  const wsDetail = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetail["!cols"] = [
    { wch: 10 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
    { wch: 13 },
    { wch: 12 },
    { wch: 22 },
    { wch: 20 },
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 15 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, "Listado_Ventas");

  const safeLabel = options.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, "_");
  XLSX.writeFile(wb, `ventas_tueta_${safeLabel}.xlsx`);
}
