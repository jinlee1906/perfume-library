// Backing up Jin's formulas: Export downloads every formula as a dated file, and Import reads such a
// file back. Import only ever adds: a formula in the file is taken when it's new, or when it was edited
// more recently than the copy on this device. Nothing is deleted.
//
// The file is plain JSON:
//   { "app": "jins-perfumery-library", "kind": "formulas", "schemaVersion": 1,
//     "exportedAt": "2026-12-20T22:40:00.000Z", "formulas": [ ...Formula ] }
// Import also accepts data/formulas.json from the dev server, which is { "formulas": [...] }.

import type { Formula, FormulaLine } from "./types";

export const BACKUP_SCHEMA_VERSION = 1;

/** Turns the formulas into the backup file's text. */
export function backupText(formulas: Formula[], now = new Date()): string {
  const file = {
    app: "jins-perfumery-library",
    kind: "formulas",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    formulas,
  };
  return JSON.stringify(file, null, 2) + "\n";
}

/** "formulas-2026-12-20.json", using the date on this device. */
export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `formulas-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/** Downloads the backup file in the browser. */
export function downloadBackup(formulas: Formula[]): void {
  const now = new Date();
  const blob = new Blob([backupText(formulas, now)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = backupFileName(now);
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before the address is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Reads a backup file's text. Throws an Error whose message says what's wrong with the file. */
export function parseBackup(text: string): Formula[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a formulas backup (it isn't valid JSON).");
  }
  if (!isRecord(data) || !Array.isArray(data.formulas)) {
    throw new Error("This file isn't a formulas backup (it has no list of formulas).");
  }
  if (typeof data.schemaVersion === "number" && data.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new Error("This backup was made by a newer version of the site. Update the site, then import it.");
  }
  return data.formulas.map((item, index) => {
    const formula = toFormula(item);
    if (!formula) throw new Error(`Formula ${index + 1} in this file is incomplete, so nothing was imported.`);
    return formula;
  });
}

export interface ImportPlan {
  added: Formula[]; // not on this device yet
  updated: Formula[]; // on this device, but edited more recently in the file
  unchanged: number; // the same or older than the copy on this device
}

/** Works out what an import would change. It never removes anything. */
export function planImport(current: Formula[], incoming: Formula[]): ImportPlan {
  const byId = new Map(current.map((f) => [f.id, f]));
  // If a file lists the same formula twice, keep its most recent version.
  const newest = new Map<string, Formula>();
  for (const f of incoming) {
    const seen = newest.get(f.id);
    if (!seen || f.updatedAt > seen.updatedAt) newest.set(f.id, f);
  }
  const plan: ImportPlan = { added: [], updated: [], unchanged: 0 };
  for (const f of newest.values()) {
    const mine = byId.get(f.id);
    if (!mine) plan.added.push(f);
    else if (f.updatedAt > mine.updatedAt) plan.updated.push(f);
    else plan.unchanged += 1;
  }
  return plan;
}

/** The list after applying a plan: updated formulas replaced in place, new ones added at the end. */
export function applyImport(current: Formula[], plan: ImportPlan): Formula[] {
  const replacements = new Map(plan.updated.map((f) => [f.id, f]));
  return [...current.map((f) => replacements.get(f.id) ?? f), ...plan.added];
}

// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isDate = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

function toLine(value: unknown): FormulaLine | null {
  if (!isRecord(value)) return null;
  const { ingredientId, ingredientName, grams } = value;
  if (typeof ingredientId !== "string" || typeof ingredientName !== "string") return null;
  if (typeof grams !== "number" || !Number.isFinite(grams)) return null;
  return { ingredientId, ingredientName, grams };
}

/** A formula from the file, keeping only the fields the site knows, or null if one is missing. */
function toFormula(value: unknown): Formula | null {
  if (!isRecord(value)) return null;
  const { id, name, notes, concentrationPercent, lines, createdAt, updatedAt } = value;
  if (typeof id !== "string" || id === "" || typeof name !== "string") return null;
  if (!isDate(createdAt) || !isDate(updatedAt) || !Array.isArray(lines)) return null;
  const concentration =
    typeof concentrationPercent === "number" && Number.isFinite(concentrationPercent) ? concentrationPercent : null;
  const parsedLines = lines.map(toLine);
  if (parsedLines.some((line) => line === null)) return null;
  return {
    id,
    name,
    notes: typeof notes === "string" ? notes : "",
    concentrationPercent: concentration,
    lines: parsedLines as FormulaLine[],
    createdAt,
    updatedAt,
  };
}
