import { useState } from "react";
import { Dumbbell, Clock, BarChart3, Trash2, Loader2, ChevronLeft } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { cn, Card, Dialog, Btn, StatCard, EmptyState, JournalTitle } from "../components/ui";
import { type BootstrapData, type Workout } from "../../lib/api";
import { deleteWorkout } from "../../features/workouts/api";
import { formatWorkoutDate, summarizeWorkout, weeklyVolume } from "../../features/history/metrics";

export function HistoryScreen({ data, onSaved }: { data: BootstrapData | null; onSaved: () => Promise<void> }) {
  const [view, setView] = useState<"list" | "chart">("list");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [inspecting, setInspecting] = useState<Workout | null>(null);
  const [error, setError] = useState<string | null>(null);

  const removeWorkout = async (id: number, name: string) => {
    if (!window.confirm(`לבטל את האימון "${name}"? הפעולה תסיר אותו מהיסטוריית האימונים, מהנפח ומהשיאים.`)) return;
    setDeletingId(id);
    setError(null);
    try {
      await deleteWorkout(id);
      await onSaved();
    } catch {
      setError("לא ניתן היה למחוק את האימון. בדוק את החיבור ונסה שוב.");
    } finally {
      setDeletingId(null);
    }
  };
  const workouts = data?.workouts ?? [];
  const summaries = workouts.map(summarizeWorkout);
  const totalDurationMinutes = summaries.reduce((total, workout) => total + workout.durationMinutes, 0);
  const averageDuration = workouts.length ? Math.round(totalDurationMinutes / workouts.length) : 0;
  const monthlyStart = new Date();
  monthlyStart.setDate(1);
  monthlyStart.setHours(0, 0, 0, 0);
  const monthlyVolume = summaries
    .filter(workout => new Date(workout.date) >= monthlyStart)
    .reduce((total, workout) => total + workout.volume, 0);
  const volumeChart = weeklyVolume(workouts);

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <div className="journal-toolbar">
        <JournalTitle section="ארכיון / רשומות אימון" title="היסטוריה" note="אפשר לפתוח כל רשומה ולראות בדיוק מה בוצע." />
        <div className="flex items-center gap-1.5 bg-muted rounded p-1">
          {(["list", "chart"] as const).map(v => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={cn("px-3 py-1 rounded text-xs font-medium transition-colors", view === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {v === "list" ? "רשימה" : "גרף"}
            </button>
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="סה״כ אימונים" value={String(workouts.length)} sub={workouts.length ? "נשמרו בחשבון" : "התחל באימון הראשון"} />
        <StatCard label="שעות כולל" value={(totalDurationMinutes / 60).toFixed(1)} sub={workouts.length ? `ממוצע ${averageDuration} דק׳` : "אין זמן מצטבר"} />
        <StatCard label="נפח חודשי" value={monthlyVolume ? `${(monthlyVolume / 1000).toFixed(1)}K` : "--"} sub="ק״ג בחודש הנוכחי" accent="green" />
      </div>

      {view === "chart" ? (
        volumeChart.length === 0 ? (
          <EmptyState icon={BarChart3} title="אין עדיין נתוני נפח" desc="סיים אימון עם סטים מסומנים כדי לראות את המגמה השבועית." />
        ) : (
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3">נפח שבועי — 6 שבועות אחרונים</h3>
            <div dir="ltr">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={volumeChart} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "Heebo" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12, direction: "rtl" }}
                    formatter={(v: unknown) => [`${((v as number) / 1000).toFixed(1)}K ק״ג`, "נפח"]}
                    cursor={{ fill: "var(--accent)" }}
                  />
                  <Bar dataKey="volume" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )
      ) : (
        summaries.length === 0 ? (
          <EmptyState icon={Clock} title="ההיסטוריה עדיין ריקה" desc="האימונים שתסיים יופיעו כאן עם משך, סטים ונפח." />
        ) : (
          <div className="space-y-2">
            {summaries.map((workout, index) => (
              <Card key={workout.id} className="p-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setInspecting(workouts[index])} aria-haspopup="dialog" className="min-h-11 flex min-w-0 flex-1 items-center gap-2 sm:gap-4 rounded text-start hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <div className="w-9 h-9 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Dumbbell className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{workout.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{formatWorkoutDate(workout.date)} · {workout.durationMinutes} דק׳</p>
                  </div>
                  <div className="text-end flex-shrink-0">
                    <p className="font-mono font-semibold text-sm tabular-nums">{workout.volume.toLocaleString("he-IL")} <span className="text-xs font-normal text-muted-foreground">ק״ג</span></p>
                    <p className="text-xs text-muted-foreground">{workout.setCount} סטים</p>
                  </div>
                  <ChevronLeft className="w-4 h-4 shrink-0 text-muted-foreground" />
                  </button>
                  <button type="button" onClick={() => void removeWorkout(workout.id, workout.name)} disabled={deletingId === workout.id} aria-label={`בטל אימון ${workout.name}`} className="w-11 h-11 shrink-0 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-50">
                    {deletingId === workout.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {inspecting && (
        <Dialog labelId="history-workout-title" onClose={() => setInspecting(null)} className="max-w-md flex flex-col max-h-[85dvh]">
          <div className="p-4 border-b border-border">
            <h2 id="history-workout-title" className="text-lg font-bold"><bdi>{inspecting.name}</bdi></h2>
            <p className="text-sm text-muted-foreground">{formatWorkoutDate(inspecting.date)} · {inspecting.exercises.length} תרגילים</p>
          </div>
          <div className="p-4 space-y-4 overflow-y-auto">
            {inspecting.exercises.map((exercise, i) => <section key={i}>
              <h3 className="text-sm font-semibold mb-1"><bdi>{exercise.exercise_name}</bdi></h3>
              {exercise.sets.length ? <ul className="divide-y divide-border">
                {exercise.sets.map((set, j) => <li key={j} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>סט {j + 1}{set.is_warmup ? " · חימום" : ""}</span>
                  <span>{set.weight ?? "—"} ק״ג · {set.reps ?? "—"} חזרות</span>
                  <span className={set.done ? "text-primary" : "text-muted-foreground"}>{set.done ? "בוצע" : "לא בוצע"}</span>
                </li>)}
              </ul> : <p className="text-sm text-muted-foreground">לא נרשמו סטים.</p>}
            </section>)}
            {!inspecting.exercises.length && <p className="text-sm text-muted-foreground">לא נרשמו תרגילים באימון הזה.</p>}
          </div>
          <div className="p-3 border-t border-border"><Btn fullWidth size="lg" variant="outline" onClick={() => setInspecting(null)}>סגור</Btn></div>
        </Dialog>
      )}
    </div>
  );
}
