-- =====================================================================
-- 不內耗心理學知識庫 (aifkb_*) — Supabase PostgreSQL Schema & RLS
-- 對象：自己與家庭團隊成員
-- 管理者：davidyeh51@gmail.com（其餘 Google 登入者預設為 user 使用者）
-- =====================================================================

create table if not exists public.aifkb_members (
  email text primary key,
  name text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.aifkb_books (
  id text primary key,
  code text not null unique,
  title text not null,
  subtitle text not null default '',
  author text not null default '',
  category text not null default '不內耗哲學',
  status text not null default 'planned' check (status in ('published', 'draft', 'planned')),
  deck_url text,
  slides_count int not null default 0,
  duration_min int not null default 10,
  svg_count int not null default 0,
  summary text not null default '',
  tags text[] not null default '{}',
  meeting_date date,
  sort_order int not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.aifkb_notes (
  id uuid primary key default gen_random_uuid(),
  book_id text not null references public.aifkb_books(id) on delete cascade,
  slide_no int not null default 1,
  author_email text not null,
  author_name text not null default '',
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.aifkb_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  book_id text not null references public.aifkb_books(id) on delete cascade,
  slide_no int not null,
  label text not null default '',
  created_at timestamptz not null default now(),
  unique (user_email, book_id, slide_no)
);

create table if not exists public.aifkb_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

-- RLS Policies & aifkb_bootstrap() SECURITY DEFINER RPC 已透過 Supabase Migration 部署至專案 cowljafosekwvxithwjd。
