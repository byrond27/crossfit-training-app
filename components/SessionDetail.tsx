"use client";

import { useState } from "react";
import type {
  BlockItem,
  ClientLimitation,
  Profile,
  ScaledPrescription,
  Session,
  SimpleBlock,
} from "@/lib/types";
import { itemText, exerciseDescription, exerciseName } from "@/lib/render";
import { FORMAT_LABEL, SCALE_LABEL } from "@/lib/labels";
import { alternativesFor } from "@/lib/engine";
import { getExercise } from "@/lib/exercises";

interface Props {
  session: Session;
  limitationAreas: string[];
  onSwap: (sessionId: string, itemIndex: number, newId: string) => void;
  onReps: (
    sessionId: string,
    levelIndex: number,
    itemIndex: number,
    reps: number
  ) => void;
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800">
      {children}
    </span>
  );
}

function SimpleBlockView({ block }: { block: SimpleBlock }) {
  return (
    <div className="print-break rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h4 className="font-semibold text-slate-800">{block.title}</h4>
      </div>
      <ul className="space-y-1.5">
        {block.items.map((it, i) => (
          <li key={i} className="text-sm text-slate-700">
            <span className="font-medium">{itemText(it)}</span>
          </li>
        ))}
      </ul>
      {block.note && <p className="mt-2 text-xs text-slate-500">{block.note}</p>}
    </div>
  );
}

function ScalingView({
  sessionId,
  scaling,
  levelIndex,
  editable,
  limitationAreas,
  profile,
  onSwap,
  onReps,
}: {
  sessionId: string;
  scaling: ScaledPrescription;
  levelIndex: number;
  editable: boolean;
  limitationAreas: string[];
  profile: Profile;
  onSwap: Props["onSwap"];
  onReps: Props["onReps"];
}) {
  const isRx = scaling.level === "Rx";
  return (
    <div
      className={`rounded-lg border p-3 ${
        isRx ? "border-orange-300 bg-orange-50/50" : "border-slate-200 bg-slate-50/50"
      }`}
    >
      <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        {SCALE_LABEL[scaling.level]}
      </div>
      <ul className="space-y-1.5">
        {scaling.items.map((it: BlockItem, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 text-sm text-slate-800">
            {editable && it.reps !== undefined ? (
              <input
                type="number"
                value={it.reps}
                min={1}
                onChange={(e) => onReps(sessionId, levelIndex, i, Number(e.target.value))}
                className="no-print w-14 rounded border border-slate-300 px-1.5 py-0.5 text-sm"
              />
            ) : null}
            <span className="font-medium">{itemText(it)}</span>
            {editable && isRx ? (
              <SwapControl
                sessionId={sessionId}
                itemIndex={i}
                currentId={it.exerciseId}
                profile={profile}
                limitationAreas={limitationAreas}
                onSwap={onSwap}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {scaling.note && <p className="mt-2 text-xs text-slate-500">{scaling.note}</p>}
    </div>
  );
}

function SwapControl({
  sessionId,
  itemIndex,
  currentId,
  profile,
  limitationAreas,
  onSwap,
}: {
  sessionId: string;
  itemIndex: number;
  currentId: string;
  profile: Profile;
  limitationAreas: string[];
  onSwap: Props["onSwap"];
}) {
  const [open, setOpen] = useState(false);
  const alts = alternativesFor(currentId, profile, limitationAreas);
  if (alts.length === 0) return null;
  return (
    <span className="no-print relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
        title="Cambiar ejercicio"
      >
        cambiar ▾
      </button>
      {open && (
        <select
          autoFocus
          className="ml-1 rounded border border-slate-300 px-1 py-0.5 text-xs"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              onSwap(sessionId, itemIndex, e.target.value);
              setOpen(false);
            }
          }}
        >
          <option value="" disabled>
            Elegir…
          </option>
          {alts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      )}
    </span>
  );
}

export default function SessionDetail({
  session,
  limitationAreas,
  onSwap,
  onReps,
}: Props) {
  if (session.isRest) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        <div className="text-lg font-semibold text-slate-700">Día de descanso</div>
        <p className="mt-1 text-sm">Recuperación activa opcional: movilidad y caminata suave.</p>
      </div>
    );
  }

  const wod = session.wod;

  return (
    <div className="print-full space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold text-slate-900">{session.dayName}</h3>
          <span className="text-sm text-slate-400">·</span>
          <span className="text-sm text-slate-600">{session.title}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Tag>{session.durationMin} min</Tag>
          {session.focusTags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      </div>

      {session.warmup && <SimpleBlockView block={session.warmup} />}
      {session.strength && <SimpleBlockView block={session.strength} />}
      {session.skill && <SimpleBlockView block={session.skill} />}

      {wod && (
        <div className="print-break rounded-lg border-2 border-orange-300 bg-white p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-lg font-bold text-slate-900">WOD</h4>
            <span className="rounded-md bg-slate-900 px-2.5 py-1 text-sm font-semibold text-white">
              {FORMAT_LABEL[wod.format]} · {wod.headline}
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {wod.scalings.map((sc, li) => (
              <ScalingView
                key={sc.level}
                sessionId={session.id}
                scaling={sc}
                levelIndex={li}
                editable={li === 0}
                limitationAreas={limitationAreas}
                profile={session.profile}
                onSwap={onSwap}
                onReps={onReps}
              />
            ))}
          </div>
          {wod.rationale.length > 0 && (
            <div className="no-print mt-3 rounded-md bg-slate-50 p-2.5">
              <p className="text-xs font-semibold text-slate-500">Por qué el motor eligió esto</p>
              <ul className="mt-1 list-inside list-disc text-xs text-slate-500">
                {wod.rationale.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {session.cooldown && <SimpleBlockView block={session.cooldown} />}

      {/* Explicación de movimientos (nombre en inglés + descripción en español) */}
      <details className="no-print rounded-lg border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-600">
          Ver explicación de los movimientos
        </summary>
        <div className="mt-2 space-y-2">
          {uniqueExerciseIds(session).map((id) => (
            <div key={id} className="flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] font-bold text-slate-400">
                {getExercise(id)?.modality ?? "?"}
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800">{exerciseName(id)}</div>
                <div className="text-xs text-slate-500">{exerciseDescription(id)}</div>
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function uniqueExerciseIds(session: Session): string[] {
  const ids = new Set<string>();
  const add = (b?: SimpleBlock) => b?.items.forEach((i) => ids.add(i.exerciseId));
  add(session.warmup);
  add(session.strength);
  add(session.skill);
  add(session.cooldown);
  session.wod?.scalings[0]?.items.forEach((i) => ids.add(i.exerciseId));
  return Array.from(ids);
}
