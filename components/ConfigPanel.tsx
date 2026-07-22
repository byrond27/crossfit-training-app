"use client";

import type {
  GenerationConfig,
  Modality,
  MovementPattern,
  Profile,
  Horizon,
  GenerationMode,
} from "@/lib/types";
import { MODALITY_LABEL, PATTERN_LABEL, PROFILE_LABEL } from "@/lib/labels";

interface Props {
  config: GenerationConfig;
  setConfig: (c: GenerationConfig) => void;
  onGenerate: () => void;
}

const PROFILES: Profile[] = ["class", "competitor", "beginner"];
const HORIZONS: { value: Horizon; label: string }[] = [
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
];
const DURATIONS = [45, 60, 75, 90];
const MODALITIES: Modality[] = ["M", "G", "W"];
const PATTERNS = Object.keys(PATTERN_LABEL) as MovementPattern[];

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  render,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render: (v: T) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o)}
          onClick={() => onChange(o)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            value === o
              ? "bg-slate-900 text-white"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function ConfigPanel({ config, setConfig, onGenerate }: Props) {
  const update = (patch: Partial<GenerationConfig>) => setConfig({ ...config, ...patch });

  // El atleta competidor no se rige por tiempo: se programa según la rutina.
  const isCompetitor = config.profile === "competitor";

  const changeProfile = (p: Profile) => {
    update({
      profile: p,
      durationMin: p === "competitor" ? 120 : config.durationMin >= 120 ? 60 : config.durationMin,
    });
  };

  return (
    <div className="space-y-5">
      <Field label="Perfil de atleta">
        <Segmented
          options={PROFILES}
          value={config.profile}
          onChange={changeProfile}
          render={(v) => PROFILE_LABEL[v]}
        />
      </Field>

      <Field label="Horizonte">
        <Segmented
          options={HORIZONS.map((h) => h.value)}
          value={config.horizon}
          onChange={(v) => update({ horizon: v })}
          render={(v) => HORIZONS.find((h) => h.value === v)!.label}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Duración">
          {isCompetitor ? (
            <div className="rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-500">
              Sin límite (según la rutina)
            </div>
          ) : (
            <select
              value={config.durationMin}
              onChange={(e) => update({ durationMin: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d} min
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Días / semana">
          <select
            value={config.trainingDaysPerWeek}
            onChange={(e) => update({ trainingDaysPerWeek: Number(e.target.value) })}
            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
          >
            {[3, 4, 5, 6].map((d) => (
              <option key={d} value={d}>
                {d} días
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Modo de generación">
        <Segmented
          options={["auto", "guided"] as GenerationMode[]}
          value={config.mode}
          onChange={(v) => update({ mode: v })}
          render={(v) => (v === "auto" ? "Automático" : "Guiado")}
        />
      </Field>

      {config.mode === "guided" && (
        <div className="space-y-3 rounded-lg bg-orange-50 p-3">
          <p className="text-xs text-orange-800">
            Elige el foco y el motor arma todo alrededor (calentamiento, WOD y estiramientos).
          </p>
          <Field label="Modalidad a enfatizar">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => update({ focusModality: null })}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  !config.focusModality ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"
                }`}
              >
                Ninguna
              </button>
              {MODALITIES.map((m) => (
                <button
                  key={m}
                  onClick={() => update({ focusModality: m })}
                  className={`rounded-md px-2.5 py-1 text-xs ${
                    config.focusModality === m
                      ? "bg-slate-900 text-white"
                      : "bg-white ring-1 ring-slate-200"
                  }`}
                >
                  {MODALITY_LABEL[m]}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Patrón / movimiento a enfatizar">
            <select
              value={config.focusPattern ?? ""}
              onChange={(e) =>
                update({ focusPattern: (e.target.value || null) as MovementPattern | null })
              }
              className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">Ninguno</option>
              {PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {PATTERN_LABEL[p]}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <p className="text-xs text-slate-400">
        Las limitaciones por lesión se configuran en el perfil de cada alumno (sección Alumnos).
      </p>

      <button
        onClick={onGenerate}
        className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
      >
        Generar programación
      </button>
    </div>
  );
}
