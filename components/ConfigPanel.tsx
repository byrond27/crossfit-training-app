"use client";

import { useState } from "react";
import type {
  BodyArea,
  GenerationConfig,
  Modality,
  MovementPattern,
  Profile,
  Horizon,
  GenerationMode,
} from "@/lib/types";
import {
  AREA_LABEL,
  MODALITY_LABEL,
  PATTERN_LABEL,
  PROFILE_LABEL,
} from "@/lib/labels";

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
const DURATIONS = [45, 60, 75, 90, 120];
const AREAS = Object.keys(AREA_LABEL) as BodyArea[];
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
  const [clientName, setClientName] = useState("");
  const [clientAreas, setClientAreas] = useState<BodyArea[]>([]);

  const update = (patch: Partial<GenerationConfig>) => setConfig({ ...config, ...patch });

  const toggleClientArea = (a: BodyArea) =>
    setClientAreas((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const addLimitation = () => {
    if (!clientName.trim() || clientAreas.length === 0) return;
    update({
      limitations: [
        ...config.limitations,
        { clientName: clientName.trim(), areas: clientAreas },
      ],
    });
    setClientName("");
    setClientAreas([]);
  };

  const removeLimitation = (i: number) =>
    update({ limitations: config.limitations.filter((_, idx) => idx !== i) });

  return (
    <div className="space-y-5">
      <Field label="Perfil de atleta">
        <Segmented
          options={PROFILES}
          value={config.profile}
          onChange={(v) => update({ profile: v })}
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
        <Field label="Duración (min)">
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
        </Field>
        <Field label="Días / semana">
          <select
            value={config.trainingDaysPerWeek}
            onChange={(e) => update({ trainingDaysPerWeek: Number(e.target.value) })}
            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
          >
            {[2, 3, 4, 5, 6].map((d) => (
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

      <Field label="Limitaciones por cliente">
        <div className="space-y-2">
          {config.limitations.length > 0 && (
            <ul className="space-y-1">
              {config.limitations.map((l, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-md bg-slate-100 px-2.5 py-1.5 text-sm"
                >
                  <span>
                    <span className="font-medium">{l.clientName}</span>{" "}
                    <span className="text-slate-500">
                      ({l.areas.map((a) => AREA_LABEL[a]).join(", ")})
                    </span>
                  </span>
                  <button
                    onClick={() => removeLimitation(i)}
                    className="text-slate-400 hover:text-red-500"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Nombre del cliente"
            className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm"
          />
          <div className="flex flex-wrap gap-1">
            {AREAS.map((a) => (
              <button
                key={a}
                onClick={() => toggleClientArea(a)}
                className={`rounded px-2 py-0.5 text-xs ${
                  clientAreas.includes(a)
                    ? "bg-red-500 text-white"
                    : "bg-white text-slate-500 ring-1 ring-slate-200"
                }`}
              >
                {AREA_LABEL[a]}
              </button>
            ))}
          </div>
          <button
            onClick={addLimitation}
            disabled={!clientName.trim() || clientAreas.length === 0}
            className="w-full rounded-md border border-slate-300 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            + Agregar limitación
          </button>
        </div>
      </Field>

      <button
        onClick={onGenerate}
        className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
      >
        Generar programación
      </button>
    </div>
  );
}
