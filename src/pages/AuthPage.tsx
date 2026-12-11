import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  ShieldAlert,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Store,
  UtensilsCrossed,
  Bike,
  ShoppingBag,
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

export default function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [inactiveAlert, setInactiveAlert] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { session, isActive, role, profileLoading } = useAuth();
  const isMobile = useIsMobile();

  // Show inactive alert if redirected from ProtectedRoute
  useEffect(() => {
    if (searchParams.get("inactive") === "true") {
      setInactiveAlert(true);
    }
  }, [searchParams]);

  // If already logged in and active, redirect
  useEffect(() => {
    if (session && !profileLoading && isActive === true) {
      const dest = role === "admin" && !isMobile ? "/admin/products" : "/restaurant/tables";
      navigate(dest, { replace: true });
    }
  }, [session, isActive, role, profileLoading, navigate, isMobile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setInactiveAlert(false);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast({
          title: "Cuenta creada",
          description: "Tu cuenta ha sido creada y está pendiente de aprobación por el Administrador.",
        });
        // Sign out immediately after signup since is_active defaults to false
        await supabase.auth.signOut();
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        // Check is_active before allowing access
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_active, role")
          .eq("id", data.user.id)
          .single();

        if (!profile?.is_active) {
          await supabase.auth.signOut();
          setInactiveAlert(true);
          return;
        }

        const dest = profile.role === "admin" && !isMobile ? "/admin/products" : "/restaurant/tables";
        navigate(dest, { replace: true });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Ocurrió un error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left Editorial Pastel Showcase (Desktop) */}
      <section className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative flex-col justify-between p-12 xl:p-16 overflow-hidden bg-gradient-to-br from-pastel-pink/80 via-background to-pastel-lavender/65 border-r border-border/50">
        {/* Soft ambient pastel washes */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-pastel-blush/60 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-pastel-mint/70 blur-3xl pointer-events-none" />

        {/* Brand Identity */}
        <div className="relative z-10 flex items-center gap-3.5">
          <img
            src="/logo-tueta.png"
            alt="Logo Las Delicias de Tueta"
            className="w-14 h-14 rounded-full object-contain bg-white shadow-premium-soft border-2 border-white shrink-0"
          />
          <div>
            <span className="block text-[11px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
              Heladería y Frutería Artesanal
            </span>
            <h1 className="font-headline text-2xl xl:text-3xl font-bold text-primary tracking-tight">
              Las Delicias de Tueta
            </h1>
          </div>
        </div>

        {/* Curated Editorial Photo & Official Brand Seal */}
        <div className="relative z-10 my-8 flex flex-col items-center">
          <div className="relative w-full max-w-sm rounded-3xl overflow-visible shadow-premium border border-white/90 bg-white/80 backdrop-blur-sm p-2.5">
            <div className="relative aspect-[4/4.2] w-full rounded-2xl overflow-hidden bg-pastel-pink/40">
              <img
                src="/tueta-mascota.jpg"
                alt="Las Delicias de Tueta — Imagen oficial"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/15 via-transparent to-transparent pointer-events-none" />
            </div>
            <img
              src="/logo-tueta.png"
              alt="Sello oficial Las Delicias de Tueta"
              className="absolute -bottom-5 -right-5 w-20 h-20 rounded-full object-contain bg-white shadow-premium border-2 border-white"
            />
          </div>

          <div className="mt-8 text-center max-w-md">
            <p className="font-headline text-2xl text-foreground font-semibold leading-snug">
              Gestión artesanal con dulzura y precisión
            </p>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              Controla tu punto de venta, mesas, domicilios y pedidos en línea desde un solo lugar diseñado para tu heladería.
            </p>
          </div>
        </div>

        {/* Pastel Module Pills */}
        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card/95 border border-border/60 text-xs font-semibold text-foreground shadow-premium-soft">
            <Store className="h-3.5 w-3.5 text-primary" />
            Mostrador
          </span>
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-pastel-blush/85 border border-border/50 text-xs font-semibold text-pastel-blush-foreground shadow-premium-soft">
            <UtensilsCrossed className="h-3.5 w-3.5 text-primary" />
            Mesas
          </span>
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-pastel-mint/90 border border-pastel-mint-foreground/15 text-xs font-semibold text-pastel-mint-foreground shadow-premium-soft">
            <Bike className="h-3.5 w-3.5 text-pastel-mint-foreground" />
            Domicilios
          </span>
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-pastel-pink/90 border border-primary/15 text-xs font-semibold text-pastel-pink-foreground shadow-premium-soft">
            <ShoppingBag className="h-3.5 w-3.5 text-primary" />
            Tienda Online
          </span>
        </div>
      </section>

      {/* Right Authentication Form Panel */}
      <section className="lg:col-span-6 xl:col-span-5 relative flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14 overflow-hidden">
        {/* Subtle pastel halo on mobile / small screens */}
        <div className="lg:hidden absolute -top-24 -right-24 w-72 h-72 rounded-full bg-pastel-pink/60 blur-3xl pointer-events-none" />
        <div className="lg:hidden absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-pastel-mint/60 blur-3xl pointer-events-none" />

        {/* Mobile Brand Header */}
        <div className="lg:hidden relative z-10 flex flex-col items-center text-center mb-6">
          <img
            src="/logo-tueta.png"
            alt="Logo Las Delicias de Tueta"
            className="w-24 h-24 rounded-full object-contain bg-white shadow-premium border-2 border-pastel-pink mb-3"
          />
          <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
            Heladería y Frutería Artesanal
          </span>
          <h1 className="font-headline text-2xl font-bold text-primary tracking-tight mt-0.5">
            Las Delicias de Tueta
          </h1>
        </div>

        {/* Elevated Boutique Auth Card */}
        <div className="relative z-10 w-full max-w-md bg-card rounded-3xl border border-border/70 shadow-premium p-7 sm:p-10 transition-all duration-300">
          <div className="mb-7">
            <h2 className="font-headline text-3xl font-bold text-foreground tracking-tight">
              {isSignUp ? "Crear cuenta" : "Bienvenido de nuevo"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {isSignUp
                ? "Regístrate en Las Delicias de Tueta para comenzar"
                : "Ingresa tus credenciales para continuar"}
            </p>
          </div>

          {inactiveAlert && (
            <Alert variant="destructive" className="mb-6 rounded-2xl border-destructive/30 bg-destructive/5">
              <ShieldAlert className="h-4 w-4" />
              <AlertDescription className="ml-2">
                Cuenta pendiente de aprobación por el Administrador. Contacta a soporte.
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-semibold text-foreground">
                Correo Electrónico
              </Label>
              <div className="relative">
                <Mail className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@tueta.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-12 pl-10 pr-4 rounded-xl border-input bg-background/70 focus-visible:ring-primary/25 focus-visible:border-primary transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-semibold text-foreground">
                Contraseña
              </Label>
              <div className="relative">
                <Lock className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="h-12 pl-10 pr-11 rounded-xl border-input bg-background/70 focus-visible:ring-primary/25 focus-visible:border-primary transition-all"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-secondary/80 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                className="w-full h-12 text-sm sm:text-base font-semibold rounded-xl shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/25 active:scale-[0.99] transition-all duration-200 gap-2"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <span>{isSignUp ? "Registrarse" : "Iniciar Sesión"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-border/60 text-center text-sm text-muted-foreground">
            <span>{isSignUp ? "¿Ya tienes una cuenta?" : "¿Aún no tienes cuenta?"}</span>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setInactiveAlert(false);
              }}
              className="text-primary font-semibold hover:text-primary/80 transition-colors ml-1.5"
            >
              {isSignUp ? "Iniciar sesión aquí" : "Regístrate ahora"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
