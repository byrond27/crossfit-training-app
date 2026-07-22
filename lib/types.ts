// Modelo de dominio — Generador de programación de CrossFit
// Los nombres de movimientos van en inglés (convención CrossFit);
// las explicaciones y la interfaz en español.

export type Modality = "M" | "G" | "W"; // Mono-structural, Gymnastics, Weightlifting

export type MovementPattern =
  | "squat"
  | "hinge"
  | "push_vertical"
  | "push_horizontal"
  | "pull_vertical"
  | "pull_horizontal"
  | "core"
  | "carry"
  | "locomotion"
  | "olympic";

export type Level = "beginner" | "intermediate" | "advanced";

export type Equipment =
  | "barbell"
  | "dumbbell"
  | "kettlebell"
  | "pullup_bar"
  | "rings"
  | "box"
  | "rower"
  | "bike"
  | "ski"
  | "jump_rope"
  | "wall_ball"
  | "wall"
  | "ghd"
  | "bodyweight";

export type Unit = "reps" | "meters" | "calories" | "seconds";

// Zonas del cuerpo para limitaciones específicas por cliente
export type BodyArea =
  | "shoulder"
  | "knee"
  | "lower_back"
  | "wrist"
  | "elbow"
  | "hip"
  | "ankle"
  | "neck";

export type ExerciseRole = "warmup" | "wod" | "cooldown" | "strength" | "skill";

export interface Exercise {
  id: string;
  name: string; // en inglés
  description: string; // explicación en español
  modality: Modality;
  pattern: MovementPattern;
  muscles: string[];
  level: Level;
  highSkill: boolean;
  highImpact: boolean;
  equipment: Equipment[];
  unit: Unit;
  roles: ExerciseRole[];
  // Contraindicaciones: zonas del cuerpo que este movimiento estresa.
  // Si un cliente tiene una limitación en alguna de estas zonas, se evita.
  contraindications: BodyArea[];
  // Variantes de escalado (ids de ejercicios más fácil / más difícil)
  scaleEasierId?: string;
  scaleHarderId?: string;
  // Cargas Rx sugeridas
  rx?: { male?: string; female?: string };
  // URL de gráfico/video demostrativo (se completa con la base real)
  media?: string;
}

// ----- Configuración de generación -----

export type Profile = "competitor" | "class" | "beginner";

export type Horizon = "day" | "week" | "month";

export type GenerationMode = "auto" | "guided";

export interface ClientLimitation {
  clientName: string;
  areas: BodyArea[];
  note?: string;
}

export interface GenerationConfig {
  profile: Profile;
  level?: Level; // nivel del alumno (limita la dificultad de skill/levantamiento)
  horizon: Horizon;
  durationMin: number; // duración objetivo de cada sesión
  mode: GenerationMode;
  trainingDaysPerWeek: number; // 3..6
  // Modo guiado: foco elegido por el coach
  focusModality?: Modality | null;
  focusPattern?: MovementPattern | null;
  focusNote?: string;
  // Limitaciones específicas por cliente (perfil principiante/adaptado)
  limitations: ClientLimitation[];
  seed: number; // para variación controlada / regenerar
}

// ----- Estructura de una sesión -----

export type WodFormat =
  | "AMRAP"
  | "EMOM"
  | "FOR_TIME"
  | "RFT"
  | "CHIPPER"
  | "TABATA"
  | "INTERVALS"
  | "STRENGTH";

export type TimeDomain = "short" | "medium" | "long";
export type ScaleLevel = "Rx" | "Intermediate" | "Scaled";

export interface BlockItem {
  exerciseId: string;
  reps?: number;
  distance?: number;
  calories?: number;
  seconds?: number;
  load?: string;
  note?: string;
}

// Un nivel de escalado del WOD (Rx / Intermediate / Scaled)
export interface ScaledPrescription {
  level: ScaleLevel;
  items: BlockItem[];
  note?: string;
}

export interface WodBlock {
  format: WodFormat;
  headline: string; // p.ej. "AMRAP 12 min" o "5 rondas por tiempo"
  timeCapMin?: number;
  rounds?: number;
  timeDomain: TimeDomain;
  stimulus: string; // descripción del estímulo buscado
  scalings: ScaledPrescription[]; // 2-3 niveles
  rationale: string[]; // por qué el motor eligió esto
}

export interface SimpleBlock {
  title: string;
  items: BlockItem[];
  note?: string;
}

export interface Session {
  id: string;
  weekIndex: number;
  dayIndex: number; // 0..6 dentro de la semana
  dayName: string; // Lunes, Martes...
  isRest: boolean;
  title: string;
  profile: Profile;
  durationMin: number;
  focusTags: string[]; // etiquetas de énfasis (modalidad/patrón/dominio)
  warmup?: SimpleBlock;
  weightlifting?: SimpleBlock; // levantamiento (barra/olímpico) con esquema set×tiempo
  skill?: SimpleBlock;
  strength?: SimpleBlock; // fuerza accesoria
  wod?: WodBlock; // Conditioning
  cooldown?: SimpleBlock;
}

export interface WeekPlan {
  weekIndex: number;
  sessions: Session[];
}

export interface Plan {
  config: GenerationConfig;
  weeks: WeekPlan[];
  generatedAt: string;
}
