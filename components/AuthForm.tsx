"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const supabase = createClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfo(
            "Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión."
          );
          setLoading(false);
        }
      }
    } catch (err) {
      setError(traducir(mensajeDeError(err)));
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-600 text-lg font-black text-white">
            B
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900">BoxProgram</div>
            <div className="text-xs text-slate-500">Programación de CrossFit</div>
          </div>
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h1 className="text-lg font-semibold text-slate-900">
            {isLogin ? "Inicia sesión" : "Crea tu cuenta"}
          </h1>

          {!isLogin && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Nombre</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                placeholder="Tu nombre"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="correo@ejemplo.com"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Mínimo 6 caracteres"
            />
          </div>

          {error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          )}
          {info && (
            <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{info}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {loading ? "Un momento…" : isLogin ? "Entrar" : "Registrarme"}
          </button>

          <p className="text-center text-sm text-slate-500">
            {isLogin ? (
              <>
                ¿No tienes cuenta?{" "}
                <Link href="/register" className="font-medium text-orange-600">
                  Regístrate
                </Link>
              </>
            ) : (
              <>
                ¿Ya tienes cuenta?{" "}
                <Link href="/login" className="font-medium text-orange-600">
                  Inicia sesión
                </Link>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}

function mensajeDeError(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const e = err as { message?: string; error_description?: string; name?: string };
    return e.message || e.error_description || e.name || "";
  }
  return "";
}

function traducir(msg: string): string {
  if (!msg || msg === "{}")
    return "No se pudo conectar con el servidor. Revisa tu conexión, VPN o DNS.";
  if (/fetch|network|resolve|load failed|conexi|ERR_/i.test(msg))
    return "No se pudo conectar con Supabase. Revisa tu conexión, VPN corporativa o DNS del navegador.";
  if (/Invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/already registered/i.test(msg)) return "Ese correo ya está registrado.";
  if (/Email not confirmed/i.test(msg)) return "Debes confirmar tu correo antes de entrar.";
  if (/Password should be/i.test(msg)) return "La contraseña debe tener al menos 6 caracteres.";
  return msg;
}
