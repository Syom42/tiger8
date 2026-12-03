import { useEffect, useState } from "react";
import { Camera, Check, PencilLine, Utensils, Plus, Trash2 } from "lucide-react";
import { Btn, Card, EmptyState, JournalTitle, SectionLabel } from "../components/ui";
import { PlateCapture } from "../components/PlateCapture";
import { PortionPicker } from "../components/PortionPicker";
import { IsraelFoodPicker, IsraelQuantity } from "../components/IsraelFoodPicker";
import { lookupFoods, loadIsraelFoods, loadMeals, removeMeal, saveMeal, translateIngredient } from "../../features/food/api";
import { foodCompletions, foodSearchTerm, localDay, resolveFoodTranslation, splitMeal, suggestedFood } from "../../features/food/portions";
import { foodChoices, foodResultLabel, matchingPreparation, referenceQuery } from "../../features/food/foodChoices";
import { mealInput, mealItem, nutritionTotal, portionNutrient, type FoodReference, type IsraelFood, type Meal, type MealItem } from "../../../shared/food";

const field = "w-full min-w-0 min-h-11 rounded border border-border bg-input-background px-3 text-foreground";
const israelPilotEnabled = import.meta.env.VITE_ISRAEL_FOOD_PILOT === "1";
const fmt = (n: number, digits = 0) => n.toLocaleString("he-IL", { maximumFractionDigits: digits });
const errorText = (e: unknown) => e instanceof Error && !(e instanceof TypeError) ? e.message : "לא ניתן להתחבר. בדוק את החיבור ונסה שוב.";
type Line = {
  key: string; original: string; query: string; grams: string; hint: string; matches: FoodReference[];
  selected: FoodReference | null; manual: boolean; kcal: string; protein: string; searched: boolean;
  displayName?: string; lookupError?: string; translated?: boolean; parentFood?: { name: string; query: string };
};
const blank = (): Line => ({
  key: crypto.randomUUID(), original: "", query: "", grams: "", hint: "", matches: [], selected: null,
  manual: false, kcal: "", protein: "", searched: false,
});
function confirmed(line: Line): MealItem | null {
  const ref = line.manual && line.kcal.trim() && line.protein.trim()
    ? { name: line.original, kcal100: Number(line.kcal), protein100: Number(line.protein), fdcId: null }
    : line.manual ? null : line.selected;
  const parsed = mealItem.safeParse({ ...ref, displayName: line.manual ? undefined : line.displayName, grams: Number(line.grams) });
  return parsed.success ? parsed.data : null;
}
function fromItem(item: MealItem): Line {
  return { ...blank(), original: item.displayName ?? item.name, displayName: item.displayName, query: item.name, grams: String(item.grams), selected: item,
    matches: item.fdcId === null ? [] : [item], manual: item.fdcId === null && !item.israelCode, kcal: String(item.kcal100), protein: String(item.protein100) };
}

function NutritionDetails({ items }: { items: MealItem[] }) {
  if (!items.length) return null;
  return <details className="text-sm"><summary className="cursor-pointer py-3 font-medium text-primary">מידע תזונתי נוסף</summary>
    <dl className="divide-y divide-border">{([["carb100","פחמימות"], ["fat100","שומן"], ["fiber100","סיבים תזונתיים"]] as const).map(([field,label]) => {
      const n = portionNutrient(items,field);
      return <div key={field} className="flex items-center justify-between gap-3 py-2"><dt>{label}</dt><dd>{n === null ? "אין נתון מלא" : `${fmt(n,1)} גרם`}</dd></div>;
    })}</dl></details>;
}

function FoodSuggestions({ text, onPick, maxLength }: { text: string; onPick: (value: string) => void; maxLength: number }) {
  const options = foodCompletions(text).filter(o => o.value.length <= maxLength);
  return options.length ? <div role="group" aria-label="השלמת שם מזון" className="flex flex-wrap gap-2">
    {options.map(o => <Btn key={o.label} type="button" variant="outline" onClick={() => onPick(o.value)}>{o.label}</Btn>)}
  </div> : null;
}

