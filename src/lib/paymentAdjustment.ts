import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import {
  computeCashDifference,
  computeCashRegisterBreakdown,
  type CashRegisterRecord,
  type RegisterExpenseInput,
  type RegisterPaymentInput,
} from "@/lib/cashRegister";
import { type PaymentSplit } from "@/lib/deliveryUtils";
import type { Order } from "@/types/database";

export interface ExistingOrderPayment {
  id?: string;
  cash_register_id?: string | null;
  amount: number;
  method: string;
}

export interface PaymentAdjustmentValidationResult {
  valid: boolean;
  error?: string;
  normalizedSplits: PaymentSplit[];
  newLabel: string;
}

/**
 * Formatea la etiqueta legible guardada en `orders.payment_method`
 * tanto para pago único ("Efectivo") como para pago mixto ("Mixto (Efectivo + Transferencia)").
 */
export function formatPaymentMethodDisplay(splits: PaymentSplit[]): string {
  const active = splits.filter((s) => Number(s.amount || 0) > 0 && s.method.trim());
  if (active.length === 0) return "";
  if (active.length === 1) return active[0].method.trim();

  const seen = new Set<string>();
  const uniqueNames: string[] = [];
  for (const s of active) {
    const clean = s.method.trim();
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueNames.push(clean);
    }
  }
  if (uniqueNames.length === 1) return uniqueNames[0];
  return `Mixto (${uniqueNames.join(" + ")})`;
}

/**
 * Obtiene el total real cobrado de una orden (prioriza la suma de `payments`
 * por si incluye propina; si no hay pagos previos usa `total_amount + tip_amount`).
 */
export function resolveOrderPaymentTotal(
  order: Pick<Order, "total_amount" | "tip_amount">,
  existingPayments: { amount: number }[] = []
): number {
  const paymentsSum = existingPayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.amount || 0)),
    0
  );
  if (paymentsSum > 0) {
    return Math.round(paymentsSum * 100) / 100;
  }
  return (
    Math.round(
      (Math.max(0, Number(order.total_amount || 0)) +
        Math.max(0, Number(order.tip_amount || 0))) *
        100
    ) / 100
  );
}

/**
 * Agrupa splits repetidos con el mismo método (case-insensitive) sumando sus montos.
 */
function mergeSplitsByMethod(splits: PaymentSplit[]): PaymentSplit[] {
  const map = new Map<string, PaymentSplit>();
  for (const s of splits) {
    const cleanMethod = s.method.trim();
    const amount = Math.round(Math.max(0, Number(s.amount || 0)) * 100) / 100;
    if (!cleanMethod || amount <= 0) continue;
    const key = cleanMethod.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.amount = Math.round((existing.amount + amount) * 100) / 100;
    } else {
      map.set(key, { method: cleanMethod, amount });
    }
  }
  return Array.from(map.values());
}

/**
 * Valida reglas de negocio antes de aplicar el cambio de método de pago:
 * motivo obligatorio, cuadre exacto contra el total de la venta y detección
 * de cambio real respecto al método previo.
 */
export function validatePaymentAdjustment(params: {
  targetTotal: number;
  splits: PaymentSplit[];
  previousLabel: string;
  previousSplits?: PaymentSplit[];
  reason: string;
}): PaymentAdjustmentValidationResult {
  const cleanReason = params.reason.trim();
  if (cleanReason.length < 3) {
    return {
      valid: false,
      error: "Ingresa el motivo del cambio de método de pago (mínimo 3 caracteres).",
      normalizedSplits: [],
      newLabel: "",
    };
  }

  const normalizedSplits = mergeSplitsByMethod(params.splits);

  if (normalizedSplits.length === 0) {
    return {
      valid: false,
      error: "Debes ingresar al menos un método de pago con monto mayor a cero.",
      normalizedSplits: [],
      newLabel: "",
    };
  }

  const sumSplits = normalizedSplits.reduce((acc, s) => acc + s.amount, 0);
  if (Math.abs(sumSplits - params.targetTotal) > 1) {
    return {
      valid: false,
      error: `La suma de los pagos ($${Math.round(sumSplits).toLocaleString("es-CO")}) debe coincidir con el total de la venta ($${Math.round(params.targetTotal).toLocaleString("es-CO")}).`,
      normalizedSplits: [],
      newLabel: "",
    };
  }

  const newLabel = formatPaymentMethodDisplay(normalizedSplits);
  const prevLabelClean = (params.previousLabel || "").trim().toLowerCase();
  const prevNormalized = params.previousSplits ? mergeSplitsByMethod(params.previousSplits) : [];

  const sameSingleMethod =
    normalizedSplits.length === 1 &&
    prevNormalized.length <= 1 &&
    newLabel.toLowerCase() === prevLabelClean;

  const sameMixedSplits =
    normalizedSplits.length > 1 &&
    prevNormalized.length === normalizedSplits.length &&
    normalizedSplits.every((ns) =>
      prevNormalized.some(
        (ps) =>
          ps.method.toLowerCase() === ns.method.toLowerCase() &&
          Math.abs(ps.amount - ns.amount) <= 0.01
      )
    );

  if (sameSingleMethod || sameMixedSplits) {
    return {
      valid: false,
      error: "El método de pago elegido es igual al actual. Selecciona uno diferente.",
      normalizedSplits: [],
      newLabel: "",
    };
  }

  return {
    valid: true,
    normalizedSplits,
    newLabel,
  };
}

/**
 * Construye una traza auditable del cambio dentro de `orders.general_notes`
 * sin requerir migración de base de datos.
 */
