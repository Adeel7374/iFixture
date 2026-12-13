-- iFixture Stripe deposit columns (14 Dec 2026)
alter table bookings add column if not exists deposit_amount numeric;
alter table bookings add column if not exists deposit_paid boolean not null default false;
alter table bookings add column if not exists stripe_session_id text;
