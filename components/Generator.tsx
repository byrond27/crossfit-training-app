"use client";

import { useEffect, useMemo, useState } from "react";
import ConfigPanel from "@/components/ConfigPanel";
import SessionDetail from "@/components/SessionDetail";
import { generatePlan, regenerateWeek } from "@/lib/engine";
import { exportPlanToExcel } from "@/lib/excel";
import { FORMAT_LABEL, PROFILE_LABEL } from "@/lib/labels";
import { createClient } from "@/lib/supabase/client";
import type { BodyArea, GenerationConfig, Level, Plan, Profile, Session, WeekPlan } from "@/lib/types";

export interface AthleteOption {
  id: string;
  name: string;
  profile_type: Profile;
  level: string;
  limitations: BodyArea[];
}

const DEFAULT_CONFIG: GenerationConfig = {
  profile: "class",
  horizon: "week",
  durationMin: 60,
  mode: "auto",
  trainingDaysPerWeek: 5,
  focusModality: null,
  focusPattern: null,
  limitations: [],
  seed: 1,
};

function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000_000);
}

function firstTrainingId(week?: WeekPlan): string | null {
  if (!week) return null;
  const s = week.sessions.find((x) => !x.isRest);
  return s?.id ?? week.sessions[0]?.id ?? null;
}

