
-- ============================================================================
-- Jumla | جملة
-- Database Schema + Indexes + Row Level Security
-- Currency: YER | Initial city: Taiz
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('merchant', 'supplier', 'admin')),
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'تعز',
  account_status TEXT NOT NULL DEFAULT 'approved'
    CHECK (account_status IN ('approved', 'pending_review', 'rejected', 'suspended')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent public admin registration and enforce supplier review.
CREATE OR REPLACE FUNCTION public.enforce_safe_profile_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.role = 'admin' AND auth.uid() IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
        AND p.account_status = 'approved'
    ) THEN
      RAISE EXCEPTION 'Public registration as admin is not permitted';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'supplier' THEN
      NEW.account_status := 'pending_review';
    ELSIF NEW.role = 'merchant' THEN
      NEW.account_status := 'approved';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_safe_profile_registration
ON public.profiles;

CREATE TRIGGER trg_enforce_safe_profile_registration
BEFORE INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_safe_profile_registration();


-- ============================================================================
-- 2. SHOPS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shop_name TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'تعز',
  address_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id)
);


-- ============================================================================
-- 3. SUPPLIERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  area TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'تعز',
  delivery_areas TEXT[] NOT NULL DEFAULT ARRAY['كل مناطق تعز'],
  approval_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (approval_status IN ('approved', 'pending_review', 'rejected', 'suspended')),
  rejection_reason TEXT,
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id)
);


-- ============================================================================
-- 4. PRODUCTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  wholesale_price BIGINT NOT NULL CHECK (wholesale_price > 0),
  reference_retail_price BIGINT NOT NULL
    CHECK (reference_retail_price >= wholesale_price),
  min_group_quantity INTEGER NOT NULL CHECK (min_group_quantity > 0),
  available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
  transport_cost BIGINT NOT NULL DEFAULT 0 CHECK (transport_cost >= 0),
  delivery_areas TEXT[] NOT NULL DEFAULT ARRAY['كل مناطق تعز'],
  origin TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 5. PRODUCT IMAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 6. GROUP ORDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.group_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  delivery_area TEXT NOT NULL,
  minimum_quantity INTEGER NOT NULL CHECK (minimum_quantity > 0),
  target_quantity INTEGER NOT NULL
    CHECK (target_quantity >= minimum_quantity),
  deadline DATE NOT NULL,
  notes TEXT,
  payment_method TEXT,
  delivery_location TEXT,
  expected_window TEXT,
  agreement_notes TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN (
      'open',
      'minimum_met',
      'sent_to_supplier',
      'in_progress',
      'shipped',
      'delivered',
      'cancelled'
    )),
  selected_offer_id UUID,
  sent_to_supplier_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 7. GROUP ORDER MEMBERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.group_order_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_order_id UUID NOT NULL
    REFERENCES public.group_orders(id) ON DELETE CASCADE,
  merchant_id UUID NOT NULL
    REFERENCES public.profiles(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  delivery_confirmed_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_order_id, merchant_id)
);


-- ============================================================================
-- 8. SUPPLIER OFFERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.supplier_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_order_id UUID NOT NULL
    REFERENCES public.group_orders(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL
    REFERENCES public.suppliers(id) ON DELETE CASCADE,
  unit_price BIGINT NOT NULL CHECK (unit_price > 0),
  transport_cost BIGINT NOT NULL DEFAULT 0 CHECK (transport_cost >= 0),
  min_quantity INTEGER NOT NULL CHECK (min_quantity > 0),
  available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
  delivery_areas TEXT[] NOT NULL DEFAULT ARRAY['كل مناطق تعز'],
  delivery_lead_days INTEGER NOT NULL DEFAULT 1
    CHECK (delivery_lead_days >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_order_id, supplier_id),
  UNIQUE (group_order_id, id)
);

-- Ensure selected offer belongs to the same group order.
ALTER TABLE public.group_orders
  DROP CONSTRAINT IF EXISTS fk_group_orders_selected_offer;

ALTER TABLE public.group_orders
  ADD CONSTRAINT fk_group_orders_selected_offer
  FOREIGN KEY (id, selected_offer_id)
  REFERENCES public.supplier_offers(group_order_id, id)
  ON DELETE SET NULL (selected_offer_id);


