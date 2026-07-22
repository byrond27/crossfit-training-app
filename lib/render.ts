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

// URL de video demostrativo del ejercicio. Si el ejercicio tiene un video
// curado (campo `media`) lo usa; si no, abre una búsqueda en YouTube por el
// nombre en inglés (siempre funciona y muestra demostraciones relevantes).
export function exerciseVideo(id: string): string {
  const ex = getExercise(id);
  if (ex?.media) return ex.media;
  const q = encodeURIComponent(`${ex?.name ?? id} crossfit demo`);
  return `https://www.youtube.com/results?search_query=${q}`;
}
