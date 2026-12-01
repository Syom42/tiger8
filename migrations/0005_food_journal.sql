begin;
create table if not exists food_meals (
  user_id bigint not null references users(id) on delete cascade,
  id uuid not null,
  meal_date date not null,
  name text not null,
  items jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists food_meals_user_day_idx on food_meals (user_id, meal_date);
commit;
