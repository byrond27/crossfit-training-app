import {
  EXERCISES,
  getExercise,
  SCALING,
} from "./exercises";
import { mulberry32, pick, shuffle, type Rng } from "./rng";
import { DAY_NAMES, MODALITY_LABEL, PATTERN_LABEL, TIME_DOMAIN_LABEL } from "./labels";
import type {
  BlockItem,
  Exercise,
  GenerationConfig,
  Level,
  Modality,
  MovementPattern,
  Plan,
  Profile,
  ScaledPrescription,
  Session,
  SimpleBlock,
  TimeDomain,
  WeekPlan,
  WodBlock,
  WodFormat,
} from "./types";

// ---------------------------------------------------------------------------
// Estado de historial: recuerda cuándo se usó por última vez cada modalidad,
// patrón, dominio de tiempo y ejercicio, para forzar variedad a lo largo del
// tiempo (no solo dentro de una semana).
// ---------------------------------------------------------------------------
interface History {
  day: number;
  modality: Record<string, number>;
  pattern: Record<string, number>;
  timeDomain: Record<string, number>;
  exercise: Record<string, number>;
  lastModality?: Modality;
  lastTimeDomain?: TimeDomain;
  lastHeavyPattern?: MovementPattern;
}

function newHistory(): History {
  return { day: 0, modality: {}, pattern: {}, timeDomain: {}, exercise: {} };
}

function gap(map: Record<string, number>, key: string, day: number): number {
  const last = map[key];
  if (last === undefined) return 99; // nunca usado => máxima variedad
  return day - last;
}

// ---------------------------------------------------------------------------
// Filtros de elegibilidad
// ---------------------------------------------------------------------------
function allowedForProfile(ex: Exercise, profile: Profile): boolean {
  if (profile === "beginner") {
    if (ex.highSkill) return false;
    if (ex.level === "advanced") return false;
  }
  return true;
}

const LEVEL_RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

function profileLevel(profile: Profile): Level {
  return profile === "competitor" ? "advanced" : profile === "beginner" ? "beginner" : "intermediate";
}

function allowedForLevel(ex: Exercise, level: Level): boolean {
  return LEVEL_RANK[ex.level] <= LEVEL_RANK[level];
}

function allowedForLimitations(ex: Exercise, areas: string[]): boolean {
  if (areas.length === 0) return true;
  return !ex.contraindications.some((c) => areas.includes(c));
}

function eligible(
  ex: Exercise,
  role: Exercise["roles"][number],
  profile: Profile,
  limitationAreas: string[]
): boolean {
  return (
    ex.roles.includes(role) &&
    allowedForProfile(ex, profile) &&
    allowedForLimitations(ex, limitationAreas)
  );
}

