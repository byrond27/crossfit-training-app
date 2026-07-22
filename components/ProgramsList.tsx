"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { itemText } from "@/lib/render";
import { FORMAT_LABEL } from "@/lib/labels";
import type { Plan, Session, SimpleBlock } from "@/lib/types";

interface Program {
  id: string;
  name: string;
  status: string;
  scope: string;
  created_at: string;
  session_date: string | null;
  plan: Plan | null;
}

function blockText(b?: SimpleBlock): string {
  return b ? b.items.map(itemText).join(", ") : "";
}

function SessionView({ s }: { s: Session }) {
  if (s.isRest) {
    return (
      <div className="py-1.5 text-sm text-slate-400">
        <span className="font-medium text-slate-500">{s.dayName}:</span> Descanso
      </div>
    );
  }
  const rows: [string, string][] = [];
  if (s.warmup) rows.push(["Warm-up", blockText(s.warmup)]);
  if (s.weightlifting) rows.push(["Weightlifting", blockText(s.weightlifting)]);
  if (s.skill) rows.push(["Skill", blockText(s.skill)]);
  if (s.strength) rows.push([s.strength.title, blockText(s.strength)]);
  if (s.wod)
    rows.push([
      `WOD · ${s.wod.headline}`,
      s.wod.scalings[0]?.items.map(itemText).join(", ") ?? "",
    ]);
  if (s.cooldown) rows.push(["Cooldown", blockText(s.cooldown)]);

  return (
    <div className="border-t border-slate-100 py-2">
      <div className="text-sm font-semibold text-slate-800">
        {s.dayName} <span className="font-normal text-slate-400">· {s.title}</span>
      </div>
      <div className="mt-1 space-y-0.5">
        {rows.map(([t, v], i) => (
          <div key={i} className="text-xs text-slate-600">
            <span className="font-medium text-slate-500">{t}:</span> {v}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProgramsList({
  userId,
  initial,
}: {
  userId: string;
  initial: Program[];
}) {
  const supabase = createClient();
  const [items, setItems] = useState<Program[]>(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const approve = async (id: string) => {
    setBusy(id);
    const { error } = await supabase
      .from("saved_programs")
      .update({ status: "approved", approved_by: userId, approved_at: new Date().toISOString() })
      .eq("id", id);
    setBusy(null);
    if (!error)
      setItems((prev) => prev.map((p) => (p.id === id ? { ...p, status: "approved" } : p)));
  };

  const remove = async (id: string) => {
    setBusy(id);
    const { error } = await supabase.from("saved_programs").delete().eq("id", id);
    setBusy(null);
    setConfirmId(null);
    if (!error) setItems((prev) => prev.filter((p) => p.id !== id));
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
        Aún no hay programaciones guardadas. Genera una y presiona “Guardar programación”.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((p) => {
        const open = openId === p.id;
        const weeks = p.plan?.weeks ?? [];
        return (
          <div key={p.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-800">{p.name}</div>
                <div className="text-[11px] text-slate-400">
                  {new Date(p.created_at).toLocaleString("es-EC")} · {p.scope === "athlete" ? "Atleta" : "Clase"}
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  p.status === "approved"
                    ? "bg-green-100 text-green-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {p.status === "approved" ? "Aprobada · bloqueada" : "Borrador"}
              </span>

              <button
                onClick={() => setOpenId(open ? null : p.id)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                {open ? "Ocultar" : "Ver"}
              </button>

              {p.status !== "approved" && (
                <button
                  onClick={() => approve(p.id)}
                  disabled={busy === p.id}
                  className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {busy === p.id ? "…" : "Aprobar"}
                </button>
              )}

              {confirmId === p.id ? (
                <span className="flex items-center gap-1">
                  <button
                    onClick={() => remove(p.id)}
                    disabled={busy === p.id}
                    className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirmar
                  </button>
                  <button
                    onClick={() => setConfirmId(null)}
                    className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-500"
                  >
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => setConfirmId(p.id)}
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Eliminar
                </button>
              )}
            </div>

            {open && (
              <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                {weeks.length === 0 ? (
                  <p className="text-sm text-slate-400">Sin contenido para mostrar.</p>
                ) : (
                  weeks.map((w) => (
                    <div key={w.weekIndex} className="mb-3">
                      {weeks.length > 1 && (
                        <div className="mb-1 text-xs font-bold uppercase text-slate-400">
                          Semana {w.weekIndex + 1}
                        </div>
                      )}
                      <div className="rounded-lg bg-white p-3 ring-1 ring-slate-100">
                        {w.sessions.map((s) => (
                          <SessionView key={s.id} s={s} />
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