-- ============================================================================
-- 9. OFFER VOTES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.offer_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_order_id UUID NOT NULL
    REFERENCES public.group_orders(id) ON DELETE CASCADE,
  merchant_id UUID NOT NULL
    REFERENCES public.profiles(id) ON DELETE CASCADE,
  offer_id UUID NOT NULL
    REFERENCES public.supplier_offers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_order_id, merchant_id)
);


-- ============================================================================
-- 10. ORDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_order_id UUID NOT NULL UNIQUE
    REFERENCES public.group_orders(id) ON DELETE RESTRICT,
  supplier_id UUID NOT NULL
    REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  offer_id UUID NOT NULL
    REFERENCES public.supplier_offers(id) ON DELETE RESTRICT,
  total_quantity INTEGER NOT NULL CHECK (total_quantity > 0),
  unit_price BIGINT NOT NULL CHECK (unit_price > 0),
  goods_cost BIGINT NOT NULL CHECK (goods_cost >= 0),
  transport_cost BIGINT NOT NULL DEFAULT 0 CHECK (transport_cost >= 0),
  total_cost BIGINT NOT NULL CHECK (total_cost >= 0),
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 2.50
    CHECK (commission_rate >= 0 AND commission_rate <= 25),
  estimated_commission BIGINT NOT NULL DEFAULT 0
    CHECK (estimated_commission >= 0),
  fulfillment_status TEXT NOT NULL DEFAULT 'sent_to_supplier'
    CHECK (fulfillment_status IN (
      'sent_to_supplier',
      'in_progress',
      'shipped',
      'delivered'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_order_id, id)
);


-- ============================================================================
-- 11. ORDER ALLOCATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.order_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  merchant_id UUID NOT NULL
    REFERENCES public.profiles(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  share_ratio NUMERIC(10, 6) NOT NULL
    CHECK (share_ratio >= 0 AND share_ratio <= 1),
  goods_cost BIGINT NOT NULL CHECK (goods_cost >= 0),
  transport_share BIGINT NOT NULL CHECK (transport_share >= 0),
  total_due BIGINT NOT NULL CHECK (total_due >= 0),
  UNIQUE (order_id, merchant_id)
);


