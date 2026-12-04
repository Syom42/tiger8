import { useReducer, useState, useEffect, type ElementType } from "react";
import { flushSync } from "react-dom";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import {
  LayoutDashboard, Dumbbell, CalendarDays, Clock, Trophy,
  Scale, Pill, User, Bot, Play, Sun, Moon, X, WifiOff, Activity,
  MoreHorizontal, Utensils,
} from "lucide-react";
import { ApiError, getBootstrapData, type BootstrapData, type Plan } from "../lib/api";
import { cn, Btn, Badge, Card, Dialog, JournalMark, ScreenErrorBoundary, Skeleton } from "./components/ui";
import { readStoredValue, writeStoredValue, clearStoredValue, BOOTSTRAP_CACHE_KEY, WORKOUT_DRAFT_KEY } from "./lib/storage";
import { haptic } from "./lib/haptics";
import { remindersSupported, syncSupplementReminders } from "../features/reminders/notifications";
import { useAndroidBackButton } from "./lib/useAndroidBackButton";
import type { Screen, WorkoutDraft } from "./lib/types";

import { DashboardScreen } from "./screens/DashboardScreen";
import { WorkoutScreen } from "./screens/WorkoutScreen";

// Secondary screens load on demand and preload once the first screen is idle. Navigation waits
// for the module before starting a view transition: suspending mid-transition crashes WebKit.
const screenLoaders = {
  plans: () => import("./screens/PlansScreen").then(m => m.PlansScreen),
  history: () => import("./screens/HistoryScreen").then(m => m.HistoryScreen),
  records: () => import("./screens/RecordsScreen").then(m => m.RecordsScreen),
  bodyweight: () => import("./screens/BodyWeightScreen").then(m => m.BodyWeightScreen),
  supplements: () => import("./screens/SupplementsScreen").then(m => m.SupplementsScreen),
  profile: () => import("./screens/ProfileScreen").then(m => m.ProfileScreen),
  ai: () => import("./screens/AIScreen").then(m => m.AIScreen),
  food: () => import("./screens/FoodScreen").then(m => m.FoodScreen),
};
type LazyScreen = keyof typeof screenLoaders;
const loadedScreens: { [K in LazyScreen]?: Awaited<ReturnType<(typeof screenLoaders)[K]>> } = {};
const isLazyScreen = (screen: Screen): screen is LazyScreen => screen in screenLoaders;

async function loadScreen(id: LazyScreen) {
  if (!loadedScreens[id]) (loadedScreens as Record<LazyScreen, unknown>)[id] = await screenLoaders[id]();
}

function preloadScreens() {
  const run = () => { for (const id of Object.keys(screenLoaders) as LazyScreen[]) void loadScreen(id).catch(() => undefined); };
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}

function ScreenPlaceholder() {
  return <div role="status" aria-label="טוען…" className="p-6 space-y-4 max-w-3xl"><Skeleton className="h-16 w-2/3" /><Skeleton className="h-40 w-full" /></div>;
}

// ─── Navigation config ────────────────────────────────────────────────────────

const NAV: { id: Screen; label: string; icon: ElementType }[] = [
  { id: "dashboard", label: "היומן שלי", icon: CalendarDays },
  { id: "plans", label: "תוכניות", icon: CalendarDays },
  { id: "history", label: "היסטוריה", icon: Clock },
  { id: "records", label: "שיאים", icon: Trophy },
  { id: "bodyweight", label: "משקל גוף", icon: Scale },
  { id: "supplements", label: "תוספים", icon: Pill },
  { id: "ai", label: "מאמן AI", icon: Bot },
  { id: "profile", label: "פרופיל", icon: User },
  { id: "food", label: "יומן תזונה", icon: Utensils },
];

const MOBILE_NAV: { id: Screen; label: string; icon: ElementType }[] = [
  { id: "dashboard", label: "היום", icon: CalendarDays },
  { id: "history", label: "היסטוריה", icon: Clock },
  { id: "records", label: "שיאים", icon: Trophy },
];

const MOBILE_MORE_NAV: { id: Screen; label: string; icon: ElementType }[] = [
  { id: "food", label: "יומן תזונה", icon: Utensils },
  { id: "plans", label: "תוכניות", icon: CalendarDays },
  { id: "bodyweight", label: "משקל גוף", icon: Scale },
  { id: "supplements", label: "תוספים", icon: Pill },
  { id: "ai", label: "מאמן AI", icon: Bot },
  { id: "profile", label: "פרופיל", icon: User },
];