// Elige el mejor ejercicio de un conjunto de candidatos priorizando variedad
// (menos usado recientemente) con algo de aleatoriedad controlada.
function chooseExercise(
  rng: Rng,
  candidates: Exercise[],
  history: History,
  day: number
): Exercise | undefined {
  if (candidates.length === 0) return undefined;
  const scored = candidates.map((ex) => ({
    ex,
    score: gap(history.exercise, ex.id, day) + rng() * 4,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].ex;
}

// ---------------------------------------------------------------------------
// Selección del "tema" del día: modalidad, dominio de tiempo y patrón principal
// ---------------------------------------------------------------------------
const PATTERNS_BY_MODALITY: Record<Modality, MovementPattern[]> = {
  W: ["olympic", "squat", "hinge", "push_vertical", "pull_horizontal", "carry"],
  G: ["pull_vertical", "push_vertical", "core", "squat"],
  M: ["locomotion"],
};

const HEAVY_PATTERNS: MovementPattern[] = ["hinge", "squat", "olympic"];

interface Theme {
  modality: Modality;
  timeDomain: TimeDomain;
  pattern: MovementPattern;
}

function chooseTheme(
  rng: Rng,
  history: History,
  day: number,
  config: GenerationConfig
): Theme {
  const modalities: Modality[] = ["M", "G", "W"];
  const timeDomains: TimeDomain[] = ["short", "medium", "long"];

  let best: { theme: { modality: Modality; timeDomain: TimeDomain }; score: number } | null =
    null;

  for (const modality of modalities) {
    for (const timeDomain of timeDomains) {
      let score =
        2 * gap(history.modality, modality, day) +
        2 * gap(history.timeDomain, timeDomain, day) +
        rng() * 3;
      if (modality === history.lastModality) score -= 6;
      if (timeDomain === history.lastTimeDomain) score -= 5;
      // Sesgo del modo guiado
      if (config.mode === "guided" && config.focusModality === modality) score += 10;
      if (best === null || score > best.score) {
        best = { theme: { modality, timeDomain }, score };
      }
    }
  }

  const modality = best!.theme.modality;
  const timeDomain = best!.theme.timeDomain;

  // Patrón principal dentro de la modalidad
  let patternPool = PATTERNS_BY_MODALITY[modality];
  if (
    config.mode === "guided" &&
    config.focusPattern &&
    patternPool.includes(config.focusPattern)
  ) {
    return { modality, timeDomain, pattern: config.focusPattern };
  }
  // evita repetir patrón pesado dos días seguidos
  patternPool = patternPool.filter(
    (p) => !(HEAVY_PATTERNS.includes(p) && p === history.lastHeavyPattern)
  );
  if (patternPool.length === 0) patternPool = PATTERNS_BY_MODALITY[modality];

  const scored = patternPool.map((p) => ({
    p,
    score:
      gap(history.pattern, p, day) +
      rng() * 3 +
      (config.mode === "guided" && config.focusPattern === p ? 8 : 0),
  }));
  scored.sort((a, b) => b.score - a.score);

  return { modality, timeDomain, pattern: scored[0].p };
}

// ---------------------------------------------------------------------------
// Esquemas de repeticiones
// ---------------------------------------------------------------------------
function repFor(
  rng: Rng,
  ex: Exercise,
  format: WodFormat,
  domain: TimeDomain,
  profile: Profile
): BlockItem {
  const item: BlockItem = { exerciseId: ex.id };

  const repPools: Record<TimeDomain, number[]> = {
    short: [6, 8, 9, 10, 12],
    medium: [10, 12, 15, 18],
    long: [15, 20, 21, 25],
  };
  const calPools: Record<TimeDomain, number[]> = {
    short: [10, 12, 15],
    medium: [12, 15, 18, 20],
    long: [20, 25, 30],
  };
  const runPools: Record<TimeDomain, number[]> = {
    short: [200],
    medium: [400],
    long: [400, 800],
  };

  if (ex.unit === "reps") {
    let r = pick(rng, repPools[domain]);
    if (ex.highSkill) r = Math.max(4, Math.round(r * 0.6)); // menos reps en alta habilidad
    item.reps = r;
  } else if (ex.unit === "calories") {
    item.calories = pick(rng, calPools[domain]);
  } else if (ex.unit === "meters") {
    if (ex.pattern === "locomotion") item.distance = pick(rng, runPools[domain]);
    else item.distance = pick(rng, [20, 30, 40]); // carries / handstand walk
  } else if (ex.unit === "seconds") {
    item.seconds = pick(rng, [20, 30, 40]);
  }

  // Los principiantes/adaptados no reciben cargas Rx pesadas: el coach fija carga ligera.
  if (ex.rx && profile !== "beginner") {
    const load =
      ex.rx.male && ex.rx.female
        ? `H: ${ex.rx.male} · M: ${ex.rx.female}`
        : ex.rx.male || ex.rx.female;
    if (load && !load.includes("%")) item.load = load;
  }
  return item;
}

// ---------------------------------------------------------------------------
// Formato del WOD según dominio de tiempo y perfil
// ---------------------------------------------------------------------------
function chooseFormat(rng: Rng, domain: TimeDomain, profile: Profile): WodFormat {
  const byDomain: Record<TimeDomain, WodFormat[]> = {
    short: ["AMRAP", "RFT", "INTERVALS", "TABATA"],
    medium: ["AMRAP", "RFT", "EMOM", "FOR_TIME"],
    long: ["CHIPPER", "FOR_TIME", "AMRAP"],
  };
  let pool = byDomain[domain];
  if (profile === "beginner") {
    pool = pool.filter((f) => f !== "TABATA" && f !== "EMOM" && f !== "CHIPPER");
    if (pool.length === 0) pool = ["AMRAP", "RFT"];
  }
  return pick(rng, pool);
}

function formatHeadline(
  rng: Rng,
  format: WodFormat,
  domain: TimeDomain
): { headline: string; timeCapMin?: number; rounds?: number } {
  switch (format) {
    case "AMRAP": {
      const cap = pick(rng, domain === "short" ? [8, 10] : domain === "medium" ? [12, 15, 18] : [20, 24]);
      return { headline: `AMRAP ${cap} min`, timeCapMin: cap };
    }
    case "RFT": {
      const rounds = domain === "short" ? 3 : domain === "medium" ? 5 : 7;
      return { headline: `${rounds} rondas por tiempo`, rounds, timeCapMin: rounds * 3 };
    }
    case "FOR_TIME": {
      const cap = domain === "short" ? 8 : domain === "medium" ? 14 : 22;
      return { headline: "Por tiempo", timeCapMin: cap };
    }
    case "EMOM": {
      const min = domain === "short" ? 8 : domain === "medium" ? 12 : 16;
      return { headline: `EMOM ${min} min`, timeCapMin: min };
    }
    case "CHIPPER":
      return { headline: "Chipper por tiempo (una sola pasada)", timeCapMin: 22 };
    case "INTERVALS":
      return { headline: "4 rondas: 3 min trabajo / 1 min descanso", timeCapMin: 16 };
    case "TABATA":
      return { headline: "Tabata (8 x 20s trabajo / 10s descanso)", timeCapMin: 8 };
    case "STRENGTH":
      return { headline: "Fuerza", timeCapMin: 15 };
  }
}

// ---------------------------------------------------------------------------
// Escalados: genera hasta 3 niveles (Rx / Intermedio / Escalado)
// ---------------------------------------------------------------------------
// Escala cada item cambiando el MOVIMIENTO según el nivel (usa SCALING):
// level 0 = Rx (mismo), 1 = Intermedio, 2 = Escalado. factor reduce el volumen.
function scaleItems(items: BlockItem[], level: 0 | 1 | 2, factor: number): BlockItem[] {
  return items.map((it) => {
    let targetId = it.exerciseId;
    if (level > 0) {
      const chain = SCALING[it.exerciseId];
      if (chain) targetId = chain[level - 1];
    }
    const target = getExercise(targetId) ?? getExercise(it.exerciseId);
    const swapped = (target?.id ?? it.exerciseId) !== it.exerciseId;
    const scaled: BlockItem = { exerciseId: target?.id ?? it.exerciseId };
    if (it.reps !== undefined) scaled.reps = Math.max(3, Math.round(it.reps * factor));
    if (it.calories !== undefined) scaled.calories = Math.max(6, Math.round(it.calories * factor));
    if (it.distance !== undefined)
      scaled.distance = Math.max(100, Math.round((it.distance * factor) / 50) * 50);
    if (it.seconds !== undefined) scaled.seconds = it.seconds;
    if (!swapped && it.load) scaled.load = it.load;
    return scaled;
  });
}

function buildScalings(items: BlockItem[], profile: Profile): ScaledPrescription[] {
  if (profile === "beginner") {
    return [
      { level: "Rx", items, note: "Versión base — prioriza rango y técnica." },
      {
        level: "Scaled",
        items: scaleItems(items, 1, 0.7),
        note: "Movimiento más simple y menos repeticiones.",
      },
    ];
  }
  return [
    { level: "Rx", items, note: "Cargas y estándares completos." },
    {
      level: "Intermediate",
      items: scaleItems(items, 1, 0.8),
      note: "Movimiento intermedio, algo menos de volumen.",
    },
    {
      level: "Scaled",
      items: scaleItems(items, 2, 0.6),
      note: "Movimiento escalado, mantiene el estímulo.",
    },
  ];
}

// ---------------------------------------------------------------------------
// Construcción de bloques
// ---------------------------------------------------------------------------
function buildWod(
  rng: Rng,
  theme: Theme,
  config: GenerationConfig,
  history: History,
  day: number,
  limitationAreas: string[]
): WodBlock {
  const profile = config.profile;
  const rationale: string[] = [];

  const format = chooseFormat(rng, theme.timeDomain, profile);
  const { headline, timeCapMin, rounds } = formatHeadline(rng, format, theme.timeDomain);

  // Movimiento principal según el tema
  let primaryPool = EXERCISES.filter(
    (e) =>
      eligible(e, "wod", profile, limitationAreas) &&
      e.pattern === theme.pattern &&
      e.modality === theme.modality
  );
  if (primaryPool.length === 0) {
    primaryPool = EXERCISES.filter(
      (e) => eligible(e, "wod", profile, limitationAreas) && e.modality === theme.modality
    );
  }
  if (primaryPool.length === 0) {
    primaryPool = EXERCISES.filter((e) => eligible(e, "wod", profile, limitationAreas));
  }
  const primary = chooseExercise(rng, primaryPool, history, day)!;

  const chosen: Exercise[] = [primary];
  const usedIds = new Set([primary.id]);

  // Añade un componente cardio/mono-estructural si el principal no lo es
  if (primary.modality !== "M") {
    const cardioPool = EXERCISES.filter(
      (e) =>
        eligible(e, "wod", profile, limitationAreas) &&
        e.modality === "M" &&
        !usedIds.has(e.id)
    );
    const cardio = chooseExercise(rng, cardioPool, history, day);
    if (cardio) {
      chosen.push(cardio);
      usedIds.add(cardio.id);
    }
  }

  // Añade un movimiento de patrón contrastante para balancear tren superior/inferior
  const isLower = ["squat", "hinge", "carry"].includes(primary.pattern);
  const contrastPatterns: MovementPattern[] = isLower
    ? ["pull_vertical", "push_vertical", "push_horizontal", "core"]
    : ["squat", "hinge"];
  const contrastPool = EXERCISES.filter(
    (e) =>
      eligible(e, "wod", profile, limitationAreas) &&
      contrastPatterns.includes(e.pattern) &&
      !usedIds.has(e.id)
  );
  const targetCount = theme.timeDomain === "long" ? 3 : theme.timeDomain === "short" ? 2 : 3;
  while (chosen.length < targetCount && contrastPool.length > 0) {
    const next = chooseExercise(rng, contrastPool.filter((e) => !usedIds.has(e.id)), history, day);
    if (!next) break;
    chosen.push(next);
    usedIds.add(next.id);
  }

  // Ordena: en un WOD suele ir cardio → fuerza/gimnasia; dejamos principal primero
  const items = chosen.map((ex) => {
    history.exercise[ex.id] = day;
    return repFor(rng, ex, format, theme.timeDomain, profile);
  });

  const scalings = buildScalings(items, profile);

  // Racional (explicación transparente para el coach)
  rationale.push(
    `Énfasis ${MODALITY_LABEL[theme.modality].toLowerCase()} · ${PATTERN_LABEL[theme.pattern].toLowerCase()}.`
  );
  rationale.push(`Estímulo ${TIME_DOMAIN_LABEL[theme.timeDomain].toLowerCase()}.`);
  if (gap(history.timeDomain, theme.timeDomain, day) >= 4)
    rationale.push("Se rota el dominio de tiempo respecto a días previos.");
  if (limitationAreas.length > 0)
    rationale.push(
      `Se excluyeron movimientos que estresan: ${limitationAreas.join(", ")}.`
    );

  return {
    format,
    headline,
    timeCapMin,
    rounds,
    timeDomain: theme.timeDomain,
    stimulus: TIME_DOMAIN_LABEL[theme.timeDomain],
    scalings,
    rationale,
  };
}

function buildWarmup(
  rng: Rng,
  wod: WodBlock,
  profile: Profile,
  limitationAreas: string[]
): SimpleBlock {
  const items: BlockItem[] = [];

  // 1) Elevar pulsaciones
  const raisePool = EXERCISES.filter(
    (e) => e.roles.includes("warmup") && e.modality === "M" && allowedForLimitations(e, limitationAreas)
  );
  const raise = raisePool.length ? pick(rng, raisePool) : getExercise("jumping_jacks")!;
  items.push({ exerciseId: raise.id, seconds: 90, note: "Elevar pulsaciones" });

  // 2) Movilidad general
  const mobilityPool = EXERCISES.filter(
    (e) =>
      e.roles.includes("warmup") &&
      e.modality !== "M" &&
      allowedForLimitations(e, limitationAreas)
  );
  for (const m of shuffle(rng, mobilityPool).slice(0, 2)) {
    items.push({ exerciseId: m.id, reps: 10, note: "Movilidad" });
  }

  // 3) Preparación específica de los movimientos del WOD
  const rxIds = wod.scalings[0]?.items.map((i) => i.exerciseId) ?? [];
  const wodPatterns = new Set(rxIds.map((id) => getExercise(id)?.pattern));
  const specificPool = EXERCISES.filter(
    (e) =>
      e.roles.includes("warmup") &&
      e.pattern &&
      wodPatterns.has(e.pattern) &&
      allowedForLimitations(e, limitationAreas)
  );
  const specific = specificPool.length ? pick(rng, specificPool) : getExercise("air_squat")!;
  items.push({ exerciseId: specific.id, reps: 10, note: "Preparación específica del WOD" });

  return {
    title: "Calentamiento",
    items,
    note: "≈ 8–12 min. Progresivo, terminando con los movimientos del WOD a baja carga.",
  };
}

// WEIGHTLIFTING: el levantamiento del día (barra/olímpico) con esquema set×tiempo,
// como en el tablero real ("Every 1:30 × 7 sets: 3 Power Clean @85%").
function buildWeightlifting(
  rng: Rng,
  theme: Theme,
  config: GenerationConfig,
  history: History,
  day: number,
  limitationAreas: string[]
): SimpleBlock | undefined {
  const profile = config.profile;
  const target = config.level ?? profileLevel(profile);
  const isBarbellLift = (e: Exercise) =>
    e.equipment.includes("barbell") &&
    (e.roles.includes("strength") || e.roles.includes("skill") || e.pattern === "olympic") &&
    allowedForProfile(e, profile) &&
    allowedForLimitations(e, limitationAreas);
  let barbell = EXERCISES.filter((e) => isBarbellLift(e) && allowedForLevel(e, target));
  if (barbell.length === 0) barbell = EXERCISES.filter(isBarbellLift);
  if (barbell.length === 0) return undefined;
  const themed = barbell.filter((e) => e.pattern === theme.pattern);
  const ex = chooseExercise(rng, themed.length ? themed : barbell, history, day);
  if (!ex) return undefined;
  history.exercise[ex.id] = day;

  let scheme: string;
  if (profile === "competitor") {
    scheme = pick(rng, [
      "Every 1:30 × 7 sets: 3 reps @ 80-85%",
      "6 sets: 3-3-2-2-1-1 (subiendo)",
      "Every 2:00 × 5 sets: 2 reps @ 85%",
      "5 × 2 @ 85% 1RM",
      "Build to a heavy single",
    ]);
  } else if (profile === "beginner") {
    // El principiante no tiene 1RM probado: se trabaja por técnica/carga ligera.
    scheme = pick(rng, ["5 × 5 técnico (carga ligera)", "4 × 6 enfocado en mecánica"]);
  } else {
    scheme = pick(rng, [
      "5 × 5 @ 75% 1RM",
      "5 × 3 @ 80% 1RM",
      "4 × 3 @ 80-85% 1RM",
      "3 × 5 @ 75% 1RM",
    ]);
  }

  return {
    title: "Weightlifting",
    items: [{ exerciseId: ex.id, note: scheme }],
    note: "Levantamiento del día — prioriza técnica; sube carga si se mantiene.",
  };
}

// STRENGTH: fuerza accesoria en rondas (contrasta con el levantamiento),
// como "Strength - 3 Rondas: 5 Chin-ups / 10 Barbell Row / 10 Curls".
function buildStrength(
  rng: Rng,
  theme: Theme,
  config: GenerationConfig,
  history: History,
  day: number,
  limitationAreas: string[]
): SimpleBlock | undefined {
  const profile = config.profile;
  const pool = EXERCISES.filter(
    (e) =>
      (e.roles.includes("strength") || e.roles.includes("wod")) &&
      allowedForProfile(e, profile) &&
      allowedForLimitations(e, limitationAreas) &&
      e.pattern !== theme.pattern &&
      e.pattern !== "olympic" &&
      e.modality !== "M"
  );
  const rounds = profile === "competitor" ? pick(rng, [3, 4]) : 3;
  const count = pick(rng, [2, 3]);
  const picks: Exercise[] = [];
  const usedPatterns = new Set<string>();
  for (const ex of shuffle(rng, pool)) {
    if (picks.length >= count) break;
    if (usedPatterns.has(ex.pattern)) continue;
    usedPatterns.add(ex.pattern);
    picks.push(ex);
    history.exercise[ex.id] = day;
  }
  if (picks.length === 0) return undefined;

  const items = picks.map((ex) => ({
    exerciseId: ex.id,
    reps: ex.unit === "reps" ? pick(rng, [8, 10, 12]) : undefined,
    distance: ex.unit === "meters" ? pick(rng, [20, 30]) : undefined,
    seconds: ex.unit === "seconds" ? 30 : undefined,
  }));

  return {
    title: `Strength — ${rounds} rondas`,
    items,
    note: "Accesorio: control y buena técnica, descanso corto entre rondas.",
  };
}

function buildSkill(
  rng: Rng,
  config: GenerationConfig,
  history: History,
  day: number,
  limitationAreas: string[]
): SimpleBlock | undefined {
  const target = config.level ?? profileLevel(config.profile);
  let pool = EXERCISES.filter(
    (e) =>
      e.roles.includes("skill") &&
      allowedForProfile(e, config.profile) &&
      allowedForLimitations(e, limitationAreas) &&
      allowedForLevel(e, target)
  );
  // Fallback: práctica de movimientos fundamentales
  if (pool.length === 0) {
    pool = EXERCISES.filter(
      (e) =>
        ["air_squat", "wall_walk", "ring_row", "box_stepup", "pike_pushup"].includes(e.id) &&
        allowedForLimitations(e, limitationAreas)
    );
  }
  const ex = chooseExercise(rng, pool, history, day);
  if (!ex) return undefined;
  history.exercise[ex.id] = day;

  // Nota con progresión para quien aún no domina el movimiento.
  let note = "Práctica técnica 8-10 min, sin llegar al fallo.";
  const chain = SCALING[ex.id];
  if (chain) {
    const a = getExercise(chain[0])?.name;
    const b = getExercise(chain[1])?.name;
    if (a && b)
      note +=
        a === b
          ? ` Progresión si aún no lo dominas: ${a}.`
          : ` Progresión si aún no lo dominas: ${a} → ${b}.`;
  }
  return {
    title: "Skill",
    items: [{ exerciseId: ex.id, note }],
    note: "Trabajo de destreza acorde al nivel.",
  };
}

function buildCooldown(rng: Rng, wod: WodBlock): SimpleBlock {
  const pool = EXERCISES.filter((e) => e.roles.includes("cooldown"));
  const picks = shuffle(rng, pool).slice(0, 3);
  return {
    title: "Estiramientos / Cool-down",
    items: picks.map((e) => ({ exerciseId: e.id, seconds: 45, note: "Mantener y respirar" })),
    note: "≈ 5–8 min. Movilidad dirigida a lo trabajado.",
  };
}

// ---------------------------------------------------------------------------
// Decide qué bloques entran según duración y perfil
// ---------------------------------------------------------------------------
function planBlocks(profile: Profile, durationMin: number) {
  if (profile === "competitor") {
    // El competidor no se rige por tiempo: siempre sesión completa.
    return { weightlifting: true, skill: true, strength: true };
  }
  if (profile === "beginner") {
    return { weightlifting: durationMin >= 60, skill: true, strength: durationMin >= 75 };
  }
  // clase normal
  return {
    weightlifting: durationMin >= 60,
    skill: durationMin >= 60,
    strength: durationMin >= 75,
  };
}

// ---------------------------------------------------------------------------
// Genera una sesión de entrenamiento
// ---------------------------------------------------------------------------
function buildSession(
  rng: Rng,
  config: GenerationConfig,
  history: History,
  weekIndex: number,
  dayIndex: number
): Session {
  history.day += 1;
  const day = history.day;
  const limitationAreas = Array.from(new Set(config.limitations.flatMap((l) => l.areas)));

  const theme = chooseTheme(rng, history, day, config);

  const blocks = planBlocks(config.profile, config.durationMin);
  const weightlifting = blocks.weightlifting
    ? buildWeightlifting(rng, theme, config, history, day, limitationAreas)
    : undefined;
  const skill = blocks.skill
    ? buildSkill(rng, config, history, day, limitationAreas)
    : undefined;
  const strength = blocks.strength
    ? buildStrength(rng, theme, config, history, day, limitationAreas)
    : undefined;
  const wod = buildWod(rng, theme, config, history, day, limitationAreas);
  const warmup = buildWarmup(rng, wod, config.profile, limitationAreas);
  const cooldown = buildCooldown(rng, wod);

  // Actualiza historial de variedad
  history.modality[theme.modality] = day;
  history.pattern[theme.pattern] = day;
  history.timeDomain[theme.timeDomain] = day;
  history.lastModality = theme.modality;
  history.lastTimeDomain = theme.timeDomain;
  if (HEAVY_PATTERNS.includes(theme.pattern)) history.lastHeavyPattern = theme.pattern;

  const title = `${MODALITY_LABEL[theme.modality]} · ${PATTERN_LABEL[theme.pattern]}`;

  return {
    id: `w${weekIndex}-d${dayIndex}`,
    weekIndex,
    dayIndex,
    dayName: DAY_NAMES[dayIndex] ?? `Día ${dayIndex + 1}`,
    isRest: false,
    title,
    profile: config.profile,
    durationMin: config.durationMin,
    focusTags: [
      MODALITY_LABEL[theme.modality],
      PATTERN_LABEL[theme.pattern],
      TIME_DOMAIN_LABEL[theme.timeDomain],
    ],
    warmup,
    weightlifting,
    skill,
    strength,
    wod,
    cooldown,
  };
}

function restSession(weekIndex: number, dayIndex: number, profile: Profile): Session {
  return {
    id: `w${weekIndex}-d${dayIndex}`,
    weekIndex,
    dayIndex,
    dayName: DAY_NAMES[dayIndex] ?? `Día ${dayIndex + 1}`,
    isRest: true,
    title: "Descanso",
    profile,
    durationMin: 0,
    focusTags: [],
  };
}

// ---------------------------------------------------------------------------
// Estructura semanal: qué días se entrena
// ---------------------------------------------------------------------------
function trainingDayLayout(daysPerWeek: number): boolean[] {
  const layouts: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 3, 4],
    6: [0, 1, 2, 3, 4, 5],
  };
  const active = new Set(layouts[daysPerWeek] ?? layouts[5]);
  return Array.from({ length: 7 }, (_, i) => active.has(i));
}

