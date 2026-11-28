/**
 * البيانات التجريبية الواقعية لمنصة «جملة» في مدينة تعز (بالريال اليمني).
 */

export const STORAGE_KEY = 'jomla_platform_data_v1'
export const AUTH_STORAGE_KEY = 'jomla_current_user_id_v1'

export const TAIZ_AREAS = [
  'التحرير الأسفل',
  'المسبح',
  'عصيفرة',
  'الحوبان',
  'صالة',
  'بئر باشا',
  'الجمهوري',
  'القاهرة',
]

export const PRODUCT_CATEGORIES = [
  'الحبوب والأرز',
  'السلع الأساسية',
  'الزيوت والسمن',
  'الدقيق والمخبوزات',
  'الألبان والمشروبات',
  'المعلبات والصلصات',
]

const INITIAL_SEED_DATA = {
  city: 'تعز',
  currency: 'YER',
  currencyLabel: 'ر.ي',

  settings: {
    city: 'تعز',
    currency: 'YER',
    currencyLabel: 'ر.ي',
    commissionRate: 2.5,
    minOrderDurationDays: 3,
    maxOrderDurationDays: 30,
    supportPhone: '770100200',
    platformNotice: 'جميع الأسعار بالريال اليمني وتشمل التنسيق داخل مدينة تعز.',
  },

  users: [
    // حسابات تجريبية رئيسية للدخول السريع
    {
      id: 'user-merchant-1',
      name: 'محمد الشرجبي',
      businessName: 'بقالة النور التجارية',
      role: 'merchant',
      roleLabel: 'تاجر تجزئة',
      phone: '777412890',
      area: 'التحرير الأسفل',
      city: 'تعز',
      accountStatus: 'approved',
      isDemoAccount: true,
    },
    {
      id: 'user-supplier-1',
      name: 'ياسر المقطري',
      businessName: 'شركة سبأ للتجارة والاستيراد',
      role: 'supplier',
      roleLabel: 'مورد جملة',
      phone: '771908345',
      area: 'الحوبان',
      city: 'تعز',
      deliveryAreas: ['كل مناطق تعز'],
      accountStatus: 'approved',
      isDemoAccount: true,
    },
    {
      id: 'user-admin-1',
      name: 'سارة الصلوي',
      businessName: 'إدارة منصة جملة - تعز',
      role: 'admin',
      roleLabel: 'إدارة المنصة',
      phone: '770100200',
      area: 'المسبح',
      city: 'تعز',
      accountStatus: 'approved',
      isDemoAccount: true,
    },

    // تجار وموردون إضافيون لثراء الطلبات الجماعية والعروض
    {
      id: 'user-merchant-2',
      name: 'عبد الله الحداد',
      businessName: 'تموينات السعيد',
      role: 'merchant',
      roleLabel: 'تاجر تجزئة',
      phone: '734512901',
      area: 'المسبح',
      city: 'تعز',
      accountStatus: 'approved',
      isDemoAccount: false,
    },
    {
      id: 'user-merchant-3',
      name: 'خالد الأصبحي',
      businessName: 'سوبرماركت الوفاء',
      role: 'merchant',
      roleLabel: 'تاجر تجزئة',
      phone: '775228114',
      area: 'عصيفرة',
      city: 'تعز',
      accountStatus: 'approved',
      isDemoAccount: false,
    },
    {
      id: 'user-merchant-4',
      name: 'أمين الذبحاني',
      businessName: 'مجمع البركة الغذائي',
      role: 'merchant',
      roleLabel: 'تاجر تجزئة',
      phone: '773664512',
      area: 'بئر باشا',
      city: 'تعز',
      accountStatus: 'approved',
      isDemoAccount: false,
    },
    {
      id: 'user-supplier-2',
      name: 'فيصل العريقي',
      businessName: 'مؤسسة الخير لتجارة الجملة',
      role: 'supplier',
      roleLabel: 'مورد جملة',
      phone: '736881240',
      area: 'بئر باشا',
      city: 'تعز',
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      accountStatus: 'approved',
      isDemoAccount: false,
    },
    {
      id: 'user-supplier-3',
      name: 'طارق الصبري',
      businessName: 'مخازن تعز الغذائية',
      role: 'supplier',
      roleLabel: 'مورد جملة',
      phone: '772940318',
      area: 'صالة',
      city: 'تعز',
      deliveryAreas: ['صالة', 'الجمهوري', 'المسبح'],
      accountStatus: 'approved',
      isDemoAccount: false,
    },
    {
      id: 'user-supplier-4',
      name: 'نبيل الحمادي',
      businessName: 'شركة الروضة للاستيراد',
      role: 'supplier',
      roleLabel: 'مورد جملة',
      phone: '774009812',
      area: 'الحوبان',
      city: 'تعز',
      deliveryAreas: ['الحوبان', 'صالة', 'التحرير الأسفل'],
      accountStatus: 'pending_review',
      isDemoAccount: false,
      createdAt: '2026-11-25T09:10:00+03:00',
    },
  ],

  products: [
    {
      id: 'prod-rice-25',
      name: 'أرز بسمتي هندي حبة طويلة',
      category: 'الحبوب والأرز',
      unit: 'كيس 25 كجم',
      referenceRetailPrice: 28500,
      targetWholesalePrice: 24800,
      minGroupQuantity: 45,
      availableQuantity: 150,
      transportCost: 14000,
      deliveryAreas: ['كل مناطق تعز'],
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      origin: 'الهند',
      status: 'active',
      description: 'أرز بسمتي فاخر درجة أولى مناسب للبقالات والسوبرماركت في تعز.',
    },
    {
      id: 'prod-sugar-50',
      name: 'سكر أبيض ناعم',
      category: 'السلع الأساسية',
      unit: 'كيس 50 كجم',
      referenceRetailPrice: 37000,
      targetWholesalePrice: 32900,
      minGroupQuantity: 30,
      availableQuantity: 120,
      transportCost: 10500,
      deliveryAreas: ['كل مناطق تعز'],
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      origin: 'البرازيل',
      status: 'active',
      description: 'سكر أبيض نقي معبأ في أكياس محكمة بوزن 50 كجم.',
    },
    {
      id: 'prod-oil-16',
      name: 'زيت طبخ نباتي صافي',
      category: 'الزيوت والسمن',
      unit: 'كرتون (4 جالون × 4 لتر)',
      referenceRetailPrice: 24500,
      targetWholesalePrice: 21500,
      minGroupQuantity: 35,
      availableQuantity: 90,
      transportCost: 9000,
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      supplierId: 'user-supplier-2',
      supplierName: 'مؤسسة الخير لتجارة الجملة',
      origin: 'ماليزيا',
      status: 'active',
      description: 'زيت نباتي خفيف للقلي والطبخ بتواريخ إنتاج حديثة.',
    },
    {
      id: 'prod-flour-50',
      name: 'دقيق قمح أبيض فاخر',
      category: 'الدقيق والمخبوزات',
      unit: 'كيس 50 كجم',
      referenceRetailPrice: 21000,
      targetWholesalePrice: 18600,
      minGroupQuantity: 50,
      availableQuantity: 200,
      transportCost: 12000,
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      supplierId: 'user-supplier-2',
      supplierName: 'مؤسسة الخير لتجارة الجملة',
      origin: 'إنتاج محلي - عدن',
      status: 'active',
      description: 'دقيق أبيض متعدد الاستخدامات للمخابز والبيع بالتجزئة.',
    },
    {
      id: 'prod-milk-15',
      name: 'حليب مجفف كامل الدسم',
      category: 'الألبان والمشروبات',
      unit: 'كرتون (6 علب × 2.5 كجم)',
      referenceRetailPrice: 54000,
      targetWholesalePrice: 48500,
      minGroupQuantity: 20,
      availableQuantity: 65,
      transportCost: 11500,
      deliveryAreas: ['كل مناطق تعز'],
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      origin: 'نيوزيلندا',
      status: 'active',
      description: 'حليب مجفف سريع الذوبان غني بالفيتامينات.',
    },
    {
      id: 'prod-tomato-24',
      name: 'معجون طماطم مركز 24%',
      category: 'المعلبات والصلصات',
      unit: 'كرتون (24 علبة × 800 جم)',
      referenceRetailPrice: 19200,
      targetWholesalePrice: 16900,
      minGroupQuantity: 40,
      availableQuantity: 110,
      transportCost: 8500,
      deliveryAreas: ['صالة', 'الجمهوري', 'المسبح'],
      supplierId: 'user-supplier-3',
      supplierName: 'مخازن تعز الغذائية',
      origin: 'الإمارات',
      status: 'active',
      description: 'صلصة طماطم مركزة بعبوات معدنية عالية الجودة.',
    },
    {
      id: 'prod-tea-10',
      name: 'شاي أحمر سيلاني فاخر',
      category: 'الألبان والمشروبات',
      unit: 'كرتون (10 كجم)',
      referenceRetailPrice: 31000,
      targetWholesalePrice: 27400,
      minGroupQuantity: 25,
      availableQuantity: 50,
      transportCost: 9500,
      deliveryAreas: ['الحوبان', 'صالة', 'التحرير الأسفل'],
      supplierId: 'user-supplier-4',
      supplierName: 'شركة الروضة للاستيراد',
      origin: 'سريلانكا',
      status: 'active',
      description: 'منتج لمورد قيد المراجعة (يظهر للتجار فور اعتماد الإدارة للمورد).',
    },
  ],

  groupOrders: [
    {
      id: 'order-101',
      code: 'JML-2026-101',
      title: 'شراء جماعي: أرز بسمتي هندي (25 كجم)',
      productId: 'prod-rice-25',
      productName: 'أرز بسمتي هندي حبة طويلة',
      unit: 'كيس 25 كجم',
      deliveryArea: 'التحرير الأسفل',
      minimumQuantity: 50,
      targetQuantity: 80,
      status: 'minimum_met',
      statusLabel: 'مكتمل الحد الأدنى',
      deadline: '2026-11-30',
      notes: 'التسليم في ساحة سوق التحرير الأسفل الساعة 9 صباحاً لتسهيل التوزيع.',
      createdAt: '2026-11-22T09:30:00+03:00',
      createdBy: 'user-merchant-1',
      selectedOfferId: null,
      sentToSupplierAt: null,
      votes: {
        'user-merchant-2': 'offer-201',
        'user-merchant-3': 'offer-202',
      },
      paymentDeliveryAgreement: {
        paymentMethod: 'الدفع عند الاستلام (نقداً أو إيداع الكريمي)',
        deliveryLocation: 'نقطة التجمع - التحرير الأسفل، تعز',
        expectedWindow: 'خلال 24 إلى 48 ساعة من اعتماد المورد',
        notes: 'يلتزم المورد بتسليم فواتير الكميات المنفردة لكل تاجر.',
      },
      deliveryConfirmations: {},
      participants: [
        {
          merchantId: 'user-merchant-1',
          merchantName: 'بقالة النور التجارية',
          area: 'التحرير الأسفل',
          quantity: 22,
          joinedAt: '2026-11-22T09:30:00+03:00',
        },
        {
          merchantId: 'user-merchant-2',
          merchantName: 'تموينات السعيد',
          area: 'المسبح',
          quantity: 18,
          joinedAt: '2026-11-23T14:15:00+03:00',
        },
        {
          merchantId: 'user-merchant-3',
          merchantName: 'سوبرماركت الوفاء',
          area: 'عصيفرة',
          quantity: 15,
          joinedAt: '2026-11-24T11:00:00+03:00',
        },
      ],
    },
    {
      id: 'order-102',
      code: 'JML-2026-102',
      title: 'شراء جماعي: زيت طبخ نباتي صافي',
      productId: 'prod-oil-16',
      productName: 'زيت طبخ نباتي صافي',
      unit: 'كرتون (4 جالون × 4 لتر)',
      deliveryArea: 'عصيفرة',
      minimumQuantity: 40,
      targetQuantity: 60,
      status: 'open',
      statusLabel: 'مفتوح للتجميع',
      deadline: '2026-12-03',
      notes: 'الأولوية لتاريخ الإنتاج الأحدث في آخر 3 أشهر.',
      createdAt: '2026-11-24T10:00:00+03:00',
      createdBy: 'user-merchant-3',
      selectedOfferId: null,
      sentToSupplierAt: null,
      votes: {},
      paymentDeliveryAgreement: {
        paymentMethod: 'نقداً عند التسليم في نقطة التجمع',
        deliveryLocation: 'شارع عصيفرة العام - أمام جامع السعيد',
        expectedWindow: 'خلال 48 ساعة من إغلاق التجميع',
        notes: 'توزيع النقل بالتناسب حسب عدد الكراتين.',
      },
      deliveryConfirmations: {},
      participants: [
        {
          merchantId: 'user-merchant-3',
          merchantName: 'سوبرماركت الوفاء',
          area: 'عصيفرة',
          quantity: 14,
          joinedAt: '2026-11-24T10:00:00+03:00',
        },
        {
          merchantId: 'user-merchant-1',
          merchantName: 'بقالة النور التجارية',
          area: 'التحرير الأسفل',
          quantity: 10,
          joinedAt: '2026-11-25T16:40:00+03:00',
        },
      ],
    },
    {
      id: 'order-103',
      code: 'JML-2026-103',
      title: 'شراء جماعي: سكر أبيض ناعم (50 كجم)',
      productId: 'prod-sugar-50',
      productName: 'سكر أبيض ناعم',
      unit: 'كيس 50 كجم',
      deliveryArea: 'المسبح',
      minimumQuantity: 30,
      targetQuantity: 50,
      status: 'sent_to_supplier',
      statusLabel: 'أُرسل للمورد',
      deadline: '2026-11-29',
      notes: 'تم اعتماد العرض وتجهيز الشحنة من مخازن الحوبان إلى المسبح.',
      createdAt: '2026-11-20T08:45:00+03:00',
      createdBy: 'user-merchant-2',
      selectedOfferId: 'offer-203',
      sentToSupplierAt: '2026-11-25T15:00:00+03:00',
      votes: {
        'user-merchant-2': 'offer-203',
        'user-merchant-4': 'offer-203',
        'user-merchant-1': 'offer-203',
      },
      paymentDeliveryAgreement: {
        paymentMethod: 'تحويل الكريمي أو نقداً عند التفريغ',
        deliveryLocation: 'مفترق المسبح - بجوار تموينات السعيد',
        expectedWindow: 'اليوم مساءً أو غداً صباحاً',
        notes: 'يرجى فحص سلامة الأكياس قبل توقيع استلام البضائع.',
      },
      deliveryConfirmations: {
        'user-merchant-2': '2026-11-26T16:00:00+03:00',
      },
      participants: [
        {
          merchantId: 'user-merchant-2',
          merchantName: 'تموينات السعيد',
          area: 'المسبح',
          quantity: 14,
          joinedAt: '2026-11-20T08:45:00+03:00',
        },
        {
          merchantId: 'user-merchant-4',
          merchantName: 'مجمع البركة الغذائي',
          area: 'بئر باشا',
          quantity: 12,
          joinedAt: '2026-11-21T12:20:00+03:00',
        },
        {
          merchantId: 'user-merchant-1',
          merchantName: 'بقالة النور التجارية',
          area: 'التحرير الأسفل',
          quantity: 9,
          joinedAt: '2026-11-22T17:10:00+03:00',
        },
      ],
    },
    {
      id: 'order-104',
      code: 'JML-2026-104',
      title: 'شراء جماعي: دقيق قمح أبيض فاخر (50 كجم)',
      productId: 'prod-flour-50',
      productName: 'دقيق قمح أبيض فاخر',
      unit: 'كيس 50 كجم',
      deliveryArea: 'بئر باشا',
      minimumQuantity: 60,
      targetQuantity: 100,
      status: 'open',
      statusLabel: 'مفتوح للتجميع',
      deadline: '2026-12-05',
      notes: 'نحتاج انضمام 2 إلى 3 تجار في بئر باشا والمناطق القريبة لإكمال الحد الأدنى.',
      createdAt: '2026-11-25T11:30:00+03:00',
      createdBy: 'user-merchant-4',
      selectedOfferId: null,
      sentToSupplierAt: null,
      votes: {},
      paymentDeliveryAgreement: {
        paymentMethod: 'الدفع عند الاستلام',
        deliveryLocation: 'بئر باشا - الشارع العام',
        expectedWindow: 'خلال 48 ساعة من اكتمال الحد الأدنى',
        notes: 'توفير عمالة تنزيل على حساب المورد.',
      },
      deliveryConfirmations: {},
      participants: [
        {
          merchantId: 'user-merchant-4',
          merchantName: 'مجمع البركة الغذائي',
          area: 'بئر باشا',
          quantity: 25,
          joinedAt: '2026-11-25T11:30:00+03:00',
        },
        {
          merchantId: 'user-merchant-2',
          merchantName: 'تموينات السعيد',
          area: 'المسبح',
          quantity: 11,
          joinedAt: '2026-11-26T09:10:00+03:00',
        },
      ],
    },
    {
      id: 'order-105',
      code: 'JML-2026-105',
      title: 'شراء جماعي: حليب مجفف كامل الدسم',
      productId: 'prod-milk-15',
      productName: 'حليب مجفف كامل الدسم',
      unit: 'كرتون (6 علب × 2.5 كجم)',
      deliveryArea: 'التحرير الأسفل',
      minimumQuantity: 30,
      targetQuantity: 45,
      status: 'open',
      statusLabel: 'منتهي المدة دون اكتمال',
      deadline: '2026-11-24',
      notes: 'يمكن تمديد المدة أسبوعاً إضافياً أو إلغاء الطلب لعدم بلوغ الحد الأدنى.',
      createdAt: '2026-11-15T10:00:00+03:00',
      createdBy: 'user-merchant-1',
      selectedOfferId: null,
      sentToSupplierAt: null,
      votes: {},
      paymentDeliveryAgreement: {
        paymentMethod: 'الدفع عند الاستلام',
        deliveryLocation: 'التحرير الأسفل - تعز',
        expectedWindow: 'حسب توفر العرض',
        notes: '',
      },
      deliveryConfirmations: {},
      participants: [
        {
          merchantId: 'user-merchant-1',
          merchantName: 'بقالة النور التجارية',
          area: 'التحرير الأسفل',
          quantity: 12,
          joinedAt: '2026-11-15T10:00:00+03:00',
        },
        {
          merchantId: 'user-merchant-3',
          merchantName: 'سوبرماركت الوفاء',
          area: 'عصيفرة',
          quantity: 6,
          joinedAt: '2026-11-18T13:20:00+03:00',
        },
      ],
    },
    {
      id: 'order-106',
      code: 'JML-2026-106',
      title: 'شراء جماعي: أرز بسمتي هندي (دفعة سابقة مكتملة)',
      productId: 'prod-rice-25',
      productName: 'أرز بسمتي هندي حبة طويلة',
      unit: 'كيس 25 كجم',
      deliveryArea: 'المسبح',
      minimumQuantity: 40,
      targetQuantity: 50,
      status: 'delivered',
      statusLabel: 'تم الشحن / التوصيل',
      deadline: '2026-11-22',
      notes: 'دفعة منتهية ومسلّمة بنجاح لجميع التجار المشاركين.',
      createdAt: '2026-11-12T08:00:00+03:00',
      createdBy: 'user-merchant-2',
      selectedOfferId: 'offer-208',
      sentToSupplierAt: '2026-11-18T11:00:00+03:00',
      votes: {
        'user-merchant-2': 'offer-208',
        'user-merchant-1': 'offer-208',
      },
      paymentDeliveryAgreement: {
        paymentMethod: 'نقداً عند التسليم',
        deliveryLocation: 'المسبح - تعز',
        expectedWindow: 'تم التسليم',
        notes: '',
      },
      deliveryConfirmations: {
        'user-merchant-2': '2026-11-20T14:00:00+03:00',
        'user-merchant-1': '2026-11-20T15:30:00+03:00',
      },
      participants: [
        {
          merchantId: 'user-merchant-2',
          merchantName: 'تموينات السعيد',
          area: 'المسبح',
          quantity: 25,
          joinedAt: '2026-11-12T08:00:00+03:00',
        },
        {
          merchantId: 'user-merchant-1',
          merchantName: 'بقالة النور التجارية',
          area: 'التحرير الأسفل',
          quantity: 20,
          joinedAt: '2026-11-13T10:20:00+03:00',
        },
      ],
    },
  ],

  supplierOffers: [
    {
      id: 'offer-201',
      orderId: 'order-101',
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      unitPrice: 24800,
      transportCost: 14000,
      minQuantity: 45,
      availableQuantity: 120,
      deliveryAreas: ['كل مناطق تعز'],
      deliveryLeadDays: 2,
      notes: 'تخزين حديث، التوصيل بدينة مغلقة إلى نقطة الاستلام الموحدة.',
      createdAt: '2026-11-24T15:00:00+03:00',
    },
    {
      id: 'offer-202',
      orderId: 'order-101',
      supplierId: 'user-supplier-2',
      supplierName: 'مؤسسة الخير لتجارة الجملة',
      unitPrice: 24500,
      transportCost: 11000,
      minQuantity: 50,
      availableQuantity: 70,
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      deliveryLeadDays: 1,
      notes: 'السعر يشمل التفريغ في نقطة التجمع بالتحرير الأسفل.',
      createdAt: '2026-11-25T10:20:00+03:00',
    },
    {
      id: 'offer-206',
      orderId: 'order-101',
      supplierId: 'user-supplier-3',
      supplierName: 'مخازن تعز الغذائية',
      unitPrice: 24200,
      transportCost: 9000,
      minQuantity: 60,
      availableQuantity: 40,
      deliveryAreas: ['صالة', 'الجمهوري'],
      deliveryLeadDays: 2,
      notes: 'عرض خاص لمناطق صالة والجمهوري فقط.',
      createdAt: '2026-11-25T12:40:00+03:00',
    },
    {
      id: 'offer-203',
      orderId: 'order-103',
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      unitPrice: 32900,
      transportCost: 10500,
      minQuantity: 30,
      availableQuantity: 95,
      deliveryAreas: ['كل مناطق تعز'],
      deliveryLeadDays: 2,
      notes: 'عرض معتمد لطلب السكر المجمع في منطقة المسبح.',
      createdAt: '2026-11-23T13:40:00+03:00',
    },
    {
      id: 'offer-204',
      orderId: 'order-103',
      supplierId: 'user-supplier-3',
      supplierName: 'مخازن تعز الغذائية',
      unitPrice: 32400,
      transportCost: 8500,
      minQuantity: 40,
      availableQuantity: 32,
      deliveryAreas: ['صالة', 'الجمهوري'],
      deliveryLeadDays: 1,
      notes: 'مخزون محدود حالياً في مستودع صالة.',
      createdAt: '2026-11-23T18:05:00+03:00',
    },
    {
      id: 'offer-205',
      orderId: 'order-102',
      supplierId: 'user-supplier-2',
      supplierName: 'مؤسسة الخير لتجارة الجملة',
      unitPrice: 21500,
      transportCost: 9000,
      minQuantity: 35,
      availableQuantity: 80,
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      deliveryLeadDays: 2,
      notes: 'توريد زيت طبخ صافي بتواريخ إنتاج جديدة.',
      createdAt: '2026-11-26T12:15:00+03:00',
    },
    {
      id: 'offer-207',
      orderId: 'order-104',
      supplierId: 'user-supplier-2',
      supplierName: 'مؤسسة الخير لتجارة الجملة',
      unitPrice: 18400,
      transportCost: 12000,
      minQuantity: 50,
      availableQuantity: 150,
      deliveryAreas: ['بئر باشا', 'التحرير الأسفل', 'المسبح', 'عصيفرة', 'القاهرة'],
      deliveryLeadDays: 1,
      notes: 'دقيق طازج من مخازن بئر باشا، التوصيل فوري عند بلوغ الحد الأدنى.',
      createdAt: '2026-11-26T14:00:00+03:00',
    },
    {
      id: 'offer-208',
      orderId: 'order-106',
      supplierId: 'user-supplier-1',
      supplierName: 'شركة سبأ للتجارة والاستيراد',
      unitPrice: 24700,
      transportCost: 12000,
      minQuantity: 40,
      availableQuantity: 100,
      deliveryAreas: ['كل مناطق تعز'],
      deliveryLeadDays: 1,
      notes: 'تم تنفيذ الدفعة بالكامل في منطقة المسبح.',
      createdAt: '2026-11-17T11:00:00+03:00',
    },
  ],

  messages: [
    {
      id: 'msg-301',
      orderId: 'order-101',
      senderId: 'user-supplier-1',
      senderName: 'شركة سبأ للتجارة والاستيراد',
      senderRole: 'supplier',
      recipientId: 'user-merchant-1',
      body: 'مرحباً أخي محمد، الكمية متوفرة في مخازن الحوبان وجاهزة للشحن فور اعتماد العرض للتحرير الأسفل.',
      createdAt: '2026-11-25T13:10:00+03:00',
      read: true,
    },
    {
      id: 'msg-302',
      orderId: 'order-101',
      senderId: 'user-merchant-1',
      senderName: 'بقالة النور التجارية',
      senderRole: 'merchant',
      recipientId: 'user-supplier-1',
      body: 'حياكم الله، ننتظر مراجعة تكلفة النقل بين التجار وسيتم تأكيد الترسية قبل نهاية اليوم.',
      createdAt: '2026-11-25T14:05:00+03:00',
      read: true,
    },
    {
      id: 'msg-303',
      orderId: 'order-103',
      senderId: 'user-admin-1',
      senderName: 'إدارة منصة جملة - تعز',
      senderRole: 'admin',
      recipientId: 'user-merchant-2',
      body: 'تم التحقق من استيفاء الحد الأدنى لطلب السكر (JML-2026-103) واعتماد أهلية عرض شركة سبأ.',
      createdAt: '2026-11-26T10:30:00+03:00',
      read: false,
    },
    {
      id: 'msg-304',
      orderId: 'order-103',
      senderId: 'user-supplier-1',
      senderName: 'شركة سبأ للتجارة والاستيراد',
      senderRole: 'supplier',
      recipientId: 'user-merchant-1',
      body: 'الشحنة في طريقها إلى نقطة الاستلام في المسبح، يرجى تأكيد الاستلام في المنصة فور وصول حصتكم.',
      createdAt: '2026-11-26T16:20:00+03:00',
      read: false,
    },
  ],

  notifications: [
    {
      id: 'notif-401',
      targetRole: 'merchant',
      userId: 'user-merchant-1',
      title: 'اكتمل الحد الأدنى لطلب الأرز البسمتي',
      description: 'تجاوز الطلب JML-2026-101 الحد الأدنى (55 من 50 كيس) وأصبح جاهزاً للتصويت واختيار المورد.',
      type: 'success',
      relatedOrderId: 'order-101',
      read: false,
      createdAt: '2026-11-24T11:05:00+03:00',
    },
    {
      id: 'notif-402',
      targetRole: 'merchant',
      userId: 'user-merchant-1',
      title: 'شحنة السكر في انتظار تأكيد الاستلام',
      description: 'تم إرسال الطلب JML-2026-103 إلى شركة سبأ للتجارة؛ يرجى تأكيد استلام حصتك (9 أكياس) عند الوصول.',
      type: 'info',
      relatedOrderId: 'order-103',
      read: false,
      createdAt: '2026-11-26T16:25:00+03:00',
    },
    {
      id: 'notif-403',
      targetRole: 'merchant',
      userId: 'user-merchant-1',
      title: 'تنبيه: انتهاء مدة طلب الحليب المجفف',
      description: 'انتهت مدة الطلب JML-2026-105 دون بلوغ الحد الأدنى (18 من 30 كرتون). يمكنك تمديد المدة أو إلغاؤه من «طلباتي».',
      type: 'warning',
      relatedOrderId: 'order-105',
      read: false,
      createdAt: '2026-11-25T08:00:00+03:00',
    },
    {
      id: 'notif-404',
      targetRole: 'merchant',
      userId: 'user-merchant-1',
      title: 'عرض مورد جديد على طلب زيت الطبخ',
      description: 'قدمت مؤسسة الخير لتجارة الجملة عرضاً بقيمة 21,500 ر.ي للكرتون على الطلب JML-2026-102.',
      type: 'info',
      relatedOrderId: 'order-102',
      read: true,
      createdAt: '2026-11-26T12:20:00+03:00',
    },
    {
      id: 'notif-405',
      targetRole: 'supplier',
      userId: 'user-supplier-1',
      title: 'طلب جديد وارد للتنفيذ: JML-2026-103',
      description: 'اختار التجار عرضكم للطلب الجماعي JML-2026-103 (35 كيس سكر أبيض ناعم في المسبح).',
      type: 'success',
      relatedOrderId: 'order-103',
      read: false,
      createdAt: '2026-11-25T15:05:00+03:00',
    },
    {
      id: 'notif-407',
      targetRole: 'supplier',
      userId: 'user-supplier-1',
      title: 'طلب الأرز البسمتي JML-2026-101 اكتمل حده الأدنى',
      description: 'أبدى التجار في التحرير الأسفل اهتمامهم بعرضكم على الطلب JML-2026-101.',
      type: 'info',
      relatedOrderId: 'order-101',
      read: false,
      createdAt: '2026-11-24T11:10:00+03:00',
    },
    {
      id: 'notif-406',
      targetRole: 'admin',
      userId: 'user-admin-1',
      title: 'حساب مورد جديد بانتظار المراجعة',
      description: 'شركة الروضة للاستيراد بانتظار مراجعة واعتماد الإدارة قبل عرض منتجاتها.',
      type: 'warning',
      relatedOrderId: null,
      read: false,
      createdAt: '2026-11-25T09:15:00+03:00',
    },
  ],
}