const SCREEN_ORDER: Screen[] = [...MOBILE_NAV, ...MOBILE_MORE_NAV].map(item => item.id);

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};
const supportsViewTransitions = typeof document !== "undefined" && "startViewTransition" in document;
if (supportsViewTransitions) document.documentElement.classList.add("vt-supported");

// direction: -1 moves forward (content enters from the left in RTL), 1 moves back, 0 cross-fades.
function runViewTransition(direction: number, update: () => void) {
  const doc = document as ViewTransitionDocument;
  // WebKit crashes snapshotting while a modal sheet is open, and when entering the workout screen.
  const modalOpen = Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
  if (!doc.startViewTransition || modalOpen || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  document.documentElement.style.setProperty("--vt-dir", String(direction));
  const transition = doc.startViewTransition(() => flushSync(update));
  // A skipped animation still applies the update; it only rejects these promises.
  transition.ready.catch(() => undefined);
  transition.finished.catch(() => undefined);
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [isDark, setIsDark] = useState(() => readStoredValue<boolean>("tiger8_dark_theme") ?? false);
  const [activeWorkoutPlan, setActiveWorkoutPlan] = useState<Plan | null>(null);
  const [offlineMode, setOfflineMode] = useState(() => !navigator.onLine);
  const [bootstrapData, setBootstrapData] = useState<BootstrapData | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [screenLoadFailed, setScreenLoadFailed] = useState(false);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--fj-paper").trim());
    writeStoredValue("tiger8_dark_theme", isDark);
    // Light icons on the dark theme, dark icons on paper.
    if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  }, [isDark]);

  useEffect(() => {
    const setOnline = () => setOfflineMode(false);
    const setOffline = () => setOfflineMode(true);
    window.addEventListener("online", setOnline);
    window.addEventListener("offline", setOffline);
    return () => {
      window.removeEventListener("online", setOnline);
      window.removeEventListener("offline", setOffline);
    };
  }, []);

  useEffect(() => {
    getBootstrapData()
      .then(data => {
        writeStoredValue(BOOTSTRAP_CACHE_KEY, data);
        setBootstrapData(data);
        setOfflineMode(false);
      })
      .catch(error => {
        if (error instanceof ApiError && error.status === 401) {
          window.location.assign("/login.html");
          return;
        }
        console.error("Failed to load Tiger8 data", error);
        const cachedData = readStoredValue<BootstrapData>(BOOTSTRAP_CACHE_KEY);
        if (cachedData) {
          setBootstrapData(cachedData);
          setOfflineMode(true);
          setBootstrapError("מוצגים נתונים שמורים. חיבור לרשת נדרש כדי לסנכרן שינויים.");
        } else {
          setBootstrapError("לא ניתן היה לטעון את הנתונים. בדוק את החיבור ונסה לרענן.");
        }
      })
      .finally(() => {
        setBootstrapLoading(false);
        preloadScreens();
      });
  }, []);

  const refreshBootstrapData = async () => {
    try {
      const data = await getBootstrapData();
      writeStoredValue(BOOTSTRAP_CACHE_KEY, data);
      setBootstrapData(data);
      setBootstrapError(null);
      setOfflineMode(false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        window.location.assign("/login.html");
        return;
      }
      console.error("Failed to refresh Tiger8 data", error);
      setOfflineMode(true);
      setBootstrapError("לא ניתן היה לסנכרן את השינויים. נסה שוב כאשר החיבור יחזור.");
    }
  };

  useEffect(() => {
    if (!bootstrapData || !remindersSupported()) return;
    void syncSupplementReminders(bootstrapData.supplements);
  }, [bootstrapData?.supplements]);

  useEffect(() => {
    if (!bootstrapData || activeWorkoutPlan) return;
    const draft = readStoredValue<WorkoutDraft>(WORKOUT_DRAFT_KEY);
    const plan = draft && bootstrapData.plans.find(item => item.id === draft.planId);
    if (plan) {
      setActiveWorkoutPlan(plan);
      setScreen("workout");
    } else if (draft) {
      clearStoredValue(WORKOUT_DRAFT_KEY);
    }
  }, [activeWorkoutPlan, bootstrapData]);

  const workoutActive = activeWorkoutPlan !== null;
  const scheduledPlan = () => {
    const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const planId = bootstrapData?.weekPlan[dayKeys[new Date().getDay()]];
    return bootstrapData?.plans.find(plan => plan.id === Number(planId)) ?? null;
  };
  const startPlan = (plan: Plan) => {
    if (activeWorkoutPlan || !plan.exercises.length) return;
    haptic("medium");
    // No view transition here: WebKit crashes snapshotting the workout's container-query layout.
    setActiveWorkoutPlan(plan);
    setScreen("workout");
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const startWorkout = () => {
    const plan = scheduledPlan();
    if (plan?.exercises.length) startPlan(plan);
    else navigate("plans");
  };

  const navigate = (s: Screen) => {
    if (activeWorkoutPlan) return;
    if (s === screen) {
      setShowMobileMore(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const from = SCREEN_ORDER.indexOf(screen);
    const to = SCREEN_ORDER.indexOf(s);
    const direction = from < 0 || to < 0 ? 0 : to > from ? -1 : 1;
    haptic("light");
    const go = () => runViewTransition(direction, () => {
      setScreen(s);
      setShowMobileMore(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    if (isLazyScreen(s) && !loadedScreens[s]) void loadScreen(s).then(go, go);
    else go();
  };

  // Covers a first render on a lazy screen (e.g. a failed preload); navigation normally loads it first.
  useEffect(() => {
    if (!isLazyScreen(screen) || loadedScreens[screen]) return;
    loadScreen(screen).then(rerender, () => setScreenLoadFailed(true));
  }, [screen]);

  useAndroidBackButton(() => {
    if (activeWorkoutPlan || screen === "dashboard") return false;
    navigate("dashboard");
    return true;
  });

  const renderScreen = () => {
    if (activeWorkoutPlan) return <WorkoutScreen plan={activeWorkoutPlan} data={bootstrapData} onComplete={async () => {
      await refreshBootstrapData();
      setActiveWorkoutPlan(null);
      setScreen("history");
    }} />;
    if (screen === "dashboard") {
      return <DashboardScreen onStartPlan={startPlan} onLibrary={() => navigate("plans")} onHistory={() => navigate("history")} data={bootstrapData} loading={bootstrapLoading} />;
    }
    if (!isLazyScreen(screen)) return null;
    const { plans: PlansScreen, history: HistoryScreen, records: RecordsScreen, bodyweight: BodyWeightScreen,
      supplements: SupplementsScreen, profile: ProfileScreen, ai: AIScreen, food: FoodScreen } = loadedScreens;
    if (!loadedScreens[screen]) {
      if (!screenLoadFailed) return <ScreenPlaceholder />;
      return <div className="p-6"><Card className="max-w-md p-5 space-y-3"><h1 className="text-lg font-semibold">המסך לא נטען</h1><p className="text-sm text-muted-foreground">ייתכן שהחיבור נותק או שיצאה גרסה חדשה.</p><Btn onClick={() => window.location.reload()}>רענן</Btn></Card></div>;
    }
    switch (screen) {
      case "plans": return PlansScreen && <PlansScreen data={bootstrapData} onStartPlan={startPlan} onSaved={refreshBootstrapData} />;
      case "history": return HistoryScreen && <HistoryScreen data={bootstrapData} onSaved={refreshBootstrapData} />;
      case "records": return RecordsScreen && <RecordsScreen data={bootstrapData} onSaved={refreshBootstrapData} />;
      case "bodyweight": return BodyWeightScreen && <BodyWeightScreen data={bootstrapData} onSaved={refreshBootstrapData} />;
      case "supplements": return SupplementsScreen && <SupplementsScreen data={bootstrapData} onSaved={refreshBootstrapData} />;
      case "profile": return ProfileScreen && <ProfileScreen isDark={isDark} setIsDark={setIsDark} offlineMode={offlineMode} data={bootstrapData} onSaved={refreshBootstrapData} />;
      case "ai": return AIScreen && <AIScreen />;
      case "food": return FoodScreen && <FoodScreen />;
    }
  };

  return (
    <div dir="rtl" className="flex min-h-dvh bg-background text-foreground" style={{ fontFamily: "'Heebo', sans-serif" }}>
      {/* Desktop sidebar — right side in RTL */}
      <aside className="journal-sidebar hidden md:flex flex-col w-48 lg:w-56 sticky top-0 h-dvh bg-card border-l border-border flex-shrink-0">
        <div className="px-4 py-5 border-b border-border">
          <JournalMark />
        </div>

        <div className="px-3 py-3 border-b border-border">
          <Btn
            variant="primary"
            size="sm"
            fullWidth
            onClick={startWorkout}
            disabled={workoutActive || !bootstrapData}
          >
            <Play className="w-3.5 h-3.5" />
            {workoutActive ? "אימון פעיל" : scheduledPlan()?.exercises.length ? "התחל אימון" : "בחירת תוכנית"}
          </Btn>
        </div>

        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
          {NAV.map((item, index) => {
            const active = !workoutActive && screen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                disabled={workoutActive}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm transition-colors text-right",
                  active
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
                <span aria-hidden="true" className="ms-auto text-xs tabular-nums">{String(index + 1).padStart(2, "0")}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2 border-t border-border space-y-0.5">
          {offlineMode && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-destructive/10 text-destructive text-xs mb-1">
              <WifiOff className="w-3.5 h-3.5" />
              מצב לא מקוון
            </div>
          )}
          <button
            onClick={() => setIsDark(!isDark)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {isDark ? "מצב יום" : "מצב לילה"}
          </button>
        </div>
      </aside>

      {/* Main content */}
      {/* The document is the scroller: nested full-height scroll boxes stutter on mobile. */}
      <main className="journal-main flex-1 min-w-0 overflow-x-clip pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0 w-full max-w-full">
        <header className="journal-appbar md:hidden sticky top-0 z-40 bg-card border-b border-border px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between">
          <JournalMark />
          <div className="flex items-center gap-2">
            {workoutActive && (
              <Badge variant="green">
                <Activity className="w-3 h-3" />
                אימון פעיל
              </Badge>
            )}
            <button
              onClick={() => setIsDark(!isDark)}
              aria-label={isDark ? "החלף למצב יום" : "החלף למצב לילה"}
              title={isDark ? "החלף למצב יום" : "החלף למצב לילה"}
              className="w-8 h-8 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {bootstrapError && (
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-3 text-sm">
            <p role="status">{bootstrapError}</p>
            <Btn variant="outline" disabled={bootstrapLoading} onClick={async () => {
              setBootstrapLoading(true);
              try { await refreshBootstrapData(); } finally { setBootstrapLoading(false); }
            }}>{bootstrapLoading ? "טוען…" : "נסה שוב"}</Btn>
          </div>
        )}
        <ScreenErrorBoundary>
          <div key={activeWorkoutPlan ? "workout" : screen} className={cn("journal-screen", activeWorkoutPlan && "journal-screen-fade")}>
            {bootstrapData || !bootstrapError ? renderScreen() : null}
          </div>
        </ScreenErrorBoundary>
      </main>

      {/* Mobile bottom nav */}
      {!workoutActive && <nav className="journal-tabbar md:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border flex items-center justify-around px-1 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {MOBILE_NAV.map(item => {
          const active = !workoutActive && screen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              aria-current={active ? "page" : undefined}
              disabled={workoutActive}
              className={cn(
                "flex flex-col items-center gap-0.5 px-2 py-1.5 rounded min-w-[52px] transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setShowMobileMore(true)}
          aria-haspopup="dialog"
          aria-expanded={showMobileMore}
          disabled={workoutActive}
          className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded min-w-[52px] transition-colors text-muted-foreground"
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10px] leading-none">עוד</span>
        </button>
        <button
          onClick={startWorkout}
          disabled={!bootstrapData}
          aria-label={scheduledPlan()?.exercises.length ? "התחל את אימון היום" : "בחירת תוכנית לאימון"}
          className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded min-w-[52px] transition-colors text-foreground font-semibold"
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center -mt-5 bg-primary text-primary-foreground ring-4 ring-card shadow-md">
            <Play className="w-4 h-4 fill-current" />
          </div>
          <span className="text-[10px] leading-none mt-1">{workoutActive ? "ממשיך" : "אימון"}</span>
        </button>
      </nav>}
      {showMobileMore && (
        <Dialog labelId="more-navigation-title" onClose={() => setShowMobileMore(false)} dismissOnBackdrop className="max-w-md p-5 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <h2 id="more-navigation-title" className="font-semibold">ניווט נוסף</h2>
              <button type="button" onClick={() => setShowMobileMore(false)} aria-label="סגור" className="w-10 h-10 flex items-center justify-center text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            {MOBILE_MORE_NAV.map(item => (
              <button key={item.id} type="button" onClick={() => navigate(item.id)} className="w-full flex items-center gap-3 px-3 py-3 rounded text-right hover:bg-accent">
                <item.icon className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            ))}
        </Dialog>
      )}
    </div>
  );
}
