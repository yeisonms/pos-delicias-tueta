import { describe, it, expect } from "vitest";
import {
  formatPaymentMethodDisplay,
  validatePaymentAdjustment,
  buildPaymentChangeAuditNote,
  resolveOrderPaymentTotal,
} from "@/lib/paymentAdjustment";

describe("paymentAdjustment — Cambio de Método de Pago en Ventas", () => {
  it("formatea correctamente pago único y pago mixto sin duplicar nombres", () => {
    expect(
      formatPaymentMethodDisplay([{ method: "Efectivo", amount: 50000 }])
    ).toBe("Efectivo");

    expect(
      formatPaymentMethodDisplay([
        { method: "Efectivo", amount: 24000 },
        { method: "Transferencia", amount: 24000 },
      ])
    ).toBe("Mixto (Efectivo + Transferencia)");

    expect(
      formatPaymentMethodDisplay([
        { method: "Efectivo", amount: 50000 },
        { method: "Transferencia", amount: 0 },
      ])
    ).toBe("Efectivo");
  });

  it("resuelve el total real priorizando la suma de payments (incluye propina) o fallback", () => {
    expect(
      resolveOrderPaymentTotal(
        { total_amount: 40000, tip_amount: 4000 },
        [{ amount: 44000 }]
      )
    ).toBe(44000);

    expect(
      resolveOrderPaymentTotal({ total_amount: 40000, tip_amount: 4000 }, [])
    ).toBe(44000);
  });

  it("valida motivo, cuadre exacto, fusión de medios repetidos y método distinto", () => {
    // Motivo vacío o muy corto
    const noReason = validatePaymentAdjustment({
      targetTotal: 50000,
      splits: [{ method: "Efectivo", amount: 50000 }],
      previousLabel: "Transferencia",
      reason: "  ",
    });
    expect(noReason.valid).toBe(false);

    // Suma no cuadra con el total
    const badSum = validatePaymentAdjustment({
      targetTotal: 50000,
      splits: [
        { method: "Efectivo", amount: 20000 },
        { method: "Transferencia", amount: 25000 },
      ],
      previousLabel: "Transferencia",
      reason: "Ajuste de caja",
    });
    expect(badSum.valid).toBe(false);

    // Mismo método sin cambio real
    const sameMethod = validatePaymentAdjustment({
      targetTotal: 50000,
      splits: [{ method: "efectivo", amount: 50000 }],
      previousLabel: "Efectivo",
      reason: "Prueba",
    });
    expect(sameMethod.valid).toBe(false);

    // Si en modo mixto el usuario elige el mismo método en ambos campos, se fusionan y se detecta si es igual al previo
    const mergedSame = validatePaymentAdjustment({
      targetTotal: 50000,
      splits: [
        { method: "Efectivo", amount: 20000 },
        { method: "Efectivo", amount: 30000 },
      ],
      previousLabel: "Efectivo",
      reason: "Fusión duplicada",
    });
    expect(mergedSame.valid).toBe(false);

    // Cambio único válido (Transferencia -> Efectivo)
    const okSingle = validatePaymentAdjustment({
      targetTotal: 48000,
      splits: [{ method: "Efectivo", amount: 48000 }],
      previousLabel: "Transferencia",
      reason: "Cajero marcó transferencia por error; cliente pagó en efectivo",
    });
    expect(okSingle.valid).toBe(true);
    expect(okSingle.newLabel).toBe("Efectivo");
    expect(okSingle.normalizedSplits).toEqual([{ method: "Efectivo", amount: 48000 }]);

    // Cambio mixto válido (24k Efectivo + 24k Transferencia)
    const okMixed = validatePaymentAdjustment({
      targetTotal: 48000,
      splits: [
        { method: "Efectivo", amount: 24000 },
        { method: "Transferencia", amount: 24000 },
      ],
      previousLabel: "Efectivo",
      reason: "Pagó mitad efectivo y mitad transferencia",
    });
    expect(okMixed.valid).toBe(true);
    expect(okMixed.newLabel).toBe("Mixto (Efectivo + Transferencia)");
    expect(okMixed.normalizedSplits).toEqual([
      { method: "Efectivo", amount: 24000 },
      { method: "Transferencia", amount: 24000 },
    ]);
  });

  it("construye nota auditable preservando observaciones previas de la orden", () => {
    const fixedDate = new Date(2026, 11, 10, 21, 15);
    const note = buildPaymentChangeAuditNote({
      existingNotes: "Sin salsa de chocolate",
      oldMethod: "Transferencia",
      newMethod: "Efectivo",
      reason: "Cliente entregó billete",
      actorName: "Laura",
      at: fixedDate,
    });

    expect(note).toBe(
      "Sin salsa de chocolate · [Cambio pago 10/12 21:15 por Laura: Transferencia → Efectivo | Motivo: Cliente entregó billete]"
    );
  });
});
