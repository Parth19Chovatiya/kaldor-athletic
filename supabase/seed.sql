-- ============================================================================
-- KALDOR ATHLETIC — Seed Data
-- ============================================================================

insert into public.gyms (id, slug, name, city, address, gstin, capacity, floor_status_override, floor_status_note, quiet_window)
values (
  '11111111-1111-4111-8111-111111111111',
  'kaldor-athletic-gandhinagar',
  'KALDOR ATHLETIC',
  'Gandhinagar',
  '14, Sector 11 Promenade, Gandhinagar, Gujarat 382011',
  '24AABCK8841E1Z2',
  64,
  'auto',
  'Sunlit platforms open — three oak squat bays free this morning.',
  '11:00 AM – 4:00 PM IST'
)
on conflict (slug) do nothing;

insert into public.plans (id, gym_id, code, name, tagline, price_inr, duration_days, access_window, allowed_slot, pt_credits, freeze_days, featured, features)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111111',
    'OFF_PEAK_90',
    'Off-Peak',
    'Quiet midday access for unhurried sessions.',
    7900,
    90,
    '11:00 AM – 4:00 PM IST',
    'Midday Idle',
    0,
    7,
    false,
    '["All 4 sunlit training spaces","Digital QR keycard & towel service","Locker, eucalyptus shower & tea bar","7 complimentary freeze days"]'::jsonb
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111111',
    'ALL_ACCESS_90',
    'All-Access',
    'Unlimited hours across every studio bay.',
    16500,
    90,
    '05:30 AM – 10:30 PM IST',
    'Flexible',
    2,
    14,
    true,
    '["Unrestricted peak & off-peak entry","2 Private Coaching credits included","Waitlist clear alerts on Busy days","14 freeze days · GST tax invoice"]'::jsonb
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111111',
    'FOUNDERS_180',
    'Founders Coaching',
    'Dedicated coach, priority bay & linen locker.',
    38500,
    180,
    '05:30 AM – 10:30 PM IST',
    'Flexible',
    12,
    30,
    false,
    '["Unlimited all-hours access","12 Private Coaching sessions","Weekly strength & mobility programming","Personal linen locker · 30 freeze days"]'::jsonb
  )
on conflict (gym_id, code) do nothing;
