import {
  CRAFTSMAN_TRADE_META,
  CraftsmanRequest,
  Merchant,
  MerchantOrder,
  Order,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  ROADSIDE_SERVICE_META,
  RoadsideRequest,
} from '../types';
import { formatEGP } from './pricing';
import { getOrderPickupGroups } from './orderPickupSources';

/**
 * Normalizes an Egyptian or international mobile number into digits suitable for wa.me links.
 * Example: "010 1234-5678" -> "201012345678"
 */
export function formatWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  if (digits.startsWith('20') && digits.length >= 11) {
    return digits;
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `20${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = formatWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildGoogleMapsSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

/**
 * Generates a tailored, polite Arabic WhatsApp status update message for a customer order.
 */
export function buildOrderStatusWhatsAppMessage(order: Order): string {
  const statusMeta = ORDER_STATUS_META[order.status];
  const paymentLabel = PAYMENT_METHOD_LABELS[order.paymentMethod]?.label ?? order.paymentMethod;
  const itemsPreview = order.items
    .slice(0, 5)
    .map((it) => {
      const extras: string[] = [];
      if (it.selectedSizeLabel) extras.push(`حجم: ${it.selectedSizeLabel}`);
      if (it.selectedAddons && it.selectedAddons.length > 0) {
        extras.push(`إضافات: ${it.selectedAddons.join('، ')}`);
      }
      const extrasSuffix = extras.length > 0 ? ` [${extras.join(' | ')}]` : '';
      return `• ${it.name}${extrasSuffix} × ${it.quantity}`;
    })
    .join('\n');
  const moreItemsLine =
    order.items.length > 5 ? `\n• (+${order.items.length - 5} أصناف أخرى)` : '';

  let statusHeadline = '';
  let nextActionLine = '';
  switch (order.status) {
    case 'pending':
      statusHeadline = 'تم استلام طلبك بنجاح وهو الآن قيد المراجعة.';
      nextActionLine = 'سنقوم بتأكيد الطلب والبدء في التجهيز خلال وقت قصير.';
      break;
    case 'confirmed':
      statusHeadline = 'تم تأكيد طلبك وجارٍ تحويله للتجهيز.';
      nextActionLine = 'شكراً لثقتك في متجر سند، وسنبلغك فور خروج المندوب.';
      break;
    case 'preparing':
      statusHeadline = 'طلبك الآن في مرحلة التجهيز والتغليف بعناية.';
      nextActionLine = 'سيتم تسليمه لمندوب التوصيل فور الانتهاء من التجهيز.';
      break;
    case 'out_for_delivery':
      statusHeadline = order.assignedCourierName
        ? `المندوب *${order.assignedCourierName}* في طريقه إليك الآن لتسليم الطلب!`
        : 'مندوب سند في طريقه إليك الآن لتسليم الطلب!';
      nextActionLine = `يرجى التأكد من إتاحة الهاتف عند العنوان المسجل (${order.detailedAddress}).${
        order.assignedCourierPhone ? `\n📞 هاتف المندوب: ${order.assignedCourierPhone}` : ''
      }`;
      break;
    case 'delivered':
      statusHeadline = 'تم تسليم طلبك بنجاح. نتمنى لك تجربة رائعة!';
      nextActionLine = 'يسعدنا تقييمك للمنتجات على منصة سند، ونحن دائماً في خدمتك.';
      break;
    case 'cancelled':
      statusHeadline = 'نحيطك علماً بأنه تم إلغاء الطلب.';
      nextActionLine = 'إذا كنت بحاجة لأي مساعدة أو إعادة الطلب، تواصل معنا في أي وقت.';
      break;
  }

  const shippingFee =
    typeof order.codShippingFee === 'number' && Number.isFinite(order.codShippingFee)
      ? order.codShippingFee
      : 0;
  const shippingNoteText = order.shippingFeeNote?.trim() ? ` (${order.shippingFeeNote.trim()})` : '';
  const shippingLine =
    shippingFee > 0
      ? `🚚 *مصاريف الشحن والتوصيل:* ${formatEGP(shippingFee)}${shippingNoteText}`
      : shippingNoteText
        ? `🚚 *مصاريف الشحن والتوصيل:* مجاناً${shippingNoteText}`
        : '';

  return [
    `أهلاً أ/ ${order.customerName}،`,
    `تحديث بخصوص طلبك من *شركة سند* رقم *${order.orderNumber}*:`,
    `📌 *الحالة الحالية:* ${statusMeta.label}`,
    statusHeadline,
    '',
    `📦 *ملخص الطلب:*`,
    `${itemsPreview}${moreItemsLine}`,
    ...(shippingLine ? [shippingLine] : []),
    `💰 *الإجمالي:* ${formatEGP(order.finalTotal)} (${paymentLabel})`,
    '',
    nextActionLine,
    '— فريق خدمة عملاء شركة سند',
  ].join('\n');
}

/**
 * Generates a polite Arabic WhatsApp reminder for an upcoming monthly payroll/installment deduction.
 */
export function buildInstallmentReminderWhatsAppMessage(params: {
  customerName: string;
  companyName: string;
  monthLabel: string;
  amount: number;
  detailLabel: string;
  referenceNumber: string;
}): string {
  return [
    `أهلاً أ/ ${params.customerName}،`,
    `تذكير ودي من *شركة سند* بخصوص استحقاق شهر *${params.monthLabel}*:`,
    `🏢 *الشركة:* ${params.companyName}`,
    `📄 *البيان:* ${params.detailLabel} (مرجع: ${params.referenceNumber})`,
    `💳 *المبلغ المستحق:* ${formatEGP(params.amount)}`,
    '',
    'شكراً لالتزامك الدائم وثقتك في منصة سند.',
    '— إدارة المتابعة والتحصيل | شركة سند',
  ].join('\n');
}

/**
 * Generates a clean Arabic WhatsApp settlement summary message for a partner merchant or restaurant.
 */
export function buildMerchantSettlementWhatsAppMessage(params: {
  shopName: string;
  ownerName: string;
  periodLabel: string;
  ordersCount: number;
  unitsSold: number;
  grossBaseSales: number;
  commissionPercent: number;
  commissionAmount: number;
  netPayout: number;
}): string {
  return [
    `أهلاً أ/ ${params.ownerName} (${params.shopName})،`,
    `ملخص كشف حساب الشريك على *منصة سند* (${params.periodLabel}):`,
    `🛒 *عدد الطلبات:* ${params.ordersCount} طلب (${params.unitsSold} قطعة/وجبة)`,
    `💵 *إجمالي المبيعات:* ${formatEGP(params.grossBaseSales)}`,
    `📊 *عمولة المنصة (${params.commissionPercent}%):* ${formatEGP(params.commissionAmount)}`,
    `✅ *صافي المستحق للتحويل:* ${formatEGP(params.netPayout)}`,
    '',
    'يرجى مراجعة الملخص وتأكيد بيانات التحويل.',
    '— إدارة حسابات التجار والشركاء | شركة سند',
  ].join('\n');
}

/**
 * Instant WhatsApp alert for a partner merchant detailing an incoming order & exact cost due.
 */
export function buildMerchantOrderWhatsAppMessage(order: MerchantOrder): string {
  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.pending;
  const itemsLines = order.items
    .map((it) => {
      const extras: string[] = [];
      if (it.selectedSizeLabel) extras.push(`حجم: ${it.selectedSizeLabel}`);
      if (it.selectedAddons && it.selectedAddons.length > 0) {
        extras.push(`إضافات: ${it.selectedAddons.join('، ')}`);
      }
      const suffix = extras.length > 0 ? ` [${extras.join(' | ')}]` : '';
      return `• ${it.name}${suffix} (${it.unitLabel}) × ${it.quantity} = ${formatEGP(it.lineCostTotal)}`;
    })
    .join('\n');

  return [
    `🔔 *إشعار طلب جديد من منصة سند*`,
    `🏪 *المتجر:* ${order.merchantShopName}`,
    `🧾 *رقم الطلب:* ${order.orderNumber}`,
    `📌 *الحالة:* ${statusMeta.label}`,
    '',
    `📦 *الأصناف المطلوبة (${order.totalUnits} قطعة):*`,
    itemsLines,
    '',
    `💰 *التكلفة المستحقة لك:* ${formatEGP(order.merchantCostTotal)}`,
    `💳 *حالة التسوية:* ${order.payoutStatus === 'paid' ? 'تمت التسوية ✓' : 'مستحق للدفع'}`,
    '',
    'يرجى تجهيز الأصناف لتسليمها لمندوب سند.',
    '— منصة سند للتوريدات',
  ].join('\n');
}

/**
 * Monthly Merchant Account Statement summary message for quick WhatsApp sharing.
 */
export function buildMerchantStatementWhatsAppMessage(params: {
  shopName: string;
  periodLabel: string;
  activeOrderCount: number;
  totalUnits: number;
  totalDrawnCost: number;
  unpaidDueCost: number;
  paidSettledCost: number;
}): string {
  return [
    `📊 *كشف الحساب الشهري — ${params.shopName}*`,
    `📅 *الفترة:* ${params.periodLabel}`,
    `🛒 *عدد الطلبات المسحوبة:* ${params.activeOrderCount} طلب (${params.totalUnits} قطعة)`,
    `🧾 *إجمالي المسحوبات:* ${formatEGP(params.totalDrawnCost)}`,
    `✅ *تم سداده / تسويته:* ${formatEGP(params.paidSettledCost)}`,
    `💰 *المتبقي المستحق لك الآن:* ${formatEGP(params.unpaidDueCost)}`,
    '',
    '— إدارة حسابات التجار | منصة سند',
  ].join('\n');
}

/**
 * Quick WhatsApp dispatch message sent from Supervisor/Owner to the assigned delivery courier,
 * including customer address, Google Maps link, and the exact merchant/store names to pick up from.
 */
export function buildCourierAssignmentWhatsAppMessage(
  order: Order,
  merchants?: Merchant[]
): string {
  const isCod = order.paymentMethod === 'cod';
  const pickupGroups = getOrderPickupGroups(order, merchants);
  const pickupLines = pickupGroups
    .map((group) => {
      const header = group.address
        ? `🏪 *${group.shopName}* (${group.address}):`
        : `🏪 *${group.shopName}:*`;
      const groupItems = group.items
        .slice(0, 8)
        .map((it) => `   • ${it.name}${it.unitLabel ? ` (${it.unitLabel})` : ''} × ${it.quantity}`)
        .join('\n');
      const extra =
        group.items.length > 8 ? `\n   • (+${group.items.length - 8} أصناف أخرى)` : '';
      return `${header}\n${groupItems}${extra}`;
    })
    .join('\n\n');

  const shippingFee =
    typeof order.codShippingFee === 'number' && Number.isFinite(order.codShippingFee)
      ? order.codShippingFee
      : 0;
  const shippingNoteText = order.shippingFeeNote?.trim() ? ` (${order.shippingFeeNote.trim()})` : '';
  const courierShippingLine =
    shippingFee > 0
      ? `🚚 *مصاريف الشحن والتوصيل:* ${formatEGP(shippingFee)}${shippingNoteText}`
      : shippingNoteText
        ? `🚚 *مصاريف الشحن والتوصيل:* مجاناً${shippingNoteText}`
        : '';

  return [
    `🚚 *تكليف توصيل جديد — منصة سند*`,
    `🧾 *رقم الطلب:* ${order.orderNumber}`,
    `👤 *العميل:* ${order.customerName} (${order.companyName})`,
    `📞 *هاتف العميل:* ${order.phone}`,
    `📍 *عنوان التوصيل:* ${order.detailedAddress}`,
    `🗺️ *خريطة العنوان:* ${buildGoogleMapsSearchUrl(order.detailedAddress)}`,
    '',
    `📦 *التجار وأماكن استلام الطلبية (${order.totalUnits} قطعة):*`,
    pickupLines,
    '',
    isCod
      ? `💵 *المطلوب تحصيله نقداً (كاش):* ${formatEGP(order.finalTotal)}`
      : `💳 *طريقة الدفع:* ${PAYMENT_METHOD_LABELS[order.paymentMethod]?.label ?? order.paymentMethod} (لا يُحصّل مبلغ نقدي — تسليم فقط)`,
    courierShippingLine,
    order.notes ? `📝 *ملاحظات العميل:* ${order.notes}` : '',
    '',
    'يرجى تحديث حالة الطلب من «حساب المندوب» فور بدء التحرك وعند التسليم.',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * One-tap WhatsApp update sent directly from Delivery Courier to the Customer.
 */
export function buildCourierToCustomerWhatsAppMessage(
  order: Order,
  courierName: string,
  stage: 'on_the_way' | 'arrived'
): string {
  const isCod = order.paymentMethod === 'cod';
  const headline =
    stage === 'arrived'
      ? `وصلت الآن عند العنوان المسجل لتسليم طلبك رقم *${order.orderNumber}* من شركة سند.`
      : `أنا في طريقي إليك الآن لتسليم طلبك رقم *${order.orderNumber}* من شركة سند.`;

  return [
    `السلام عليكم أ/ ${order.customerName}،`,
    `معك *${courierName}* — مندوب التوصيل من *شركة سند*.`,
    headline,
    `📍 *العنوان:* ${order.detailedAddress}`,
    isCod
      ? `💵 *قيمة الطلب عند الاستلام:* ${formatEGP(order.finalTotal)}`
      : `✅ *الدفع:* ${PAYMENT_METHOD_LABELS[order.paymentMethod]?.label ?? order.paymentMethod} (بدون تحصيل نقدي)`,
    '',
    'في انتظار ردك أو تواجدك للاستلام، شكراً لك!',
  ].join('\n');
}

/**
 * Daily COD cash custody report summary for the courier to share via WhatsApp with management.
 */
export function buildCourierCustodyWhatsAppMessage(params: {
  courierName: string;
  dateLabel: string;
  deliveredCount: number;
  codOrdersCount: number;
  codTotalCollected: number;
  deferredOrdersCount: number;
  activeCount: number;
}): string {
  return [
    `📋 *كشف العهدة اليومي — مندوب سند*`,
    `👤 *المندوب:* ${params.courierName}`,
    `📅 *التاريخ:* ${params.dateLabel}`,
    `✅ *الطلبات المُسلّمة اليوم:* ${params.deliveredCount} طلب`,
    `💵 *إجمالي الكاش المُحصّل (عهدة للتوريد):* ${formatEGP(params.codTotalCollected)} (${params.codOrdersCount} طلب كاش)`,
    `💳 *طلبات دفع آجل / تقسيط:* ${params.deferredOrdersCount} طلب`,
    `🚚 *طلبات لا تزال قيد التوصيل:* ${params.activeCount} طلب`,
    '',
    '— تم الإرسال من حساب المندوب | منصة سند',
  ].join('\n');
}

/**
 * One-tap WhatsApp notification from Partner Company HR to an employee regarding verification status.
 */
export function buildHrVerificationWhatsAppMessage(params: {
  employeeName: string;
  companyName: string;
  status: 'verified' | 'rejected' | 'pending';
  rejectionReason?: string;
}): string {
  if (params.status === 'verified') {
    return [
      `أهلاً أ/ ${params.employeeName}،`,
      `نحيطك علماً بأنه تم *توثيق واعتماد حسابك الوظيفي* عبر إدارة الموارد البشرية في *${params.companyName}* على *منصة سند* بنجاح ✅`,
      '',
      'يمكنك الآن الشراء بخيارات الدفع عند المرتب والتقسيط على 3 شهور وسند جمعية بكل سهولة.',
      `— إدارة الـ HR | ${params.companyName}`,
    ].join('\n');
  }
  if (params.status === 'rejected') {
    return [
      `أهلاً أ/ ${params.employeeName}،`,
      `بخصوص طلب توثيق حسابك على *منصة سند* التابع لشركة *${params.companyName}*:`,
      `يرجى مراجعة بيانات التوثيق وإعادة التقديم للأسباب التالية:`,
      `📝 ${params.rejectionReason || 'يرجى التأكد من وضوح صورة البطاقة والبيانات الوظيفية.'}`,
      '',
      `— إدارة الـ HR | ${params.companyName}`,
    ].join('\n');
  }
  return [
    `أهلاً أ/ ${params.employeeName}،`,
    `تم استلام طلب توثيق حسابك الوظيفي على *منصة سند* لشركة *${params.companyName}* وجارٍ مراجعته الآن.`,
    `— إدارة الـ HR | ${params.companyName}`,
  ].join('\n');
}

/**
 * One-tap Supervisor -> Craftsman WhatsApp dispatch message for «سند صنايعي».
 * STRICT PRIVACY: Shows ONLY the craftsman's 100% net payout (craftsmanNetPriceEgp),
 * with ZERO mention of the hidden 10% customer app commission or customerTotalEgp.
 */
export function buildCraftsmanDispatchWhatsAppMessage(params: {
  request: CraftsmanRequest;
  craftsmanName: string;
  netPriceEgp: number;
  supervisorNote?: string;
}): string {
  const { request, craftsmanName, netPriceEgp, supervisorNote } = params;
  const tradeLabel = CRAFTSMAN_TRADE_META[request.trade]?.label || request.trade;
  const mapUrl = buildGoogleMapsSearchUrl(`${request.areaLabel} ${request.detailedAddress}`);
  const urgencyLine =
    request.urgency === 'urgent' ? '🚨 *الأولوية:* عاجل اليوم' : '📅 *الأولوية:* بموعد محدد';

  return [
    `🔧 *تكليف عمل جديد — سند صنايعي*`,
    `أهلاً أ/ *${craftsmanName}*،`,
    `🧾 *رقم الطلب:* ${request.requestNumber}`,
    `🛠️ *التخصص:* ${tradeLabel}`,
    urgencyLine,
    '',
    `👤 *العميل:* ${request.customerName}`,
    `📞 *هاتف العميل:* ${request.customerPhone}`,
    `📍 *المنطقة:* ${request.areaLabel}`,
    `🏠 *العنوان بالتفصيل:* ${request.detailedAddress}`,
    `🗺️ *الموقع على الخريطة:* ${mapUrl}`,
    `🗓️ *الموعد المفضل:* ${request.preferredDate} (${request.preferredTimeSlot})`,
    `📝 *وصف العطل:* ${request.problemDescription}`,
    request.issuePhotoUrls && request.issuePhotoUrls.length > 0
      ? `📷 *مرفق:* ${request.issuePhotoUrls.length} صورة للعطل داخل صفحة الطلب في تطبيق سند.`
      : '',
    '',
    netPriceEgp > 0
      ? `💰 *صافي أجرك المستحق (100% بدون أي خصم):* ${formatEGP(netPriceEgp)}`
      : '💰 *التسعيرة:* يُرجى التنسيق وتأكيد السعر مع الإشراف.',
    supervisorNote?.trim() ? `📌 *ملاحظة الإشراف:* ${supervisorNote.trim()}` : '',
    '',
    'يرجى تحديث حالة الطلب من «بوابة الصنايعي» في تطبيق سند فور التحرك والبدء والانتهاء.',
    '— غرفة عمليات سند صنايعي',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * One-tap Supervisor -> Winch / Roadside Provider WhatsApp dispatch message for «سند إنقاذ طريق».
 * STRICT PRIVACY: Shows ONLY the provider's 100% net payout (providerNetPriceEgp),
 * with ZERO mention of the hidden 10% customer app commission or customerTotalEgp.
 */
export function buildRoadsideDispatchWhatsAppMessage(params: {
  request: RoadsideRequest;
  providerName: string;
  netPriceEgp: number;
  supervisorNote?: string;
}): string {
  const { request, providerName, netPriceEgp, supervisorNote } = params;
  const serviceLabel = ROADSIDE_SERVICE_META[request.serviceType]?.label || request.serviceType;
  const gpsUrl = `https://www.google.com/maps/search/?api=1&query=${request.locationLat},${request.locationLng}`;

  return [
    `🚨 *توجيه إنقاذ طريق فوري — سند إنقاذ طريق*`,
    `أهلاً أ/ *${providerName}*،`,
    `🧾 *رقم البلاغ:* ${request.requestNumber}`,
    `🚛 *نوع الخدمة:* ${serviceLabel}`,
    '',
    `👤 *العميل:* ${request.customerName}`,
    `📞 *هاتف العميل:* ${request.customerPhone}`,
    `🚗 *السيارة:* ${request.vehicleInfo}`,
    `🛣️ *الطريق / النطاق:* ${request.corridorLabel}`,
    `📍 *وصف الموقع:* ${request.locationLabel}`,
    `🗺️ *موقع السيارة المباشر (GPS):* ${gpsUrl}`,
    request.towDestination ? `🏁 *وجهة السحب المطلوبة:* ${request.towDestination}` : '',
    request.problemNotes ? `📝 *تفاصيل العطل:* ${request.problemNotes}` : '',
    request.issuePhotoUrls && request.issuePhotoUrls.length > 0
      ? `📷 *مرفق:* ${request.issuePhotoUrls.length} صورة للعطل داخل لوحة البلاغ في تطبيق سند.`
      : '',
    '',
    netPriceEgp > 0
      ? `💰 *صافي مستحقك (100% بدون أي خصم):* ${formatEGP(netPriceEgp)}`
      : '💰 *التسعيرة:* يُرجى تأكيد السعر مع غرفة العمليات.',
    supervisorNote?.trim() ? `📌 *ملاحظة غرفة العمليات:* ${supervisorNote.trim()}` : '',
    '',
    'يرجى تحديث الحالة من لوحة وحدة الإنقاذ (وصلت ← جاري العمل ← تم الإنقاذ).',
    '— غرفة عمليات سند إنقاذ طريق',
  ]
    .filter(Boolean)
    .join('\n');
}


