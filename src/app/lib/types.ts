export type Screen =
  | "dashboard" | "plans" | "workout" | "history"
  | "records" | "bodyweight" | "supplements" | "profile" | "ai" | "food";

export type WorkoutSet = {
  weight: number;
  reps: number;
  done: boolean;
  rpe: number | null;
  rir: number | null;
  isWarmup: boolean;
};

export type WorkoutExercise = {
  id: number; name: string; sets: WorkoutSet[];
  lastSession: string; progressionHint: string | null; pr: number; restSeconds: number;
  supersetGroup: string | null;
};

export type WorkoutDraft = {
  planId: number;
  exercises: WorkoutExercise[];
  elapsed: number;
  restTimer: number | null;
  // Wall-clock anchors keep timers correct while the phone is locked. Older drafts lack them.
  startedAt?: number;
  restEndsAt?: number | null;
};
