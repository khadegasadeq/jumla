
import { supabase } from './supabaseClient'

/**
 * تحليل العروض المؤهلة عبر Supabase Edge Function.
 * الحسابات المالية والأهلية تتم مسبقاً في الواجهة ولا يغيّرها Gemini.
 */
/**
 * فحص نص عرض المورد واستخراج بياناته والتنبيه إلى المعلومات الناقصة.
 * لا تُستخدم نتائج الذكاء الاصطناعي لإجراء حسابات مالية نهائية.
 */
export async function analyzeSupplierOfferText({
  offerText,
  productName = '',
}) {
  const cleanText = offerText?.trim()

  if (!cleanText || cleanText.length < 10) {
    return {
      ok: false,
      message: 'يرجى كتابة تفاصيل عرض المورد بشكل أوضح.',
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

    if (!data || !data.product) {
      return {
        ok: false,
        message: data?.message || 'لم يتم استخراج بيانات واضحة من العرض.',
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
