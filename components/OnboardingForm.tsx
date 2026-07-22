"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function OnboardingForm() {
  const router = useRouter();
  const supabase = createClient();
  const [tab, setTab] = useState<"create" | "join">("create");
  const [clubName, setClubName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const go = async () => {
    setError(null);
    setLoading(true);
    if (tab === "create") {
      const { error } = await supabase.rpc("create_club", { club_name: clubName });
      if (error) return fail(error.message);
    } else {
      const { error } = await supabase.rpc("join_club", { code });
      if (error) return fail(error.message);
    }
    router.push("/");
    router.refresh();
  };

  const fail = (msg: string) => {
    setError(msg);
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Configura tu club</h1>
        <p className="mt-1 text-sm text-slate-500">
          Crea tu box o únete a uno existente con un código.
        </p>

        <div className="mt-4 flex gap-1.5">
          <button
            onClick={() => setTab("create")}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "create" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            Crear club
          </button>
          <button
            onClick={() => setTab("join")}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === "join" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            Unirme con código
          </button>
        </div>

        <div className="mt-4">
          {tab === "create" ? (
            <input
              value={clubName}
              onChange={(e) => setClubName(e.target.value)}
              placeholder="Nombre del box (p.ej. CrossFit Guayaquil)"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          ) : (
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Código del club (6 caracteres)"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm uppercase"
            />
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        <button
          onClick={go}
          disabled={loading || (tab === "create" ? !clubName.trim() : !code.trim())}
          className="mt-4 w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {loading ? "Un momento…" : tab === "create" ? "Crear club" : "Unirme"}
        </button>
      </div>
    </div>
  );
}
