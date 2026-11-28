import { appEnv } from '../config/env.js'

/**
 * خدمة التحليل الذكي لمقارنة العروض المؤهلة عبر نقطة خلفية آمنة تستخدم GEMINI_API_KEY.
 * - تقبل العروض المؤهلة المحسوبة مسبقاً من النظام فقط (دون إجراء حسابات مالية أو اختراع أسعار).
 * - عند عدم توفر نقطة خلفية آمنة مهيأة بـ GEMINI_API_KEY، تعيد رسالة واضحة دون عرض أي تحليل وهمي.
 */

export async function analyzeEligibleOffersWithGemini(
  { order, collectedQuantity, eligibleOffers = [] },
  env = appEnv,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
) {
  if (!Array.isArray(eligibleOffers) || eligibleOffers.length === 0) {
    return {
      ok: false,
      configured: env.isAiEndpointConfigured,
      message: 'لا توجد عروض مؤهلة لتحليلها في هذا الطلب.',
      analysis: null,
    }
  }

  if (!env.isAiEndpointConfigured) {
    return {
      ok: false,
      configured: false,
      message:
        'خدمة التحليل الذكي عبر Gemini غير مفعّلة بعد؛ يلزم ضبط GEMINI_API_KEY على الخادم الخلفي وربط نقطة النهاية الآمنة في VITE_AI_ANALYSIS_ENDPOINT.',
      analysis: null,
    }
  }

  if (!fetchImpl) {
    return {
      ok: false,
      configured: true,
      message: 'بيئة التشغيل الحالية لا تدعم إرسال طلب التحليل إلى الخادم.',
      analysis: null,
    }
  }

  // إرسال الأرقام المحسوبة مسبقاً من النظام فقط للعروض المؤهلة
  const payload = {
    city: 'تعز',
    currency: 'YER',
    order: {
      code: order.code,
      title: order.title,
      productName: order.productName,
      unit: order.unit,
      deliveryArea: order.deliveryArea,
      minimumQuantity: order.minimumQuantity,
      collectedQuantity,
    },
    eligibleOffers: eligibleOffers.map(({ offer, costSummary }) => ({
      offerId: offer.id,
      supplierName: offer.supplierName,
      unitPrice: costSummary.unitPrice,
      goodsCost: costSummary.goodsCost,
      transportCost: costSummary.transportCost,
      totalCost: costSummary.totalCost,
      deliveryLeadDays: offer.deliveryLeadDays,
      availableQuantity: offer.availableQuantity,
      minQuantity: offer.minQuantity,
    })),
  }

  try {
    const response = await fetchImpl(env.aiAnalysisEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    if (response.status === 501 || response.status === 503) {
      return {
        ok: false,
        configured: false,
        message:
          'خدمة التحليل الذكي عبر Gemini غير مفعّلة بعد على الخادم الخلفي (GEMINI_API_KEY غير مضبوط).',
        analysis: null,
      }
    }

    if (!response.ok) {
      return {
        ok: false,
        configured: true,
        message: `تعذر إتمام التحليل الذكي عبر الخادم الخلفي (الحالة ${response.status}).`,
        analysis: null,
      }
    }

    const result = await response.json()
    if (!result || (!result.summary && !Array.isArray(result.comparisons))) {
      return {
        ok: false,
        configured: false,
        message: 'لم يُرجع الخادم تحليلاً صالحاً من Gemini.',
        analysis: null,
      }
    }

    return {
      ok: true,
      configured: true,
      message: '',
      analysis: result,
    }
  } catch {
    return {
      ok: false,
      configured: true,
      message:
        'تعذر الوصول إلى نقطة التحليل الذكي الآمنة. تأكد من تشغيل الخادم الخلفي وتوفر GEMINI_API_KEY.',
      analysis: null,
    }
  }
}
