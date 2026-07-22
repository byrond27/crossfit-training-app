import { generatePlan, alternativesFor } from "../lib/engine";
import { itemText } from "../lib/render";
import { getExercise } from "../lib/exercises";
import type { GenerationConfig } from "../lib/types";

function show(title: string, cfg: GenerationConfig) {
  console.log("\n============================================");
  console.log(title);
  console.log("============================================");
  const plan = generatePlan(cfg);
  for (const w of plan.weeks) {
    console.log(`\n--- Semana ${w.weekIndex + 1} ---`);
    for (const s of w.sessions) {
      if (s.isRest) {
        console.log(`${s.dayName}: Descanso`);
        continue;
      }
      const rx = s.wod?.scalings[0];
      console.log(
        `${s.dayName} | ${s.title} | ${s.wod?.format} ${s.wod?.headline}`
      );
      if (s.strength) console.log(`   Fuerza: ${s.strength.items.map(itemText).join("; ")}`);
      if (rx) console.log(`   WOD Rx: ${rx.items.map(itemText).join(", ")}`);
    }
  }
  return plan;
}

// 1) Clase, mes
show("CLASE — MES (5 días/sem)", {
  profile: "class", horizon: "month", durationMin: 60, mode: "auto",
  trainingDaysPerWeek: 5, focusModality: null, focusPattern: null, limitations: [], seed: 42,
});

// 2) Principiante con limitación de hombro -> no debe aparecer nada contraindicado a shoulder
const beginner = show("PRINCIPIANTE — SEMANA, limitación HOMBRO", {
  profile: "beginner", horizon: "week", durationMin: 60, mode: "auto",
  trainingDaysPerWeek: 3, focusModality: null, focusPattern: null,
  limitations: [{ clientName: "Ana", areas: ["shoulder"] }], seed: 7,
});

// Verificación: ningún ejercicio con contraindicación shoulder
let violations = 0;
for (const w of beginner.weeks) for (const s of w.sessions) {
  const ids = new Set<string>();
  s.warmup?.items.forEach((i) => ids.add(i.exerciseId));
  s.strength?.items.forEach((i) => ids.add(i.exerciseId));
  s.skill?.items.forEach((i) => ids.add(i.exerciseId));
  s.cooldown?.items.forEach((i) => ids.add(i.exerciseId));
  s.wod?.scalings.forEach((sc) => sc.items.forEach((i) => ids.add(i.exerciseId)));
  for (const id of ids) {
    const ex = getExercise(id);
    if (ex?.contraindications.includes("shoulder")) {
      console.log(`   ⚠️ VIOLACIÓN hombro: ${ex.name} en ${s.dayName}`);
      violations++;
    }
    if (ex?.highSkill) { console.log(`   ⚠️ alta habilidad en principiante: ${ex.name}`); violations++; }
  }
}
console.log(`\nViolaciones de limitación/perfil (principiante): ${violations}`);

// 3) Guiado con foco olímpico
show("COMPETIDOR — SEMANA, guiado foco OLÍMPICO", {
  profile: "competitor", horizon: "week", durationMin: 90, mode: "guided",
  trainingDaysPerWeek: 5, focusModality: "W", focusPattern: "olympic", limitations: [], seed: 99,
});

// 4) Alternativas de intercambio
const alts = alternativesFor("thruster", "class", []);
console.log(`\nAlternativas para Thruster: ${alts.map((a) => a.name).join(", ")}`);
