import { EXERCISES, getExercise } from "./exercises";

export interface LogEntry {
  exercise_id: string | null;
  muscles: string[] | null;
  session_date: string;
}

// Carga por grupo muscular: cuenta cuántas veces se trabajó cada músculo
// en la ventana de registros dada (base del análisis anti-sobrecarga).
export function muscleLoad(logs: LogEntry[]): Record<string, number> {
  const load: Record<string, number> = {};
  for (const l of logs) {
    const muscles =
      l.muscles && l.muscles.length
        ? l.muscles
        : getExercise(l.exercise_id ?? "")?.muscles ?? [];
    for (const m of muscles) load[m] = (load[m] ?? 0) + 1;
  }
  return load;
}

// Sugerencias: músculos muy cargados (evitar) y poco trabajados (priorizar).
export function analyzeLoad(load: Record<string, number>): {
  ranked: { muscle: string; count: number }[];
  overloaded: string[];
  underworked: string[];
} {
  const ranked = Object.entries(load)
    .map(([muscle, count]) => ({ muscle, count }))
    .sort((a, b) => b.count - a.count);

  const max = ranked[0]?.count ?? 0;
  const overloaded = ranked.filter((r) => r.count >= 3 && r.count >= max * 0.7).map((r) => r.muscle);

  const allMuscles = new Set<string>();
  EXERCISES.forEach((e) => e.muscles.forEach((m) => allMuscles.add(m)));
  const underworked = Array.from(allMuscles)
    .filter((m) => (load[m] ?? 0) === 0)
    .slice(0, 6);

  return { ranked, overloaded, underworked };
}