export function buildPaymentChangeAuditNote(params: {
  existingNotes?: string | null;
  oldMethod: string;
  newMethod: string;
  reason: string;
  actorName?: string | null;
  at?: Date;
}): string {
  const dateTag = format(params.at ?? new Date(), "dd/MM HH:mm");
  const actor = params.actorName?.trim() || "Admin";
  const oldLabel = params.oldMethod.trim() || "Sin especificar";
  const newLabel = params.newMethod.trim();
  const auditEntry = `[Cambio pago ${dateTag} por ${actor}: ${oldLabel} → ${newLabel} | Motivo: ${params.reason.trim()}]`;

  return [params.existingNotes?.trim(), auditEntry].filter(Boolean).join(" · ");
}

function isMissingTransferReconcileTable(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  const msg = String(e?.message || "").toLowerCase();
  return (
    e?.code === "42P01" ||
    e?.code === "PGRST205" ||
    (msg.includes("transfer_reconciliations") &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

/**
 * Aplica de forma consistente el cambio de método de pago en Las Delicias de Tueta:
 * 1) `payments` (conservando el `cash_register_id` del turno original)
 * 2) `orders` (`payment_method` y traza auditable en `general_notes`)
 * 3) `cash_registers.difference` (recalcula si el arqueo ya estaba cerrado)
 * 4) `transfer_reconciliations` (limpia cruces obsoletos de transferYA)
 */
export async function applyOrderPaymentMethodChange(params: {
  order: Order;
  splits: PaymentSplit[];
  reason: string;
  actorName?: string | null;
}): Promise<{ newLabel: string; recalculatedClosedRegister: boolean }> {
  const { order, splits, reason, actorName } = params;

  const { data: prevPaymentsRaw, error: fetchPayErr } = await supabase
    .from("payments")
    .select("id, cash_register_id, amount, method")
    .eq("order_id", order.id);
  if (fetchPayErr) throw fetchPayErr;

  const prevPayments = (prevPaymentsRaw ?? []) as ExistingOrderPayment[];
  const targetTotal = resolveOrderPaymentTotal(order, prevPayments);

  const validation = validatePaymentAdjustment({
    targetTotal,
    splits,
    previousLabel: order.payment_method || "",
    previousSplits: prevPayments.map((p) => ({
      method: p.method,
      amount: Number(p.amount || 0),
    })),
    reason,
  });

  if (!validation.valid) {
    throw new Error(validation.error || "Datos inválidos para cambiar el método de pago.");
  }

  let cashRegisterId: string | null =
    prevPayments.find((p) => p.cash_register_id)?.cash_register_id ?? null;

  if (!cashRegisterId) {
    const { data: openRegs } = await supabase
      .from("cash_registers")
      .select("id")
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1);
    cashRegisterId = openRegs?.[0]?.id ?? null;
  }

  // 1. Reemplazar registros en `payments` conservando el `cash_register_id` original
  const { error: delPayErr } = await supabase
    .from("payments")
    .delete()
    .eq("order_id", order.id);
  if (delPayErr) throw delPayErr;

  const paymentRows = validation.normalizedSplits.map((sp) => ({
    order_id: order.id,
    cash_register_id: cashRegisterId,
    amount: sp.amount,
    method: sp.method,
  }));

  const { error: insPayErr } = await supabase.from("payments").insert(paymentRows);
  if (insPayErr) throw insPayErr;

  // 2. Actualizar `orders` con nuevo método y traza auditable en `general_notes`
  const nextNotes = buildPaymentChangeAuditNote({
    existingNotes: order.general_notes,
    oldMethod: order.payment_method || "Sin especificar",
    newMethod: validation.newLabel,
    reason,
    actorName,
  });

  const { error: ordErr } = await supabase
    .from("orders")
    .update({
      payment_method: validation.newLabel,
      general_notes: nextNotes,
    })
    .eq("id", order.id);
  if (ordErr) throw ordErr;

  // 3. Si el arqueo original ya estaba cerrado, recalcular su diferencia real de efectivo en gaveta
  let recalculatedClosedRegister = false;
  if (cashRegisterId) {
    const { data: regRow } = await supabase
      .from("cash_registers")
      .select("*")
      .eq("id", cashRegisterId)
      .maybeSingle();

    const register = regRow as CashRegisterRecord | null;
    if (register && register.status === "closed" && register.end_amount !== null) {
      const [{ data: freshPayments, error: pErr }, { data: freshExpenses, error: eErr }] =
        await Promise.all([
          supabase
            .from("payments")
            .select("id, cash_register_id, amount, method")
            .eq("cash_register_id", cashRegisterId),
          supabase
            .from("expenses")
            .select("id, cash_register_id, amount, payment_method")
            .eq("cash_register_id", cashRegisterId),
        ]);
      if (pErr) throw pErr;
      if (eErr) throw eErr;

      const breakdown = computeCashRegisterBreakdown(
        register,
        (freshPayments ?? []) as RegisterPaymentInput[],
        (freshExpenses ?? []) as RegisterExpenseInput[]
      );
      const nextDiff = computeCashDifference(
        Number(register.end_amount),
        breakdown.expectedCashInDrawer
      );

      const { error: upRegErr } = await supabase
        .from("cash_registers")
        .update({ difference: nextDiff })
        .eq("id", cashRegisterId);
      if (upRegErr) throw upRegErr;
      recalculatedClosedRegister = true;
    }
  }

  // 4. Sincronizar transferYA: liberar conciliación previa si el pedido cambió de método
  const { error: recErr } = await supabase
    .from("transfer_reconciliations" as any)
    .delete()
    .eq("order_id", order.id);
  if (recErr && !isMissingTransferReconcileTable(recErr)) {
    throw recErr;
  }

  return {
    newLabel: validation.newLabel,
    recalculatedClosedRegister,
  };
}
