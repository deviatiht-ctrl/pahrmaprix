-- ============================================================
-- AJOUTE ADMIN NAN
-- 1. Admin la kreye kont sou site a via /register.html
-- 2. Ranplase email la anba a
-- 3. Kouri SQL sa nan Supabase SQL Editor
-- ============================================================

UPDATE public.profiles
SET is_admin = TRUE
WHERE id = (
  SELECT id FROM auth.users
  WHERE email = 'admin@pharmacieplus.ht'  -- CHANJE SA
);

-- Verifye reyisit
SELECT
  au.email,
  p.full_name,
  p.is_admin,
  p.created_at
FROM auth.users au
JOIN public.profiles p ON p.id = au.id
WHERE au.email = 'admin@pharmacieplus.ht';  -- CHANJE SA
