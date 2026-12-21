// Formulas page (/formulas): every saved formula, a button to start a new one, and the backup
// buttons: Export downloads every formula as a dated file, Import adds formulas back from one.

import { useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router";
import { formatMoney } from "../data";
import { formatPercent, formulaStats } from "../formulaMath";
import { newFormula, useFormulas } from "../formulas";
import SaveStatus from "../components/SaveStatus";
import { downloadBackup, parseBackup, planImport, type ImportPlan } from "../formulaBackup";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function FormulaList() {
  const { formulas, status, saveFormula, importFormulas } = useFormulas();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  // An import waiting for "Import" to be pressed, and the message after an export or import.
  const [pending, setPending] = useState<{ fileName: string; plan: ImportPlan } | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const ready = status !== "loading" && status !== "error";

  const create = () => {
    const formula = newFormula();
    saveFormula(formula);
    navigate(`/formulas/${formula.id}`);
  };

  const exportAll = () => {
    downloadBackup(formulas);
    setPending(null);
    setMessage({ tone: "ok", text: `Downloaded a backup of ${count(formulas.length, "formula")}. Keep it somewhere safe, like your Drive.` });
  };

  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // so the same file can be picked again
    if (!file) return;
    setPending(null);
    try {
      const plan = planImport(formulas, parseBackup(await file.text()));
      if (plan.added.length + plan.updated.length === 0) {
        setMessage({
          tone: "ok",
          text: `Nothing to import: ${file.name} has no formulas that are new or newer than the ones here.`,
        });
      } else {
        setMessage(null);
        setPending({ fileName: file.name, plan });
      }
    } catch (e) {
      setMessage({ tone: "bad", text: (e as Error).message });
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    const { added, updated } = pending.plan;
    importFormulas(pending.plan);
    setPending(null);
    setMessage({
      tone: "ok",
      text: `Imported ${count(added.length + updated.length, "formula")}: ${added.length} new, ${updated.length} updated.`,
    });
  };

  // Most recently edited first.
  const sorted = [...formulas].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <title>Jin's formulas · Jin's Perfumery Library</title>
      <header className="page-intro">
        <div>
          <p className="eyebrow">Workshop</p>
          <h1>
            <em>Jin's</em> formulas
          </h1>
        </div>
        <div className="page-intro-side">
          <button type="button" className="button-primary" onClick={create} disabled={status === "loading" || status === "error"}>
            + New formula
          </button>
          <p><SaveStatus /></p>
          <div className="backup-buttons">
            <button type="button" className="button-small" onClick={exportAll} disabled={!ready || formulas.length === 0}>
              Export all
            </button>
            <button type="button" className="button-small" onClick={() => fileInput.current?.click()} disabled={!ready}>
              Import a backup
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={pickFile}
            />
          </div>
        </div>
      </header>

      {pending && (
        <section className="callout callout-note backup-panel" aria-label="Import a backup">
          <p>
            <strong>{pending.fileName}</strong> has {count(pending.plan.added.length, "new formula")}
            {pending.plan.updated.length > 0 && <>, {pending.plan.updated.length} edited more recently than the copy here</>}
            {pending.plan.unchanged > 0 && <>, and {pending.plan.unchanged} you already have</>}. Importing adds the new
            ones and replaces older copies. It deletes nothing.
          </p>
          <div className="backup-buttons">
            <button type="button" className="button-primary button-small" onClick={confirmImport}>
              Import {count(pending.plan.added.length + pending.plan.updated.length, "formula")}
            </button>
            <button type="button" className="button-small" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {message && (
        <p className={`backup-message ${message.tone}`} role={message.tone === "bad" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      {sorted.length === 0 ? (
        status !== "loading" && <p className="empty page">No formulas yet. Start one with “New formula”.</p>
      ) : (
        <table className="ingredient-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" className="num">Ingredients</th>
              <th scope="col" className="num">Total weight</th>
              <th scope="col" className="num">Cost</th>
              <th scope="col">IFRA</th>
              <th scope="col">Last edited</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((f) => {
              const stats = formulaStats(f);
              return (
                <tr key={f.id}>
                  <td data-label="Name" className="cell-name"><Link to={`/formulas/${f.id}`}>{f.name || "Untitled"}</Link></td>
                  <td data-label="Ingredients" className="num">{f.lines.length}</td>
                  <td data-label="Total weight" className="num">{formatPercent(stats.totalGrams)} g</td>
                  <td data-label="Cost" className="num">{formatMoney(stats.totalCost, "USD")}</td>
                  <td data-label="IFRA">
                    {stats.overLimit > 0 ? (
                      <span className="bad">{stats.overLimit} over limit</span>
                    ) : f.concentrationPercent && f.concentrationPercent <= 100 ? (
                      <span className="ok">OK at {f.concentrationPercent}%</span>
                    ) : (
                      <span className="muted">Set concentration</span>
                    )}
                  </td>
                  <td data-label="Last edited">{new Date(f.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
