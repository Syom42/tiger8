create table if not exists israel_food_catalog (
  code integer primary key,
  source_name text not null,
  nutrients jsonb not null,
  portions jsonb not null
);
