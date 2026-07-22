"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EXERCISES, getExercise } from "@/lib/exercises";
import { muscleLoad, analyzeLoad, type LogEntry } from "@/lib/analysis";
import type { Plan } from "@/lib/types";

interface Athlete {
  id: string;
  name: string;
  profile_type: string;
  level: string;
}

interface Program {
  id: string;
  name: string;
  plan: Plan | null;
  session_date: string | null;
  scope: string;
}

const METRICS = [
  { value: "time", label: "Tiempo", unit: "min" },
  { value: "load", label: "Carga", unit: "kg" },
  { value: "reps", label: "Reps", unit: "reps" },
  { value: "rounds", label: "Rondas", unit: "rondas" },
];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultMetricFor(exerciseId: string): string {
  const ex = getExercise(exerciseId);
  if (!ex) return "load";
  const weighted = ["barbell", "dumbbell", "kettlebell", "wall_ball"];
  if (ex.rx || ex.equipment.some((e) => weighted.includes(e))) return "load";
  if (ex.modality === "M") return "time";
  return "reps";
}

function programExerciseIds(plan: Plan | null): string[] {
  if (!plan) return [];
  const ids = new Set<string>();
  for (const w of plan.weeks) {
    for (const s of w.sessions) {
      s.weightlifting?.items.forEach((i) => ids.add(i.exerciseId));
      s.skill?.items.forEach((i) => ids.add(i.exerciseId));
      s.strength?.items.forEach((i) => ids.add(i.exerciseId));
      s.wod?.scalings[0]?.items.forEach((i) => ids.add(i.exerciseId));
    }
  }
  return Array.from(ids);
}

interface Entry {
  metric: string;
  value: string;
}