/**
 * استنساخ عميق للبيانات لضمان عدم تعديل المرجع الأصلي.
 * @template T
 * @param {T} value
 * @returns {T}
 */
function deepClone(value) {
  if (typeof structuredClone === 'function') {
    return structuredClone(value)
  }
  return JSON.parse(JSON.stringify(value))
}

/**
 * إرجاع نسخة جديدة ونظيفة من البيانات التجريبية للمنصة.
 * @returns {typeof INITIAL_SEED_DATA}
 */
export function getSeedData() {
  return deepClone(INITIAL_SEED_DATA)
}

/**
 * قراءة البيانات المحفوظة من localStorage أو إرجاع البيانات التجريبية الافتراضية.
 * @param {string} [storageKey=STORAGE_KEY]
 * @returns {typeof INITIAL_SEED_DATA}
 */
export function loadPersistedSeedData(storageKey = STORAGE_KEY) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return getSeedData()
  }

  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) {
      const initial = getSeedData()
      window.localStorage.setItem(storageKey, JSON.stringify(initial))
      return initial
    }
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.groupOrders)) {
      return getSeedData()
    }
    const defaults = getSeedData()
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
      },
    }
  } catch {
    return getSeedData()
  }
}

/**
 * حفظ البيانات في localStorage.
 * @param {typeof INITIAL_SEED_DATA} data
 * @param {string} [storageKey=STORAGE_KEY]
 */
export function savePersistedSeedData(data, storageKey = STORAGE_KEY) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(data))
  } catch {
    // تجاهل أخطاء التخزين المحلي عند امتلائه
  }
}

/**
 * إعادة ضبط البيانات التجريبية إلى وضعها الافتراضي،
 * مع تحديث التخزين المحلي عند توفره.
 * @param {string} [storageKey=STORAGE_KEY]
 * @returns {typeof INITIAL_SEED_DATA}
 */
export function resetSeedData(storageKey = STORAGE_KEY) {
  const freshData = getSeedData()
  savePersistedSeedData(freshData, storageKey)
  return freshData
}

export default INITIAL_SEED_DATA
