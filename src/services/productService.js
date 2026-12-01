
import { supabase } from './supabaseClient.js'

const PRODUCT_COLUMNS = `
  id, supplier_id, name, category, unit,
  wholesale_price, reference_retail_price,
  min_group_quantity, available_quantity,
  transport_cost, delivery_areas, origin,
  description, status, created_at, updated_at
`

async function getSupplierRecord(profileId) {
  if (!profileId) throw new Error('معرّف حساب المورد غير صالح.')

  const { data, error } = await supabase
    .from('suppliers')
    .select('id, profile_id, approval_status')
    .eq('profile_id', profileId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('لم يتم العثور على سجل المورد.')
  if (data.approval_status !== 'approved') {
    throw new Error('حساب المورد غير معتمد.')
  }

  return data
}

function mapProduct(product, supplierProfileId = null) {
  return {
    id: product.id,
    supplierId: supplierProfileId || product.supplier_id,
    name: product.name,
    category: product.category,
    unit: product.unit,
    targetWholesalePrice: Number(product.wholesale_price),
    referenceRetailPrice: Number(product.reference_retail_price),
    minGroupQuantity: product.min_group_quantity,
    availableQuantity: product.available_quantity,
    transportCost: Number(product.transport_cost || 0),
    deliveryAreas: product.delivery_areas || [],
    origin: product.origin || '',
    description: product.description || '',
    status: product.status,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
  }
}

/** جلب منتجات المورد الحالي */
export async function fetchSupplierProducts(profileId) {
  const supplier = await getSupplierRecord(profileId)

  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('supplier_id', supplier.id)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data || []).map((product) =>
    mapProduct(product, supplier.profile_id),
  )
}

/** جلب المنتجات النشطة التي تسمح سياسات قاعدة البيانات بعرضها */
export async function fetchProducts() {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data || []).map((product) => mapProduct(product))
}

/** إضافة منتج أو تعديل منتج */
export async function saveProduct(product, isEditing, profileId) {
  if (!product) throw new Error('بيانات المنتج غير صالحة.')

  const supplier = await getSupplierRecord(profileId)

  const productData = {
    name: String(product.name || '').trim(),
    category: product.category,
    unit: product.unit,
    wholesale_price: Number(product.targetWholesalePrice),
    reference_retail_price: Number(product.referenceRetailPrice),
    min_group_quantity: Number(product.minGroupQuantity),
    available_quantity: Number(product.availableQuantity),
    transport_cost: Number(product.transportCost || 0),
    delivery_areas: product.deliveryAreas || [],
    origin: product.origin || null,
    description: product.description || null,
  }

  if (
    !productData.name ||
    !productData.category ||
    !productData.unit ||
    !Number.isFinite(productData.wholesale_price) ||
    productData.wholesale_price <= 0 ||
    !Number.isFinite(productData.reference_retail_price) ||
    !Number.isInteger(productData.min_group_quantity) ||
    productData.min_group_quantity <= 0 ||
    !Number.isInteger(productData.available_quantity) ||
    productData.available_quantity <= 0
  ) {
    throw new Error('تحققي من بيانات المنتج والأسعار والكميات.')
  }

  if (isEditing) {
    if (!product.id) throw new Error('معرّف المنتج غير صالح.')

    const { data, error } = await supabase
      .from('products')
      .update(productData)
      .eq('id', product.id)
      .eq('supplier_id', supplier.id)
      .select(PRODUCT_COLUMNS)
      .maybeSingle()

    if (error) throw error
    if (!data) throw new Error('لم يتم تعديل المنتج. تحققي من الملكية والصلاحيات.')

    return mapProduct(data, supplier.profile_id)
  }

  const { data, error } = await supabase
    .from('products')
    .insert({
      ...productData,
      supplier_id: supplier.id,
      status: 'active',
    })
    .select(PRODUCT_COLUMNS)
    .single()

  if (error) throw error

  return mapProduct(data, supplier.profile_id)
}

/** حذف منتج المورد الحالي */
export async function deleteProduct(productId, profileId) {
  if (!productId) throw new Error('معرّف المنتج غير صالح.')

  const supplier = await getSupplierRecord(profileId)

  const { data, error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('supplier_id', supplier.id)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('لم يتم حذف المنتج. تحققي من الملكية والصلاحيات.')

  return true
}
