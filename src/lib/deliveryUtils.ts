import type { Order } from "@/types/database";

export type PaymentCategory = "efectivo" | "transferencia" | "credito";

export interface PaymentSplit {
  method: string;
  amount: number;
}

/**
 * Clasifica cualquier nombre de método de pago configurado en el restaurante
 * en una de las 3 bolsas operativas del cuadre de domiciliarios:
 * - Efectivo
 * - Transferencia (Nequi, Daviplata, Bancolombia, QR, Tarjeta, etc.)
 * - Crédito (Crédito, Fiado, Por cobrar, etc.)
 */
export function classifyPaymentMethod(method: string | null | undefined): PaymentCategory {
  if (!method) return "efectivo";
  const normalized = method
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (normalized.includes("efectivo") || normalized === "cash") {
    return "efectivo";
  }
  if (
    normalized.includes("credito") ||
    normalized.includes("fiado") ||
    normalized.includes("por cobrar") ||
    normalized.includes("cartera")
  ) {
    return "credito";
  }
  return "transferencia";
}

export function getPaymentBadgeClasses(method: string | null | undefined): string {
  const normalized = (method || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (normalized.startsWith("mixto")) {
    return "bg-sky-100 text-sky-800 border-sky-300";
  }
  const cat = classifyPaymentMethod(method);
  if (cat === "efectivo") {
    return "bg-emerald-100 text-emerald-800 border-emerald-300";
  }
  if (cat === "credito") {
    return "bg-amber-100 text-amber-800 border-amber-300";
  }
  return "bg-violet-100 text-violet-800 border-violet-300";
}

/**
 * Obtiene el ID del domiciliario responsable del pedido.
 * Prioriza `delivery_person_id`; si aún no existe o es nulo, usa `waiter_id` como respaldo.
 */
export function getDeliveryPersonId(
  order: Order,
  roleByProfileId?: Record<string, string>
): string | null {
  if (order.delivery_person_id) return order.delivery_person_id;
  if (!order.waiter_id) return null;
  if (roleByProfileId) {
    // Si conocemos los roles y el waiter_id es un domiciliario, lo retornamos directamente;
    // si fue tomado por cajero/admin y no hay delivery_person_id, igual sirve como respaldo solo si no hay otro dato.
    if (roleByProfileId[order.waiter_id] === "domiciliario") {
      return order.waiter_id;
    }
    return null;
  }
  return order.waiter_id;
}

/**
 * Reproduce un tono corto y agradable (doble campana suave) usando Web Audio API
 * cuando un domiciliario marca un domicilio como entregado/cerrado.
 */
export function playDeliveryCompletedSound() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // D5 -> A5 chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignorar si el navegador bloquea WebAudio sin interacción previa
  }
}
