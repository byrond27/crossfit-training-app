import { getExercise } from "./exercises";
import type { BlockItem } from "./types";

// Convierte un BlockItem en texto legible, p.ej. "10 Wall Ball (9 kg / 6 kg)",
// "400 m Run", "15 cal Row (Erg)".
export function itemText(item: BlockItem): string {
  const ex = getExercise(item.exerciseId);
  const name = ex?.name ?? item.exerciseId;

  let qty = "";
  if (item.reps !== undefined) qty = `${item.reps}`;
  else if (item.calories !== undefined) qty = `${item.calories} cal`;
  else if (item.distance !== undefined) qty = `${item.distance} m`;
  else if (item.seconds !== undefined) qty = `${item.seconds}s`;

  let text = qty ? `${qty} ${name}` : name;
  if (item.load) text += ` (${item.load})`;
  if (item.note) text += ` — ${item.note}`;
  return text;
}

export function exerciseName(id: string): string {
  return getExercise(id)?.name ?? id;
}

export function exerciseDescription(id: string): string {
  return getExercise(id)?.description ?? "";
}
