-- Full payment record on each booking (payment-first flow, 14 Dec 2026)
alter table bookings add column if not exists amount_paid numeric;
alter table bookings add column if not exists balance_due numeric;
alter table bookings add column if not exists currency text;
alter table bookings add column if not exists payment_intent_id text;
alter table bookings add column if not exists payment_method text;
alter table bookings add column if not exists receipt_url text;
alter table bookings add column if not exists paid_at timestamptz;