-- ============================================================================
-- 12. CONVERSATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_order_id UUID NOT NULL UNIQUE
    REFERENCES public.group_orders(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 13. MESSAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL
    REFERENCES public.conversations(id) ON DELETE CASCADE,
  group_order_id UUID NOT NULL
    REFERENCES public.group_orders(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL
    REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (LENGTH(TRIM(body)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 14. NOTIFICATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role TEXT
    CHECK (target_role IN ('merchant', 'supplier', 'admin')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info'
    CHECK (type IN ('info', 'success', 'warning', 'error')),
  related_order_id UUID
    REFERENCES public.group_orders(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_id IS NOT NULL OR target_role IS NOT NULL)
);


-- ============================================================================
-- 15. SETTINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  city TEXT NOT NULL DEFAULT 'تعز',
  currency TEXT NOT NULL DEFAULT 'YER',
  currency_label TEXT NOT NULL DEFAULT 'ر.ي',
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 2.50
    CHECK (commission_rate >= 0 AND commission_rate <= 25),
  min_order_duration_days INTEGER NOT NULL DEFAULT 3
    CHECK (min_order_duration_days >= 1),
  max_order_duration_days INTEGER NOT NULL DEFAULT 30
    CHECK (max_order_duration_days >= min_order_duration_days),
  support_phone TEXT,
  platform_notice TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.settings (
  id, city, currency, currency_label, commission_rate
)
VALUES (1, 'تعز', 'YER', 'ر.ي', 2.50)
ON CONFLICT (id) DO NOTHING;


-- ============================================================================
-- 16. HELPER FUNCTIONS FOR RLS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.account_status = 'approved'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND p.account_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_supplier(
  target_profile_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.suppliers s
    JOIN public.profiles p ON p.id = s.profile_id
    WHERE s.profile_id = target_profile_id
      AND s.approval_status = 'approved'
      AND p.account_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_merchant(
  target_profile_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = target_profile_id
      AND p.role = 'merchant'
      AND p.account_status = 'approved'
  );
$$;

-- Only authenticated users should call these helper functions.
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_approved_supplier(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_approved_merchant(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_supplier(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_merchant(UUID) TO authenticated;


-- ============================================================================
-- 17. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role_status
  ON public.profiles(role, account_status);

CREATE INDEX IF NOT EXISTS idx_suppliers_approval
  ON public.suppliers(approval_status);

CREATE INDEX IF NOT EXISTS idx_products_supplier_status
  ON public.products(supplier_id, status);

CREATE INDEX IF NOT EXISTS idx_products_category
  ON public.products(category);

CREATE INDEX IF NOT EXISTS idx_group_orders_status_area
  ON public.group_orders(status, delivery_area);

CREATE INDEX IF NOT EXISTS idx_group_orders_created_by
  ON public.group_orders(created_by);

CREATE INDEX IF NOT EXISTS idx_group_order_members_merchant
  ON public.group_order_members(merchant_id);

CREATE INDEX IF NOT EXISTS idx_supplier_offers_order
  ON public.supplier_offers(group_order_id);

CREATE INDEX IF NOT EXISTS idx_orders_supplier_status
  ON public.orders(supplier_id, fulfillment_status);

CREATE INDEX IF NOT EXISTS idx_messages_order_created
  ON public.messages(group_order_id, created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON public.notifications(user_id, is_read, created_at DESC);


-- ============================================================================
-- 18. ENABLE ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_order_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- 19. DROP OLD POLICIES
-- Makes policy creation repeatable.
-- ============================================================================

DO $$
DECLARE
  p RECORD;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'profiles',
        'shops',
        'suppliers',
        'products',
        'product_images',
        'group_orders',
        'group_order_members',
        'supplier_offers',
        'offer_votes',
        'orders',
        'order_allocations',
        'conversations',
        'messages',
        'notifications',
        'settings'
      )
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      p.policyname,
      p.schemaname,
      p.tablename
    );
  END LOOP;
END;
$$;


-- ============================================================================
-- 20. PROFILES POLICIES
-- ============================================================================

CREATE POLICY profiles_select_own_or_admin
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = auth.uid() OR public.is_admin()
);

CREATE POLICY profiles_insert_merchant_or_supplier
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (
  id = auth.uid()
  AND role IN ('merchant', 'supplier')
);

CREATE POLICY profiles_update_own_or_admin
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  id = auth.uid() OR public.is_admin()
)
WITH CHECK (
  public.is_admin()
  OR (
    id = auth.uid()
    AND role = public.current_user_role()
    AND account_status = 'approved'
  )
);


-- ============================================================================
-- 21. SHOPS POLICIES
-- ============================================================================

CREATE POLICY shops_select_owner_or_admin
ON public.shops
FOR SELECT
TO authenticated
USING (
  owner_id = auth.uid() OR public.is_admin()
);

CREATE POLICY shops_insert_owner
ON public.shops
FOR INSERT
TO authenticated
WITH CHECK (
  owner_id = auth.uid()
  AND public.is_approved_merchant(auth.uid())
);

CREATE POLICY shops_update_owner_or_admin
ON public.shops
FOR UPDATE
TO authenticated
USING (
  owner_id = auth.uid() OR public.is_admin()
)
WITH CHECK (
  owner_id = auth.uid() OR public.is_admin()
);

CREATE POLICY shops_delete_owner_or_admin
ON public.shops
FOR DELETE
TO authenticated
USING (
  owner_id = auth.uid() OR public.is_admin()
);


-- ============================================================================
-- 22. SUPPLIERS POLICIES
-- ============================================================================

CREATE POLICY suppliers_select_approved_owner_admin
ON public.suppliers
FOR SELECT
TO authenticated
USING (
  approval_status = 'approved'
  OR profile_id = auth.uid()
  OR public.is_admin()
);

CREATE POLICY suppliers_insert_self
ON public.suppliers
FOR INSERT
TO authenticated
WITH CHECK (
  profile_id = auth.uid()
  AND approval_status = 'pending_review'
);

CREATE POLICY suppliers_update_admin_only
ON public.suppliers
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- ============================================================================
-- 23. PRODUCTS POLICIES
-- ============================================================================

CREATE POLICY products_select_visible
ON public.products
FOR SELECT
TO authenticated
USING (
  public.is_admin()

  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
  )

  OR (
    status = 'active'
    AND EXISTS (
      SELECT 1
      FROM public.suppliers s
      JOIN public.profiles p ON p.id = s.profile_id
      WHERE s.id = supplier_id
        AND s.approval_status = 'approved'
        AND p.account_status = 'approved'
    )
  )
);

CREATE POLICY products_insert_approved_supplier
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY products_update_approved_supplier
ON public.products
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
)
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY products_delete_approved_supplier
ON public.products
FOR DELETE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 24. PRODUCT IMAGES POLICIES
-- ============================================================================

CREATE POLICY product_images_select_visible
ON public.product_images
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.products pr
    WHERE pr.id = product_id
  )
);

CREATE POLICY product_images_insert_supplier
ON public.product_images
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.suppliers s ON s.id = pr.supplier_id
    WHERE pr.id = product_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY product_images_update_supplier
ON public.product_images
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.suppliers s ON s.id = pr.supplier_id
    WHERE pr.id = product_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
)
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.suppliers s ON s.id = pr.supplier_id
    WHERE pr.id = product_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY product_images_delete_supplier
