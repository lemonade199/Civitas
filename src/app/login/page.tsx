"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCivitas } from "@/context/civitas-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { setRole, pushToast } = useCivitas();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  const performLogin = (targetEmail: string, targetPass: string) => {
    setError(null);
    if (!targetEmail.includes("@") || targetPass.length < 6) {
      setError("Email tidak valid atau password kurang dari 6 karakter.");
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      if (targetEmail.includes("admin")) {
        setRole("ADMIN");
        pushToast({ title: "Login berhasil sebagai Admin", variant: "success" });
        router.push("/admin");
      } else {
        setRole("OFFICER");
        pushToast({
          title: "Login berhasil sebagai Officer",
          variant: "success",
        });
        router.push("/officer");
      }
    }, 500);
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-2xl text-primary">
            Login Petugas & Admin
          </CardTitle>
          <CardDescription>
            Masuk ke portal kerja Civitas menggunakan akun instansi atau admin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              performLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="petugas@civitas.go.id"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Password
              </label>
              <div className="relative">
                <Input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Toggle password"
                >
                  {showPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Ingat saya
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-primary hover:underline cursor-pointer"
              >
                Lupa password?
              </button>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Masuk
            </Button>
          </form>

          <div className="border-t pt-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">
              Akun Demo Cepat (Klik untuk langsung masuk):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => performLogin("rizky.dishub@civitas.go.id", "demo1234")}
              >
                Demo Officer
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => performLogin("nadia.admin@civitas.go.id", "demo1234")}
              >
                Demo Admin
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password (Simulasi)</DialogTitle>
            <DialogDescription>
              Masukkan email instansi Anda untuk menerima tautan reset password.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="email"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            placeholder="nama@civitas.go.id"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setForgotOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                setForgotOpen(false);
                pushToast({
                  title: "Tautan reset dikirim (Simulasi)",
                  description: resetEmail || "Email instansi",
                  variant: "success",
                });
              }}
            >
              Kirim Tautan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
