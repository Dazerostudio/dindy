-- Copia di riferimento della struttura applicata al database (passo 1).
create table public.categorie (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  gruppo text not null check (gruppo in ('cura','tempo','muoversi','acquisti','casa')),
  icona text not null default 'altro',
  ordine int not null default 100,
  archiviata boolean not null default false,
  creata_il timestamptz not null default now(),
  unique (user_id, nome), unique (user_id, id)
);
create table public.movimenti (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  centesimi bigint not null check (centesimi > 0 and centesimi < 100000000),
  tipo text not null default 'spesa' check (tipo in ('spesa','entrata')),
  categoria_id uuid,
  nota text not null default '' check (char_length(nota) <= 300),
  conto text check (conto in ('carta','contanti')),
  origine text not null default 'manuale' check (origine in ('manuale','monefy','applepay')),
  chiave_import text,
  da_rimborsare boolean not null default false,
  rimborsata_il date,
  creato_il timestamptz not null default now(),
  unique (user_id, chiave_import),
  foreign key (user_id, categoria_id) references public.categorie (user_id, id),
  check (tipo = 'entrata' or categoria_id is not null or origine = 'applepay'),
  check (rimborsata_il is null or da_rimborsare)
);
create index movimenti_utente_data on public.movimenti (user_id, data desc);
create index movimenti_utente_categoria on public.movimenti (user_id, categoria_id);
alter table public.categorie enable row level security;
alter table public.movimenti enable row level security;
create policy "categorie proprie" on public.categorie for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "movimenti propri" on public.movimenti for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.categorie, public.movimenti from anon, authenticated;
grant select, insert, update, delete on public.categorie, public.movimenti to authenticated;
-- La registrazione e' limitata da un trigger su auth.users che controlla private.email_ammesse.