ON public.product_images
FOR DELETE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.suppliers s ON s.id = pr.supplier_id
    WHERE pr.id = product_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 25. GROUP ORDERS POLICIES
-- ============================================================================

CREATE POLICY group_orders_select_auth
ON public.group_orders
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY group_orders_insert_merchant
ON public.group_orders
FOR INSERT
TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.is_approved_merchant(auth.uid())
);

CREATE POLICY group_orders_update_creator_supplier_admin
ON public.group_orders
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid()
  OR public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.supplier_offers so
    JOIN public.suppliers s ON s.id = so.supplier_id
    WHERE so.id = selected_offer_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
)
WITH CHECK (
  created_by = auth.uid()
  OR public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.supplier_offers so
    JOIN public.suppliers s ON s.id = so.supplier_id
    WHERE so.id = selected_offer_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 26. GROUP ORDER MEMBERS POLICIES
-- ============================================================================

CREATE POLICY members_select_auth
ON public.group_order_members
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY members_insert_self
ON public.group_order_members
FOR INSERT
TO authenticated
WITH CHECK (
  merchant_id = auth.uid()
  AND public.is_approved_merchant(auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.status IN ('open', 'minimum_met')
  )
);

CREATE POLICY members_update_before_send
ON public.group_order_members
FOR UPDATE
TO authenticated
USING (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.status IN ('open', 'minimum_met')
  )
)
WITH CHECK (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.status IN ('open', 'minimum_met')
  )
);

CREATE POLICY members_delete_before_send
ON public.group_order_members
FOR DELETE
TO authenticated
USING (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.selected_offer_id IS NULL
      AND go.status IN ('open', 'minimum_met')
  )
);


-- ============================================================================
-- 27. SUPPLIER OFFERS POLICIES
-- ============================================================================

CREATE POLICY offers_select_auth
ON public.supplier_offers
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY offers_insert_approved_supplier
ON public.supplier_offers
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
  OR (
    public.is_approved_supplier(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = supplier_id
        AND s.profile_id = auth.uid()
    )
  )
);

CREATE POLICY offers_update_approved_supplier
ON public.supplier_offers
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
)
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY offers_delete_approved_supplier
ON public.supplier_offers
FOR DELETE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 28. OFFER VOTES POLICIES
-- ============================================================================

CREATE POLICY votes_select_auth
ON public.offer_votes
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY votes_insert_participating_merchant
ON public.offer_votes
FOR INSERT
TO authenticated
WITH CHECK (
  merchant_id = auth.uid()
  AND public.is_approved_merchant(auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.group_order_members m
    JOIN public.group_orders go
      ON go.id = m.group_order_id
    JOIN public.supplier_offers so
      ON so.id = offer_id
     AND so.group_order_id = m.group_order_id
    WHERE m.group_order_id = offer_votes.group_order_id
      AND m.merchant_id = auth.uid()
      AND go.selected_offer_id IS NULL
  )
);

