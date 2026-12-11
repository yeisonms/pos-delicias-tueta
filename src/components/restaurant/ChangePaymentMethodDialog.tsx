import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeftRight, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  applyOrderPaymentMethodChange,
  resolveOrderPaymentTotal,
} from "@/lib/paymentAdjustment";
import { classifyPaymentMethod, type PaymentSplit } from "@/lib/deliveryUtils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Order } from "@/types/database";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order | null;
  existingPayments: {
    id: string;
    method: string;
    amount: number;
    cash_register_id?: string | null;
  }[];
  paymentMethods: { id: string; name: string }[];
}

export function ChangePaymentMethodDialog({
  open,
  onOpenChange,
  order,
  existingPayments,
  paymentMethods,
}: Props) {
  const qc = useQueryClient();
  const { user } = useAuth();

  const availableMethods = useMemo(() => {
    const base =
      paymentMethods.length > 0
        ? paymentMethods.map((m) => m.name)
        : ["Efectivo", "Transferencia"];
    const filtered = base.filter((m) => classifyPaymentMethod(m) !== "credito");
    return filtered.length > 0 ? filtered : ["Efectivo", "Transferencia"];
  }, [paymentMethods]);

  const targetTotal = useMemo(
    () => (order ? resolveOrderPaymentTotal(order, existingPayments) : 0),
    [order, existingPayments]
  );

  const [mode, setMode] = useState<"single" | "mixed">("single");
  const [singleMethod, setSingleMethod] = useState("");
  const [split1Method, setSplit1Method] = useState("");
  const [split1Amount, setSplit1Amount] = useState("");
  const [split2Method, setSplit2Method] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !order) return;

    const firstDefault = availableMethods[0] || "Efectivo";
    const secondDefault = availableMethods[1] || firstDefault;

    if (existingPayments.length >= 2) {
      setMode("mixed");
      setSplit1Method(existingPayments[0].method || firstDefault);
      setSplit1Amount(String(Math.round(Number(existingPayments[0].amount || 0))));
      setSplit2Method(existingPayments[1].method || secondDefault);
      setSingleMethod(firstDefault);
    } else {
      setMode("single");
      const current = (order.payment_method || "").trim();
      const alt =
        availableMethods.find((m) => m.toLowerCase() !== current.toLowerCase()) ||
        firstDefault;
      setSingleMethod(alt);
      setSplit1Method(firstDefault);
      setSplit1Amount(String(Math.round(targetTotal / 2)));
      setSplit2Method(secondDefault);
    }

    setReason("");
  }, [open, order, existingPayments, availableMethods, targetTotal]);

  const parsedSplit1 = Math.max(0, Number(split1Amount) || 0);
  const computedSplit2 = Math.max(
    0,
    Math.round((targetTotal - parsedSplit1) * 100) / 100
  );

  const splitsPreview: PaymentSplit[] =
    mode === "single"
      ? [{ method: singleMethod, amount: targetTotal }]
      : [
          { method: split1Method, amount: parsedSplit1 },
          { method: split2Method, amount: computedSplit2 },
        ];

  const handleSave = async () => {
    if (!order) return;
    setSaving(true);
    try {
      const actorName =
        (user?.user_metadata?.full_name as string | undefined) ||
        user?.email ||
        "Administrador";

      const result = await applyOrderPaymentMethodChange({
        order,
        splits: splitsPreview,
        reason,
        actorName,
      });

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["sales-orders"] }),
        qc.invalidateQueries({ queryKey: ["sales-orders-payments"] }),
        qc.invalidateQueries({ queryKey: ["sales-order-payments"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["cash-registers"] }),
        qc.invalidateQueries({ queryKey: ["cash-register-payments"] }),
        qc.invalidateQueries({ queryKey: ["transfer-reconciliation"] }),
      ]);

      toast.success(
        `Venta #${order.order_number} actualizada a ${result.newLabel}`,
        {
          description: result.recalculatedClosedRegister
            ? "Se actualizó el registro de pagos y se recalculó automáticamente la diferencia del arqueo cerrado."
            : "Arqueo de caja y trazabilidad de auditoría actualizados correctamente.",
        }
      );
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "No se pudo cambiar el método de pago.");
    } finally {
      setSaving(false);
    }
  };

  if (!order) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-headline">
            <ArrowLeftRight className="h-4 w-4 text-primary" />
            Cambiar Método de Pago — Venta #{order.order_number}
          </DialogTitle>
          <DialogDescription>
            Corrige un cobro mal marcado (ej. de Transferencia a Efectivo o Pago Mixto). El cambio
            queda auditado y actualiza el Arqueo de Caja automáticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Resumen actual */}
          <div className="rounded-xl border border-border bg-secondary/30 p-3 flex items-center justify-between gap-3 text-xs">
            <div>
              <p className="text-muted-foreground">Método actual</p>
              <Badge variant="outline" className="mt-1 font-semibold capitalize">
                {order.payment_method || "Sin especificar"}
              </Badge>
            </div>
            <div className="text-right">
              <p className="text-muted-foreground">Total cobrado</p>
              <p className="text-base font-extrabold text-foreground tabular-nums">
                ${Math.round(targetTotal).toLocaleString("es-CO")}
              </p>
            </div>
          </div>

          {/* Selector Único vs Mixto */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Tipo de cobro correcto</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "single" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("single")}
                className="h-9 text-xs font-semibold rounded-xl"
              >
                Pago Único
              </Button>
              <Button
                type="button"
                variant={mode === "mixed" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("mixed")}
                className="h-9 text-xs font-semibold rounded-xl"
              >
                Pago Mixto (2 medios)
              </Button>
            </div>
          </div>

          {mode === "single" ? (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nuevo método de pago *</Label>
              <Select value={singleMethod} onValueChange={setSingleMethod}>
                <SelectTrigger className="h-10 text-sm rounded-xl">
                  <SelectValue placeholder="Selecciona método de pago..." />
                </SelectTrigger>
                <SelectContent>
                  {availableMethods.map((m) => (
                    <SelectItem key={m} value={m} className="capitalize">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-border p-3 bg-card">
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-7 space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Medio 1</Label>
                  <Select value={split1Method} onValueChange={setSplit1Method}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableMethods.map((m) => (
                        <SelectItem key={m} value={m} className="capitalize">
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Monto 1</Label>
                  <Input
                    type="number"
                    min={0}
                    max={targetTotal}
                    value={split1Amount}
                    onChange={(e) => setSplit1Amount(e.target.value)}
                    className="h-9 text-xs text-right font-semibold tabular-nums rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-7 space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Medio 2 (saldo)</Label>
                  <Select value={split2Method} onValueChange={setSplit2Method}>
                    <SelectTrigger className="h-9 text-xs rounded-lg">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableMethods.map((m) => (
                        <SelectItem key={m} value={m} className="capitalize">
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-5 space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Monto 2</Label>
                  <Input
                    readOnly
                    value={Math.round(computedSplit2).toLocaleString("es-CO")}
                    className="h-9 text-xs text-right font-bold tabular-nums bg-muted rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Motivo obligatorio para auditoría */}
          <div className="space-y-1.5">
            <Label htmlFor="payment-change-reason" className="text-xs font-semibold">
              Motivo del ajuste (auditoría) *
            </Label>
            <Textarea
              id="payment-change-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej. Cajero marcó transferencia por error; el cliente pagó en efectivo."
              rows={2}
              className="text-xs rounded-xl"
            />
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground flex items-start gap-2">
            {existingPayments.some((p) => p.cash_register_id) ? (
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span>
              Este ajuste actualizará el arqueo del turno correspondiente (incluso si ya cerró),
              limpiará cruces previos en <strong>transferYA</strong> y dejará registro en las notas
              de la orden.
            </span>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="rounded-xl"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="gap-1.5 rounded-xl"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar Cambio
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
