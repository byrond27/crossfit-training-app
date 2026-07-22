import type {
  Modality,
  MovementPattern,
  Profile,
  TimeDomain,
  WodFormat,
  BodyArea,
  ScaleLevel,
} from "./types";

export const MODALITY_LABEL: Record<Modality, string> = {
  M: "Mono-estructural",
  G: "Gimnástico",
  W: "Halterofilia / Peso",
};

export const PATTERN_LABEL: Record<MovementPattern, string> = {
  squat: "Sentadilla",
  hinge: "Bisagra de cadera",
  push_vertical: "Empuje vertical",
  push_horizontal: "Empuje horizontal",
  pull_vertical: "Tracción vertical",
  pull_horizontal: "Tracción horizontal",
  core: "Core / línea media",
  carry: "Acarreo",
  locomotion: "Locomoción / cardio",
  olympic: "Levantamiento olímpico",
};

export const PROFILE_LABEL: Record<Profile, string> = {
  competitor: "Atleta competidor",
  class: "Clase normal",
  beginner: "Principiante / adaptado",
};

export const TIME_DOMAIN_LABEL: Record<TimeDomain, string> = {
  short: "Corto e intenso",
  medium: "Medio",
  long: "Largo aeróbico",
};

export const FORMAT_LABEL: Record<WodFormat, string> = {
  AMRAP: "AMRAP",
  EMOM: "EMOM",
  FOR_TIME: "Por tiempo",
  RFT: "Rondas por tiempo",
  CHIPPER: "Chipper",
  TABATA: "Tabata",
  INTERVALS: "Intervalos",
  STRENGTH: "Fuerza",
};

export const AREA_LABEL: Record<BodyArea, string> = {
  shoulder: "Hombro",
  knee: "Rodilla",
  lower_back: "Espalda baja",
  wrist: "Muñeca",
  elbow: "Codo",
  hip: "Cadera",
  ankle: "Tobillo",
  neck: "Cuello",
};

export const SCALE_LABEL: Record<ScaleLevel, string> = {
  Rx: "Rx",
  Intermediate: "Intermedio",
  Scaled: "Escalado",
};

export const DAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