CREATE POLICY votes_update_own_before_selection
ON public.offer_votes
FOR UPDATE
TO authenticated
USING (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.selected_offer_id IS NULL
  )
)
WITH CHECK (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.supplier_offers so
    WHERE so.id = offer_id
      AND so.group_order_id = group_order_id
  )
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.selected_offer_id IS NULL
  )
);

CREATE POLICY votes_delete_own_before_selection
ON public.offer_votes
FOR DELETE
TO authenticated
USING (
  merchant_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = group_order_id
      AND go.selected_offer_id IS NULL
  )
);


-- ============================================================================
-- 29. ORDERS POLICIES
-- Orders are created by a trusted backend/admin workflow.
-- ============================================================================

CREATE POLICY orders_select_involved
ON public.orders
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.group_order_members m
    WHERE m.group_order_id = orders.group_order_id
      AND m.merchant_id = auth.uid()
  )
);

CREATE POLICY orders_update_supplier_or_admin
ON public.orders
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
)
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = supplier_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 30. ORDER ALLOCATIONS POLICIES
-- Created by a trusted backend/admin workflow.
-- ============================================================================

CREATE POLICY allocations_select_involved
ON public.order_allocations
FOR SELECT
TO authenticated
USING (
  merchant_id = auth.uid()
  OR public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.suppliers s ON s.id = o.supplier_id
    WHERE o.id = order_id
      AND s.profile_id = auth.uid()
  )
);


-- ============================================================================
-- 31. CONVERSATIONS POLICIES
-- ============================================================================

CREATE POLICY conversations_select_involved
ON public.conversations
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.group_order_members m
    WHERE m.group_order_id = conversations.group_order_id
      AND m.merchant_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.supplier_offers so
    JOIN public.suppliers s ON s.id = so.supplier_id
    WHERE so.group_order_id = conversations.group_order_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);


-- ============================================================================
-- 32. MESSAGES POLICIES
-- ============================================================================

CREATE POLICY messages_select_involved
ON public.messages
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR sender_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.group_order_members m
    WHERE m.group_order_id = messages.group_order_id
      AND m.merchant_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.supplier_offers so
    JOIN public.suppliers s ON s.id = so.supplier_id
    WHERE so.group_order_id = messages.group_order_id
      AND s.profile_id = auth.uid()
      AND public.is_approved_supplier(auth.uid())
  )
);

CREATE POLICY messages_insert_sender
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = auth.uid()

  AND EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = conversation_id
      AND c.group_order_id = messages.group_order_id
  )

  AND (
    public.is_admin()

    OR EXISTS (
      SELECT 1
      FROM public.group_order_members m
      WHERE m.group_order_id = messages.group_order_id
        AND m.merchant_id = auth.uid()
    )

    OR EXISTS (
      SELECT 1
      FROM public.supplier_offers so
      JOIN public.suppliers s ON s.id = so.supplier_id
      WHERE so.group_order_id = messages.group_order_id
        AND s.profile_id = auth.uid()
        AND public.is_approved_supplier(auth.uid())
    )
  )
);


-- ============================================================================
-- 33. NOTIFICATIONS POLICIES
-- ============================================================================

CREATE POLICY notifications_select_own
ON public.notifications
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR (
    user_id IS NULL
    AND target_role = public.current_user_role()
  )
  OR public.is_admin()
);

CREATE POLICY notifications_update_own
ON public.notifications
FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR (
    user_id IS NULL
    AND target_role = public.current_user_role()
  )
  OR public.is_admin()
)
WITH CHECK (
  user_id = auth.uid()
  OR (
    user_id IS NULL
    AND target_role = public.current_user_role()
  )
  OR public.is_admin()
);


-- ============================================================================
-- 34. SETTINGS POLICIES
-- ============================================================================

CREATE POLICY settings_select_auth
ON public.settings
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY settings_update_admin
ON public.settings
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- ============================================================================
-- END OF JUMla DATABASE SCHEMA
-- ============================================================================