export default function TrackingManager({
  clubId,
  athletes,
  logs: initialLogs,
  programs,
}: {
  clubId: string;
  athletes: Athlete[];
  logs: LogEntry[];
  programs: Program[];
}) {
  const supabase = createClient();
  const [date, setDate] = useState(today());
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs);

  const [programId, setProgramId] = useState<string>(
    () => programs.find((p) => p.session_date === today())?.id ?? programs[0]?.id ?? ""
  );
  const selectedProgram = programs.find((p) => p.id === programId);
  const tiedIds = useMemo(
    () => programExerciseIds(selectedProgram?.plan ?? null),
    [selectedProgram]
  );

  const [athleteId, setAthleteId] = useState(athletes[0]?.id ?? "");
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Al cambiar el programa (o el atleta), reinicia las filas de registro.
  useEffect(() => {
    const init: Record<string, Entry> = {};
    for (const id of tiedIds) init[id] = { metric: defaultMetricFor(id), value: "" };
    setEntries(init);
    setMsg(null);
  }, [tiedIds, athleteId]);

  const load = useMemo(() => muscleLoad(logs), [logs]);
  const analysis = useMemo(() => analyzeLoad(load), [load]);
  const maxCount = analysis.ranked[0]?.count ?? 1;

  const setEntry = (id: string, patch: Partial<Entry>) =>
    setEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const toggle = async (aId: string) => {
    const next = !(present[aId] ?? false);
    setPresent((p) => ({ ...p, [aId]: next }));
    await supabase.from("attendance").upsert(
      {
        club_id: clubId,
        athlete_id: aId,
        session_date: date,
        present: next,
        program_id: selectedProgram?.id ?? null,
      },
      { onConflict: "athlete_id,session_date" }
    );
  };

  const saveAll = async () => {
    if (!athleteId) return;
    const rows = tiedIds
      .filter((id) => (entries[id]?.value ?? "") !== "")
      .map((id) => {
        const ex = getExercise(id);
        const metric = entries[id]?.metric ?? defaultMetricFor(id);
        const unit = METRICS.find((m) => m.value === metric)?.unit ?? "";
        return {
          club_id: clubId,
          athlete_id: athleteId,
          session_date: date,
          program_id: selectedProgram?.id ?? null,
          exercise_id: id,
          muscles: ex?.muscles ?? [],
          metric,
          value: Number(entries[id]!.value),
          unit,
        };
      });
    if (rows.length === 0) {
      setMsg("Escribe al menos un valor.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("results").insert(rows);
    setSaving(false);
    if (error) return setMsg("Error: " + error.message);
    setLogs((prev) => [
      ...rows.map((r) => ({
        exercise_id: r.exercise_id,
        muscles: r.muscles,
        session_date: r.session_date,
      })),
      ...prev,
    ]);
    setEntries((prev) => {
      const n = { ...prev };
      for (const id of tiedIds) if (n[id]) n[id] = { ...n[id], value: "" };
      return n;
    });
    setMsg(`${rows.length} registro(s) guardado(s) ✓`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        {/* Programa del día */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Programación del día
          </label>
          {programs.length === 0 ? (
            <p className="text-sm text-slate-400">
              No hay programaciones aprobadas. Aprueba una en la sección Programas para registrar
              sobre ella.
            </p>
          ) : (
            <>
              <select
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.session_date ? `· ${p.session_date}` : ""}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {/* Asistencia */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Asistencia</h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-slate-300 px-2 py-1 text-sm"
            />
          </div>
          {athletes.length === 0 ? (
            <p className="text-sm text-slate-400">
              No hay alumnos. Agrégalos en la sección Alumnos.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {athletes.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-700">{a.name}</span>
                  <button
                    onClick={() => toggle(a.id)}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      present[a.id] ? "bg-green-600 text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {present[a.id] ? "Presente ✓" : "Marcar"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Registro por ejercicio (toda la sesión de una vez) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 font-semibold text-slate-900">Registrar resultados</h2>
          <p className="mb-3 text-xs text-slate-400">
            Registra los resultados del alumno para cada ejercicio de la programación del día.
          </p>

          <select
            value={athleteId}
            onChange={(e) => setAthleteId(e.target.value)}
            className="mb-3 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          >
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          {tiedIds.length === 0 ? (
            <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-400">
              Selecciona una programación aprobada arriba para registrar por ejercicio.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                {tiedIds.map((id) => {
                  const e = entries[id] ?? { metric: defaultMetricFor(id), value: "" };
                  return (
                    <div key={id} className="flex items-center gap-2">
                      <span className="flex-1 truncate text-sm text-slate-700" title={getExercise(id)?.name}>
                        {getExercise(id)?.name ?? id}
                      </span>
                      <select
                        value={e.metric}
                        onChange={(ev) => setEntry(id, { metric: ev.target.value })}
                        className="rounded-md border border-slate-300 px-1.5 py-1 text-xs"
                      >
                        {METRICS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={e.value}
                        onChange={(ev) => setEntry(id, { value: ev.target.value })}
                        placeholder="—"
                        className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm"
                      />
                    </div>
                  );
                })}
              </div>
              <button
                onClick={saveAll}
                disabled={saving}
                className="mt-3 w-full rounded-lg bg-orange-600 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar resultados"}
              </button>
            </>
          )}
          {msg && <p className="mt-2 text-center text-xs text-slate-500">{msg}</p>}
        </div>
      </div>

      {/* Análisis anti-sobrecarga */}
      <div className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Carga muscular (últimos registros)</h2>
        <p className="mb-3 text-xs text-slate-500">
          Basado en lo realmente registrado. El motor evita sobrecargar lo más trabajado.
        </p>
        {analysis.ranked.length === 0 ? (
          <p className="text-sm text-slate-400">
            Aún no hay registros. Guarda resultados para ver el análisis.
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              {analysis.ranked.slice(0, 10).map((r) => (
                <div key={r.muscle} className="flex items-center gap-2">
                  <span className="w-32 shrink-0 text-xs text-slate-600">{r.muscle}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded bg-slate-100">
                    <div
                      className={`h-full ${
                        analysis.overloaded.includes(r.muscle) ? "bg-red-500" : "bg-orange-400"
                      }`}
                      style={{ width: `${(r.count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-xs text-slate-500">{r.count}</span>
                </div>
              ))}
            </div>
            {analysis.overloaded.length > 0 && (
              <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
                <span className="font-semibold">Muy cargado:</span>{" "}
                {analysis.overloaded.join(", ")}. Conviene darle descanso esta semana.
              </div>
            )}
            {analysis.underworked.length > 0 && (
              <div className="mt-2 rounded-md bg-green-50 p-3 text-sm text-green-700">
                <span className="font-semibold">Para la próxima:</span> priorizar{" "}
                {analysis.underworked.join(", ")}.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
