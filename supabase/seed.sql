-- Civitas Sprint 1: Idempotent Baseline Seed Data
-- Run after applying 202612030001_sprint1_schema_rls.sql

INSERT INTO public.agencies (name, code, description, is_active)
VALUES
  (
    'Dinas Perhubungan',
    'DISHUB',
    'Pengelolaan lalu lintas, rambu jalan, penerangan jalan umum (PJU), dan keselamatan transportasi.',
    true
  ),
  (
    'Dinas Pekerjaan Umum',
    'DPU',
    'Perbaikan jalan berlubang, jembatan, trotoar, drainase kota, dan infrastruktur publik.',
    true
  ),
  (
    'Dinas Lingkungan Hidup',
    'DLH',
    'Penanganan sampah liar, pencemaran saluran air, pohon tumbang, dan ruang terbuka hijau.',
    true
  ),
  (
    'Satpol PP',
    'SATPOL',
    'Penegakan ketertiban umum, penertiban bangunan liar, dan gangguan ketenteraman warga.',
    true
  ),
  (
    'Dinas Sosial',
    'DINSOS',
    'Penanganan warga rentan, bantuan sosial darurat, dan layanan kesejahteraan masyarakat.',
    true
  )
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.triage_rules (keyword, category, agency_id, priority, urgency_score, sla_minutes, is_active)
SELECT v.keyword, v.category, a.id, v.priority::public.ticket_priority, v.urgency_score, v.sla_minutes, true
FROM (
  VALUES
    ('kabel putus', 'Lalu Lintas & Penerangan', 'DISHUB', 'EMERGENCY', 96, 240),
    ('lampu lalu lintas mati', 'Lalu Lintas & Penerangan', 'DISHUB', 'EMERGENCY', 94, 240),
    ('jalan amblas', 'Jalan & Infrastruktur', 'DPU', 'EMERGENCY', 95, 240),
    ('pohon tumbang', 'Lingkungan & Kebersihan', 'DLH', 'HIGH', 88, 1440),
    ('jalan berlubang', 'Jalan & Infrastruktur', 'DPU', 'HIGH', 78, 1440),
    ('drainase tersumbat', 'Jalan & Infrastruktur', 'DPU', 'HIGH', 82, 1440),
    ('sampah menumpuk', 'Lingkungan & Kebersihan', 'DLH', 'MEDIUM', 65, 4320),
    ('lampu jalan mati', 'Lalu Lintas & Penerangan', 'DISHUB', 'MEDIUM', 64, 4320),
    ('pkl trotoar', 'Ketertiban Umum', 'SATPOL', 'MEDIUM', 58, 4320),
    ('bantuan darurat', 'Layanan Sosial', 'DINSOS', 'HIGH', 85, 1440)
) AS v(keyword, category, agency_code, priority, urgency_score, sla_minutes)
JOIN public.agencies a ON a.code = v.agency_code
ON CONFLICT DO NOTHING;

INSERT INTO public.system_settings (key, value)
VALUES
  ('sla_mode', '"CALENDAR"'::jsonb),
  ('public_rate_limit_per_min', '5'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- Membuat akun Admin / Officer pertama:
-- 1. Buat user di Supabase Dashboard -> Authentication -> Users (dapatkan UUID).
-- 2. Jalankan SQL berikut dengan mengganti <AUTH_USER_UUID>:
--
-- INSERT INTO public.profiles (id, full_name, role, agency_id, is_active)
-- VALUES ('<AUTH_USER_UUID>', 'Admin Civitas', 'ADMIN', NULL, true);
--
-- Untuk Officer instansi (contoh DISHUB):
-- INSERT INTO public.profiles (id, full_name, role, agency_id, is_active)
-- SELECT '<AUTH_USER_UUID>', 'Petugas Dishub', 'OFFICER', id, true
-- FROM public.agencies WHERE code = 'DISHUB';
-- ============================================================================