-- ============================================================================
-- 35. SECURE AUTH REGISTRATION
-- Automatically create profile and related business record after signup.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_role TEXT;
  user_name TEXT;
  user_area TEXT;
  business_name TEXT;
BEGIN
  user_role := NEW.raw_user_meta_data ->> 'role';

  -- Dashboard-created users without public registration metadata
  -- can be configured manually by the platform owner.
  IF user_role IS NULL OR user_role = '' THEN
    RETURN NEW;
  END IF;

  -- Public registration is limited to merchants and suppliers.
  IF user_role NOT IN ('merchant', 'supplier') THEN
    RAISE EXCEPTION 'This account role is not allowed for public registration';
  END IF;

  user_name := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''
  );

  user_area := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'area'), ''
  );

  business_name := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'business_name'), ''
  );

  IF user_name IS NULL THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;

  IF user_area IS NULL THEN
    RAISE EXCEPTION 'Business area is required';
  END IF;

  IF business_name IS NULL THEN
    RAISE EXCEPTION 'Business name is required';
  END IF;

  -- Use the verified Auth phone field, never a metadata phone number.
  IF NEW.phone IS NULL OR NEW.phone !~ '^\+9677[0-9]{8}$' THEN
    RAISE EXCEPTION 'A valid Yemen mobile number is required';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    phone,
    role,
    area,
    city,
    account_status
  )
  VALUES (
    NEW.id,
    user_name,
    NEW.phone,
    user_role,
    user_area,
    'تعز',
    CASE
      WHEN user_role = 'supplier' THEN 'pending_review'
      ELSE 'approved'
    END
  );

  IF user_role = 'supplier' THEN
    INSERT INTO public.suppliers (
      profile_id,
      company_name,
      area,
      city,
      approval_status
    )
    VALUES (
      NEW.id,
      business_name,
      user_area,
      'تعز',
      'pending_review'
    );

  ELSIF user_role = 'merchant' THEN
    INSERT INTO public.shops (
      owner_id,
      shop_name,
      area,
      city
    )
    VALUES (
      NEW.id,
      business_name,
      user_area,
      'تعز'
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();


-- ============================================================================
-- 36. PROTECT SENSITIVE PROFILE FIELDS
-- Users cannot approve themselves or change their account role.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() = OLD.id AND NOT public.is_admin() THEN

    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.role IS DISTINCT FROM OLD.role
      OR NEW.phone IS DISTINCT FROM OLD.phone
      OR NEW.account_status IS DISTINCT FROM OLD.account_status
      OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
    THEN
      RAISE EXCEPTION 'You are not allowed to change protected profile fields';
    END IF;

  END IF;

  NEW.updated_at := NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_fields
ON public.profiles;

CREATE TRIGGER trg_protect_profile_sensitive_fields
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_fields();


-- ============================================================================
-- 37. PROFILE POLICIES
-- Profile creation is handled by the trusted Auth trigger.
-- ============================================================================

DROP POLICY IF EXISTS profiles_insert_merchant_or_supplier
ON public.profiles;

DROP POLICY IF EXISTS profiles_update_own_or_admin
ON public.profiles;

CREATE POLICY profiles_update_own_or_admin
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  id = auth.uid() OR public.is_admin()
)
WITH CHECK (
  id = auth.uid() OR public.is_admin()
);


-- ============================================================================
-- 38. SUPPLIER POLICIES
-- Supplier records are created by the trusted Auth trigger.
-- ============================================================================

DROP POLICY IF EXISTS suppliers_insert_self
ON public.suppliers;


-- ============================================================================
-- 39. KEEP SUPPLIER AND PROFILE STATUS IN SYNC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_supplier_profile_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN

    UPDATE public.profiles
    SET
      account_status = NEW.approval_status,
      rejection_reason = NEW.rejection_reason,
      updated_at = NOW()
    WHERE id = NEW.profile_id;

  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_supplier_profile_status
ON public.suppliers;

CREATE TRIGGER trg_sync_supplier_profile_status
AFTER UPDATE OF approval_status, rejection_reason
ON public.suppliers
FOR EACH ROW
EXECUTE FUNCTION public.sync_supplier_profile_status();


-- ============================================================================
-- END OF AUTH AND REGISTRATION IMPROVEMENTS
-- ============================================================================

