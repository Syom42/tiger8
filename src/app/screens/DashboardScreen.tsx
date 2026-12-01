import { useState } from "react";
import {
  Flame, Dumbbell, Target, BarChart3, Trophy, Play, Check, Clock,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { Card, SectionLabel, Btn, JournalTitle, StatCard, Skeleton, EmptyState } from "../components/ui";
import type { BootstrapData, Plan } from "../../lib/api";
import { formatWorkoutDate, summarizeWorkout, weeklyVolume } from "../../features/history/metrics";

export function DashboardScreen({
  onStartPlan, onLibrary,
  data,
  loading,
  onHistory,
}: {
  onStartPlan: (plan: Plan) => void;
  onLibrary: () => void;
  data: BootstrapData | null;
  loading: boolean;
  onHistory: () => void;
}) {

  const [selectedDay, setSelectedDay] = useState(() => new Date().getDay());
  if (loading) {
    return (
      <div className="p-6 space-y-6 max-w-4xl">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-7 w-32" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
        <Skeleton className="h-48 rounded-lg" />
        <div className="grid grid-cols-7 gap-1">
          {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-16 rounded" />)}
        </div>
      </div>
    );
  }

  const currentDate = new Date();
  const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const plansById = new Map(data?.plans.map(plan => [plan.id, plan]) ?? []);
  const selectedPlan = plansById.get(Number(data?.weekPlan[dayKeys[selectedDay]]));
  const displayName = data?.profile.name || data?.profile.email?.split("@")[0] || "ספורטאי";
  const weekStart = new Date(currentDate);
  weekStart.setDate(currentDate.getDate() - currentDate.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const dateAt = (index: number) => {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + index);
    return day;
  };
  const selectedDate = dateAt(selectedDay);
  const workoutsThisWeek = (data?.workouts ?? []).filter(workout => new Date(workout.date) >= weekStart).length;
  const latestPr = Object.entries(data?.prs ?? {})
    .filter(([, pr]) => Number(pr.weight) > 0)
    .sort(([, first], [, second]) => new Date(second.date ?? 0).getTime() - new Date(first.date ?? 0).getTime())[0];
  const workoutSummaries = (data?.workouts ?? []).map(summarizeWorkout);
  const volumeChart = weeklyVolume(data?.workouts ?? []);
  const weekDays = [
    { day: "א", key: "sun" }, { day: "ב", key: "mon" }, { day: "ג", key: "tue" },
    { day: "ד", key: "wed" }, { day: "ה", key: "thu" }, { day: "ו", key: "fri" }, { day: "ש", key: "sat" },
  ];

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <JournalTitle section={`יומן אימונים / ${currentDate.toLocaleDateString("he-IL", {month:"long", year:"numeric"})}`}
        title="השבוע שלי" note={`שלום, ${displayName}. כאן אפשר לעבור בין ימי האימון והמנוחה.`} folio={String(currentDate.getDate()).padStart(2,"0")} />
      <section aria-label="שבוע נוכחי" className="journal-week">
        {weekDays.map(({day,key}, i) => {
          const date = dateAt(i);
          const assigned = plansById.get(Number(data?.weekPlan[key]));
          const completed = data?.workouts.some(w => new Date(w.date).toDateString() === date.toDateString());
          const current = i === currentDate.getDay();
          return <button key={key} type="button" onClick={() => setSelectedDay(i)} aria-pressed={selectedDay === i}
            aria-current={current ? "date" : undefined} aria-label={`${date.toLocaleDateString("he-IL",{weekday:"long", day:"numeric",month:"long"})}, ${assigned?.name ?? "מנוחה"}${completed ? ", בוצע אימון" : ""}`}>
            <span>{current ? "היום" : day}</span><b>{date.getDate()}</b><small>{completed ? "✓" : assigned ? "אימון" : "מנוחה"}</small>
          </button>;
        })}
      </section>

      {/* Today's workout */}
      <div>
        <SectionLabel>{selectedDate.toLocaleDateString("he-IL",{weekday:"long",day:"numeric",month:"long"})}</SectionLabel>
        <Card className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex-1">
              <h3 className="font-bold text-xl leading-tight"><bdi>{selectedPlan?.name ?? "יום ללא אימון מתוכנן"}</bdi></h3>
              <p className="text-sm text-muted-foreground mt-1">{selectedPlan?.exercises.length ? `${selectedPlan.exercises.length} תרגילים בתוכנית` : data?.plans.length ? "גם ביום מנוחה אפשר לבחור אימון מהספרייה." : "בספריית התוכניות אפשר לבחור תבנית או לבנות תוכנית ראשונה."}</p>
            </div>
            <Btn onClick={() => selectedPlan?.exercises.length ? onStartPlan(selectedPlan) : onLibrary()} size="lg">
              {selectedPlan?.exercises.length ? <Play className="w-4 h-4" /> : <Target className="w-4 h-4" />}
              {selectedPlan?.exercises.length ? "התחל אימון" : "לספריית התוכניות"}
            </Btn>
          </div>
          <div className="space-y-0 divide-y divide-border not-empty:mt-4">
            {(selectedPlan?.exercises ?? []).map((ex, i) => (
              <div key={`${ex.exercise_name}-${i}`} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">{i + 1}</span>
                  <bdi className="text-sm font-medium">{ex.exercise_name}</bdi>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="font-mono">מנוחה {ex.rest_seconds ?? 120} שנ׳</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="אימונים השבוע" value={String(workoutsThisWeek)} sub={`${data?.workouts.length ?? 0} סה״כ`} icon={Dumbbell} accent="green" />
        <StatCard label="תוכניות" value={String(data?.plans.length ?? 0)} sub="בספרייה שלך" icon={Target} />
        <StatCard label="שיאים אישיים" value={String(Object.keys(data?.prs ?? {}).length)} sub="משקל מקסימלי" icon={BarChart3} accent="green" />
        <StatCard label="שיא אחרון" value={latestPr ? String(latestPr[1].weight) : "--"} sub={latestPr ? latestPr[0] : "אין שיאים"} icon={Trophy} accent="gold" />
      </div>

      {/* Recent + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <SectionLabel action={<button type="button" onClick={onHistory} className="text-primary hover:underline">לכל האימונים</button>}>אימונים אחרונים</SectionLabel>
          {workoutSummaries.length === 0 ? (
            <EmptyState icon={Clock} title="אין אימונים אחרונים" desc="סיים אימון כדי לראות אותו כאן." />
          ) : <div className="space-y-2">
            {workoutSummaries.slice(0, 3).map(workout => (
              <Card key={workout.id} className="flex items-center justify-between p-3 px-4 hover:border-primary/30 transition-colors">
                <div>
                  <p className="text-sm font-medium">{workout.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{formatWorkoutDate(workout.date)} · {workout.durationMinutes} דק׳</p>
                </div>
                <div className="text-left">
                  <p className="text-sm font-mono font-semibold">{workout.volume.toLocaleString("he-IL")} <span className="text-xs text-muted-foreground font-normal">ק״ג</span></p>
                  <p className="text-xs text-muted-foreground">{workout.setCount} סטים</p>
                </div>
              </Card>
            ))}
          </div>}
        </div>
        <div>
          <SectionLabel>נפח שבועי</SectionLabel>
          {volumeChart.length === 0 ? <EmptyState icon={BarChart3} title="אין עדיין נפח" desc="נפח שבועי יופיע אחרי סטים שהושלמו." /> : <Card className="p-4">
            <div dir="ltr">
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={volumeChart} barSize={18} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "Heebo" }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 6, fontSize: 12, fontFamily: "Heebo", direction: "rtl" }}
                    formatter={(v: unknown) => [`${((v as number) / 1000).toFixed(1)}K ק״ג`, "נפח"]}
                    cursor={{ fill: "var(--accent)" }}
                  />
                  <Bar dataKey="volume" fill="var(--primary)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>}
        </div>
      </div>
    </div>
  );
}
