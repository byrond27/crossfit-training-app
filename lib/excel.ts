import * as XLSX from "xlsx";
import type { Plan, SimpleBlock } from "./types";
import { itemText } from "./render";
import { FORMAT_LABEL } from "./labels";

// Exporta la programación a un archivo .xlsx (descarga en el navegador).
export function exportPlanToExcel(plan: Plan, filename = "programacion.xlsx") {
  const rows: (string | number)[][] = [];
  rows.push(["Semana", "Día", "Bloque", "Detalle"]);

  const pushBlock = (
    week: number,
    dayName: string,
    block: SimpleBlock | undefined,
    title: string
  ) => {
    if (!block) return;
    block.items.forEach((it) => rows.push([week, dayName, title, itemText(it)]));
  };

  for (const w of plan.weeks) {
    for (const s of w.sessions) {
      const week = w.weekIndex + 1;
      if (s.isRest) {
        rows.push([week, s.dayName, "Descanso", ""]);
        continue;
      }
      pushBlock(week, s.dayName, s.warmup, "Warm-up");
      pushBlock(week, s.dayName, s.weightlifting, "Weightlifting");
      pushBlock(week, s.dayName, s.skill, "Skill");
      pushBlock(week, s.dayName, s.strength, s.strength?.title ?? "Strength");
      if (s.wod) {
        rows.push([
          week,
          s.dayName,
          `Conditioning (${FORMAT_LABEL[s.wod.format]} · ${s.wod.headline})`,
          "",
        ]);
        s.wod.scalings[0]?.items.forEach((it) =>
          rows.push([week, s.dayName, "   Rx", itemText(it)])
        );
      }
      pushBlock(week, s.dayName, s.cooldown, "Cooldown");
      rows.push([]);
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 8 }, { wch: 12 }, { wch: 30 }, { wch: 55 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Programación");
  XLSX.writeFile(wb, filename);
}