-- ============================================================================
-- 40. RESTRICT DIRECT UPDATES TO SAFE COLUMNS
-- ============================================================================

-- Group orders: merchants may edit descriptive details only.
DROP POLICY IF EXISTS group_orders_update_creator_supplier_admin
ON public.group_orders;

REVOKE UPDATE ON public.group_orders FROM authenticated;

GRANT UPDATE (
  notes,
  payment_method,
  delivery_location,
  expected_window,
  agreement_notes
)
ON public.group_orders TO authenticated;

CREATE POLICY group_orders_update_safe_fields
ON public.group_orders
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid()
  AND public.is_approved_merchant(auth.uid())
  AND status IN ('open', 'minimum_met')
  AND selected_offer_id IS NULL
)
WITH CHECK (
  created_by = auth.uid()
  AND public.is_approved_merchant(auth.uid())
  AND status IN ('open', 'minimum_met')
  AND selected_offer_id IS NULL
);


-- Orders: suppliers may update fulfillment status only.
DROP POLICY IF EXISTS orders_update_supplier_or_admin
ON public.orders;

REVOKE UPDATE ON public.orders FROM authenticated;

GRANT UPDATE (fulfillment_status)
ON public.orders TO authenticated;

CREATE POLICY orders_update_supplier_status
ON public.orders
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
  OR (
    public.is_approved_supplier(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = supplier_id
        AND s.profile_id = auth.uid()
    )
  )
)
WITH CHECK (
  public.is_admin()
  OR (
    public.is_approved_supplier(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = supplier_id
        AND s.profile_id = auth.uid()
    )
  )
);


-- Notifications: users may change read status only.
DROP POLICY IF EXISTS notifications_update_own
ON public.notifications;

REVOKE UPDATE ON public.notifications FROM authenticated;

GRANT UPDATE (is_read)
ON public.notifications TO authenticated;

CREATE POLICY notifications_update_read_status
ON public.notifications
FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR (
    user_id IS NULL
    AND target_role = public.current_user_role()
  )
  OR public.is_admin()
)
WITH CHECK (
  user_id = auth.uid()
  OR (
    user_id IS NULL
    AND target_role = public.current_user_role()
  )
  OR public.is_admin()
);


-- ============================================================================
-- END OF UPDATE SECURITY PATCH تم تنفيذه بالسوبابيز 
-- ============================================================================

-- ============================================================================
-- 41. FINAL EMAIL-BASED AUTHENTICATION
-- Email + Password instead of Phone + SMS
-- ============================================================================

-- Add email to profiles and make phone optional.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

ALTER TABLE public.profiles
  ALTER COLUMN phone DROP NOT NULL;

-- Sync existing profile emails from Supabase Auth.
UPDATE public.profiles p
SET email = LOWER(u.email)
FROM auth.users u
WHERE p.id = u.id
  AND u.email IS NOT NULL
  AND (p.email IS NULL OR p.email <> LOWER(u.email));

-- Require email for all profiles.
ALTER TABLE public.profiles
  ALTER COLUMN email SET NOT NULL;

-- Ensure profile emails are unique.
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_unique
  ON public.profiles (email);


-- ============================================================================
-- 42. FINAL AUTH USER TRIGGER
-- Creates merchant/supplier profiles using email.
-- No phone number or SMS required.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_role TEXT;
  user_name TEXT;
  user_area TEXT;
  business_name TEXT;
  user_email TEXT;
