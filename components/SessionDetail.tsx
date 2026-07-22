"use client";

import type {
  BlockItem,
  Profile,
  ScaledPrescription,
  Session,
  SimpleBlock,
} from "@/lib/types";
import { itemText, exerciseDescription, exerciseName, exerciseVideo } from "@/lib/render";
import { SCALE_LABEL } from "@/lib/labels";
import { alternativesFor } from "@/lib/engine";
import { getExercise } from "@/lib/exercises";

type QtyField = "reps" | "distance" | "calories";

interface Props {
  session: Session;
  limitationAreas: string[];
  onSwap: (sessionId: string, levelIndex: number, itemIndex: number, newId: string) => void;
  onQty: (
    sessionId: string,
    levelIndex: number,
    itemIndex: number,
    field: QtyField,
    value: number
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
      <h4 className="mb-2 font-semibold text-slate-800">{block.title}</h4>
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

// Editor de un ejercicio del WOD: cantidad (input) + ejercicio (dropdown siempre visible).
function ItemEditor({
  it,
  onSwap,
  onQty,
  profile,
  limitationAreas,
}: {
  it: BlockItem;
  onSwap: (newId: string) => void;
  onQty: (field: QtyField, value: number) => void;
  profile: Profile;
  limitationAreas: string[];
}) {
  const ex = getExercise(it.exerciseId);
  const alts = alternativesFor(it.exerciseId, profile, limitationAreas);

  const field: QtyField | null =
    it.reps !== undefined
      ? "reps"
      : it.distance !== undefined
      ? "distance"
      : it.calories !== undefined
      ? "calories"
      : null;
  const qtyVal = it.reps ?? it.distance ?? it.calories ?? 0;
  const unit = it.distance !== undefined ? "m" : it.calories !== undefined ? "cal" : "";

  return (
    <li className="flex flex-wrap items-center gap-1.5">
      {field && (
        <span className="flex items-center gap-0.5">
          <input
            type="number"
            value={qtyVal}
            min={1}
            onChange={(e) => onQty(field, Number(e.target.value))}
            className="no-print w-14 rounded-md border border-slate-300 px-1.5 py-1 text-sm"
            aria-label="cantidad"
          />
          {unit && <span className="text-[11px] text-slate-400">{unit}</span>}
        </span>
      )}
      <select
        value={it.exerciseId}
        onChange={(e) => onSwap(e.target.value)}
        className="no-print min-w-[150px] flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
        aria-label="ejercicio"
      >
        <option value={it.exerciseId}>{ex?.name ?? it.exerciseId}</option>
        {alts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      {it.load && <span className="w-full text-[11px] text-slate-400">{it.load}</span>}
      {/* Versión para imprimir (sin controles) */}
      <span className="hidden text-sm print:inline">{itemText(it)}</span>
    </li>
  );
}

function ScalingView({
  scaling,
  levelIndex,
  limitationAreas,
  profile,
  onSwap,
  onQty,
}: {
  scaling: ScaledPrescription;
  levelIndex: number;
  limitationAreas: string[];
  profile: Profile;
  onSwap: (levelIndex: number, itemIndex: number, newId: string) => void;
  onQty: (levelIndex: number, itemIndex: number, field: QtyField, value: number) => void;
}) {
  const isRx = scaling.level === "Rx";
  return (
    <div
      className={`rounded-lg border p-3 ${
        isRx ? "border-orange-300 bg-orange-50/60" : "border-slate-200 bg-slate-50/60"
      }`}
    >
      <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        {SCALE_LABEL[scaling.level]}
      </div>
      <ul className="space-y-2">
        {scaling.items.map((it, i) => (
          <ItemEditor
            key={i}
            it={it}
            profile={profile}
            limitationAreas={limitationAreas}
            onSwap={(newId) => onSwap(levelIndex, i, newId)}
            onQty={(field, value) => onQty(levelIndex, i, field, value)}
          />
        ))}
      </ul>
      {scaling.note && <p className="mt-2 text-xs text-slate-500">{scaling.note}</p>}
    </div>
  );
}

export default function SessionDetail({ session, limitationAreas, onSwap, onQty }: Props) {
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
      {session.weightlifting && <SimpleBlockView block={session.weightlifting} />}
      {session.skill && <SimpleBlockView block={session.skill} />}
      {session.strength && <SimpleBlockView block={session.strength} />}

      {wod && (
        <div className="print-break rounded-lg border-2 border-orange-300 bg-white p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-lg font-bold text-slate-900">WOD (Conditioning)</h4>
            <span className="rounded-md bg-slate-900 px-2.5 py-1 text-sm font-semibold text-white">
              {wod.headline}
            </span>
          </div>
          <p className="no-print mb-2 text-xs text-slate-400">
            Edita la cantidad en el recuadro y cambia el ejercicio en el menú de cada línea.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {wod.scalings.map((sc, li) => (
              <ScalingView
                key={sc.level}
                scaling={sc}
                levelIndex={li}
                limitationAreas={limitationAreas}
                profile={session.profile}
                onSwap={(levelIndex, itemIndex, newId) =>
                  onSwap(session.id, levelIndex, itemIndex, newId)
                }
                onQty={(levelIndex, itemIndex, field, value) =>
                  onQty(session.id, levelIndex, itemIndex, field, value)
                }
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
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-800">{exerciseName(id)}</span>
                  <a
                    href={exerciseVideo(id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-600 hover:bg-red-100"
                  >
                    ▶ Ver video
                  </a>
                </div>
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
  add(session.weightlifting);
  add(session.skill);
  add(session.strength);
  add(session.cooldown);
  session.wod?.scalings[0]?.items.forEach((i) => ids.add(i.exerciseId));
  return Array.from(ids);
}
