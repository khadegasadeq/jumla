-- ============================================================================
-- Jumla | جملة
-- Migration 002: Online Multi-User RPCs, RLS Fixes, Notifications & Realtime
-- Safe & Idempotent (preserves all existing tables and user records)
-- ============================================================================

-- 1. Normalize any legacy English 'All areas of Taiz' values without altering other data
UPDATE public.suppliers
SET delivery_areas = array_replace(delivery_areas, 'All areas of Taiz', 'كل مناطق تعز')
WHERE 'All areas of Taiz' = ANY(delivery_areas);

UPDATE public.products
SET delivery_areas = array_replace(delivery_areas, 'All areas of Taiz', 'كل مناطق تعز')
WHERE 'All areas of Taiz' = ANY(delivery_areas);

UPDATE public.supplier_offers
SET delivery_areas = array_replace(delivery_areas, 'All areas of Taiz', 'كل مناطق تعز')
WHERE 'All areas of Taiz' = ANY(delivery_areas);


-- 2. Fix handle_new_auth_user() to persist supplier delivery_areas from signup metadata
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
  parsed_delivery_areas TEXT[];
BEGIN
  user_role := NEW.raw_user_meta_data ->> 'role';
  user_email := LOWER(NULLIF(TRIM(NEW.email), ''));

  IF user_role IS NULL OR user_role = '' THEN
    RETURN NEW;
  END IF;

  IF user_role NOT IN ('merchant', 'supplier') THEN
    RAISE EXCEPTION 'This account role is not allowed for public registration';
  END IF;

  user_name := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), '');
  user_area := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'area'), '');
  business_name := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'business_name'), '');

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

  IF jsonb_typeof(NEW.raw_user_meta_data -> 'delivery_areas') = 'array' THEN
    SELECT COALESCE(
      ARRAY_AGG(
        CASE
          WHEN TRIM(val) = 'All areas of Taiz' THEN 'كل مناطق تعز'
          ELSE TRIM(val)
        END
      ) FILTER (WHERE NULLIF(TRIM(val), '') IS NOT NULL),
      ARRAY[user_area]
    )
    INTO parsed_delivery_areas
    FROM jsonb_array_elements_text(NEW.raw_user_meta_data -> 'delivery_areas') AS val;
  ELSE
    parsed_delivery_areas := ARRAY[user_area];
  END IF;

  IF parsed_delivery_areas IS NULL OR array_length(parsed_delivery_areas, 1) IS NULL THEN
    parsed_delivery_areas := ARRAY['كل مناطق تعز'];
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
  )
  ON CONFLICT (id) DO NOTHING;

  IF user_role = 'supplier' THEN
    INSERT INTO public.suppliers (
      profile_id,
      company_name,
      area,
      city,
      delivery_areas,
      approval_status
    )
    VALUES (
      NEW.id,
      business_name,
      user_area,
      'تعز',
      parsed_delivery_areas,
      'pending_review'
    )
    ON CONFLICT (profile_id) DO NOTHING;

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
    )
    ON CONFLICT (owner_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;


-- 3. Explicit table grants for authenticated users (protected by RLS)
GRANT SELECT ON TABLE
  public.profiles,
  public.shops,
  public.suppliers,
  public.products,
  public.product_images,
  public.group_orders,
  public.group_order_members,
  public.supplier_offers,
  public.offer_votes,
  public.orders,
  public.order_allocations,
  public.conversations,
  public.messages,
  public.notifications,
  public.settings
TO authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.products,
  public.supplier_offers,
  public.offer_votes
TO authenticated;

GRANT INSERT ON TABLE public.messages TO authenticated;

GRANT UPDATE (
  city,
  commission_rate,
  min_order_duration_days,
  max_order_duration_days,
  support_phone,
  platform_notice,
  updated_at
) ON TABLE public.settings TO authenticated;


-- 4. Privacy-safe actor directory RPC (exposes display/business name, role, area only — never email/phone)
CREATE OR REPLACE FUNCTION public.get_actor_directory(p_user_ids UUID[])
RETURNS TABLE (
  id UUID,
  display_name TEXT,
  business_name TEXT,
  role TEXT,
  area TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.full_name AS display_name,
    COALESCE(sh.shop_name, sup.company_name, p.full_name) AS business_name,
    p.role,
    p.area
  FROM public.profiles p
  LEFT JOIN public.shops sh ON sh.owner_id = p.id
  LEFT JOIN public.suppliers sup ON sup.profile_id = p.id
  WHERE auth.uid() IS NOT NULL
    AND p.id = ANY(p_user_ids);
$$;

REVOKE ALL ON FUNCTION public.get_actor_directory(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_actor_directory(UUID[]) TO authenticated;


-- 5. Auto-create conversation for every group order + backfill existing ones
CREATE OR REPLACE FUNCTION public.create_conversation_for_group_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.conversations (group_order_id)
  VALUES (NEW.id)
  ON CONFLICT (group_order_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_create_conversation_for_group_order ON public.group_orders;
CREATE TRIGGER trg_create_conversation_for_group_order
AFTER INSERT ON public.group_orders
FOR EACH ROW
EXECUTE FUNCTION public.create_conversation_for_group_order();

INSERT INTO public.conversations (group_order_id)
SELECT id FROM public.group_orders
ON CONFLICT (group_order_id) DO NOTHING;

-- Allow group_order creator as well as members/offering-suppliers/admins in conversation & message policies
DROP POLICY IF EXISTS conversations_select_involved ON public.conversations;
CREATE POLICY conversations_select_involved
ON public.conversations
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = conversations.group_order_id
      AND go.created_by = auth.uid()
  )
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

DROP POLICY IF EXISTS messages_select_involved ON public.messages;
CREATE POLICY messages_select_involved
ON public.messages
FOR SELECT
TO authenticated
USING (
  public.is_admin()
  OR sender_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.group_orders go
    WHERE go.id = messages.group_order_id
      AND go.created_by = auth.uid()
  )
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

DROP POLICY IF EXISTS messages_insert_sender ON public.messages;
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
      FROM public.group_orders go
      WHERE go.id = messages.group_order_id
        AND go.created_by = auth.uid()
    )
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


-- 6. Automatically recalculate group_orders.status ('open' / 'minimum_met') when members change
CREATE OR REPLACE FUNCTION public.sync_group_order_minimum_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_group_order_id UUID;
  v_order public.group_orders%ROWTYPE;
  v_collected INTEGER;
  v_next_status TEXT;
BEGIN
  v_group_order_id := COALESCE(NEW.group_order_id, OLD.group_order_id);

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = v_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF v_order.status NOT IN ('open', 'minimum_met') OR v_order.selected_offer_id IS NOT NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT COALESCE(SUM(quantity), 0)
  INTO v_collected
  FROM public.group_order_members
  WHERE group_order_id = v_group_order_id;

  v_next_status := CASE
    WHEN v_collected >= v_order.minimum_quantity THEN 'minimum_met'
    ELSE 'open'
  END;

  IF v_order.status IS DISTINCT FROM v_next_status THEN
    UPDATE public.group_orders
    SET status = v_next_status,
        updated_at = NOW()
    WHERE id = v_group_order_id;

    IF v_order.status = 'open' AND v_next_status = 'minimum_met' THEN
      INSERT INTO public.notifications (
        user_id,
        target_role,
        title,
        description,
        type,
        related_order_id
      )
      SELECT
        m.merchant_id,
        'merchant',
        'اكتمل الحد الأدنى للطلب ' || v_order.code,
        'وصلت الكمية المجمعة للطلب «' || v_order.title || '» إلى ' || v_collected || ' (الحد الأدنى: ' || v_order.minimum_quantity || '). يمكنكم الآن التصويت واعتماد المورد.',
        'success',
        v_order.id
      FROM public.group_order_members m
      WHERE m.group_order_id = v_group_order_id;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_group_order_minimum_status ON public.group_order_members;
CREATE TRIGGER trg_sync_group_order_minimum_status
AFTER INSERT OR UPDATE OR DELETE ON public.group_order_members
FOR EACH ROW
EXECUTE FUNCTION public.sync_group_order_minimum_status();


-- 7. Merchant RPCs: join/update, withdraw, extend deadline, cancel
CREATE OR REPLACE FUNCTION public.join_or_update_group_order(
  p_group_order_id UUID,
  p_quantity INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
BEGIN
  IF NOT public.is_approved_merchant(auth.uid()) THEN
    RAISE EXCEPTION 'فقط التجار المعتمدون يمكنهم الانضمام للطلبات الجماعية.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'يجب أن تكون الكمية أكبر من صفر.';
  END IF;

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.status NOT IN ('open', 'minimum_met') OR v_order.selected_offer_id IS NOT NULL THEN
    RAISE EXCEPTION 'لا يمكن تعديل المشاركة بعد إرسال الطلب للمورد أو إلغائه.';
  END IF;

  IF v_order.deadline < CURRENT_DATE THEN
    RAISE EXCEPTION 'انتهت مدة هذا الطلب الجماعي.';
  END IF;

  INSERT INTO public.group_order_members (
    group_order_id,
    merchant_id,
    quantity,
    joined_at
  )
  VALUES (
    p_group_order_id,
    auth.uid(),
    p_quantity,
    NOW()
  )
  ON CONFLICT (group_order_id, merchant_id)
  DO UPDATE SET quantity = EXCLUDED.quantity;
END;
$$;

REVOKE ALL ON FUNCTION public.join_or_update_group_order(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_or_update_group_order(UUID, INTEGER) TO authenticated;


CREATE OR REPLACE FUNCTION public.withdraw_from_group_order(
  p_group_order_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
BEGIN
  IF NOT public.is_approved_merchant(auth.uid()) THEN
    RAISE EXCEPTION 'غير مصرح بهذا الإجراء.';
  END IF;

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.status NOT IN ('open', 'minimum_met') OR v_order.selected_offer_id IS NOT NULL THEN
    RAISE EXCEPTION 'يُمنع التراجع عن المشاركة بعد إرسال الطلب إلى المورد.';
  END IF;

  DELETE FROM public.offer_votes
  WHERE group_order_id = p_group_order_id
    AND merchant_id = auth.uid();

  DELETE FROM public.group_order_members
  WHERE group_order_id = p_group_order_id
    AND merchant_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.withdraw_from_group_order(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.withdraw_from_group_order(UUID) TO authenticated;


CREATE OR REPLACE FUNCTION public.extend_group_order_deadline(
  p_group_order_id UUID,
  p_extra_days INTEGER DEFAULT 7
)
RETURNS DATE
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_new_deadline DATE;
  v_collected INTEGER;
BEGIN
  IF p_extra_days IS NULL OR p_extra_days < 1 OR p_extra_days > 60 THEN
    RAISE EXCEPTION 'مدة التمديد يجب أن تكون بين 1 و 60 يوماً.';
  END IF;

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.created_by <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'فقط صاحب الإعلان أو الإدارة يمكنه تمديد المدة.';
  END IF;

  IF v_order.selected_offer_id IS NOT NULL OR v_order.status NOT IN ('open', 'minimum_met') THEN
    RAISE EXCEPTION 'لا يمكن تمديد مدة طلب مرسل للمورد أو ملغي.';
  END IF;

  v_new_deadline := GREATEST(v_order.deadline, CURRENT_DATE) + p_extra_days;

  SELECT COALESCE(SUM(quantity), 0)
  INTO v_collected
  FROM public.group_order_members
  WHERE group_order_id = p_group_order_id;

  UPDATE public.group_orders
  SET deadline = v_new_deadline,
      status = CASE WHEN v_collected >= v_order.minimum_quantity THEN 'minimum_met' ELSE 'open' END,
      updated_at = NOW()
  WHERE id = p_group_order_id;

  RETURN v_new_deadline;
END;
$$;

REVOKE ALL ON FUNCTION public.extend_group_order_deadline(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.extend_group_order_deadline(UUID, INTEGER) TO authenticated;


CREATE OR REPLACE FUNCTION public.cancel_group_order(
  p_group_order_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.created_by <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'فقط صاحب الإعلان أو الإدارة يمكنه إلغاء الطلب.';
  END IF;

  IF v_order.selected_offer_id IS NOT NULL OR v_order.status NOT IN ('open', 'minimum_met') THEN
    RAISE EXCEPTION 'لا يمكن إلغاء طلب أُرسل للمورد أو انتهى تنفيذه.';
  END IF;

  UPDATE public.group_orders
  SET status = 'cancelled',
      updated_at = NOW()
  WHERE id = p_group_order_id;

  INSERT INTO public.notifications (
    user_id,
    target_role,
    title,
    description,
    type,
    related_order_id
  )
  SELECT
    m.merchant_id,
    'merchant',
    'تم إلغاء الطلب الجماعي ' || v_order.code,
    'ألغى منشئ الطلب «' || v_order.title || '» لعدم اكتماله.',
    'warning',
    v_order.id
  FROM public.group_order_members m
  WHERE m.group_order_id = p_group_order_id
    AND m.merchant_id <> auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_group_order(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_group_order(UUID) TO authenticated;


-- 8. Protect supplier_offers from edits after order selection/cancellation + notify merchants on new offers
CREATE OR REPLACE FUNCTION public.guard_supplier_offer_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_target_order_id UUID;
BEGIN
  v_target_order_id := COALESCE(NEW.group_order_id, OLD.group_order_id);

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = v_target_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي المرتبط بالعرض غير موجود.';
  END IF;

  IF v_order.selected_offer_id IS NOT NULL OR v_order.status NOT IN ('open', 'minimum_met') THEN
    RAISE EXCEPTION 'لا يمكن إضافة أو تعديل أو سحب العروض بعد اعتماد مورد أو إغلاق الطلب.';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_supplier_offer_mutation ON public.supplier_offers;
CREATE TRIGGER trg_guard_supplier_offer_mutation
BEFORE INSERT OR UPDATE OR DELETE ON public.supplier_offers
FOR EACH ROW
EXECUTE FUNCTION public.guard_supplier_offer_mutation();


CREATE OR REPLACE FUNCTION public.notify_merchants_on_new_offer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_supplier_name TEXT;
BEGIN
  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = NEW.group_order_id;

  SELECT company_name INTO v_supplier_name
  FROM public.suppliers
  WHERE id = NEW.supplier_id;

  IF FOUND THEN
    INSERT INTO public.notifications (
      user_id,
      target_role,
      title,
      description,
      type,
      related_order_id
    )
    SELECT
      m.merchant_id,
      'merchant',
      'عرض مورد جديد على الطلب ' || v_order.code,
      'قدّم المورد «' || COALESCE(v_supplier_name, 'مورد معتمد') || '» عرضاً بسعر ' || NEW.unit_price || ' ر.ي للوحدة.',
      'info',
      v_order.id
    FROM public.group_order_members m
    WHERE m.group_order_id = NEW.group_order_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_merchants_on_new_offer ON public.supplier_offers;
CREATE TRIGGER trg_notify_merchants_on_new_offer
AFTER INSERT ON public.supplier_offers
FOR EACH ROW
EXECUTE FUNCTION public.notify_merchants_on_new_offer();


-- 9. Atomic final offer selection + fulfillment order & Hamilton allocation creation
CREATE OR REPLACE FUNCTION public.finalize_group_order_offer(
  p_group_order_id UUID,
  p_offer_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_offer public.supplier_offers%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
  v_total_qty INTEGER;
  v_goods_cost BIGINT;
  v_transport_cost BIGINT;
  v_total_cost BIGINT;
  v_commission_rate NUMERIC(5, 2);
  v_estimated_commission BIGINT;
  v_fulfillment_order_id UUID;
  v_floored_sum BIGINT;
  v_remainder BIGINT;
BEGIN
  IF NOT public.is_approved_merchant(auth.uid()) THEN
    RAISE EXCEPTION 'فقط التاجر المعتمد يمكنه اعتماد العرض النهائي.';
  END IF;

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.created_by <> auth.uid() THEN
    RAISE EXCEPTION 'فقط صاحب الإعلان يملك صلاحية اعتماد المورد النهائي.';
  END IF;

  IF v_order.selected_offer_id IS NOT NULL OR v_order.status NOT IN ('open', 'minimum_met') THEN
    RAISE EXCEPTION 'تم اعتماد عرض وإرسال هذا الطلب مسبقاً أو تم إلغاؤه.';
  END IF;

  SELECT * INTO v_offer
  FROM public.supplier_offers
  WHERE id = p_offer_id
    AND group_order_id = p_group_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'عرض المورد المحدد غير مرتبط بهذا الطلب.';
  END IF;

  SELECT s.* INTO v_supplier
  FROM public.suppliers s
  JOIN public.profiles p ON p.id = s.profile_id
  WHERE s.id = v_offer.supplier_id
    AND s.approval_status = 'approved'
    AND p.account_status = 'approved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'المورد صاحب هذا العرض غير معتمد حالياً.';
  END IF;

  SELECT COALESCE(SUM(quantity), 0)
  INTO v_total_qty
  FROM public.group_order_members
  WHERE group_order_id = p_group_order_id;

  IF v_total_qty <= 0 OR v_total_qty < v_order.minimum_quantity THEN
    RAISE EXCEPTION 'الكمية المجمعة لم تصل بعد إلى الحد الأدنى المطلوب للطلب.';
  END IF;

  IF v_total_qty < v_offer.min_quantity THEN
    RAISE EXCEPTION 'الكمية المجمعة أقل من الحد الأدنى المطلوب في عرض المورد.';
  END IF;

  IF v_offer.available_quantity < v_total_qty THEN
    RAISE EXCEPTION 'الكمية المتاحة لدى المورد لا تكفي لتغطية الكمية المجمعة.';
  END IF;

  IF NOT (
    'كل مناطق تعز' = ANY(v_offer.delivery_areas)
    OR 'جميع مناطق تعز' = ANY(v_offer.delivery_areas)
    OR v_order.delivery_area = ANY(v_offer.delivery_areas)
  ) THEN
    RAISE EXCEPTION 'عرض المورد لا يغطي منطقة التسليم المحددة في الطلب.';
  END IF;

  SELECT COALESCE(commission_rate, 2.50)
  INTO v_commission_rate
  FROM public.settings
  WHERE id = 1;

  v_commission_rate := COALESCE(v_commission_rate, 2.50);
  v_goods_cost := v_offer.unit_price * v_total_qty;
  v_transport_cost := COALESCE(v_offer.transport_cost, 0);
  v_total_cost := v_goods_cost + v_transport_cost;
  v_estimated_commission := ROUND((v_total_cost * v_commission_rate) / 100.0);

  UPDATE public.group_orders
  SET selected_offer_id = p_offer_id,
      sent_to_supplier_at = NOW(),
      status = 'sent_to_supplier',
      updated_at = NOW()
  WHERE id = p_group_order_id;

  INSERT INTO public.orders (
    group_order_id,
    supplier_id,
    offer_id,
    total_quantity,
    unit_price,
    goods_cost,
    transport_cost,
    total_cost,
    commission_rate,
    estimated_commission,
    fulfillment_status
  )
  VALUES (
    p_group_order_id,
    v_supplier.id,
    p_offer_id,
    v_total_qty,
    v_offer.unit_price,
    v_goods_cost,
    v_transport_cost,
    v_total_cost,
    v_commission_rate,
    v_estimated_commission,
    'sent_to_supplier'
  )
  RETURNING id INTO v_fulfillment_order_id;

  -- Hamilton largest-remainder allocation for transport cost
  WITH member_calc AS (
    SELECT
      m.merchant_id,
      m.quantity,
      m.joined_at,
      m.id AS member_row_id,
      (m.quantity::NUMERIC / v_total_qty::NUMERIC) AS share_ratio,
      FLOOR((v_transport_cost::NUMERIC * m.quantity::NUMERIC) / v_total_qty::NUMERIC)::BIGINT AS base_share,
      (((v_transport_cost::NUMERIC * m.quantity::NUMERIC) / v_total_qty::NUMERIC)
        - FLOOR((v_transport_cost::NUMERIC * m.quantity::NUMERIC) / v_total_qty::NUMERIC)) AS frac
    FROM public.group_order_members m
    WHERE m.group_order_id = p_group_order_id
      AND m.quantity > 0
  ),
  ranked AS (
    SELECT
      *,
      (v_transport_cost - SUM(base_share) OVER ()) AS rem,
      ROW_NUMBER() OVER (ORDER BY frac DESC, quantity DESC, joined_at ASC, member_row_id ASC) AS rn
    FROM member_calc
  )
  INSERT INTO public.order_allocations (
    order_id,
    merchant_id,
    quantity,
    share_ratio,
    goods_cost,
    transport_share,
    total_due
  )
  SELECT
    v_fulfillment_order_id,
    r.merchant_id,
    r.quantity,
    ROUND(r.share_ratio, 6),
    (v_offer.unit_price * r.quantity),
    (r.base_share + CASE WHEN r.rn <= r.rem THEN 1 ELSE 0 END),
    ((v_offer.unit_price * r.quantity) + r.base_share + CASE WHEN r.rn <= r.rem THEN 1 ELSE 0 END)
  FROM ranked r;

  INSERT INTO public.conversations (group_order_id)
  VALUES (p_group_order_id)
  ON CONFLICT (group_order_id) DO NOTHING;

  -- Notify selected supplier
  INSERT INTO public.notifications (
    user_id,
    target_role,
    title,
    description,
    type,
    related_order_id
  )
  VALUES (
    v_supplier.profile_id,
    'supplier',
    'طلب جديد وارد للتنفيذ: ' || v_order.code,
    'اعتمد التجار عرضكم للطلب «' || v_order.title || '» بكمية ' || v_total_qty || ' في منطقة ' || v_order.delivery_area || '.',
    'success',
    p_group_order_id
  );

  -- Notify participating merchants
  INSERT INTO public.notifications (
    user_id,
    target_role,
    title,
    description,
    type,
    related_order_id
  )
  SELECT
    m.merchant_id,
    'merchant',
    'تم اعتماد المورد وإرسال الطلب ' || v_order.code,
    'تم ترسية الطلب «' || v_order.title || '» على المورد «' || v_supplier.company_name || '» وإرساله للتنفيذ.',
    'success',
    p_group_order_id
  FROM public.group_order_members m
  WHERE m.group_order_id = p_group_order_id;

  RETURN v_fulfillment_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_group_order_offer(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_group_order_offer(UUID, UUID) TO authenticated;


-- 10. Sync group_orders.status when supplier updates orders.fulfillment_status + notify merchants
CREATE OR REPLACE FUNCTION public.sync_group_order_on_fulfillment_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_stage_title TEXT;
  v_stage_desc TEXT;
BEGIN
  IF NEW.fulfillment_status IS DISTINCT FROM OLD.fulfillment_status THEN
    UPDATE public.group_orders
    SET status = NEW.fulfillment_status,
        updated_at = NOW()
    WHERE id = NEW.group_order_id
    RETURNING * INTO v_order;

    IF FOUND THEN
      IF NEW.fulfillment_status = 'in_progress' THEN
        v_stage_title := 'بدأ المورد تجهيز الطلب ' || v_order.code;
        v_stage_desc := 'أصبحت حالة الطلب «' || v_order.title || '» قيد التنفيذ لدى المورد.';
      ELSIF NEW.fulfillment_status = 'shipped' THEN
        v_stage_title := 'تم شحن الطلب ' || v_order.code;
        v_stage_desc := 'قام المورد بشحن الطلب «' || v_order.title || '». يرجى تأكيد استلام حصتكم عند الوصول.';
      ELSIF NEW.fulfillment_status = 'delivered' THEN
        v_stage_title := 'اكتمل تسليم الطلب ' || v_order.code;
        v_stage_desc := 'تم تسليم جميع حصص الطلب «' || v_order.title || '» بنجاح.';
      END IF;

      IF v_stage_title IS NOT NULL THEN
        INSERT INTO public.notifications (
          user_id,
          target_role,
          title,
          description,
          type,
          related_order_id
        )
        SELECT
          m.merchant_id,
          'merchant',
          v_stage_title,
          v_stage_desc,
          CASE WHEN NEW.fulfillment_status = 'shipped' OR NEW.fulfillment_status = 'delivered' THEN 'success' ELSE 'info' END,
          v_order.id
        FROM public.group_order_members m
        WHERE m.group_order_id = v_order.id;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_group_order_on_fulfillment_update ON public.orders;
CREATE TRIGGER trg_sync_group_order_on_fulfillment_update
AFTER UPDATE OF fulfillment_status ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.sync_group_order_on_fulfillment_update();


-- 11. Merchant delivery confirmation RPC
CREATE OR REPLACE FUNCTION public.confirm_order_delivery(
  p_group_order_id UUID
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.group_orders%ROWTYPE;
  v_confirmed_at TIMESTAMPTZ := NOW();
  v_unconfirmed_count INTEGER;
BEGIN
  IF NOT public.is_approved_merchant(auth.uid()) THEN
    RAISE EXCEPTION 'غير مصرح بتأكيد الاستلام.';
  END IF;

  SELECT * INTO v_order
  FROM public.group_orders
  WHERE id = p_group_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الطلب الجماعي غير موجود.';
  END IF;

  IF v_order.selected_offer_id IS NULL OR v_order.status NOT IN ('sent_to_supplier', 'in_progress', 'shipped', 'delivered') THEN
    RAISE EXCEPTION 'لا يمكن تأكيد الاستلام قبل إرسال الطلب إلى المورد.';
  END IF;

  UPDATE public.group_order_members
  SET delivery_confirmed_at = COALESCE(delivery_confirmed_at, v_confirmed_at)
  WHERE group_order_id = p_group_order_id
    AND merchant_id = auth.uid()
  RETURNING delivery_confirmed_at INTO v_confirmed_at;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'أنت غير مشارك في هذا الطلب.';
  END IF;

  SELECT COUNT(*)
  INTO v_unconfirmed_count
  FROM public.group_order_members
  WHERE group_order_id = p_group_order_id
    AND delivery_confirmed_at IS NULL;

  IF v_unconfirmed_count = 0 THEN
    UPDATE public.orders
    SET fulfillment_status = 'delivered',
        updated_at = NOW()
    WHERE group_order_id = p_group_order_id
      AND fulfillment_status <> 'delivered';

    UPDATE public.group_orders
    SET status = 'delivered',
        updated_at = NOW()
    WHERE id = p_group_order_id
      AND status <> 'delivered';
  END IF;

  RETURN v_confirmed_at;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_order_delivery(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_order_delivery(UUID) TO authenticated;


-- 12. Admin user status RPC & Supplier review notifications
CREATE OR REPLACE FUNCTION public.admin_set_user_status(
  p_user_id UUID,
  p_next_status TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'هذا الإجراء متاح لإدارة المنصة فقط.';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'لا يمكن تغيير حالة حسابك الإداري الحالي.';
  END IF;

  IF p_next_status NOT IN ('approved', 'suspended') THEN
    RAISE EXCEPTION 'حالة الحساب غير صالحة.';
  END IF;

  SELECT role INTO v_role
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'المستخدم غير موجود.';
  END IF;

  IF v_role = 'supplier' THEN
    UPDATE public.suppliers
    SET approval_status = p_next_status,
        reviewed_by = auth.uid(),
        reviewed_at = NOW()
    WHERE profile_id = p_user_id;
  END IF;

  UPDATE public.profiles
  SET account_status = p_next_status,
      updated_at = NOW()
  WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(UUID, TEXT) TO authenticated;


CREATE OR REPLACE FUNCTION public.notify_on_supplier_events()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.approval_status = 'pending_review' THEN
    INSERT INTO public.notifications (
      user_id,
      target_role,
      title,
      description,
      type
    )
    VALUES (
      NULL,
      'admin',
      'حساب مورد جديد بانتظار المراجعة',
      'تقدّم المورد «' || NEW.company_name || '» بطلب تسجيل في منطقة ' || NEW.area || ' وينتظر مراجعة الإدارة.',
      'warning'
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
    IF NEW.approval_status = 'approved' THEN
      INSERT INTO public.notifications (
        user_id,
        target_role,
        title,
        description,
        type
      )
      VALUES (
        NEW.profile_id,
        'supplier',
        'تم اعتماد حساب المورد الخاص بك',
        'مرحباً ' || NEW.company_name || '، اعتمدت الإدارة حسابكم ويمكنكم الآن إضافة المنتجات وتقديم العروض.',
        'success'
      );
    ELSIF NEW.approval_status = 'rejected' THEN
      INSERT INTO public.notifications (
        user_id,
        target_role,
        title,
        description,
        type
      )
      VALUES (
        NEW.profile_id,
        'supplier',
        'تم رفض طلب تسجيل المورد',
        COALESCE('السبب: ' || NULLIF(TRIM(NEW.rejection_reason), ''), 'يرجى التواصل مع إدارة المنصة.'),
        'error'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_supplier_events ON public.suppliers;
CREATE TRIGGER trg_notify_on_supplier_events
AFTER INSERT OR UPDATE OF approval_status ON public.suppliers
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_supplier_events();


-- 13. Ensure products.status can be updated by admin cleanly
GRANT UPDATE (
  name,
  category,
  unit,
  wholesale_price,
  reference_retail_price,
  min_group_quantity,
  available_quantity,
  transport_cost,
  delivery_areas,
  origin,
  description,
  status,
  updated_at
) ON TABLE public.products TO authenticated;


-- 14. Enable Realtime for multi-user live updates
DO $$
DECLARE
  tbl TEXT;
  tables_to_publish TEXT[] := ARRAY[
    'products',
    'suppliers',
    'group_orders',
    'group_order_members',
    'supplier_offers',
    'offer_votes',
    'orders',
    'messages',
    'notifications',
    'settings'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY tables_to_publish LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