BEGIN
  user_role := NEW.raw_user_meta_data ->> 'role';
  user_email := LOWER(NULLIF(TRIM(NEW.email), ''));

  -- Dashboard-created accounts without public registration metadata
  -- can be configured manually by the platform owner.
  IF user_role IS NULL OR user_role = '' THEN
    RETURN NEW;
  END IF;

  -- Public registration is limited to merchants and suppliers.
  IF user_role NOT IN ('merchant', 'supplier') THEN
    RAISE EXCEPTION 'This account role is not allowed for public registration';
  END IF;

  user_name := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''
  );

  user_area := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'area'), ''
  );

  business_name := NULLIF(
    TRIM(NEW.raw_user_meta_data ->> 'business_name'), ''
  );

  IF user_email IS NULL THEN
    RAISE EXCEPTION 'Email is required';
  END IF;

  IF user_name IS NULL THEN
    RAISE EXCEPTION 'Full name is required';
  END IF;

  IF user_area IS NULL THEN
    RAISE EXCEPTION 'Business area is required';
  END IF;

  IF business_name IS NULL THEN
    RAISE EXCEPTION 'Business name is required';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    role,
    area,
    city,
    account_status
  )
  VALUES (
    NEW.id,
    user_name,
    user_email,
    NULL,
    user_role,
    user_area,
    'تعز',
    CASE
      WHEN user_role = 'supplier' THEN 'pending_review'
      ELSE 'approved'
    END
  );

  IF user_role = 'supplier' THEN
    INSERT INTO public.suppliers (
      profile_id,
      company_name,
      area,
      city,
      approval_status
    )
    VALUES (
      NEW.id,
      business_name,
      user_area,
      'تعز',
      'pending_review'
    );

  ELSIF user_role = 'merchant' THEN
    INSERT INTO public.shops (
      owner_id,
      shop_name,
      area,
      city
    )
    VALUES (
      NEW.id,
      business_name,
      user_area,
      'تعز'
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();


-- ============================================================================
-- 43. PROTECT EMAIL AND OTHER SENSITIVE PROFILE FIELDS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() = OLD.id AND NOT public.is_admin() THEN

    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.role IS DISTINCT FROM OLD.role
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.phone IS DISTINCT FROM OLD.phone
      OR NEW.account_status IS DISTINCT FROM OLD.account_status
      OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
    THEN
      RAISE EXCEPTION 'You are not allowed to change protected profile fields';
    END IF;

  END IF;

  NEW.updated_at := NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_fields
ON public.profiles;

CREATE TRIGGER trg_protect_profile_sensitive_fields
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_fields();


-- ============================================================================
-- 44. REQUIRED TABLE PERMISSIONS
-- Fix authenticated profile/business record access.
-- ============================================================================

GRANT SELECT ON TABLE
  public.profiles,
  public.shops,
  public.suppliers
TO authenticated;


-- ============================================================================
-- END OF FINAL JUMlA DATABASE SCHEMA
-- ============================================================================
GRANT SELECT ON TABLE
    public.group_orders,
    public.group_order_members,
    public.supplier_offers
TO authenticated;

GRANT SELECT ON TABLE public.products TO anon;

DROP POLICY IF EXISTS products_select_public
ON public.products;

CREATE POLICY products_select_public
ON public.products
FOR SELECT
TO anon
USING (
    status = 'active'
    AND EXISTS (
        SELECT 1
        FROM public.suppliers s
        WHERE s.id = products.supplier_id
        AND s.approval_status = 'approved'
    )
);


CREATE OR REPLACE FUNCTION public.is_public_approved_supplier(
    p_supplier_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.suppliers s
        WHERE s.id = p_supplier_id
        AND s.approval_status = 'approved'
    );
$$;

REVOKE ALL ON FUNCTION public.is_public_approved_supplier(uuid)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_public_approved_supplier(uuid)
TO anon, authenticated;

DROP POLICY IF EXISTS products_select_public
ON public.products;

CREATE POLICY products_select_public
ON public.products
FOR SELECT
TO anon
USING (
    status = 'active'
    AND public.is_public_approved_supplier(supplier_id)
);


DROP POLICY IF EXISTS products_select_visible
ON public.products;

CREATE POLICY products_select_visible
ON public.products
FOR SELECT
TO authenticated
USING (
  is_admin()

  OR EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = products.supplier_id
      AND s.profile_id = auth.uid()
  )

  OR (
    products.status = 'active'
    AND EXISTS (
      SELECT 1
      FROM public.suppliers s
      WHERE s.id = products.supplier_id
        AND public.is_approved_supplier(s.profile_id)
    )
  )
);


GRANT INSERT, UPDATE, DELETE
ON TABLE public.group_orders
TO authenticated;

GRANT INSERT, UPDATE, DELETE
ON TABLE public.group_order_members
TO authenticated;


GRANT SELECT
ON TABLE public.products
TO anon;
