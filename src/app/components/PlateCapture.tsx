import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import type { PlateFood } from "../../../shared/plate";
import { lookupPlate } from "../../features/food/api";
import { preparePlatePhoto } from "../../features/food/platePhoto";
import { Btn } from "./ui";

type Choice = PlateFood & { included: boolean };
export function PlateCapture({ onConfirm, onText }: { onConfirm: (foods: PlateFood[]) => void; onText: () => void }) {
  const [photo, setPhoto] = useState("");
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [busy, setBusy] = useState<"prepare" | "analyze" | null>(null);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function begin() {
    active.current?.abort();
    active.current = new AbortController();
    setError("");
    return active.current.signal;
  }
  async function pick(file: File) {
    const signal = begin();
    setBusy("prepare"); setChoices(null); setPhoto("");
    try {
      const image = await preparePlatePhoto(file);
      if (!signal.aborted) setPhoto(image);
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error ? e.message : "לא ניתן לקרוא את התמונה.");
    } finally { if (!signal.aborted) setBusy(null); }
  }
  async function analyze() {
    if (!photo || busy) return;
    const signal = begin();
    setBusy("analyze");
    try {
      const { foods } = await lookupPlate(photo, signal);
      if (!signal.aborted) setChoices(foods.map(f => ({ ...f, included: true })));
    } catch (e) {
      if (!signal.aborted) setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "לא ניתן להתחבר לשירות התמונה. אפשר לנסות שוב.");
    } finally { if (!signal.aborted) setBusy(null); }
  }
  const included = choices?.filter(f => f.included) ?? [];
  return <section className="space-y-3 rounded border border-border bg-background p-3" aria-label="צילום הצלחת">
    <h3 className="font-bold">{choices?.length ? "מה באמת היה בצלחת?" : "מה יש בצלחת?"}</h3>
    {!choices && <p className="text-sm text-muted-foreground">צלמו מלמעלה, באור טוב, ורק את האוכל. תוכלו לתקן כל זיהוי.</p>}
    {photo && <img src={photo} alt="תצוגה מקדימה של הצלחת שבחרת" className="w-full max-h-52 object-contain rounded bg-muted" />}
    <div className="flex flex-wrap gap-2">
      {(["camera", "gallery"] as const).map(mode => <label key={mode} className="relative inline-flex items-center gap-2 min-h-11 px-4 rounded-full border border-border bg-card cursor-pointer focus-within:ring-2 focus-within:ring-ring">
        {mode === "camera" ? <Camera size={17} /> : <ImagePlus size={17} />}
        {mode === "camera" ? "צילום במצלמה" : "בחירה מהגלריה"}
        <input type="file" accept={mode === "camera" ? "image/*" : "image/jpeg,image/png,image/webp"} capture={mode === "camera" ? "environment" : undefined}
          disabled={!!busy} className="absolute inset-0 min-h-11 w-full opacity-0 cursor-pointer" onChange={event => {
            const file = event.target.files?.[0]; event.target.value = ""; if (file) void pick(file);
          }} />
      </label>)}
    </div>
    {photo && choices === null && <div className="space-y-2">
      <p className="text-sm">רק בלחיצה על שליחה תועבר התמונה המוקטנת ל־Groq לזיהוי מרכיבים. התמונה לא נשמרת ביומן Tiger8.</p>
      <Btn disabled={!!busy} onClick={() => void analyze()}>שליחת התמונה ל־Groq לזיהוי</Btn>
    </div>}
    {choices !== null && (choices.length === 0 ? <p role="status">לא זוהו מרכיבים בבירור. אפשר לצלם שוב או לתאר את הארוחה במילים.</p> : <>
      <p className="text-sm text-muted-foreground">סמנו את המזונות שאכלתם. שמן, רטבים ומילויים לא תמיד נראים בצילום; אפשר להוסיף אותם בהמשך.</p>
      {choices.map((food,i) => <label key={i} className="flex gap-3 items-center min-h-11 border-b border-border text-sm"><input type="checkbox"
        checked={food.included} onChange={e => setChoices(old => old?.map((f,j) => i === j ? {...f, included:e.target.checked} : f) ?? null)} />
        <strong><bdi>{food.label}</bdi></strong><bdi className="text-muted-foreground">{food.query}</bdi></label>)}
      <Btn disabled={!included.length || !!busy} onClick={() => onConfirm(included)}>חיפוש המזונות שסימנתי ב־USDA</Btn>
    </>)}
    {busy && <p role="status" className="text-sm">{busy === "prepare" ? "מכין תצוגה מקדימה…" : "מזהה מרכיבים בתמונה…"}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Btn variant="ghost" onClick={onText}>להמשיך בתיאור במילים</Btn>
  </section>;
}
