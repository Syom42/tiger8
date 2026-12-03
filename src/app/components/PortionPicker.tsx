import { useCallback, useEffect, useRef, useState } from "react";
import type { HouseholdPortion } from "../../../shared/food";
import { lookupPortions } from "../../features/food/api";
import { measureLabel } from "../../features/food/measureLabel";
import { Btn } from "./ui";

export function PortionPicker({ id, suggest, onPick }: { id: number; suggest: boolean; onPick: (grams: number, hint: string) => void }) {
  const [options, setOptions] = useState<HouseholdPortion[] | null>(null);
  const [multiple, setMultiple] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const initiallyMissing = useRef(suggest);
  const load = useCallback(async () => {
    const ctrl = new AbortController();
    active.current = ctrl;
    setBusy(true); setError("");
    try {
      const portions = await lookupPortions(id, ctrl.signal);
      if (!ctrl.signal.aborted) setOptions(portions);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "אין חיבור לחיפוש מידות. אפשר להזין גרמים.");
    } finally { if (!ctrl.signal.aborted) setBusy(false); }
  }, [id]);
  useEffect(() => {
    if (initiallyMissing.current) void load();
    return () => active.current?.abort();
  }, [load]);
  return <div className="space-y-1">
    {options === null ? <Btn variant="outline" disabled={busy} onClick={() => void load()}>{busy ? "טוען מידות…" : "אין משקל? בחירה לפי מידה"}</Btn>
      : !options.length ? <p role="status" className="text-sm text-muted-foreground">למזון הזה אין מידה מוכרת. אפשר להזין משקל משוער בגרמים.</p>
      : <div className="rounded border border-border p-3 space-y-2"><label className="flex items-center flex-wrap gap-2 text-sm">כמה מנות?
        <select value={multiple} onChange={e => setMultiple(Number(e.target.value))} className="min-h-11 rounded border border-border bg-card px-2">
          <option value="0.5">חצי</option><option value="1">אחת</option><option value="1.5">אחת וחצי</option><option value="2">שתיים</option>
        </select></label>
        <p className="text-xs text-muted-foreground">אפשר לבחור כמות מהרשימה או להזין משקל בגרמים.</p>
        <div className="flex flex-wrap gap-2">{options.map((opt,i) => {
          const grams = Math.round(opt.grams * multiple * 100) / 100;
          const label = measureLabel(opt.label, multiple);
          const amount = `${grams.toLocaleString("he-IL")} גרם`;
          return <Btn key={i} variant="outline" disabled={grams <= 0 || grams > 5000} className="max-w-full h-auto py-1" onClick={() => onPick(grams, `הכמות שנבחרה: ${label ?? amount}`)}>
            {label ? `${label} · ${amount}` : amount}</Btn>;
        })}</div></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
