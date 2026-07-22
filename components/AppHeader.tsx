"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AppHeader({
  clubName,
  role,
  userEmail,
}: {
  clubName: string;
  role: string;
  userEmail: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="no-print sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-sm font-black text-white">
            B
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-900">
              {clubName}
            </h1>
            <p className="text-[11px] leading-tight text-slate-500">
              BoxProgram · {role === "owner" ? "Dueño" : "Coach"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Generador
          </Link>
          <Link
            href="/alumnos"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Alumnos
          </Link>
          <Link
            href="/programas"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Programas
          </Link>
          <Link
            href="/seguimiento"
            className="text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Seguimiento
          </Link>
          <Link
            href="/miembros"
            className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 sm:inline"
          >
            Miembros
          </Link>
          <span className="hidden text-xs text-slate-400 sm:inline">{userEmail}</span>
          <button
            onClick={signOut}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
