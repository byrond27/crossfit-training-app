"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AREA_LABEL, PROFILE_LABEL } from "@/lib/labels";
import type { BodyArea, Profile } from "@/lib/types";

interface Athlete {
  id: string;
  name: string;
  profile_type: Profile;
  level: "beginner" | "intermediate" | "advanced";
  limitations: BodyArea[];
  notes: string | null;
  active: boolean;
}

const LEVEL_LABEL: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
};
const AREAS = Object.keys(AREA_LABEL) as BodyArea[];
const PROFILES: Profile[] = ["class", "competitor", "beginner"];
const LEVELS = ["beginner", "intermediate", "advanced"] as const;

// Levantamientos cuyo 1RM se registra por atleta (para calcular cargas por %).
const LIFTS = [
  "Deadlift",
  "Back Squat",
  "Front Squat",
  "Overhead Squat",
  "Thruster",
  "Squat Clean",
  "Hang Squat Clean",
  "Clean & Jerk",
  "Split Jerk",
  "Snatch",
  "Hang Snatch",
];

export default function AthletesManager({
  clubId,
  initial,
  initialMaxes = {},
}: {
  clubId: string;
  initial: Athlete[];
  initialMaxes?: Record<string, Record<string, number>>;
}) {
  const supabase = createClient();
  const [athletes, setAthletes] = useState<Athlete[]>(initial);
  const [name, setName] = useState("");
  const [profileType, setProfileType] = useState<Profile>("class");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [areas, setAreas] = useState<BodyArea[]>([]);
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [injuryOpenId, setInjuryOpenId] = useState<string | null>(null);
  const [maxesOpenId, setMaxesOpenId] = useState<string | null>(null);
  const [maxesMsg, setMaxesMsg] = useState<string | null>(null);
  const [maxesDraft, setMaxesDraft] = useState<Record<string, Record<string, string>>>(() => {
    const d: Record<string, Record<string, string>> = {};
    for (const [aid, m] of Object.entries(initialMaxes)) {
      d[aid] = {};
      for (const [lift, v] of Object.entries(m)) d[aid][lift] = String(v);
    }
    return d;
  });

  const setMax = (aid: string, lift: string, val: string) =>
    setMaxesDraft((prev) => ({ ...prev, [aid]: { ...(prev[aid] ?? {}), [lift]: val } }));

  const saveMaxes = async (aid: string) => {
    const d = maxesDraft[aid] ?? {};
    const rows = LIFTS.filter((l) => (d[l] ?? "") !== "").map((l) => ({
      club_id: clubId,
      athlete_id: aid,
      lift: l,
      value: Number(d[l]),
      unit: "lb",
    }));
    if (rows.length === 0) return setMaxesMsg("Escribe al menos una marca.");
    const { error } = await supabase.from("maxes").upsert(rows, { onConflict: "athlete_id,lift" });
    setMaxesMsg(error ? "Error: " + error.message : "Marcas guardadas ✓");
  };

  const toggleArea = (a: BodyArea) =>
    setAreas((p) => (p.includes(a) ? p.filter((x) => x !== a) : [...p, a]));

  // El nivel se deduce del perfil (evita redundancia): solo la clase normal
  // tiene alumnos de niveles mixtos, así que el nivel se elige únicamente ahí.
  const changeProfileType = (v: Profile) => {
    setProfileType(v);
    if (v === "beginner") setLevel("beginner");
    else if (v === "competitor") setLevel("advanced");
    else setLevel("intermediate");
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setProfileType("class");
    setLevel("beginner");
    setAreas([]);
    setNotes("");
  };

  const startEdit = (a: Athlete) => {
    setEditingId(a.id);
    setName(a.name);
    setProfileType(a.profile_type);
    setLevel(a.level);
    setAreas(a.limitations ?? []);
    setNotes(a.notes ?? "");
    setMsg(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setMsg(null);
    const payload = {
      name: name.trim(),
      profile_type: profileType,
      level,
      limitations: areas,
      notes: notes.trim() || null,
    };
    if (editingId) {
      const { data, error } = await supabase
        .from("athletes")
        .update(payload)
        .eq("id", editingId)
        .select()
        .single();
      setSaving(false);
      if (error) return setMsg("Error: " + error.message);
      setAthletes((prev) => prev.map((x) => (x.id === editingId ? (data as Athlete) : x)));
      resetForm();
      setMsg("Cambios guardados ✓");
    } else {
      const { data, error } = await supabase
        .from("athletes")
        .insert({ club_id: clubId, ...payload })
        .select()
        .single();
      setSaving(false);
      if (error) return setMsg("Error: " + error.message);
      setAthletes((prev) => [data as Athlete, ...prev]);
      resetForm();
      setMsg("Alumno agregado ✓");
    }
  };

  const toggleActive = async (a: Athlete) => {
    const { error } = await supabase
      .from("athletes")
      .update({ active: !a.active })
      .eq("id", a.id);
    if (!error)
      setAthletes((prev) =>
        prev.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x))
      );
  };

  // Edición rápida de lesiones: activa/desactiva una zona y guarda al instante.
  const toggleInjury = async (a: Athlete, area: BodyArea) => {
    const current = a.limitations ?? [];
    const next = current.includes(area)
      ? current.filter((x) => x !== area)
      : [...current, area];
    setAthletes((prev) => prev.map((x) => (x.id === a.id ? { ...x, limitations: next } : x)));
    await supabase.from("athletes").update({ limitations: next }).eq("id", a.id);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      {/* Formulario */}
      <div className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-slate-900">
          {editingId ? "Editar alumno" : "Nuevo alumno"}
        </h2>
        <div className="space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre del alumno"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Perfil</label>
            <select
              value={profileType}
              onChange={(e) => changeProfileType(e.target.value as Profile)}
              className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            >
              {PROFILES.map((p) => (
                <option key={p} value={p}>
                  {PROFILE_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          {profileType === "class" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Nivel (dentro de la clase)
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as typeof level)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {LEVEL_LABEL[l]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Limitaciones (zonas a evitar)
            </label>
            <div className="flex flex-wrap gap-1">
              {AREAS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleArea(a)}
                  className={`rounded px-2 py-0.5 text-xs ${
                    areas.includes(a)
                      ? "bg-red-500 text-white"
                      : "bg-white text-slate-500 ring-1 ring-slate-200"
                  }`}
                >
                  {AREA_LABEL[a]}
                </button>
              ))}
            </div>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas (opcional)"
            rows={2}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving || !name.trim()}
              className="flex-1 rounded-lg bg-orange-600 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? "Guardando…" : editingId ? "Guardar cambios" : "Agregar alumno"}
            </button>
            {editingId && (
              <button
                onClick={resetForm}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
            )}
          </div>
          {msg && <p className="text-center text-xs text-slate-500">{msg}</p>}
        </div>
      </div>

      {/* Lista */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-700">
          Alumnos ({athletes.length})
        </div>
        {athletes.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Aún no hay alumnos. Agrega el primero.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {athletes.map((a) => (
              <li key={a.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${a.active ? "text-slate-800" : "text-slate-400 line-through"}`}>
                        {a.name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        {PROFILE_LABEL[a.profile_type]}
                      </span>
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] text-orange-700">
                        {LEVEL_LABEL[a.level]}
                      </span>
                    </div>
                    {a.limitations?.length > 0 ? (
                      <div className="mt-0.5 text-[11px] text-red-500">
                        Lesiones: {a.limitations.map((x) => AREA_LABEL[x]).join(", ")}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-slate-400">Sin lesiones</div>
                    )}
                    {a.notes && <div className="mt-0.5 text-[11px] text-slate-400">{a.notes}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => setMaxesOpenId(maxesOpenId === a.id ? null : a.id)}
                      className={`rounded border px-2 py-1 text-xs ${
                        maxesOpenId === a.id
                          ? "border-orange-400 bg-orange-50 text-orange-600"
                          : "border-slate-300 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      Marcas
                    </button>
                    <button
                      onClick={() => setInjuryOpenId(injuryOpenId === a.id ? null : a.id)}
                      className={`rounded border px-2 py-1 text-xs ${
                        injuryOpenId === a.id
                          ? "border-red-400 bg-red-50 text-red-600"
                          : "border-slate-300 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      Lesiones
                    </button>
                    <button
                      onClick={() => startEdit(a)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => toggleActive(a)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-500 hover:bg-slate-50"
                    >
                      {a.active ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </div>

                {injuryOpenId === a.id && (
                  <div className="mt-2 rounded-md bg-slate-50 p-2">
                    <p className="mb-1.5 text-[11px] text-slate-500">
                      Toca una zona para marcar/quitar lesión (se guarda al instante):
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {AREAS.map((area) => {
                        const on = (a.limitations ?? []).includes(area);
                        return (
                          <button
                            key={area}
                            onClick={() => toggleInjury(a, area)}
                            className={`rounded px-2 py-0.5 text-xs ${
                              on
                                ? "bg-red-500 text-white"
                                : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {AREA_LABEL[area]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {maxesOpenId === a.id && (
                  <div className="mt-2 rounded-md bg-slate-50 p-3">
                    <p className="mb-2 text-[11px] text-slate-500">Marcas (1RM) en lb:</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {LIFTS.map((l) => (
                        <label key={l} className="text-xs">
                          <span className="block text-slate-500">{l}</span>
                          <input
                            type="number"
                            value={maxesDraft[a.id]?.[l] ?? ""}
                            onChange={(e) => setMax(a.id, l, e.target.value)}
                            placeholder="—"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        </label>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        onClick={() => saveMaxes(a.id)}
                        className="rounded-md bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
                      >
                        Guardar marcas
                      </button>
                      {maxesMsg && <span className="text-xs text-slate-500">{maxesMsg}</span>}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