function buildWeek(
  rng: Rng,
  config: GenerationConfig,
  history: History,
  weekIndex: number
): WeekPlan {
  const layout = trainingDayLayout(config.trainingDaysPerWeek);
  const sessions: Session[] = [];
  for (let d = 0; d < 7; d++) {
    if (layout[d]) {
      sessions.push(buildSession(rng, config, history, weekIndex, d));
    } else {
      sessions.push(restSession(weekIndex, d, config.profile));
    }
  }
  return { weekIndex, sessions };
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------
export function generatePlan(config: GenerationConfig): Plan {
  const weeksCount = config.horizon === "month" ? 4 : 1;
  const history = newHistory();

  const weeks: WeekPlan[] = [];

  if (config.horizon === "day") {
    // Una sola sesión de entrenamiento
    const rng = mulberry32(config.seed);
    const session = buildSession(rng, config, history, 0, 0);
    session.dayName = "Sesión del día";
    weeks.push({ weekIndex: 0, sessions: [session] });
  } else {
    for (let w = 0; w < weeksCount; w++) {
      // Semilla distinta por semana pero derivada de la semilla base
      const rng = mulberry32(config.seed + w * 1013);
      weeks.push(buildWeek(rng, config, history, w));
    }
  }

  return {
    config,
    weeks,
    generatedAt: new Date().toISOString(),
  };
}

// Regenera una sola semana (para el ajuste semana a semana del plan mensual).
// Reconstruye el historial de las semanas previas para mantener la variedad.
export function regenerateWeek(plan: Plan, weekIndex: number, newSeed: number): Plan {
  const config = plan.config;
  const history = newHistory();

  const weeks: WeekPlan[] = [];
  for (let w = 0; w < plan.weeks.length; w++) {
    if (w < weekIndex) {
      // Re-simula las semanas previas para poblar el historial de variedad
      const rng = mulberry32(config.seed + w * 1013);
      weeks.push(buildWeek(rng, config, history, w));
    } else if (w === weekIndex) {
      const rng = mulberry32(newSeed);
      weeks.push(buildWeek(rng, config, history, w));
    } else {
      weeks.push(plan.weeks[w]);
    }
  }

  return { ...plan, weeks, generatedAt: new Date().toISOString() };
}

// Alternativas para intercambiar un ejercicio (mismo patrón, elegibles).
export function alternativesFor(
  exerciseId: string,
  profile: Profile,
  limitationAreas: string[]
): Exercise[] {
  const ex = getExercise(exerciseId);
  if (!ex) return [];
  return EXERCISES.filter(
    (e) =>
      e.id !== ex.id &&
      e.pattern === ex.pattern &&
      e.roles.some((r) => ex.roles.includes(r)) &&
      allowedForProfile(e, profile) &&
      allowedForLimitations(e, limitationAreas)
  );
}