function IngredientMatch({ line, onSearch, onTranslate, onSelect, onManual }: {
  line: Line; onSearch: (name: string, query: string) => void; onTranslate: (name: string) => void; onSelect: (food: FoodReference) => void; onManual: () => void;
}) {
  const [editing, setEditing] = useState(!line.query);
  const [draft, setDraft] = useState(line.displayName ?? line.original);
  const term = foodSearchTerm(draft);
  const searchTerm = draft.trim() === (line.displayName ?? line.original) && line.query ? line.query : term;
  const needsTranslation = /[\u05d0-\u05ea]/.test(editing ? searchTerm : line.query);
  const choices = foodChoices(line.query);
  const refine = choices.length > 1 && !line.selected;
  const choose = line.matches.length > 0 && (!line.selected || editing);
  function find() {
    if (!needsTranslation && (searchTerm.length < 2 || searchTerm.length > 100)) return;
    setEditing(false);
    if (needsTranslation) onTranslate(draft.trim());
    else onSearch(draft.trim(), searchTerm);
  }
  return <div className="space-y-2">
    {line.lookupError && <p role="alert" className="text-sm text-destructive">{line.lookupError}</p>}
    {line.translated && !line.selected && <p className="text-sm text-muted-foreground">תרגום מוצע: <bdi>{line.query}</bdi>. בדקו שהוא מתאים למה שאכלתם.</p>}
    {refine && !editing && <fieldset className="space-y-2"><legend className="text-sm font-medium">מה מתאים למה שאכלת?</legend>
      <div className="flex flex-wrap gap-2">{choices.map(p => <Btn key={p.reference} variant="outline" onClick={() => onSearch(p.label, p.reference)}>{p.label}</Btn>)}</div>
    </fieldset>}
    {line.parentFood && <Btn variant="ghost" onClick={() => { if (line.parentFood) onSearch(line.parentFood.name, line.parentFood.query); setEditing(false); }}>חזרה לבחירת סוג</Btn>}
    {choose && <details open={choices.length === 0 || undefined}>
      <summary className="cursor-pointer py-2 text-sm">{choices.length ? "אפשרויות נוספות" : "תוצאות החיפוש"}</summary>
      <label className="block text-sm font-medium">איזה מזון מתאים?
      <select className={`${field} mt-1`} value={line.selected?.fdcId ?? ""} onChange={event => {
        const food = line.matches.find(m => m.fdcId === Number(event.target.value));
        if (food) { onSelect(food); setEditing(false); }
      }}>
        <option value="" disabled>בחירת סוג מהרשימה</option>
        {line.matches.map(m => <option dir="auto" key={m.fdcId} value={m.fdcId!}>{foodResultLabel(m.name)}</option>)}
      </select></label></details>}
    {choices.length === 1 && line.searched && !line.selected && line.matches.length > 0 && !line.translated && <p role="status" className="text-sm">לא נמצאה התאמה מדויקת. אפשר לבחור מזון דומה מתוך האפשרויות הנוספות.</p>}
    {!line.lookupError && line.searched && !line.matches.length && <p role="status" className="text-sm">לא נמצאה התאמה. אפשר לנסות שם אחר או להעתיק ערכים מהאריזה.</p>}
    {editing ? <form className="space-y-2" onSubmit={event => { event.preventDefault(); find(); }}>
      <label className="block text-sm font-medium">מה שם המזון?
        <input dir="auto" maxLength={100} className={`${field} mt-1`} value={draft} placeholder="למשל: תפוז" onChange={e => setDraft(e.target.value)} />
      </label>
      <FoodSuggestions text={draft} onPick={setDraft} maxLength={100}/>
      {needsTranslation && <p className="text-xs text-muted-foreground">בלחיצה, שם המזון יישלח לתרגום חיצוני.</p>}
      <div className="flex flex-wrap gap-2"><Btn type="submit" variant="outline" disabled={!draft.trim() || (!needsTranslation && (searchTerm.length < 2 || searchTerm.length > 100))}>{needsTranslation ? "תרגום והתאמה" : "חיפוש"}</Btn>
        {line.query && <Btn variant="ghost" onClick={() => setEditing(false)}>סגירה</Btn>}</div>
    </form> : <div className="flex flex-wrap items-center gap-x-3">
      {line.selected && <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Check className="size-4 text-primary" aria-hidden="true"/> ערכים זמינים{choices.length === 1 && matchingPreparation(line.query, [line.selected]) ? ` · ${choices[0].label}` : ""}</span>}
      {line.selected && <span className="text-sm">{fmt(line.selected.kcal100)} קק״ל · {fmt(line.selected.protein100,1)} גרם חלבון ל־100 גרם</span>}
      {(!refine && !line.selected && !line.matches.length && line.query) && (needsTranslation ? <div className="space-y-1">
        <p className="text-xs text-muted-foreground">אפשר לתרגם את התיאור הזה בלי לכתוב באנגלית. רק בלחיצה הוא יישלח לתרגום חיצוני.</p>
        <Btn variant="outline" onClick={() => onTranslate(line.original)}>תרגום והתאמה</Btn>
      </div> : <Btn variant="outline" onClick={() => onSearch(line.displayName ?? line.original, line.query)}>{line.lookupError || line.searched ? "לנסות שוב" : "מציאת ערכים"}</Btn>)}
      <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => { setDraft(line.displayName ?? line.original); setEditing(true); }}>{line.selected ? "שינוי המזון" : refine ? "סוג אחר / חיפוש בשם אחר" : "חיפוש בשם אחר"}</button>
    </div>}
    {(!line.selected || editing) && <button type="button" className="min-h-11 text-sm text-primary underline underline-offset-4" onClick={onManual}>הזנת ערכים מהאריזה</button>}
  </div>;
}

