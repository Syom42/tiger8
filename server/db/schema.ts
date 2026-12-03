// Drizzle schema — mirrors schema.sql. Edit both in lockstep.
import {
  pgTable, bigserial, bigint, text, integer, numeric, boolean,
  timestamp, primaryKey, uuid, date, jsonb, index,
} from 'drizzle-orm/pg-core';
import type { FoodReference, IsraelPortion, MealItem } from '../../shared/food.js';

export const israelFoodCatalog = pgTable('israel_food_catalog', {
  code: integer('code').primaryKey(),
  sourceName: text('source_name').notNull(),
  nutrients: jsonb('nutrients').$type<Omit<FoodReference,'name'|'fdcId'|'israelCode'>>().notNull(),
  portions: jsonb('portions').$type<IsraelPortion[]>().notNull(),
});

export const users = pgTable('users', {
  id:           bigserial('id', { mode: 'number' }).primaryKey(),
  email:        text('email').unique().notNull(),
  passwordHash: text('password_hash'),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const userProfiles = pgTable('user_profiles', {
  userId:   bigint('user_id', { mode: 'number' }).primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  name:     text('name'),
  age:      integer('age'),
  height:   numeric('height'),
  goal:     text('goal'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
});

export const exercises = pgTable('exercises', {
  id:          text('id').primaryKey(),
  userId:      bigint('user_id', { mode: 'number' }).references(() => users.id, { onDelete: 'cascade' }),
  name:        text('name').notNull(),
  muscle:      text('muscle').notNull(),
  description: text('description'),
  isCustom:    boolean('is_custom').notNull().default(false),
});

export const workouts = pgTable('workouts', {
  id:        bigint('id', { mode: 'number' }).primaryKey(),
  userId:    bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  name:      text('name').notNull(),
  muscles:   text('muscles').array(),
  date:      timestamp('date', { withTimezone: true }).notNull(),
  duration:  integer('duration'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workoutExercises = pgTable('workout_exercises', {
  id:           bigserial('id', { mode: 'number' }).primaryKey(),
  workoutId:    bigint('workout_id', { mode: 'number' }).notNull().references(() => workouts.id, { onDelete: 'cascade' }),
  exerciseName: text('exercise_name').notNull(),
  restSeconds:  integer('rest_seconds').default(120),
  supersetGroup: text('superset_group'),
  sortOrder:    integer('sort_order').notNull().default(0),
});

export const workoutSets = pgTable('workout_sets', {
  id:                bigserial('id', { mode: 'number' }).primaryKey(),
  workoutExerciseId: bigint('workout_exercise_id', { mode: 'number' }).notNull().references(() => workoutExercises.id, { onDelete: 'cascade' }),
  weight:            text('weight'),
  reps:              text('reps'),
  done:              boolean('done').notNull().default(false),
  rpe:               integer('rpe'),
  rir:               integer('rir'),
  isWarmup:          boolean('is_warmup').notNull().default(false),
  sortOrder:         integer('sort_order').notNull().default(0),
});

export const plans = pgTable('plans', {
  id:          bigint('id', { mode: 'number' }).primaryKey(),
  userId:      bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  name:        text('name').notNull(),
  description: text('description'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const planExercises = pgTable('plan_exercises', {
  id:           bigserial('id', { mode: 'number' }).primaryKey(),
  planId:       bigint('plan_id', { mode: 'number' }).notNull().references(() => plans.id, { onDelete: 'cascade' }),
  exerciseName: text('exercise_name').notNull(),
  restSeconds:  integer('rest_seconds').default(120),
  targetSets:   integer('target_sets').default(3),
  targetReps:   integer('target_reps').default(10),
  supersetGroup: text('superset_group'),
  sortOrder:    integer('sort_order').notNull().default(0),
});

export const weekPlan = pgTable('week_plan', {
  userId: bigint('user_id', { mode: 'number' }).primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  sun:    bigint('sun', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  mon:    bigint('mon', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  tue:    bigint('tue', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  wed:    bigint('wed', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  thu:    bigint('thu', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  fri:    bigint('fri', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
  sat:    bigint('sat', { mode: 'number' }).references(() => plans.id, { onDelete: 'set null' }),
});

export const personalRecords = pgTable('personal_records', {
  userId:       bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  exerciseName: text('exercise_name').notNull(),
  weight:       numeric('weight'),
  reps:         integer('reps'),
  achievedAt:   timestamp('achieved_at', { withTimezone: true }),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.exerciseName] }),
}));

export const weightLog = pgTable('weight_log', {
  id:       bigserial('id', { mode: 'number' }).primaryKey(),
  userId:   bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  weight:   numeric('weight').notNull(),
  date:     text('date').notNull(),
  note:     text('note'),
  loggedAt: timestamp('logged_at', { withTimezone: true }).notNull().defaultNow(),
});

export const foodMeals = pgTable('food_meals', {
  userId: bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  id: uuid('id').notNull(),
  date: date('meal_date').notNull(),
  name: text('name').notNull(),
  items: jsonb('items').$type<MealItem[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => ({
  pk: primaryKey({ columns: [t.userId, t.id] }),
  dayIndex: index('food_meals_user_day_idx').on(t.userId, t.date),
}));

export const supplements = pgTable('supplements', {
  id:      text('id').primaryKey(),
  userId:  bigint('user_id', { mode: 'number' }).notNull().references(() => users.id, { onDelete: 'cascade' }),
  name:    text('name').notNull(),
  dose:    text('dose'),
  time:    text('time'),
  enabled: boolean('enabled').notNull().default(true),
});

export const supplementTaken = pgTable('supplement_taken', {
  supplementId: text('supplement_id').notNull().references(() => supplements.id, { onDelete: 'cascade' }),
  takenDate:    text('taken_date').notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.supplementId, t.takenDate] }),
}));

// ---- Inferred row types (use these instead of re-declaring shapes) ----------

export type UserRow            = typeof users.$inferSelect;
export type UserProfileRow     = typeof userProfiles.$inferSelect;
export type ExerciseRow        = typeof exercises.$inferSelect;
export type WorkoutRow         = typeof workouts.$inferSelect;
export type WorkoutExerciseRow = typeof workoutExercises.$inferSelect;
export type WorkoutSetRow      = typeof workoutSets.$inferSelect;
export type PlanRow            = typeof plans.$inferSelect;
export type PlanExerciseRow    = typeof planExercises.$inferSelect;
export type WeekPlanRow        = typeof weekPlan.$inferSelect;
export type PersonalRecordRow  = typeof personalRecords.$inferSelect;
export type WeightLogRow       = typeof weightLog.$inferSelect;
export type SupplementRow      = typeof supplements.$inferSelect;

export type NewPlanExercise    = typeof planExercises.$inferInsert;
export type NewWorkoutSet      = typeof workoutSets.$inferInsert;
export type NewPersonalRecord  = typeof personalRecords.$inferInsert;
