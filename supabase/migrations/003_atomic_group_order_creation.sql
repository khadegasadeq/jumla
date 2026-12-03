-- Create the group order and its creator membership as one transaction.
CREATE OR REPLACE FUNCTION public.create_group_order_with_creator(
  p_code TEXT,
  p_title TEXT,
  p_product_id UUID,
  p_delivery_area TEXT,
  p_minimum_quantity INTEGER,
  p_target_quantity INTEGER,
  p_deadline DATE,
  p_notes TEXT,
  p_payment_method TEXT,
  p_delivery_location TEXT,
  p_expected_window TEXT,
  p_agreement_notes TEXT,
  p_quantity INTEGER
)
RETURNS public.group_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_creator_id UUID := auth.uid();
  v_order public.group_orders%ROWTYPE;
BEGIN
  IF v_creator_id IS NULL OR NOT public.is_approved_merchant(v_creator_id) THEN
    RAISE EXCEPTION 'فقط التاجر المعتمد يمكنه إنشاء طلب جماعي.';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0
     OR p_minimum_quantity IS NULL OR p_minimum_quantity <= 0
     OR p_target_quantity IS NULL OR p_target_quantity < p_minimum_quantity THEN
    RAISE EXCEPTION 'كميات الطلب الجماعي غير صالحة.';
  END IF;

  INSERT INTO public.group_orders (
    code, title, product_id, created_by, delivery_area,
    minimum_quantity, target_quantity, deadline, notes,
    payment_method, delivery_location, expected_window,
    agreement_notes, status
  ) VALUES (
    p_code, p_title, p_product_id, v_creator_id, p_delivery_area,
    p_minimum_quantity, p_target_quantity, p_deadline, p_notes,
    p_payment_method, p_delivery_location, p_expected_window,
    p_agreement_notes,
    CASE WHEN p_quantity >= p_minimum_quantity THEN 'minimum_met' ELSE 'open' END
  )
  RETURNING * INTO v_order;

  INSERT INTO public.group_order_members (
    group_order_id, merchant_id, quantity, joined_at
  ) VALUES (
    v_order.id, v_creator_id, p_quantity, NOW()
  );

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.create_group_order_with_creator(
  TEXT, TEXT, UUID, TEXT, INTEGER, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_group_order_with_creator(
  TEXT, TEXT, UUID, TEXT, INTEGER, INTEGER, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER
) TO authenticated;