function MealEditor({ date, meal, startPhoto, onSaved, onCancel }: {
  date: string; meal: Meal | null; startPhoto: boolean; onSaved: (meal: Meal) => void; onCancel: () => void;
}) {
  const [id] = useState(() => meal?.id ?? crypto.randomUUID());
  const [name, setName] = useState(meal?.name ?? "ארוחה");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[]>(() => meal?.items.map(fromItem) ?? []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [photoMode, setPhotoMode] = useState(startPhoto);
  const [external,setExternal] = useState(!israelPilotEnabled || startPhoto);
  const [catalog,setCatalog] = useState<IsraelFood[] | null>(null);
  const [catalogError,setCatalogError] = useState("");
  const [attempt,setAttempt] = useState(0);
  useEffect(()=>{
    if (!israelPilotEnabled) return;
    const controller=new AbortController();
    setCatalogError("");
    loadIsraelFoods(controller.signal).then(result=>{if (!controller.signal.aborted) setCatalog(result);})
      .catch(e=>{if (!controller.signal.aborted) setCatalogError(errorText(e));});
    return ()=>controller.abort();
  },[attempt]);
  const update = (key: string, patch: Partial<Line>) => setLines(old => old.map(l => l.key === key ? { ...l, ...patch } : l));
  const items = lines.flatMap(l => { const item = confirmed(l); return item ? [item] : []; });
  const totals = nutritionTotal(items);

  async function search(rows: Line[]) {
    rows = rows.filter(r => foodChoices(r.query).length <= 1).slice(0, 6);
    const queries = [...new Set(rows.map(r => referenceQuery(r.query.trim())))];
    if (!queries.length) return;
    const keys = new Set(rows.map(r => r.key));
    setLines(old => old.map(l => keys.has(l.key) ? { ...l, lookupError: undefined } : l));
    setBusy(true); setMessage("");
    try {
      const found = await lookupFoods(queries);
      setLines(old => old.map(line => {
        if (!keys.has(line.key)) return line;
        const matches = found.find(f => f.query === referenceQuery(line.query.trim()))?.foods ?? [];
        const exact = matchingPreparation(line.query, matches);
        return { ...line, matches, selected: line.translated ? null : exact ?? suggestedFood(line.query, matches), searched: true };
      }));
    } catch (e) {
      setLines(old => old.map(l => keys.has(l.key) ? { ...l, lookupError: errorText(e) } : l));
    } finally { setBusy(false); }
  }
  async function describe() {
    const portions = splitMeal(text);
    if (!portions.length || portions.length > 20) { setMessage("יש להזין בין 1 ל־20 מרכיבים."); return; }
    const next = portions.map(p => ({ ...blank(), ...p }));
    setLines(next); setMessage("");
    // Unknown Hebrew stays local until the user chooses translation.
    await search(next.filter(p => p.recognized));
  }
  async function translate(line: Line, source: string) {
    if (source !== line.original) update(line.key, {
      original:source, displayName:source, query:foodSearchTerm(source), selected:null, matches:[], searched:false, lookupError:undefined,
    });
    setBusy(true); setMessage("");
    try {
      const translated = await translateIngredient(source);
      if (lines.length - 1 + translated.length > 20) {
        update(line.key,{ lookupError:"יש מקום לעד 20 מרכיבים בארוחה." }); return;
      }
      const suggestions = translated.map(f => resolveFoodTranslation(f.source, f.query));
      const next = suggestions.map(f => ({ ...blank(), original:f.original, displayName:f.displayName, hint:f.hint,
        query:f.query ?? f.original, translated:f.needsReview,
        grams:suggestions.length === 1 && source === line.original && line.grams ? line.grams : f.grams,
        lookupError:f.query ? undefined : 'המזון לא זוהה. אפשר לשנות את השם או להזין ערכים מהאריזה.' }));
      setLines(old => old.flatMap(l => l.key === line.key ? next : [l]));
      await search(next.filter((_, i) => suggestions[i].query !== null));
    } catch (e) { update(line.key,{ lookupError:errorText(e) }); }
    finally { setBusy(false); }
  }
  async function submit() {
    const input = mealInput.safeParse({ name, date, items });
    if (!input.success || items.length !== lines.length) {
      setMessage("יש לתת שם לארוחה ולאשר לכל מרכיב מקור וגרמים (עד 5,000)."); return;
    }
    setBusy(true); setMessage("");
    try { onSaved(await saveMeal(id, input.data)); }
    catch (e) { setMessage(errorText(e)); } finally { setBusy(false); }
  }
  return <Card className="p-4 space-y-4">
    <p className="journal-kicker">{meal ? "רשומה קיימת" : lines.length ? "שלב 2 / בדיקה" : "שלב 1 / תיעוד"}</p>
    <h2 className="font-bold text-lg">{meal ? "עריכת ארוחה" : lines.length ? "נבדוק מה נכנס לארוחה" : photoMode ? "ארוחה מצולמת" : "מה אכלת?"}</h2>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      {israelPilotEnabled && !external && <>
        {catalogError ? <div role="alert">{catalogError} <Btn variant="outline" onClick={()=>setAttempt(a=>a+1)}>לנסות שוב</Btn></div>
          : !catalog ? <p role="status">טוען את המאגר הישראלי…</p> : lines.length<20 && <IsraelFoodPicker foods={catalog} onPick={(food,label=food.name)=>{
            setLines(old=>[...old,{...blank(),original:label,displayName:label,query:food.name,selected:food}]);
          }}/>}
        {!lines.length && <Btn variant="ghost" onClick={()=>setExternal(true)}>תיאור חופשי או חיפוש מחוץ למאגר הישראלי</Btn>}
      </>}
      {israelPilotEnabled && external && <Btn variant="ghost" onClick={()=>{setExternal(false);setPhotoMode(false);}}>למאגר המזונות הישראלי</Btn>}
      {external && !lines.length && (photoMode ? <PlateCapture onText={() => setPhotoMode(false)} onConfirm={foods => {
        const next = foods.map(f => ({ ...blank(), original:f.label, displayName:f.label, query:f.query }));
        setPhotoMode(false); setLines(next);
        void search(next);
      }} /> : <div className="space-y-2">
        <label className="block text-sm">תיאור הארוחה<textarea dir="auto" className={`${field} py-2`} rows={2} maxLength={1200} value={text} onChange={e => setText(e.target.value)} placeholder="למשל: אכלתי שתי ביצים קשות עם פרוסת לחם מלא" /></label>
        <FoodSuggestions text={text} onPick={setText} maxLength={1200}/>
        <p className="text-xs text-muted-foreground">אפשר לכתוב במשפט אחד, ולהוסיף כמויות בהמשך.</p>
        <Btn disabled={!text.trim()} onClick={() => void describe()}>הערכת ארוחה</Btn>
        <Btn variant="ghost" onClick={() => setPhotoMode(true)}><Camera size={16}/>במקום להקליד, לצלם</Btn>
      </div>)}
        {lines.map((l, index) => <section key={l.key} className="rounded-lg border border-border bg-background p-3 sm:p-4 space-y-3">
        <div className="flex items-center gap-2"><span aria-hidden="true" className="size-7 shrink-0 rounded-full bg-secondary text-primary grid place-items-center text-sm font-semibold">{index + 1}</span>
          <h3 className="flex-1 font-bold break-words min-w-0"><bdi>{l.original || "מרכיב חדש"}</bdi></h3>
          <Btn variant="ghost" aria-label={`הסר מרכיב ${index + 1}`} onClick={() => setLines(old => old.filter(x => x.key !== l.key))}><Trash2 size={16}/></Btn></div>
        {l.selected?.israelCode && !l.manual ? <div className="text-sm space-y-1">
          <p>מקור: משרד הבריאות · {catalog?.find(f=>f.israelCode===l.selected?.israelCode)?.sourceName ?? l.selected.name}</p>
          <p>{fmt(l.selected.kcal100)} קק״ל · {fmt(l.selected.protein100,1)} גרם חלבון ל־100 גרם</p>
        </div> : !l.manual ? <IngredientMatch line={l} onTranslate={source => void translate(l,source)} onSelect={food => update(l.key,{selected:food})}
          onSearch={(name, query) => {
            const parentFood = foodChoices(l.query).some(p => p.reference === query) && foodChoices(l.query).length > 1
              ? { name:l.displayName ?? l.original, query:l.query } : query === l.query ? l.parentFood : undefined;
            const next = { ...l, original:name, displayName:name, query, parentFood, lookupError:undefined, translated:l.translated && l.query === query, selected:null, matches:[], searched:false };
            update(l.key, next); void search([next]);
          }} onManual={() => update(l.key, { manual:true, lookupError:undefined })}/> : <>
          <label className="block text-sm">שם המזון מהתווית<input dir="auto" className={field} maxLength={300} value={l.original} onChange={e => update(l.key, { original: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2">{(["kcal", "protein"] as const).map(k => <label key={k} className="text-sm">{k === "kcal" ? "קק״ל ל־100 גרם" : "חלבון (ג׳) ל־100 גרם"}
            <input type="number" dir="ltr" step="any" min="0" max={k === "kcal" ? 1000 : 100} className={field} value={l[k]} onChange={e => update(l.key, {[k]:e.target.value})} /></label>)}</div>
          <Btn variant="ghost" onClick={() => update(l.key, { manual: false, query:foodSearchTerm(l.original), selected: null, matches: [], searched: false })}>בחירה מרשימת המזונות</Btn>
        </>}
        <label className="block border-t border-border pt-3 text-sm font-semibold">כמה אכלת?
          <span className="mt-1 flex items-center gap-2"><input aria-label="משקל המנה (גרם)" type="number" dir="ltr" step="any" min="0.01" max="5000" inputMode="decimal" className="w-28 min-h-11 rounded border border-border bg-input-background px-2 text-center" placeholder="כמות" value={l.grams} onChange={e => update(l.key, { grams: e.target.value, hint:"" })} /><span>גרם</span></span></label>
        {!l.manual && l.selected?.fdcId && <PortionPicker key={l.selected.fdcId} id={l.selected.fdcId} suggest={!l.grams} onPick={(grams,hint) => update(l.key,{ grams:String(grams),hint })}/>}
        {!l.manual && catalog?.filter(f=>f.israelCode===l.selected?.israelCode).map(food=><IsraelQuantity key={food.israelCode} food={food} onPick={(grams,hint)=>update(l.key,{grams:String(grams),hint})}/>)}
        {l.grams && (Number(l.grams) <= 0 || Number(l.grams) > 5000) ? <p className="text-sm text-destructive">יש להזין כמות גדולה מאפס ועד 5,000 גרם.</p> : l.hint && <small className="block text-muted-foreground">{l.hint}</small>}
        {l.manual && (Number(l.kcal) > 1000 || Number(l.kcal) < 0 || Number(l.protein) > 100 || Number(l.protein) < 0) && <p className="text-sm text-destructive">בדוק את התווית: הטווח ל־100 גרם הוא 0–1,000 קק״ל ו־0–100 גרם חלבון.</p>}
      </section>)}
      {(!photoMode || !!lines.length) && <Btn variant="outline" disabled={lines.length >= 20} onClick={() => setLines(old => [...old, {...blank(),manual:!external}])}><Plus size={16} />{!external ? "הזנת ערכים מהאריזה" : lines.length ? "הוסף מרכיב או רוטב" : "הזנה ידנית"}</Btn>}
      {lines.length > 0 && <label className="block text-sm">שם הארוחה<input className={field} value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>}
      {lines.length > 0 && <div aria-live="polite" className="rounded border border-border p-3 text-sm">
        {items.length > 0 ? <><p className="font-semibold">{items.length === lines.length ? "סיכום הארוחה" : `סיכום ביניים · ${items.length} מתוך ${lines.length} מרכיבים`}</p>
          <p className="mt-1"><strong>{fmt(totals.kcal)}</strong> קק״ל · <strong>{fmt(totals.protein, 1)}</strong> גרם חלבון</p></>
        : <p className="text-muted-foreground">לאחר בחירת המזון והכמות יופיע כאן סיכום הארוחה.</p>}
      </div>}
      {items.length > 0 && items.length === lines.length && <NutritionDetails items={items} />}
      <div className="flex flex-wrap gap-2">{lines.length > 0 && <Btn disabled={lines.length !== items.length || !name.trim()} onClick={() => void submit()}>אשר ושמור ארוחה</Btn>}
        <Btn variant="ghost" onClick={onCancel}>ביטול</Btn></div>
    </fieldset>
    {busy && <p role="status">מעבד…</p>}
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
  </Card>;
}

export function FoodScreen() {
  const [date, setDate] = useState(() => localDay());
  const [meals, setMeals] = useState<Meal[]>([]);
  const [editor, setEditor] = useState<Meal | "new" | "photo" | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setMeals([]); setLoading(true); setLoadError("");
    loadMeals(date, controller.signal).then(result => {
      if (!controller.signal.aborted) setMeals(result);
    }).catch(e => { if (!controller.signal.aborted) setLoadError(errorText(e)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [date, refresh]);
  const totals = nutritionTotal(meals.flatMap(m => m.items));
  async function erase(meal: Meal) {
    if (!window.confirm(`למחוק את "${meal.name}" מהיומן?`)) return;
    setDeleting(true); setNotice("");
    try { await removeMeal(meal.id); setMeals(old => old.filter(m => m.id !== meal.id)); setNotice("הארוחה נמחקה."); }
    catch (e) { setNotice(errorText(e)); } finally { setDeleting(false); }
  }
  return <div className="p-6 space-y-5 max-w-3xl">
    <JournalTitle section="הרגלים / תזונה" title="יומן תזונה" note="מצלמים או מספרים מה אכלתם. בודקים כמויות ושומרים ביומן." />
    <div className="journal-toolbar"><label className="text-sm">יום ביומן<input type="date" dir="ltr" className={field} value={date}
      disabled={!!editor || deleting} onChange={e => { if (e.target.value) { setDate(e.target.value); setNotice(""); } }} /></label>
      {!editor && <div className="flex flex-wrap gap-2">
        <Btn disabled={deleting || loading} onClick={() => { setEditor("photo"); setNotice(""); }}><Camera size={17} />צילום הצלחת</Btn>
        <Btn variant="outline" disabled={deleting || loading} onClick={() => { setEditor("new"); setNotice(""); }}><PencilLine size={17} />תיאור במילים</Btn>
      </div>}</div>
    {loading ? <p role="status">טוען יומן…</p> : loadError ? <div className="space-y-2"><p role="alert">{loadError}</p><Btn variant="outline" disabled={!!editor} onClick={() => setRefresh(r => r + 1)}>נסה שוב</Btn></div>
      : <Card className="p-4"><SectionLabel>סיכום יומי משוער</SectionLabel><strong className="text-xl text-primary">{fmt(totals.kcal)} קק״ל</strong> · {fmt(totals.protein, 1)} גרם חלבון</Card>}
    {editor && <MealEditor date={date} startPhoto={editor === "photo"} meal={typeof editor === "string" ? null : editor} onCancel={() => setEditor(null)} onSaved={meal => {
      setMeals(old => old.some(m => m.id === meal.id) ? old.map(m => m.id === meal.id ? meal : m) : [meal, ...old]);
      setEditor(null); setNotice("הארוחה נשמרה."); if (loadError) setRefresh(r => r + 1);
    }} />}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {!loading && !loadError && !editor && !meals.length && <EmptyState icon={Utensils} title="אין ארוחות ביום הזה" desc="הוסף ארוחה ראשונה כדי לראות את הסיכום שלה כאן." />}
    {!editor && meals.map(meal => {
      const sum = nutritionTotal(meal.items);
      return <Card key={meal.id} className="p-4 space-y-2"><h2 className="font-bold"><bdi>{meal.name}</bdi></h2>
        <p>{fmt(sum.kcal)} קק״ל · {fmt(sum.protein,1)} ג׳ חלבון</p>
        <ul className="text-sm divide-y divide-border">{meal.items.map((item, i) => <li className="py-2" key={i}><bdi>{item.displayName ?? item.name}</bdi> · {fmt(item.grams, 2)} גרם
          <small className="block text-muted-foreground">{fmt(item.kcal100 * item.grams / 100)} קק״ל · {fmt(item.protein100 * item.grams / 100,1)} ג׳ חלבון</small></li>)}</ul>
        <NutritionDetails items={meal.items} />
        <div className="flex gap-2"><Btn variant="outline" disabled={deleting} onClick={() => { setEditor(meal); setNotice(""); }}>עריכה</Btn>
          <Btn variant="ghost" disabled={deleting} onClick={() => void erase(meal)}>מחיקה</Btn></div></Card>;
    })}
    <details className="text-xs text-muted-foreground"><summary className="cursor-pointer py-3">על הערכים התזונתיים</summary>
      החישוב מבוסס על הכמות ואופן ההכנה, לפי תווית האריזה, <a href="https://data.gov.il/dataset/nutrition-database" target="_blank" rel="noreferrer" className="underline">מאגר התזונה הלאומי הישראלי של משרד הבריאות</a> או <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer" className="underline">USDA FoodData Central</a>.</details>
  </div>;
}