export default function Generator({
  clubId,
  athletes = [],
}: {
  clubId?: string;
  athletes?: AthleteOption[];
}) {
  const supabase = createClient();
  const [config, setConfig] = useState<GenerationConfig>(DEFAULT_CONFIG);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [activeWeek, setActiveWeek] = useState(0);
  const [activeDayId, setActiveDayId] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [athleteId, setAthleteId] = useState("");

  const limitationAreas = useMemo(
    () => Array.from(new Set((plan?.config ?? config).limitations.flatMap((l) => l.areas))),
    [plan, config]
  );

  // Genera aplicando, si hay un alumno seleccionado, su perfil y limitaciones.
  const doGenerate = (cfg: GenerationConfig, aId: string) => {
    const athlete = athletes.find((a) => a.id === aId);
    const eff: GenerationConfig = athlete
      ? {
          ...cfg,
          profile: athlete.profile_type,
          level: athlete.level as Level,
          limitations: athlete.limitations?.length
            ? [{ clientName: athlete.name, areas: athlete.limitations }]
            : [],
        }
      : { ...cfg, level: undefined, limitations: [] };
    const withSeed = { ...eff, seed: randomSeed() };
    const p = generatePlan(withSeed);
    setConfig(withSeed);
    setPlan(p);
    setActiveWeek(0);
    setActiveDayId(firstTrainingId(p.weeks[0]));
    setSaveMsg(null);
  };

  const runGenerate = (cfg: GenerationConfig) => doGenerate(cfg, athleteId);

  useEffect(() => {
    doGenerate(DEFAULT_CONFIG, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegenerateWeek = () => {
    if (!plan) return;
    const updated = regenerateWeek(plan, activeWeek, randomSeed());
    setPlan(updated);
    setActiveDayId(firstTrainingId(updated.weeks[activeWeek]));
  };

  const handleSave = async () => {
    if (!plan || !clubId) return;
    setSaveMsg("Guardando…");
    const athlete = athletes.find((a) => a.id === athleteId);
    const { error } = await supabase.from("saved_programs").insert({
      club_id: clubId,
      name: athlete ? `Programación · ${athlete.name}` : "Programación de clase",
      config: plan.config,
      plan,
      scope: athlete ? "athlete" : "class",
      athlete_id: athlete ? athlete.id : null,
      session_date: new Date().toISOString().slice(0, 10),
    });
    setSaveMsg(error ? `Error: ${error.message}` : "Guardada ✓");
  };

  const mutateSession = (sessionId: string, updater: (s: Session) => Session) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        weeks: prev.weeks.map((w) => ({
          ...w,
          sessions: w.sessions.map((s) => (s.id === sessionId ? updater(s) : s)),
        })),
      };
    });
  };

  const handleSwap = (
    sessionId: string,
    levelIndex: number,
    itemIndex: number,
    newId: string
  ) => {
    mutateSession(sessionId, (s) => {
      if (!s.wod) return s;
      return {
        ...s,
        wod: {
          ...s.wod,
          scalings: s.wod.scalings.map((sc, li) =>
            li === levelIndex
              ? {
                  ...sc,
                  items: sc.items.map((it, i) =>
                    i === itemIndex ? { ...it, exerciseId: newId } : it
                  ),
                }
              : sc
          ),
        },
      };
    });
  };

  const handleQty = (
    sessionId: string,
    levelIndex: number,
    itemIndex: number,
    field: "reps" | "distance" | "calories",
    value: number
  ) => {
    mutateSession(sessionId, (s) => {
      if (!s.wod) return s;
      return {
        ...s,
        wod: {
          ...s.wod,
          scalings: s.wod.scalings.map((sc, li) =>
            li === levelIndex
              ? {
                  ...sc,
                  items: sc.items.map((it, i) =>
                    i === itemIndex ? { ...it, [field]: value } : it
                  ),
                }
              : sc
          ),
        },
      };
    });
  };

  const week = plan?.weeks[activeWeek];
  const activeSession =
    week?.sessions.find((s) => s.id === activeDayId) ?? week?.sessions[0];
  const isMonth = plan?.config.horizon === "month";
  const isDay = plan?.config.horizon === "day";

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[320px_1fr]">
      <aside className="no-print h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
        <ConfigPanel
          config={config}
          setConfig={setConfig}
          onGenerate={() => runGenerate(config)}
        />
      </aside>

      <section className="space-y-4">
        <div className="no-print flex flex-wrap items-center gap-2">
          {athletes.length > 0 && (
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
              Para:
              <select
                value={athleteId}
                onChange={(e) => {
                  setAthleteId(e.target.value);
                  doGenerate(config, e.target.value);
                }}
                className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              >
                <option value="">Clase (general)</option>
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {PROFILE_LABEL[a.profile_type]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            onClick={() => runGenerate(config)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ↻ Nueva variación
          </button>
          {clubId && (
            <button
              onClick={handleSave}
              className="rounded-md border border-orange-300 px-3 py-1.5 text-sm font-medium text-orange-700 hover:bg-orange-50"
            >
              Guardar programación
            </button>
          )}
          <button
            onClick={() => plan && exportPlanToExcel(plan)}
            className="rounded-md border border-green-300 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-50"
          >
            Exportar Excel
          </button>
          <button
            onClick={() => window.print()}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Imprimir / PDF
          </button>
          {saveMsg && <span className="text-sm text-slate-500">{saveMsg}</span>}
        </div>

        {!plan || !week ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center text-slate-400">
            Configura y genera una programación.
          </div>
        ) : (
          <>
            {isMonth && (
              <div className="no-print flex flex-wrap items-center gap-2">
                {plan.weeks.map((w, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setActiveWeek(i);
                      setActiveDayId(firstTrainingId(plan.weeks[i]));
                    }}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                      activeWeek === i
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Semana {i + 1}
                  </button>
                ))}
                <button
                  onClick={handleRegenerateWeek}
                  className="ml-auto rounded-md border border-orange-300 px-3 py-1.5 text-sm font-medium text-orange-700 hover:bg-orange-50"
                >
                  ↻ Regenerar esta semana
                </button>
              </div>
            )}

            {!isDay && (
              <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {week.sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveDayId(s.id)}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      activeDayId === s.id
                        ? "border-orange-400 bg-orange-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-800">{s.dayName}</div>
                    {s.isRest ? (
                      <div className="mt-1 text-[11px] text-slate-400">Descanso</div>
                    ) : (
                      <div className="mt-1 text-[11px] text-slate-500">
                        {s.wod ? FORMAT_LABEL[s.wod.format] : s.title}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {activeSession && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <SessionDetail
                  session={activeSession}
                  limitationAreas={limitationAreas}
                  onSwap={handleSwap}
                  onQty={handleQty}
                />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
