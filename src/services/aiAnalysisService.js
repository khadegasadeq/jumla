
import { supabase } from './supabaseClient'

/**
 * فحص نص عرض المورد واستخراج بياناته والتنبيه إلى المعلومات الناقصة.
 * لا تُستخدم نتائج الذكاء الاصطناعي لإجراء حسابات مالية نهائية.
 */
function isTextList(value) {
  return Array.isArray(value) && value.length <= 20 &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0 && item.length <= 200)
}

function isValidSupplierAnalysis(data) {
  const isShortTextOrNumber = (value, maxLength) =>
    (typeof value === 'string' && value.length <= maxLength) ||
    (typeof value === 'number' && Number.isFinite(value))

  return Boolean(
    data &&
    typeof data.product === 'string' && data.product.trim() && data.product.length <= 200 &&
    typeof data.weight === 'string' && data.weight.length <= 100 &&
    isShortTextOrNumber(data.unitPrice, 100) &&
    typeof data.unit === 'string' && data.unit.length <= 50 &&
    isShortTextOrNumber(data.quantity, 100) &&
    typeof data.delivery === 'string' && data.delivery.length <= 300 &&
    isTextList(data.missingInfo) && isTextList(data.ambiguities) && isTextList(data.notes)
  )
}

export async function analyzeSupplierOfferText({
  offerText,
  productName = '',
}) {
  if (typeof offerText !== 'string' || typeof productName !== 'string' || productName.length > 150) {
    return {
      ok: false,
      message: 'بيانات العرض أو اسم المنتج غير صالحة.',
      analysis: null,
    }
  }

  const cleanText = offerText.trim()

  if (!cleanText || cleanText.length < 10 || cleanText.length > 3000) {
    return {
      ok: false,
      message: 'يرجى إدخال تفاصيل عرض بين 10 و3000 حرف.',
      analysis: null,
    }
  }

  try {
    const { data, error } = await supabase.functions.invoke(
      'analyze-offers',
      {
        body: {
          action: 'analyze_supplier_text',
          offerText: cleanText,
          productName,
          city: 'تعز',
          currency: 'YER',
        },
      },
    )

    if (error) {
      return {
        ok: false,
        message: 'تعذر الاتصال بخدمة فحص العرض.',
        analysis: null,
      }
    }

    if (!isValidSupplierAnalysis(data)) {
      return {
        ok: false,
        message: data?.message || 'نتيجة الفحص غير مكتملة أو غير صالحة. أعد التحليل أو أدخل البيانات يدوياً.',
        analysis: null,
      }
    }

    return {
      ok: true,
      message: '',
      analysis: data,
    }
  } catch {
    return {
      ok: false,
      message: 'حدث خطأ أثناء فحص عرض المورد.',
      analysis: null,
    }
  }
}
