import { format } from "date-fns";
import type { Order, OrderItem } from "@/types/database";
import type { CashRegisterBreakdown, CashRegisterRecord } from "@/lib/cashRegister";

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function money(value: number | null | undefined): string {
  const num = Math.round(Number(value || 0));
  const sign = num < 0 ? "-" : "";
  return `${sign}$${Math.abs(num).toLocaleString("es-CO")}`;
}

function openThermalPrintWindow(title: string, bodyHtml: string): boolean {
  const win = window.open("", "_blank", "width=380,height=640");
  if (!win) return false;

  win.document.open();
  win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      color: #111;
      margin: 0;
      padding: 12px;
      max-width: 300px;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .title { font-size: 15px; font-weight: 700; margin-bottom: 2px; }
    .sub { font-size: 11px; color: #444; }
    .sep { border-top: 1px dashed #333; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
    .row-sm { display: flex; justify-content: space-between; gap: 8px; margin: 2px 0; font-size: 11px; padding-left: 10px; color: #333; }
    .total { font-size: 14px; font-weight: 700; margin-top: 4px; }
    .section { font-weight: 700; text-transform: uppercase; font-size: 11px; margin: 6px 0 3px; }
    @media print {
      body { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 150);
    };
  </script>
</body>
</html>`);
  win.document.close();
  return true;
}

export function printSaleSummary(params: {
  order: Order;
  items: OrderItem[];
  tableName?: string;
  staffName?: string;
  paymentSplits?: { method: string; amount: number }[];
}): boolean {
  const { order, items, tableName, staffName, paymentSplits } = params;
  const typeLabel =
    order.type === "mesa"
      ? "Mesas"
      : order.type === "domicilio"
      ? "Domicilio"
      : "Mostrador";

  const itemsHtml = items
    .map((item) => {
      const lineTotal = Number(item.quantity || 0) * Number(item.unit_price || 0);
      const modsHtml = Array.isArray(item.modifiers)
        ? item.modifiers
            .map(
              (m) =>
                `<div class="row-sm"><span>+ ${escapeHtml(m.option_name)}</span><span>${
                  Number(m.price_extra) > 0 ? money(m.price_extra) : ""
                }</span></div>`
            )
            .join("")
        : "";
      return `
        <div class="row">
          <span>${escapeHtml(item.quantity)}x ${escapeHtml(item.product_name)}</span>
          <span class="bold">${escapeHtml(money(lineTotal))}</span>
        </div>
        ${modsHtml}
      `;
    })
    .join("");

  const html = `
    <div class="center">
      <div class="title">LAS DELICIAS DE TUETA</div>
      <div class="sub">Comprobante de Venta #${escapeHtml(order.order_number)}</div>
    </div>
    <div class="sep"></div>
    <div class="row"><span>Fecha:</span><span>${escapeHtml(
      format(new Date(order.closed_at || order.created_at), "dd/MM/yyyy HH:mm")
    )}</span></div>
    <div class="row"><span>Canal:</span><span>${escapeHtml(typeLabel)}</span></div>
    ${tableName ? `<div class="row"><span>Mesa:</span><span>${escapeHtml(tableName)}</span></div>` : ""}
    ${order.client_name ? `<div class="row"><span>Cliente:</span><span>${escapeHtml(order.client_name)}</span></div>` : ""}
    ${staffName ? `<div class="row"><span>Atendió:</span><span>${escapeHtml(staffName)}</span></div>` : ""}
    ${order.payment_method ? `<div class="row"><span>Pago:</span><span>${escapeHtml(order.payment_method)}</span></div>` : ""}
    ${
      paymentSplits && paymentSplits.length > 1
        ? paymentSplits
            .map(
              (sp) =>
                `<div class="row-sm"><span>- ${escapeHtml(sp.method)}</span><span>${escapeHtml(
                  money(sp.amount)
                )}</span></div>`
            )
            .join("")
        : ""
    }
    <div class="sep"></div>
    <div class="section">Detalle</div>
    ${itemsHtml || '<div class="sub">Sin ítems detallados</div>'}
    <div class="sep"></div>
    ${Number(order.delivery_fee) > 0 ? `<div class="row"><span>Domicilio:</span><span>${escapeHtml(money(order.delivery_fee))}</span></div>` : ""}
    ${Number(order.tip_amount) > 0 ? `<div class="row"><span>Propina:</span><span>${escapeHtml(money(order.tip_amount))}</span></div>` : ""}
    <div class="row total"><span>TOTAL:</span><span>${escapeHtml(money(order.total_amount))}</span></div>
    <div class="sep"></div>
    <div class="center sub">¡Gracias por su compra!</div>
  `;

  return openThermalPrintWindow(`Venta #${order.order_number}`, html);
}

export function printCashRegisterSummary(params: {
  register: CashRegisterRecord;
  breakdown: CashRegisterBreakdown;
  cashierName?: string;
}): boolean {
  const { register, breakdown, cashierName } = params;
  const transferDetails = breakdown.paymentsByMethod
    .filter((m) => m.category === "transferencia")
    .map(
      (m) =>
        `<div class="row-sm"><span>${escapeHtml(m.method)} (${escapeHtml(m.count)})</span><span>${escapeHtml(
          money(m.total)
        )}</span></div>`
    )
    .join("");

  const html = `
    <div class="center">
      <div class="title">LAS DELICIAS DE TUETA</div>
      <div class="sub">Resumen de Arqueo #${escapeHtml(register.id.slice(0, 8))}</div>
    </div>
    <div class="sep"></div>
    <div class="row"><span>Apertura:</span><span>${escapeHtml(
      format(new Date(register.opened_at), "dd/MM/yyyy HH:mm")
    )}</span></div>
    <div class="row"><span>Cierre:</span><span>${escapeHtml(
      register.closed_at ? format(new Date(register.closed_at), "dd/MM/yyyy HH:mm") : "Abierta"
    )}</span></div>
    ${cashierName ? `<div class="row"><span>Cajero:</span><span>${escapeHtml(cashierName)}</span></div>` : ""}
    <div class="row"><span>Estado:</span><span>${escapeHtml(
      register.status === "open" ? "Abierta" : "Cerrada"
    )}</span></div>
    <div class="sep"></div>
    <div class="section">Efectivo en Gaveta</div>
    <div class="row"><span>Base Inicial:</span><span>${escapeHtml(money(breakdown.startAmount))}</span></div>
    <div class="row"><span>(+) Ventas Efectivo:</span><span>${escapeHtml(money(breakdown.cashSales))}</span></div>
    <div class="row"><span>(-) Egresos Efectivo:</span><span>-${escapeHtml(money(breakdown.cashExpenses))}</span></div>
    <div class="row bold"><span>Esperado en Gaveta:</span><span>${escapeHtml(money(breakdown.expectedCashInDrawer))}</span></div>
    <div class="sep"></div>
    <div class="section">Otros Medios (Fuera de Gaveta)</div>
    <div class="row"><span>Transferencias:</span><span>${escapeHtml(money(breakdown.transferSales))}</span></div>
    ${transferDetails}
    <div class="row"><span>Crédito / Fiado:</span><span>${escapeHtml(money(breakdown.creditSales))}</span></div>
    <div class="row bold"><span>Total Vendido Turno:</span><span>${escapeHtml(money(breakdown.totalSales))}</span></div>
    <div class="sep"></div>
    <div class="section">Conteo Físico</div>
    <div class="row"><span>Efectivo Contado:</span><span>${escapeHtml(
      register.end_amount !== null ? money(register.end_amount) : "Pendiente"
    )}</span></div>
    <div class="row total"><span>Diferencia:</span><span>${escapeHtml(
      register.status === "closed" ? money(register.difference ?? 0) : "—"
    )}</span></div>
    <div class="sep"></div>
    <div class="center sub">Impreso: ${escapeHtml(format(new Date(), "dd/MM/yyyy HH:mm"))}</div>
  `;

  return openThermalPrintWindow(`Arqueo ${register.id.slice(0, 8)}`, html);
}
