export type CategoryId = string;

export type PaymentMethod = 'cod' | 'instapay_wallet' | 'visa' | 'salary' | 'installment3';

export type OnlinePaymentStatus = 'not_required' | 'pending_payment' | 'paid' | 'failed';

export type TransferChannel =
  | 'instapay'
  | 'vodafone_cash'
  | 'orange_cash'
  | 'etisalat_cash'
  | 'we_pay';

export type TransferVerificationStatus = 'pending_review' | 'verified' | 'rejected';

export interface StorePaymentAccounts {
  instapayHandle: string;
  instapayAccountName: string;
  walletNumber: string;
  walletProviderLabel: string;
  notes?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_STORE_PAYMENT_ACCOUNTS: StorePaymentAccounts = {
  instapayHandle: 'sanad.store@instapay',
  instapayAccountName: 'متجر سند — Sanad Store',
  walletNumber: '01000000000',
  walletProviderLabel: 'فودافون كاش / أورنج كاش / اتصالات كاش / WE Pay',
  notes: 'يرجى إرفاق صورة واضحة لإيصال التحويل ورقم العملية المرجعي ليتم التأكيد الفوري من المشرف.',
};

export const TRANSFER_CHANNEL_LABELS: Record<TransferChannel, string> = {
  instapay: 'إنستا باي (InstaPay)',
  vodafone_cash: 'فودافون كاش',
  orange_cash: 'أورنج كاش',
  etisalat_cash: 'اتصالات كاش',
  we_pay: 'WE Pay',
};

export type ServicePaymentType =
  | 'cleaning'
  | 'home_care'
  | 'laundry'
  | 'moving'
  | 'occasions'
  | 'water_tanker'
  | 'errand'
  | 'car_ride'
  | 'car_intercity'
  | 'roadside'
  | 'craftsman'
  | 'clinic'
  | 'apartment';

export type ServicePaymentStatus =
  | 'pending_transfer'
  | 'pending_review'
  | 'pending_visa'
  | 'paid'
  | 'rejected';

export const SERVICE_PAYMENT_LABELS: Record<ServicePaymentType, string> = {
  cleaning: 'تنظيف المنازل',
  home_care: 'الرعاية المنزلية',
  laundry: 'المغسلة والدراي كلين',
  moving: 'نقل العفش',
  occasions: 'المناسبات والهدايا',
  water_tanker: 'عربيات المياه',
  errand: 'سند ديليفري (مشاوير)',
  car_ride: 'سند كار',
  car_intercity: 'سند كار — سفر بين المحافظات',
  roadside: 'إنقاذ الطرق (ونش)',
  craftsman: 'الصنايعية والفنيين',
  clinic: 'العيادة الطبية',
  apartment: 'حجز الشقق',
};

export interface ServicePaymentRecord {
  id: string;
  serviceType: ServicePaymentType;
  serviceLabelAr: string;
  requestId: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: 'instapay_wallet' | 'visa';
  amountEgp: number;
  paymentStatus: ServicePaymentStatus;
  transferChannel?: TransferChannel | '';
  transferReference?: string;
  transferReceiptUrl?: string;
  transferReviewNote?: string;
  transferReviewedBy?: string;
  transferReviewedAt?: unknown;
  paymobIntentionId?: string;
  paymobTransactionId?: string;
  paymobCardBrand?: string;
  paymobCardLast4?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface StoreCategory {
  id: CategoryId;
  nameAr: string;
  shortDesc: string;
  imageUrl: string;
  sortOrder?: number;
  isWeightBased?: boolean;
  active?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserAccountSuspensionStatus =
  | 'active'
  | 'pending_owner_confirmation'
  | 'suspended';

export interface UserProfile {
  uid: string;
  fullName: string;
  companyName: string;
  detailedAddress: string;
  phone: string;
  email: string;
  customCreditLimitEgp?: number;
  accountStatus?: UserAccountSuspensionStatus;
  suspensionReason?: string;
  suspendedByUid?: string;
  suspendedByName?: string;
  suspendedByRole?: 'supervisor' | 'owner' | '';
  suspendedAt?: unknown;
  suspensionReviewedByUid?: string;
  suspensionReviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SupervisorRole =
  | 'ceo'
  | 'cfo'
  | 'internal_hr'
  | 'general'
  | 'scoped'
  | 'customer_service';

export type StaffShiftType = 'morning' | 'evening' | 'night' | 'flexible';

export const STAFF_SHIFT_LABELS: Record<StaffShiftType, string> = {
  morning: 'فترة صباحية',
  evening: 'فترة مسائية',
  night: 'فترة ليلية',
  flexible: 'شيفت مرن',
};

export interface StaffRoleMeta {
  id: SupervisorRole;
  labelAr: string;
  shortDescAr: string;
  ownerOnlyAppointment?: boolean;
}

export const STAFF_ROLE_META: Record<SupervisorRole, StaffRoleMeta> = {
  ceo: {
    id: 'ceo',
    labelAr: 'المدير التنفيذي (CEO)',
    shortDescAr: 'كافة الصلاحيات التشغيلية والإدارية للمالك باستثناء القوائم والحسابات المالية للشركة',
    ownerOnlyAppointment: true,
  },
  cfo: {
    id: 'cfo',
    labelAr: 'المدير المالي (CFO)',
    shortDescAr: 'الوحيد المخوّل بالاطلاع على القوائم المالية، الأرباح والخسائر، المصروفات، وتكاليف الجملة',
    ownerOnlyAppointment: true,
  },
  internal_hr: {
    id: 'internal_hr',
    labelAr: 'الموارد البشرية (HR)',
    shortDescAr: 'إدارة إجازات وشيفتات وحوافز وتقييمات وترقيات المشرفين وفريق خدمة العملاء',
  },
  general: {
    id: 'general',
    labelAr: 'مشرف عام (مدير المشرفين)',
    shortDescAr: 'إشراف كامل على جميع الخدمات + توزيع صلاحيات المشرفين، الشيفتات، والإيقاف المؤقت',
  },
  scoped: {
    id: 'scoped',
    labelAr: 'مشرف خدمات محددة',
    shortDescAr: 'صلاحية حصرية للخدمات المختارة له فقط مع استلام الشكاوى المصعّدة لخدمته',
  },
  customer_service: {
    id: 'customer_service',
    labelAr: 'خدمة العملاء',
    shortDescAr: 'الرد على رسائل العملاء، مراجعة حركاتهم وأقساطهم وطلباتهم، وتصعيد المشكلات للمشرف المختص',
  },
};

export type SupervisorScope =
  | 'store_ops'
  | 'users_hr'
  | 'gameya'
  | 'sanad_clinic'
  | 'sanad_delivery'
  | 'sanad_car'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'sanad_occasions'
  | 'sanad_moving'
  | 'sanad_water'
  | 'sanad_car_sales'
  | 'sanad_lost_found'
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'mobile_accessories';

export type StandaloneSupervisorPage =
  | 'sanad_occasions'
  | 'sanad_moving'
  | 'sanad_water'
  | 'sanad_car_sales'
  | 'sanad_lost_found'
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry';

export interface SupervisorScopeMeta {
  id: SupervisorScope;
  labelAr: string;
  shortDescAr: string;
  standalonePage?: StandaloneSupervisorPage;
}

export const SUPERVISOR_SCOPES_META: SupervisorScopeMeta[] = [
  {
    id: 'store_ops',
    labelAr: 'المتجر والطلبات والمنتجات',
    shortDescAr: 'المنتجات، الأقسام، السلايدات، الطلبات، المرتجعات، وحسابات التجار والمناديب',
  },
  {
    id: 'users_hr',
    labelAr: 'المستخدمون والتوثيق والرواتب والدعم',
    shortDescAr: 'دليل المستخدمين، توثيق الموظفين، كشوفات HR، ورسائل خدمة العملاء',
  },
  {
    id: 'gameya',
    labelAr: 'سند جمعية',
    shortDescAr: 'اعتماد اشتراكات جمعية سند وربط المجموعات',
  },
  {
    id: 'sanad_clinic',
    labelAr: 'سند عيادة',
    shortDescAr: 'اعتماد الأطباء وإدارة حجوزات العيادات',
  },
  {
    id: 'sanad_delivery',
    labelAr: 'مشرف قسم الدليفري والتوصيل',
    shortDescAr: 'تتبع المناديب وبياناتهم، توزيع المشاوير، قبول المناديب الجدد، اعتماد إجازاتهم، ورفع الحوافز والخصومات للـ HR',
  },
  {
    id: 'sanad_car',
    labelAr: 'سند كار',
    shortDescAr: 'اعتماد السائقين، تسعير سفريات المحافظات، ومتابعة الرحلات',
  },
  {
    id: 'sanad_roadside',
    labelAr: 'سند إنقاذ طريق',
    shortDescAr: 'اعتماد أصحاب الأوناش وتوجيه بلاغات الأعطال والطوارئ',
  },
  {
    id: 'sanad_craftsman',
    labelAr: 'سند صنايعي',
    shortDescAr: 'اعتماد الصنايعية وتنسيق طلبات الصيانة المنزلية',
  },
  {
    id: 'sanad_occasions',
    labelAr: 'سند مناسبات والسبوع',
    shortDescAr: 'إدارة طلبات المناسبات، محلات الهدايا والورود، وتجهيزات السبوع',
    standalonePage: 'sanad_occasions',
  },
  {
    id: 'sanad_moving',
    labelAr: 'سند نقل عفش وفك وتركيب',
    shortDescAr: 'اعتماد شركات النقل وتسعير وإدارة طلبات نقل العفش',
    standalonePage: 'sanad_moving',
  },
  {
    id: 'sanad_water',
    labelAr: 'سند عربيات مياه',
    shortDescAr: 'تسعير 5/10/20/25 طن، اعتماد السائقين، وتوجيه طلبات المياه',
    standalonePage: 'sanad_water',
  },
  {
    id: 'sanad_car_sales',
    labelAr: 'سند بيع عربيتك',
    shortDescAr: 'اعتماد إعلانات السيارات والوساطة بين البائع والمشتري',
    standalonePage: 'sanad_car_sales',
  },
  {
    id: 'sanad_lost_found',
    labelAr: 'سند مفقودات ومعثورات مطروح',
    shortDescAr: 'إشراف البلاغات المجتمعية ومطابقة استلام المفقودات',
    standalonePage: 'sanad_lost_found',
  },
  {
    id: 'sanad_apartments',
    labelAr: 'سند شقق مصيفية وسنوية',
    shortDescAr: 'مراجعة واعتماد إعلانات الشقق والوساطة الآمنة لتأكيد الحجوزات',
    standalonePage: 'sanad_apartments',
  },
  {
    id: 'sanad_home_care',
    labelAr: 'سند العلاج المنزلي',
    shortDescAr: 'إدارة طلبات التمريض المنزلي (حقن، محاليل، قياس سكر وضغط ورعاية)',
    standalonePage: 'sanad_home_care',
  },
  {
    id: 'sanad_cleaning',
    labelAr: 'سند تنظيف منازل',
    shortDescAr: 'تجهيز الشقق بين النزلاء، التنظيف بالساعة، التنظيف العميق وتوثيق الاستلام',
    standalonePage: 'sanad_cleaning',
  },
  {
    id: 'sanad_laundry',
    labelAr: 'سند دراي كلين وسجاد',
    shortDescAr: 'التحكم في أسعار غسيل السجاد والملابس، إرسال الدليفري للاستلام والإرجاع، وإشعار العملاء بالانتهاء',
    standalonePage: 'sanad_laundry',
  },
  {
    id: 'mobile_accessories',
    labelAr: 'مشرف قسم إكسسوارات المحمول',
    shortDescAr:
      'استلام تنبيهات طلبات إكسسوارات المحمول، التواصل مع الدليفري وتوجيه التوصيل، تعديل الأسعار وإضافة أو إزالة منتجات القسم',
  },
];

export const ALL_SUPERVISOR_SCOPES: SupervisorScope[] = SUPERVISOR_SCOPES_META.map((m) => m.id);

export const SUPERVISOR_SCOPE_LABELS: Record<SupervisorScope, string> = Object.fromEntries(
  SUPERVISOR_SCOPES_META.map((m) => [m.id, m.labelAr])
) as Record<SupervisorScope, string>;

export interface Supervisor {
  id: string;
  email: string;
  name: string;
  /** Legacy docs without `role` default to `'general'` for backward compatibility */
  role?: SupervisorRole;
  /** Assigned service scopes when `role === 'scoped'` */
  scopes?: SupervisorScope[];
  /** Default true; when false, staff member is temporarily suspended from all portals & rules */
  active?: boolean;
  suspensionReason?: string;
  suspendedBy?: string;
  suspendedAt?: unknown;
  /** Assigned work shift managed by Internal HR, General Supervisor, CEO, or Owner */
  shiftType?: StaffShiftType;
  shiftHours?: string;
  shiftDays?: string;
  jobTitle?: string;
  phone?: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getEffectiveStaffRole(sup: Supervisor | null | undefined): SupervisorRole {
  if (!sup) return 'scoped';
  return sup.role ?? 'general';
}

export function isActiveStaffProfile(sup: Supervisor | null | undefined): boolean {
  if (!sup) return false;
  return sup.active !== false;
}

export function isCeoProfile(sup: Supervisor | null | undefined): boolean {
  return isActiveStaffProfile(sup) && sup?.role === 'ceo';
}

export function isCfoProfile(sup: Supervisor | null | undefined): boolean {
  return isActiveStaffProfile(sup) && sup?.role === 'cfo';
}

export function isInternalHrProfile(sup: Supervisor | null | undefined): boolean {
  return isActiveStaffProfile(sup) && sup?.role === 'internal_hr';
}

export function isCustomerServiceProfile(sup: Supervisor | null | undefined): boolean {
  return isActiveStaffProfile(sup) && sup?.role === 'customer_service';
}

export function isGeneralSupervisorProfile(sup: Supervisor | null | undefined): boolean {
  if (!isActiveStaffProfile(sup)) return false;
  const r = getEffectiveStaffRole(sup);
  return r === 'general' || r === 'ceo';
}

export function isOperationalSupervisorProfile(sup: Supervisor | null | undefined): boolean {
  if (!isActiveStaffProfile(sup)) return false;
  const r = getEffectiveStaffRole(sup);
  return r === 'general' || r === 'scoped' || r === 'ceo';
}

export function hasSupervisorScope(
  isSiteOwner: boolean,
  sup: Supervisor | null | undefined,
  scope: SupervisorScope
): boolean {
  if (isSiteOwner) return true;
  if (!isActiveStaffProfile(sup)) return false;
  const r = getEffectiveStaffRole(sup);
  if (r === 'general' || r === 'ceo') return true;
  if (r !== 'scoped') return false;
  return Array.isArray(sup?.scopes) && sup.scopes.includes(scope);
}

export function getSupervisorScopes(
  isSiteOwner: boolean,
  sup: Supervisor | null | undefined
): SupervisorScope[] {
  if (isSiteOwner || isGeneralSupervisorProfile(sup)) {
    return ALL_SUPERVISOR_SCOPES;
  }
  if (!isActiveStaffProfile(sup) || sup?.role !== 'scoped' || !Array.isArray(sup.scopes)) {
    return [];
  }
  return sup.scopes.filter((s): s is SupervisorScope => ALL_SUPERVISOR_SCOPES.includes(s));
}

export function getSupervisorScopeLabel(scope: SupervisorScope): string {
  return SUPERVISOR_SCOPE_LABELS[scope] ?? scope;
}

export function getStaffRoleLabel(role?: SupervisorRole): string {
  const r = role ?? 'general';
  return STAFF_ROLE_META[r]?.labelAr ?? r;
}

export function getLeaveApproverTarget(role?: SupervisorRole): 'owner' | 'internal_hr' {
  const r = role ?? 'general';
  if (r === 'general' || r === 'internal_hr' || r === 'ceo' || r === 'cfo') {
    return 'owner';
  }
  return 'internal_hr';
}

export function getArabicWeekdayFromIsoDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  return days[dt.getDay()] ?? '';
}

export type StaffLeaveType = 'annual' | 'sick' | 'emergency' | 'unpaid';

export const STAFF_LEAVE_TYPE_LABELS: Record<StaffLeaveType, string> = {
  annual: 'إجازة اعتيادية',
  sick: 'إجازة مرضية',
  emergency: 'إجازة عارضة / طارئة',
  unpaid: 'إجازة بدون أجر',
};

export interface StaffLeaveRequest {
  id: string;
  staffDocId: string;
  staffUid: string;
  staffName: string;
  staffEmail: string;
  staffRole: SupervisorRole;
  approverTarget: 'owner' | 'internal_hr';
  leaveType: StaffLeaveType;
  startDate: string;
  dayName: string;
  durationDays: number;
  reason: string;
  attachmentUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  decisionNote?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StaffHrActionType = 'incentive' | 'evaluation' | 'promotion' | 'warning' | 'note';

export const STAFF_HR_ACTION_LABELS: Record<StaffHrActionType, string> = {
  incentive: 'حافز ومكافأة',
  evaluation: 'تقييم أداء',
  promotion: 'ترقية وظيفية',
  warning: 'إنذار / لفت نظر',
  note: 'ملاحظة إدارية',
};

export interface StaffHrAction {
  id: string;
  staffDocId: string;
  staffName: string;
  staffEmail: string;
  staffRole: SupervisorRole;
  actionType: StaffHrActionType;
  title: string;
  details: string;
  amountEgp?: number;
  ratingScore?: number;
  newTitle?: string;
  periodLabel?: string;
  createdByUid: string;
  createdByName: string;
  createdByRole: 'owner' | 'ceo' | 'internal_hr';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FinancialEntryType = 'expense' | 'revenue';

export type FinancialEntryCategory =
  | 'salaries'
  | 'rent_utilities'
  | 'marketing'
  | 'logistics'
  | 'tech_infra'
  | 'incentives'
  | 'other_expense'
  | 'commission_income'
  | 'partner_fee'
  | 'other_revenue';

export const FINANCIAL_ENTRY_CATEGORY_LABELS: Record<FinancialEntryCategory, string> = {
  salaries: 'رواتب وأجور الفريق',
  rent_utilities: 'إيجارات ومرافق وكهرباء',
  marketing: 'تسويق وإعلانات',
  logistics: 'نقل ولوجستيات وتوصيل',
  tech_infra: 'بنية تقنية وسيرفرات وتطبيق',
  incentives: 'حوافز ومكافآت موظفين',
  other_expense: 'مصروفات تشغيلية أخرى',
  commission_income: 'إيرادات عمولات إضافية',
  partner_fee: 'رسوم شراكات واشتراكات تجار',
  other_revenue: 'إيرادات أخرى للشركة',
};

export interface FinancialEntry {
  id: string;
  entryType: FinancialEntryType;
  category: FinancialEntryCategory;
  title: string;
  amountEgp: number;
  entryDate: string;
  notes: string;
  recordedByUid: string;
  recordedByName: string;
  recordedByRole: 'owner' | 'cfo';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CourierStatus = 'pending' | 'approved' | 'rejected';

export type CourierVehicleType = 'motorcycle' | 'car' | 'bicycle' | 'van' | 'other';

export const COURIER_VEHICLE_LABELS: Record<CourierVehicleType, string> = {
  motorcycle: 'موتوسيكل / سكوتر',
  car: 'سيارة ملاكي',
  bicycle: 'دراجة',
  van: 'فان / ربع نقل',
  other: 'أخرى',
};

export interface Courier {
  id: string;
  email: string;
  name: string;
  phone: string;
  zone: string;
  vehicleType?: CourierVehicleType;
  notes?: string;
  status?: CourierStatus;
  active: boolean;
  addedBy: string;
  submittedByUid?: string;
  lastLat?: number;
  lastLng?: number;
  lastLocationAt?: unknown;
  isOnline?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CourierLeaveType = 'annual' | 'sick' | 'emergency' | 'unpaid';
export type CourierLeaveStatus = 'pending' | 'approved' | 'rejected';

export const COURIER_LEAVE_TYPE_LABELS: Record<CourierLeaveType, string> = {
  annual: 'إجازة اعتيادية',
  sick: 'إجازة مرضية',
  emergency: 'إجازة عارضة / طارئة',
  unpaid: 'إجازة بدون راتب',
};

export interface CourierLeaveRequest {
  id: string;
  courierId: string;
  courierUid: string;
  courierName: string;
  courierEmail: string;
  courierPhone: string;
  leaveType: CourierLeaveType;
  startDate: string; // YYYY-MM-DD
  durationDays: number;
  reason: string;
  status: CourierLeaveStatus;
  decisionNote: string;
  reviewedByUid: string;
  reviewedByName: string;
  reviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CourierHrAdjustmentType = 'incentive' | 'deduction';
export type CourierHrAdjustmentStatus = 'pending_hr' | 'approved' | 'rejected';

export interface CourierHrAdjustment {
  id: string;
  courierId: string;
  courierName: string;
  courierEmail: string;
  courierPhone: string;
  type: CourierHrAdjustmentType;
  amountEgp: number;
  reason: string;
  periodLabel: string;
  status: CourierHrAdjustmentStatus;
  submittedByUid: string;
  submittedByName: string;
  hrDecisionNote: string;
  hrReviewedByUid: string;
  hrReviewedByName: string;
  hrReviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HrRepresentative {
  id: string;
  email: string;
  name: string;
  phone: string;
  companyName: string;
  companyId: string;
  active: boolean;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MealSizeOption {
  label: string;
  extraPrice: number;
}

export interface MealAddonOption {
  label: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: CategoryId;
  basePrice: number;
  compareAtBasePrice?: number;
  stock: number;
  unitLabel: string;
  imageUrl: string;
  isBestSeller: boolean;
  isOnOffer: boolean;
  active: boolean;
  soldCount: number;
  merchantId?: string;
  merchantShopName?: string;
  menuCategory?: string;
  /** Optional product-level override for weight-based pricing (e.g. fixed-pack items in fruits_veg) */
  isWeightBased?: boolean;
  offerEndsAt?: string;
  mealSizes?: MealSizeOption[];
  mealAddons?: MealAddonOption[];
  /** Original price entered by the merchant before the hidden 5% app profit markup */
  merchantOriginalPrice?: number;
  /** Hidden application profit percentage (5%) applied once supervisor confirms the merchant price list */
  appProfitPercent?: number;
  /** Hidden per-unit app profit in EGP (5% of merchantOriginalPrice) — never shown on public storefront */
  appProfitAmount?: number;
  /** Whether a supervisor has confirmed this merchant product's price list */
  supervisorPriceConfirmed?: boolean;
  supervisorConfirmedBy?: string;
  supervisorConfirmedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MerchantStatus = 'pending' | 'approved' | 'rejected';

export type MerchantType = 'shop' | 'restaurant' | 'cafe';

export const DEFAULT_RESTAURANT_MENU_CATEGORIES: string[] = [
  'وجبات رئيسية',
  'مقبلات',
  'ساندوتشات',
  'مشروبات',
  'حلويات',
];

export const DEFAULT_CAFE_MENU_CATEGORIES: string[] = [
  'مشروبات ساخنة',
  'مشروبات باردة',
  'عصائر فريش',
  'حلويات ومخبوزات',
];

export function getDefaultMenuCategories(type?: MerchantType): string[] {
  if (type === 'cafe') return [...DEFAULT_CAFE_MENU_CATEGORIES];
  if (type === 'restaurant') return [...DEFAULT_RESTAURANT_MENU_CATEGORIES];
  return [];
}

export function sanitizeMenuCategories(categories?: string[]): string[] {
  if (!Array.isArray(categories)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of categories) {
    if (typeof raw !== 'string') continue;
    const clean = raw.trim().slice(0, 40);
    if (clean.length < 2) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 15) break;
  }
  return result;
}

export function sanitizeMealSizes(sizes?: MealSizeOption[]): MealSizeOption[] {
  if (!Array.isArray(sizes)) return [];
  const seen = new Set<string>();
  const result: MealSizeOption[] = [];
  for (const s of sizes) {
    if (!s || typeof s.label !== 'string') continue;
    const label = s.label.trim().slice(0, 40);
    if (label.length < 1) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const rawPrice = Number(s.extraPrice);
    const extraPrice =
      Number.isFinite(rawPrice) && rawPrice >= 0 && rawPrice <= 50000
        ? Math.round(rawPrice * 100) / 100
        : 0;
    result.push({ label, extraPrice });
    if (result.length >= 6) break;
  }
  return result;
}

export function sanitizeMealAddons(addons?: MealAddonOption[]): MealAddonOption[] {
  if (!Array.isArray(addons)) return [];
  const seen = new Set<string>();
  const result: MealAddonOption[] = [];
  for (const a of addons) {
    if (!a || typeof a.label !== 'string') continue;
    const label = a.label.trim().slice(0, 40);
    if (label.length < 1) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const rawPrice = Number(a.price);
    const price =
      Number.isFinite(rawPrice) && rawPrice >= 0 && rawPrice <= 50000
        ? Math.round(rawPrice * 100) / 100
        : 0;
    result.push({ label, price });
    if (result.length >= 15) break;
  }
  return result;
}

export interface Merchant {
  id: string;
  email: string;
  shopName: string;
  phone: string;
  ownerName: string;
  notes: string;
  merchantType?: MerchantType;
  shopImageUrl?: string;
  shopAddress?: string;
  menuCategories?: string[];
  openingTime?: string;
  closingTime?: string;
  isTemporarilyClosed?: boolean;
  deliveryTimeText?: string;
  prepTimeMinutes?: number;
  busyMode?: boolean;
  busyExtraMinutes?: number;
  minOrderAmount?: number;
  status: MerchantStatus;
  catalogSubmitted: boolean;
  submittedByUid: string;
  approvedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RestaurantProfile {
  id: string;
  merchantId: string;
  name: string;
  businessType: 'restaurant' | 'cafe';
  directorySection?: 'restaurants_cafes' | 'oriental_sweets';
  imageUrl: string;
  logoUrl?: string;
  cuisineTag?: string;
  initialRating?: number;
  description: string;
  address: string;
  menuCategories?: string[];
  openingTime?: string;
  closingTime?: string;
  isTemporarilyClosed?: boolean;
  deliveryTimeText?: string;
  prepTimeMinutes?: number;
  busyMode?: boolean;
  busyExtraMinutes?: number;
  minOrderAmount?: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicPartner {
  id: string;
  merchantId: string;
  name: string;
  businessType: MerchantType;
  imageUrl: string;
  address: string;
  prepTimeMinutes?: number;
  busyMode?: boolean;
  busyExtraMinutes?: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductCost {
  productId: string;
  costPrice: number;
  updatedAt?: unknown;
}

export interface CartItem {
  cartKey: string;
  product: Product;
  quantity: number;
  weightKg?: number;
  selectedUnitLabel?: string;
  selectedSize?: MealSizeOption;
  selectedAddons?: MealAddonOption[];
}

export interface WeightOption {
  kg: number;
  label: string;
  shortLabel: string;
  fullLabel: string;
}

export const WEIGHT_OPTIONS: WeightOption[] = [
  { kg: 0.25, label: 'ربع كيلو', shortLabel: '¼ كجم', fullLabel: 'ربع كيلو (250 جم)' },
  { kg: 0.5, label: 'نص كيلو', shortLabel: '½ كجم', fullLabel: 'نصف كيلو (500 جم)' },
  { kg: 1, label: 'كيلو', shortLabel: '1 كجم', fullLabel: '1 كيلو' },
  { kg: 2, label: '2 كيلو', shortLabel: '2 كجم', fullLabel: '2 كيلو' },
];

export const WEIGHT_BASED_CATEGORIES: CategoryId[] = ['fruits_veg', 'meat_frozen', 'spices'];

let dynamicCategoriesRegistry: StoreCategory[] = [];

export function syncDynamicCategories(categories: StoreCategory[]): void {
  dynamicCategoriesRegistry = categories;
}

export function getSyncedCategories(): StoreCategory[] {
  return dynamicCategoriesRegistry.length > 0 ? dynamicCategoriesRegistry : STORE_CATEGORIES;
}

export function isWeightBasedProduct(product: Pick<Product, 'category' | 'isWeightBased'>): boolean {
  if (typeof product.isWeightBased === 'boolean') {
    return product.isWeightBased;
  }
  const dynamicMatch = dynamicCategoriesRegistry.find((c) => c.id === product.category);
  if (dynamicMatch && typeof dynamicMatch.isWeightBased === 'boolean') {
    return dynamicMatch.isWeightBased;
  }
  return WEIGHT_BASED_CATEGORIES.includes(product.category);
}

export function formatWeightLabel(kg: number): string {
  const normalized = Math.round(kg * 100) / 100;
  const isEn = typeof window !== 'undefined' && window.__sanadLang === 'en';
  if (isEn) {
    if (normalized === 0.25) return '250g (¼ kg)';
    if (normalized === 0.5) return '500g (½ kg)';
    if (normalized === 0.75) return '750g (¾ kg)';
    if (normalized === 1) return '1 kg';
    if (normalized === 1.5) return '1.5 kg';
    if (normalized === 2) return '2 kg';
    return `${normalized} kg`;
  }
  if (normalized === 0.25) return 'ربع كيلو (250 جم)';
  if (normalized === 0.5) return 'نصف كيلو (500 جم)';
  if (normalized === 0.75) return 'كيلو إلا ربع (750 جم)';
  if (normalized === 1) return '1 كيلو';
  if (normalized === 1.5) return 'كيلو ونصف';
  if (normalized === 2) return '2 كيلو';
  return `${normalized} كيلو`;
}

export interface OrderItem {
  productId: string;
  name: string;
  category: CategoryId;
  quantity: number;
  basePrice: number;
  unitFinalPrice: number;
  lineFinalTotal: number;
  unitLabel: string;
  merchantId?: string;
  merchantShopName?: string;
  selectedSizeLabel?: string;
  selectedAddons?: string[];
  extrasBasePrice?: number;
  /** Internal only — never shown to customers on storefront or invoice */
  merchantOriginalPrice?: number;
  appProfitPercent?: number;
  appProfitUnitAmount?: number;
  appProfitLineTotal?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  companyName: string;
  detailedAddress: string;
  phone: string;
  email: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  items: OrderItem[];
  totalUnits: number;
  baseTotal: number;
  shippingTotal: number;
  /** Visible delivery shipping fee (default 30 EGP, editable by store supervisor) added on all store orders */
  codShippingFee?: number;
  /** Optional supervisor note explaining a custom shipping fee adjustment on this order */
  shippingFeeNote?: string;
  /** Supervisor name/email who adjusted the shipping fee on this order */
  shippingFeeAdjustedBy?: string;
  /** Hidden total 5% application profit earned from confirmed merchant products in this order */
  merchantAppProfitTotal?: number;
  finalTotal: number;
  monthlyInstallment: number;
  notes: string;
  promoCode?: string;
  promoDiscount?: number;
  /** Sanad loyalty points redeemed on this order (10 pts = 1 EGP) */
  loyaltyPointsUsed?: number;
  /** Instant EGP discount applied from redeemed Sanad loyalty points */
  loyaltyDiscount?: number;
  assignedCourierId?: string;
  assignedCourierName?: string;
  assignedCourierPhone?: string;
  deliveredAt?: unknown;
  codCollected?: boolean;
  courierNotifiedAt?: unknown;
  courierSeen?: boolean;
  pickupMerchants?: string[];
  courierRating?: number;
  courierRatingComment?: string;
  courierRatedAt?: unknown;
  /** Paid installment numbers ([1] for salary, subset of [1,2,3] for installment3) — each paid installment automatically restores credit limit */
  paidInstallments?: number[];
  lastPaymentRecordedAt?: unknown;
  lastPaymentRecordedBy?: string;
  /** Online card payment status via Paymob Egypt (Visa / Mastercard / Meeza) */
  onlinePaymentStatus?: OnlinePaymentStatus;
  paymobIntentionId?: string;
  paymobTransactionId?: string;
  cardBrand?: string;
  cardLast4?: string;
  paidAt?: unknown;
  /** Manual InstaPay / E-Wallet transfer proof verified by Store Supervisors */
  transferChannel?: TransferChannel;
  transferReference?: string;
  transferSenderInfo?: string;
  transferReceiptDataUrl?: string;
  transferVerificationStatus?: TransferVerificationStatus;
  transferReviewedBy?: string;
  transferReviewedAt?: unknown;
  transferReviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralCodeDoc {
  code: string;
  ownerUid: string;
  ownerName: string;
  companyName?: string;
  createdAt?: unknown;
}

export interface ReferralClaimDoc {
  id: string;
  claimantUid: string;
  claimantName: string;
  referrerUid: string;
  referralCode: string;
  referrerBonusPoints: number;
  claimantBonusPoints: number;
  createdAt?: unknown;
}

export type MerchantPayoutStatus = 'unpaid' | 'paid';

export interface MerchantOrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitLabel: string;
  basePrice: number;
  lineCostTotal: number;
  selectedSizeLabel?: string;
  selectedAddons?: string[];
  extrasBasePrice?: number;
}

export interface MerchantOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  merchantId: string;
  merchantShopName: string;
  monthKey: string;
  items: MerchantOrderItem[];
  totalUnits: number;
  merchantCostTotal: number;
  orderStatus: OrderStatus;
  payoutStatus: MerchantPayoutStatus;
  merchantSeen: boolean;
  paidAt?: unknown;
  paidBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function buildMerchantOrderId(orderId: string, merchantId: string): string {
  const safeOrder = orderId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 56);
  const safeMerchant = merchantId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 68);
  return `${safeOrder}__${safeMerchant}`.slice(0, 128);
}

export function getMonthKeyFromDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export interface SupportThread {
  id: string;
  customerId: string;
  customerName: string;
  companyName: string;
  email: string;
  phone: string;
  channel: 'chat' | 'email';
  status: 'open' | 'replied' | 'closed';
  lastMessage: string;
  unreadBySupervisor: boolean;
  escalatedToScope?: SupervisorScope | '';
  escalationStatus?: 'none' | 'escalated' | 'resolved';
  escalationNote?: string;
  escalatedByUid?: string;
  escalatedByName?: string;
  escalatedAt?: unknown;
  escalationResolutionNote?: string;
  escalationResolvedByName?: string;
  escalationResolvedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'supervisor' | 'owner' | 'customer_service';
  text: string;
  createdAt?: unknown;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantReview {
  id: string;
  merchantId: string;
  merchantName: string;
  merchantType: MerchantType;
  authorId: string;
  authorName: string;
  rating: number;
  serviceRating: number;
  packagingRating: number;
  speedRating: number;
  comment: string;
  tags: string[];
  verifiedOrder: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MerchantRatingSummary {
  average: number;
  count: number;
  serviceAvg: number;
  packagingAvg: number;
  speedAvg: number;
}

export interface PromotionNotification {
  id: string;
  title: string;
  message: string;
  discountLabel: string;
  category: CategoryId | 'all';
  productId: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt?: unknown;
}

export interface RecurringShoppingListItem {
  productId: string;
  name: string;
  quantity: number;
  weightKg?: number;
  unitLabel: string;
}

export interface RecurringShoppingList {
  id: string;
  userId: string;
  name: string;
  items: RecurringShoppingListItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RestockReminder {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  category: CategoryId;
  intervalDays: number;
  nextRemindAtMs: number;
  lastNotifiedAtMs: number;
  enabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PromoCode {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  companyRestriction: string;
  minOrderAmount: number;
  expiresAt: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanyLimit {
  id: string;
  companyName: string;
  monthlyLimitEgp: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ProductRatingSummary {
  average: number;
  count: number;
}

export type GameyaStatus = 'pending' | 'approved' | 'paid_out' | 'cancelled';

export interface GameyaSubscription {
  id: string;
  subscriptionNumber: string;
  userId: string;
  fullName: string;
  companyName: string;
  detailedAddress: string;
  phone: string;
  email: string;
  vodafoneCashNumber: string;
  vodafoneCashConfirmed: boolean;
  shareAmount: 1000 | 2000;
  durationMonths: 10;
  totalPayout: number;
  adminFeePercent?: number;
  adminFeeAmount?: number;
  netPayoutAmount?: number;
  termsAccepted?: boolean;
  payoutMonthNumber: number;
  payoutMonthLabel: string;
  preferredPayoutDay: number;
  notes: string;
  gameyaGroupName?: string;
  linkedBySupervisor?: string;
  status: GameyaStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const GAMEYA_STATUS_META: Record<
  GameyaStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد المراجعة والتأكيد',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    label: 'معتمد ومفعّل',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  paid_out: {
    label: 'تم تحويل مبلغ الجمعية',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================
// SANAD CAR (سند كار — طلب سيارة وتوصيل مشاوير داخل محافظة مطروح)
// ============================================================

export type CarDriverStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface CarDriver {
  id: string;
  ownerUid: string;
  email: string;
  driverName: string;
  driverPhone: string;
  carBrandModel: string;
  carYear: string;
  carColor: string;
  plateNumber: string;
  licenseNumber: string;
  areaLabel: string;
  notes: string;
  status: CarDriverStatus;
  active: boolean;
  isOnline: boolean;
  lat: number;
  lng: number;
  rejectionReason: string;
  approvedByUid: string;
  approvedByName: string;
  ratingSum: number;
  ratingCount: number;
  tripsCount: number;
  lastLocationAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CarMapPin {
  id: string;
  driverUid: string;
  driverName: string;
  carBrandModel: string;
  carYear: string;
  carColor: string;
  plateNumber: string;
  areaLabel: string;
  isOnline: boolean;
  lat: number;
  lng: number;
  ratingAvg: number;
  ratingCount: number;
  tripsCount: number;
  updatedAt?: unknown;
}

export type CarRideStatus =
  | 'searching'
  | 'accepted'
  | 'driver_arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface CarRide {
  id: string;
  rideNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  pickupLat: number;
  pickupLng: number;
  pickupLabel: string;
  dropoffLat: number;
  dropoffLng: number;
  dropoffLabel: string;
  distanceKm: number;
  durationMin: number;
  baseFareEgp: number;
  extraKm: number;
  extraFareEgp: number;
  totalFareEgp: number;
  notes: string;
  preferredDriverId: string;
  status: CarRideStatus;
  driverId: string;
  driverName: string;
  driverPhone: string;
  carBrandModel: string;
  carColor: string;
  plateNumber: string;
  driverLat: number;
  driverLng: number;
  cancellationReason: string;
  cancelledByRole: '' | 'customer' | 'driver' | 'supervisor';
  customerRating: number;
  customerRatingNote: string;
  acceptedAt?: unknown;
  arrivedAt?: unknown;
  startedAt?: unknown;
  completedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CAR_DRIVER_STATUS_META: Record<
  CarDriverStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد مراجعة المشرفين',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    label: 'معتمد ومفعّل',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
  suspended: {
    label: 'موقوف مؤقتاً',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-300',
  },
};

export const CAR_RIDE_STATUS_META: Record<
  CarRideStatus,
  { label: string; stepIndex: number; textClass: string; bgClass: string }
> = {
  searching: {
    label: 'جاري البحث عن كابتن متاح',
    stepIndex: 0,
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  accepted: {
    label: 'الكابتن قبل المشوار وفي الطريق إليك',
    stepIndex: 1,
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  driver_arrived: {
    label: 'الكابتن وصل لموقع الالتقاء',
    stepIndex: 2,
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  in_progress: {
    label: 'الرحلة جارية الآن',
    stepIndex: 3,
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  completed: {
    label: 'تم الوصول وإنهاء الرحلة',
    stepIndex: 4,
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'تم إلغاء المشوار',
    stepIndex: -1,
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export type CarIntercityStatus =
  | 'pending_quote'
  | 'quoted'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export type CarIntercityTripType = 'one_way' | 'round_trip';

export type CarIntercityLiveStage =
  | 'scheduled'
  | 'on_the_way'
  | 'driver_arrived'
  | 'in_progress'
  | 'arrived';

export type CarBookingServiceKind = 'intercity' | 'beaches';

export type SanadBeachVehicleType = 'sedan' | 'suzuki' | 'microbus';

export interface SanadBeachVehicleMeta {
  id: SanadBeachVehicleType;
  labelAr: string;
  shortLabelAr: string;
  maxPassengers: number;
  subtitleAr: string;
}

export const SANAD_BEACH_VEHICLE_META: Record<SanadBeachVehicleType, SanadBeachVehicleMeta> = {
  sedan: {
    id: 'sedan',
    labelAr: 'سيارة ملاكي',
    shortLabelAr: 'ملاكي',
    maxPassengers: 4,
    subtitleAr: 'حتى 4 ركاب · مكيفة ومريحة للأفراد والعائلات الصغيرة',
  },
  suzuki: {
    id: 'suzuki',
    labelAr: 'سيارة سوزوكي',
    shortLabelAr: 'سوزوكي',
    maxPassengers: 7,
    subtitleAr: 'حتى 7 ركاب · مثالية للعائلات ومستلزمات الشاطئ',
  },
  microbus: {
    id: 'microbus',
    labelAr: 'ميكروباص',
    shortLabelAr: 'ميكروباص',
    maxPassengers: 14,
    subtitleAr: 'حتى 14 راكب · مناسب للعائلات الكبيرة والرحلات الجماعية',
  },
};

export interface MatrouhBeachDestination {
  id: string;
  nameAr: string;
  category: 'beach' | 'aqua_park';
  areaHintAr: string;
}

export const MATROUH_BEACH_DESTINATIONS: readonly MatrouhBeachDestination[] = [
  // شواطئ مرسى مطروح (15 شاطئاً)
  { id: 'beach_romela', nameAr: 'شاطئ الرميلة', category: 'beach', areaHintAr: 'شرق مرسى مطروح' },
  { id: 'beach_rommel', nameAr: 'شاطئ روميل', category: 'beach', areaHintAr: 'جزيرة روميل · مياه هادئة' },
  { id: 'beach_mina_hashish', nameAr: 'شاطئ ميناء الحشيش', category: 'beach', areaHintAr: 'شرق مطروح · مياه فيروزية' },
  { id: 'beach_bosset', nameAr: 'شاطئ البوسيت', category: 'beach', areaHintAr: 'قلب الكورنيش' },
  { id: 'beach_nakheel', nameAr: 'شاطئ النخيل', category: 'beach', areaHintAr: 'كورنيش مطروح' },
  { id: 'beach_cleopatra', nameAr: 'شاطئ كليوباترا', category: 'beach', areaHintAr: 'حمام وصخرة كليوباترا' },
  { id: 'beach_marwa', nameAr: 'شاطئ المروة', category: 'beach', areaHintAr: 'منطقة الأبيض' },
  { id: 'beach_obyed', nameAr: 'شاطئ الأبيض', category: 'beach', areaHintAr: 'رمال بيضاء ومياه صافية' },
  { id: 'beach_gharam', nameAr: 'شاطئ الغرام', category: 'beach', areaHintAr: 'صخرة ليلى مراد' },
  { id: 'beach_gouna', nameAr: 'شاطئ الجونة', category: 'beach', areaHintAr: 'شاطئ الجونة مطروح' },
  { id: 'beach_haneesh', nameAr: 'شاطئ حنيش', category: 'beach', areaHintAr: 'سيدي حنيش' },
  { id: 'beach_ageeba', nameAr: 'شاطئ عجيبة', category: 'beach', areaHintAr: 'هضبة عجيبة الخلابة' },
  { id: 'beach_zomorroda_obyed', nameAr: 'شاطئ زمردة الأبيض', category: 'beach', areaHintAr: 'الأبيض · مياه زمردية' },
  { id: 'beach_aseel', nameAr: 'شاطئ الأصيل', category: 'beach', areaHintAr: 'شاطئ الأصيل مطروح' },
  { id: 'beach_jewel', nameAr: 'شاطئ جويل', category: 'beach', areaHintAr: 'شاطئ جويل مطروح' },
  // الملاهي المائية (3 ملاهي مائية)
  { id: 'aqua_andalusia', nameAr: 'الأندلسية', category: 'aqua_park', areaHintAr: 'الملاهي المائية · ألعاب مائية للعائلات' },
  { id: 'aqua_marseilia', nameAr: 'مارسيليا', category: 'aqua_park', areaHintAr: 'الملاهي المائية · أكوا بارك مارسيليا' },
  { id: 'aqua_wawa_land', nameAr: 'واوا لاند', category: 'aqua_park', areaHintAr: 'الملاهي المائية · أكوا بارك واوا لاند' },
];

export interface CarIntercityRequest {
  id: string;
  requestNumber: string;
  /** Optional service mode inside Sanad Car: intercity (default) or beaches ('سند شواطئ') */
  serviceKind?: CarBookingServiceKind;
  /** Optional vehicle category selected by customer: sedan (ملاكي), suzuki (سوزوكي), or microbus (ميكروباص) */
  vehicleCategory?: SanadBeachVehicleType;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  pickupLocation: string;
  destinationGovernorate: string;
  destinationDetails: string;
  tripType: CarIntercityTripType;
  travelDate: string; // YYYY-MM-DD
  travelTime: string; // HH:mm
  /** Optional scheduled return time (HH:mm) for round-trip beach/aqua-park rides */
  returnTime?: string;
  travelTimestampMs: number;
  passengersCount: number; // 1..4 sedan, 1..7 suzuki, 1..14 microbus
  notes: string;
  status: CarIntercityStatus;
  /** Optional live trip execution stage updated in real time by the assigned driver */
  liveTripStage?: CarIntercityLiveStage;
  /** Net price paid 100% to the car owner (nothing deducted from the driver) */
  driverNetPriceEgp: number;
  /** Hidden 10% app service fee charged to customer, never disclosed to customer */
  appFeePercent: number;
  appFeeAmountEgp: number;
  /** Final merged price shown to customer (driverNetPriceEgp + appFeeAmountEgp) */
  customerTotalEgp: number;
  assignedDriverId: string;
  assignedDriverName: string;
  assignedDriverPhone: string;
  assignedCarInfo: string;
  quotedByUid: string;
  quotedByName: string;
  supervisorNote: string;
  supervisorSeen: boolean;
  customerNotified: boolean;
  cancellationReason: string;
  cancelledByRole: '' | 'customer' | 'supervisor';
  cancelledFreeWithin24hPolicy: boolean;
  quotedAt?: unknown;
  confirmedAt?: unknown;
  onTheWayAt?: unknown;
  arrivedPickupAt?: unknown;
  startedAt?: unknown;
  completedAt?: unknown;
  cancelledAt?: unknown;
  driverLat?: number;
  driverLng?: number;
  driverLastLocationAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const INTERCITY_APP_FEE_PERCENT = 10;
export const INTERCITY_FREE_CANCEL_WINDOW_MS = 24 * 60 * 60 * 1000;

export const EGYPT_DESTINATION_GOVERNORATES: readonly string[] = [
  'الإسكندرية',
  'القاهرة',
  'الجيزة',
  'العلمين والساحل الشمالي',
  'البحيرة (دمنهور)',
  'الغربية (طنطا)',
  'الدقهلية (المنصورة)',
  'الشرقية (الزقازيق)',
  'المنوفية (شبين الكوم)',
  'القليوبية (بنها)',
  'كفر الشيخ',
  'دمياط',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر (الغردقة)',
  'جنوب سيناء (شرم الشيخ)',
  'الوادي الجديد',
  'شمال سيناء',
];

export const CAR_INTERCITY_STATUS_META: Record<
  CarIntercityStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending_quote: {
    label: 'بانتظار التسعيرة الفورية من المشرفين',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  quoted: {
    label: 'تم إرسال التسعيرة — بانتظار تأكيدك',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  confirmed: {
    label: 'تم تأكيد الحجز',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  completed: {
    label: 'تمت الرحلة بنجاح',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  cancelled: {
    label: 'تم إلغاء الحجز',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export function calculateIntercityCarFees(driverNetPriceEgp: number): {
  driverNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  customerTotalEgp: number;
} {
  const cleanDriverPrice = Math.max(0, Math.round(Number(driverNetPriceEgp) || 0));
  const appFeeAmountEgp = Math.round((cleanDriverPrice * INTERCITY_APP_FEE_PERCENT) / 100);
  return {
    driverNetPriceEgp: cleanDriverPrice,
    appFeePercent: INTERCITY_APP_FEE_PERCENT,
    appFeeAmountEgp,
    customerTotalEgp: cleanDriverPrice + appFeeAmountEgp,
  };
}

export function canCustomerCancelIntercityFree(
  req: Pick<CarIntercityRequest, 'status' | 'travelTimestampMs'>,
  nowMs: number = Date.now()
): { allowed: boolean; hoursRemaining: number } {
  const diffMs = (req.travelTimestampMs || 0) - nowMs;
  const hoursRemaining = Math.floor(diffMs / (60 * 60 * 1000));
  if (req.status === 'pending_quote' || req.status === 'quoted') {
    return { allowed: true, hoursRemaining };
  }
  if (req.status === 'confirmed') {
    return {
      allowed: diffMs >= INTERCITY_FREE_CANCEL_WINDOW_MS,
      hoursRemaining,
    };
  }
  return { allowed: false, hoursRemaining };
}

// ============================================================
// SANAD ROADSIDE ASSISTANCE (سند إنقاذ طريق — أوناش وطوارئ طرق)
// ============================================================

export type RoadsideServiceType =
  | 'winch_tow'
  | 'tire_change'
  | 'battery_jump'
  | 'fuel_delivery'
  | 'quick_mechanic'
  | 'lockout';

export type RoadsideProviderType =
  | 'winch_truck'
  | 'tire_service'
  | 'battery_electrical'
  | 'mobile_mechanic'
  | 'all_in_one';

export type RoadsideProviderStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type RoadsideRequestStatus =
  | 'pending_dispatch'
  | 'quoted'
  | 'dispatched'
  | 'arrived'
  | 'working'
  | 'completed'
  | 'cancelled';

export const ROADSIDE_APP_FEE_PERCENT = 10;

export interface RoadsideProvider {
  id: string;
  ownerUid: string;
  email: string;
  providerName: string;
  providerPhone: string;
  unitType: RoadsideProviderType;
  vehicleModel: string;
  plateNumber: string;
  coverageArea: string;
  notes: string;
  status: RoadsideProviderStatus;
  active: boolean;
  isOnline: boolean;
  lat: number;
  lng: number;
  rejectionReason: string;
  approvedByUid: string;
  approvedByName: string;
  ratingSum: number;
  ratingCount: number;
  rescuesCount: number;
  lastLocationAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoadsideMapPin {
  id: string;
  providerUid: string;
  providerName: string;
  unitType: RoadsideProviderType;
  vehicleModel: string;
  plateNumber: string;
  coverageArea: string;
  isOnline: boolean;
  lat: number;
  lng: number;
  ratingAvg: number;
  ratingCount: number;
  rescuesCount: number;
  updatedAt?: unknown;
}

export interface RoadsideRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  serviceType: RoadsideServiceType;
  corridorLabel: string;
  locationLat: number;
  locationLng: number;
  locationLabel: string;
  towDestination: string;
  vehicleInfo: string;
  problemNotes: string;
  /** Up to 2 compressed breakdown photo data URLs attached by customer for faster quoting */
  issuePhotoUrls?: string[];
  status: RoadsideRequestStatus;
  /** Net payout paid 100% to the winch/technician provider (zero deduction from provider) */
  providerNetPriceEgp: number;
  /** Hidden 10% app service fee charged to customer, never disclosed to customer */
  appFeePercent: number;
  appFeeAmountEgp: number;
  /** Final merged price shown to customer (providerNetPriceEgp + appFeeAmountEgp) */
  customerTotalEgp: number;
  assignedProviderId: string;
  assignedProviderName: string;
  assignedProviderPhone: string;
  assignedUnitInfo: string;
  providerLat: number;
  providerLng: number;
  dispatchedByUid: string;
  dispatchedByName: string;
  supervisorNote: string;
  supervisorSeen: boolean;
  providerSeen: boolean;
  customerNotified: boolean;
  cancellationReason: string;
  cancelledByRole: '' | 'customer' | 'provider' | 'supervisor';
  customerRating: number;
  customerRatingNote: string;
  quotedAt?: unknown;
  dispatchedAt?: unknown;
  arrivedAt?: unknown;
  workingAt?: unknown;
  completedAt?: unknown;
  cancelledAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ROADSIDE_CORRIDORS: readonly string[] = [
  'داخل مدينة مرسى مطروح',
  'طريق إسكندرية - مطروح الدولي',
  'طريق الساحل الشمالي / العلمين / سيدي عبدالرحمن',
  'طريق الضبعة / روض الفرج',
  'طريق سيوة - مطروح',
  'طريق السلوم / سيدي براني / النجيلة',
  'الأبيض / عجيبة / علم الروم / الكورنيش',
  'موقع آخر (محدد على الخريطة)',
];

export const ROADSIDE_SERVICE_META: Record<
  RoadsideServiceType,
  { label: string; shortLabel: string; description: string }
> = {
  winch_tow: {
    label: 'ونش إنقاذ وسحب سيارات',
    shortLabel: 'ونش إنقاذ',
    description: 'ونش هيدروليك أو سطحة لسحب السيارة لأقرب مركز صيانة أو محافظة',
  },
  tire_change: {
    label: 'تغيير وإصلاح كاوتش',
    shortLabel: 'كاوتش',
    description: 'تركيب الاستبن، لحام سريع، أو تزويد هواء على الطريق',
  },
  battery_jump: {
    label: 'شحن / وصلة بطارية',
    shortLabel: 'بطارية',
    description: 'وصلة شحن فورية أو توفير بطارية بديلة في موقعك',
  },
  fuel_delivery: {
    label: 'توصيل بنزين / سولار طوارئ',
    shortLabel: 'بنزين طوارئ',
    description: 'توصيل جركن بنزين (80 / 92 / 95) أو سولار لأقرب محطة لك',
  },
  quick_mechanic: {
    label: 'فني ميكانيكا وكهرباء سيارات',
    shortLabel: 'ميكانيكا / كهرباء',
    description: 'فحص سريع لأعطال السير، الحرارة، الفيوزات، أو التشغيل على الطريق',
  },
  lockout: {
    label: 'فتح سيارة مغلقة',
    shortLabel: 'فتح أبواب',
    description: 'فتح السيارة بأمان بدون كسر عند نسيان المفتاح بالداخل',
  },
};

export const ROADSIDE_PROVIDER_TYPE_META: Record<
  RoadsideProviderType,
  { label: string }
> = {
  winch_truck: { label: 'ونش إنقاذ سيارات' },
  tire_service: { label: 'فني كاوتش متنقل' },
  battery_electrical: { label: 'فني بطاريات وكهرباء سيارات' },
  mobile_mechanic: { label: 'فني ميكانيكا طوارئ' },
  all_in_one: { label: 'وحدة إنقاذ طريق متكاملة' },
};

export const ROADSIDE_STATUS_META: Record<
  RoadsideRequestStatus,
  { label: string; labelEn: string; stepIndex: number; textClass: string; bgClass: string }
> = {
  pending_dispatch: {
    label: 'بانتظار التسعير وتوجيه أقرب وحدة إنقاذ',
    labelEn: 'Dispatching',
    stepIndex: 0,
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  quoted: {
    label: 'وصلت التسعيرة — بانتظار تأكيدك للانطلاق',
    labelEn: 'Quote Ready',
    stepIndex: 1,
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  dispatched: {
    label: 'وحدة الإنقاذ في الطريق إليك الآن',
    labelEn: 'On the way',
    stepIndex: 2,
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50 border-orange-200',
  },
  arrived: {
    label: 'وصل الونش / الفني إلى موقع سيارتك',
    labelEn: 'Arrived',
    stepIndex: 3,
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  working: {
    label: 'جاري تنفيذ الإنقاذ / السحب الآن',
    labelEn: 'In Progress',
    stepIndex: 4,
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  completed: {
    label: 'تم الإنقاذ وإنهاء الطلب بنجاح',
    labelEn: 'Completed',
    stepIndex: 5,
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'تم إلغاء طلب الإنقاذ',
    labelEn: 'Cancelled',
    stepIndex: -1,
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export function calculateRoadsideFees(providerNetPriceEgp: number): {
  providerNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  customerTotalEgp: number;
} {
  const cleanProviderPrice = Math.max(0, Math.round(Number(providerNetPriceEgp) || 0));
  const appFeeAmountEgp = Math.round((cleanProviderPrice * ROADSIDE_APP_FEE_PERCENT) / 100);
  return {
    providerNetPriceEgp: cleanProviderPrice,
    appFeePercent: ROADSIDE_APP_FEE_PERCENT,
    appFeeAmountEgp,
    customerTotalEgp: cleanProviderPrice + appFeeAmountEgp,
  };
}

// ============================================================
// SANAD CRAFTSMAN (سند صنايعي — فنيين وصنايعية صيانة منزلية ومكتبية)
// ============================================================

export type CraftsmanTrade =
  | 'plumbing'
  | 'electrical'
  | 'ac_refrigeration'
  | 'appliances'
  | 'carpentry'
  | 'painting_gypsum'
  | 'alumetal_glass'
  | 'ceramic_tiling'
  | 'satellite_cctv'
  | 'general_handyman';

export type CraftsmanProviderStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type CraftsmanRequestUrgency = 'urgent' | 'scheduled';

export type CraftsmanRequestStatus =
  | 'pending_review'
  | 'quoted'
  | 'assigned'
  | 'on_the_way'
  | 'working'
  | 'completed'
  | 'cancelled';

export const CRAFTSMAN_APP_FEE_PERCENT = 10;

export interface CraftsmanProvider {
  id: string;
  ownerUid: string;
  email: string;
  craftsmanName: string;
  craftsmanPhone: string;
  primaryTrade: CraftsmanTrade;
  skillsSummary: string;
  coverageArea: string;
  yearsExperience: number;
  notes: string;
  status: CraftsmanProviderStatus;
  active: boolean;
  isAvailable: boolean;
  rejectionReason: string;
  approvedByUid: string;
  approvedByName: string;
  ratingSum: number;
  ratingCount: number;
  jobsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CraftsmanDirectoryCard {
  id: string;
  craftsmanUid: string;
  craftsmanName: string;
  primaryTrade: CraftsmanTrade;
  skillsSummary: string;
  coverageArea: string;
  yearsExperience: number;
  isAvailable: boolean;
  active: boolean;
  ratingAvg: number;
  ratingCount: number;
  jobsCount: number;
  updatedAt?: unknown;
}

export interface CraftsmanRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  trade: CraftsmanTrade;
  areaLabel: string;
  detailedAddress: string;
  urgency: CraftsmanRequestUrgency;
  preferredDate: string; // YYYY-MM-DD
  preferredTimeSlot: string;
  problemDescription: string;
  /** Up to 2 compressed issue photo data URLs attached by customer for accurate quoting */
  issuePhotoUrls?: string[];
  preferredCraftsmanId: string;
  preferredCraftsmanName: string;
  status: CraftsmanRequestStatus;
  /** Net payout paid 100% to the craftsman (zero deduction from craftsman) */
  craftsmanNetPriceEgp: number;
  /** Hidden 10% app commission charged to customer, NEVER shown or mentioned to customer */
  appFeePercent: number;
  appFeeAmountEgp: number;
  /** Final merged price shown to customer (craftsmanNetPriceEgp + appFeeAmountEgp) */
  customerTotalEgp: number;
  assignedCraftsmanId: string;
  assignedCraftsmanName: string;
  assignedCraftsmanPhone: string;
  assignedCraftsmanTradeLabel: string;
  handledByUid: string;
  handledByName: string;
  supervisorNote: string;
  supervisorSeen: boolean;
  craftsmanSeen: boolean;
  customerNotified: boolean;
  cancellationReason: string;
  cancelledByRole: '' | 'customer' | 'craftsman' | 'supervisor';
  customerRating: number;
  customerRatingNote: string;
  quotedAt?: unknown;
  assignedAt?: unknown;
  onTheWayAt?: unknown;
  workingAt?: unknown;
  completedAt?: unknown;
  cancelledAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CRAFTSMAN_AREAS: readonly string[] = [
  'مرسى مطروح — وسط البلد وشارع إسكندرية',
  'علم الروم',
  'الكورنيش / الليدو / العوام',
  'الكيلو 4 / الكيلو 7 / الكيلو 10',
  'الزهور / الريفية / حي الشروق',
  'القصر / الأبيض / عجيبة',
  'الساحل الشمالي / العلمين / سيدي عبدالرحمن',
  'سيوة / السلوم / النجيلة',
  'منطقة أخرى (موضّحة في العنوان)',
];

export const CRAFTSMAN_TIME_SLOTS: readonly string[] = [
  'أقرب وقت ممكن (طوارئ اليوم)',
  'الفترة الصباحية (9 ص - 12 ظ)',
  'فترة الظهيرة (12 ظ - 4 م)',
  'الفترة المسائية (4 م - 9 م)',
];

export const CRAFTSMAN_TRADE_META: Record<
  CraftsmanTrade,
  { label: string; shortLabel: string; description: string }
> = {
  plumbing: {
    label: 'سباكة وأعمال صحية',
    shortLabel: 'سباك',
    description: 'إصلاح تسريبات، تركيب خلاطات، تسليك صرف، سخانات ومواتير مياه',
  },
  electrical: {
    label: 'كهرباء منازل وإنارة',
    shortLabel: 'كهربائي',
    description: 'تأسيس، صيانة لوحات ومفاتيح، أعطال وقواطع، تركيب نجف ولمبات',
  },
  ac_refrigeration: {
    label: 'تكييف وتبريد',
    shortLabel: 'فني تكييف',
    description: 'غسيل وصيانة تكييفات، شحن فريون، فك وتركيب، ثلاجات وديب فريزر',
  },
  appliances: {
    label: 'صيانة أجهزة منزلية',
    shortLabel: 'أجهزة منزلية',
    description: 'غسالات أوتوماتيك، بوتاجازات، سخانات غاز وكهرباء، ميكروويف',
  },
  carpentry: {
    label: 'نجارة وموبيليا',
    shortLabel: 'نجار',
    description: 'إصلاح أبواب وكوالين، فك وتركيب غرف نوم ومطابخ وأخشاب',
  },
  painting_gypsum: {
    label: 'نقاشة وديكور وجبسن بورد',
    shortLabel: 'نقاش / ديكور',
    description: 'دهانات، معجون، معالجة رطوبة، جبسن بورد وترميمات',
  },
  alumetal_glass: {
    label: 'ألوميتال وزجاج وشبابيك',
    shortLabel: 'ألوميتال وزجاج',
    description: 'صيانة وتركيب شبابيك وأبواب ألوميتال، سلك ناموس وزجاج',
  },
  ceramic_tiling: {
    label: 'سيراميك ومحارة وبناء',
    shortLabel: 'سيراميك / بناء',
    description: 'تركيب وترميم سيراميك وبورسلين، سقية فواصل وعزل أسطح وحمامات',
  },
  satellite_cctv: {
    label: 'دش وشاشات وكاميرات مراقبة',
    shortLabel: 'دش وكاميرات',
    description: 'ضبط أطباق الدش، تعليق شاشات، تركيب وصيانة كاميرات وإنتركم',
  },
  general_handyman: {
    label: 'فني صيانة منزلية شاملة',
    shortLabel: 'صيانة شاملة',
    description: 'تعليق ستائر ورفوف، إصلاحات منزلية سريعة وأعمال متنوعة',
  },
};

export const CRAFTSMAN_PROVIDER_STATUS_META: Record<
  CraftsmanProviderStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد مراجعة المشرفين',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    label: 'معتمد ومفعّل',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
  suspended: {
    label: 'موقوف مؤقتاً',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-300',
  },
};

export const CRAFTSMAN_STATUS_META: Record<
  CraftsmanRequestStatus,
  { label: string; labelEn: string; stepIndex: number; textClass: string; bgClass: string }
> = {
  pending_review: {
    label: 'بانتظار مراجعة الإشراف وتحديد التكلفة',
    labelEn: 'Reviewing',
    stepIndex: 0,
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  quoted: {
    label: 'تم تحديد التكلفة — بانتظار موافقتك للتأكيد',
    labelEn: 'Quote Ready',
    stepIndex: 1,
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  assigned: {
    label: 'تم تأكيد الحجز وتكليف الصنايعي',
    labelEn: 'Assigned',
    stepIndex: 2,
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  on_the_way: {
    label: 'الصنايعي في الطريق إليك الآن',
    labelEn: 'On the way',
    stepIndex: 3,
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50 border-orange-200',
  },
  working: {
    label: 'الصنايعي وصل وجارٍ تنفيذ العمل الآن',
    labelEn: 'Working',
    stepIndex: 4,
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  completed: {
    label: 'تم الانتهاء من العمل بنجاح',
    labelEn: 'Completed',
    stepIndex: 5,
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'تم إلغاء الطلب',
    labelEn: 'Cancelled',
    stepIndex: -1,
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export function calculateCraftsmanFees(craftsmanNetPriceEgp: number): {
  craftsmanNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  customerTotalEgp: number;
} {
  const cleanCraftsmanPrice = Math.max(0, Math.round(Number(craftsmanNetPriceEgp) || 0));
  const appFeeAmountEgp = Math.round((cleanCraftsmanPrice * CRAFTSMAN_APP_FEE_PERCENT) / 100);
  return {
    craftsmanNetPriceEgp: cleanCraftsmanPrice,
    appFeePercent: CRAFTSMAN_APP_FEE_PERCENT,
    appFeeAmountEgp,
    customerTotalEgp: cleanCraftsmanPrice + appFeeAmountEgp,
  };
}

export type EmployeeVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface EmployeeVerification {
  id: string;
  userId: string;
  fullName: string;
  companyName: string;
  employeeCode: string;
  nationalId: string;
  nationalIdHash: string;
  phone: string;
  phoneHash: string;
  liveSelfieImageUrl?: string;
  idCardImageUrl: string;
  idCardBackImageUrl?: string;
  idCardImageHash: string;
  companyBadgeImageUrl: string;
  employmentProofImageUrl?: string;
  status: EmployeeVerificationStatus;
  rejectionReason: string;
  reviewedBy: string;
  escalatedToOwner?: boolean;
  escalatedBy?: string;
  /** Individual revolving credit limit (EGP) assigned by Supervisor / Owner / HR */
  approvedCreditLimitEgp?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const EMPLOYEE_VERIFICATION_META: Record<
  EmployeeVerificationStatus,
  { label: string; shortLabel: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد المراجعة لنزول الرصيد',
    shortLabel: 'قيد المراجعة',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  verified: {
    label: 'موثّق — الرصيد مفعّل ✓',
    shortLabel: 'موثّق ✓',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض — يرجى إعادة التصوير',
    shortLabel: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
  suspended: {
    label: 'معلّق — مُحال لصاحب الموقع للبتّ فيه',
    shortLabel: 'معلّق للمالك',
    textClass: 'text-orange-900',
    bgClass: 'bg-orange-50 border-orange-300',
  },
};

export const DEFAULT_MONTHLY_CREDIT_LIMIT_EGP = 5000;

export function companyNameToId(companyName: string): string {
  const clean = companyName.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `comp_${(hash >>> 0).toString(36)}`;
}

export const SITE_OWNER_EMAILS: readonly string[] = [
  'hossamelkomy146@gmail.com',
  'hossamelkomy84@gmail.com',
];

/** Display-only honorary owner accounts with zero admin access or modification permissions */
export const HONORARY_OWNER_EMAILS: readonly string[] = [
  'muhammadnasreldin81@gmail.com',
];

export const SITE_OWNER_EMAIL = SITE_OWNER_EMAILS[0];

export function isSiteOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return SITE_OWNER_EMAILS.includes(email.trim().toLowerCase());
}

export function isHonoraryOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return HONORARY_OWNER_EMAILS.includes(email.trim().toLowerCase());
}

export function emailToId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { label: string; subtitle: string }> = {
  cod: {
    label: 'الدفع عند الاستلام',
    subtitle: 'سداد فوري نقداً عند استلام الطلب',
  },
  instapay_wallet: {
    label: 'إنستا باي / محفظة إلكترونية',
    subtitle: 'تحويل فوري مع إرفاق صورة إيصال التحويل للمراجعة من المشرفين',
  },
  visa: {
    label: 'فيزا / ماستركارد / ميزة (Paymob)',
    subtitle: 'دفع إلكتروني آمن وفوري بالبطاقة البنكية عبر Paymob مصر',
  },
  salary: {
    label: 'الدفع عند المرتب',
    subtitle: 'سداد ميسر عند موعد صرف الراتب الشهري',
  },
  installment3: {
    label: 'التقسيط على ثلاث شهور',
    subtitle: 'تقسيط مريح على 3 دفعات شهرية متساوية',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; stepIndex: number; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    stepIndex: 0,
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  confirmed: {
    label: 'تم الاستلام',
    stepIndex: 1,
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  preparing: {
    label: 'جاري التجهيز',
    stepIndex: 2,
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  out_for_delivery: {
    label: 'جاري التوصيل',
    stepIndex: 3,
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50 border-orange-200',
  },
  delivered: {
    label: 'تم التوصيل',
    stepIndex: 4,
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'ملغي',
    stepIndex: -1,
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export type GroupOrderStatus = 'open' | 'locked' | 'checked_out' | 'cancelled';

export interface GroupOrder {
  id: string;
  code: string;
  title: string;
  companyName: string;
  departmentName: string;
  hostUid: string;
  hostName: string;
  merchantId: string;
  merchantName: string;
  deliveryFeeEstimate: number;
  status: GroupOrderStatus;
  linkedOrderNumber: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GroupOrderItem {
  id: string;
  groupId: string;
  memberUid: string;
  memberName: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  unitLabel: string;
  imageUrl: string;
  merchantId: string;
  merchantName: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const GROUP_ORDER_STATUS_META: Record<
  GroupOrderStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  open: {
    label: 'مفتوح لإضافة طلبات الزملاء',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  locked: {
    label: 'مغلق للمراجعة قبل الإتمام',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  checked_out: {
    label: 'تم نقله لسلة الإتمام',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  cancelled: {
    label: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export type ReturnRequestType = 'return' | 'exchange';

export type ReturnRequestReason =
  | 'damaged'
  | 'wrong_item'
  | 'missing_item'
  | 'size_mismatch'
  | 'quality_issue'
  | 'other';

export type ReturnResolutionType = 'salary_adjustment' | 'cash_refund' | 'replacement';

export type ReturnRequestStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'completed'
  | 'rejected';

export interface ReturnRequest {
  id: string;
  requestNumber: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  companyName: string;
  paymentMethod: PaymentMethod;
  requestType: ReturnRequestType;
  reason: ReturnRequestReason;
  preferredResolution: ReturnResolutionType;
  itemNamesSummary: string;
  refundAmount: number;
  merchantId: string;
  merchantName: string;
  details: string;
  evidenceImageUrl: string;
  status: ReturnRequestStatus;
  supervisorNotes: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const RETURN_STATUS_META: Record<
  ReturnRequestStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد الانتظار',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  under_review: {
    label: 'قيد الفحص والمراجعة',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  approved: {
    label: 'تمت الموافقة',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  completed: {
    label: 'مكتمل وتم التسوية',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const RETURN_REASON_LABELS: Record<ReturnRequestReason, string> = {
  damaged: 'منتج تالف أو مكسور عند الاستلام',
  wrong_item: 'تم استلام منتج مختلف عن المطلوب',
  missing_item: 'نقص في الكمية أو الصنف',
  size_mismatch: 'خطأ في المقاس أو الوزن أو النوع',
  quality_issue: 'مشكلة في الجودة أو الصلاحية',
  other: 'سبب آخر',
};

export const RETURN_RESOLUTION_LABELS: Record<ReturnResolutionType, string> = {
  salary_adjustment: 'تعديل / خصم من رصيد المرتب والأقساط',
  cash_refund: 'استرداد نقدي أو محفظة إلكترونية',
  replacement: 'استبدال فوري بمنتج بديل',
};

export const GROCERY_SUBCATEGORY_IDS = [
  'dairy_eggs',
  'milk',
  'cooking',
  'water',
  'cold_drinks',
  'hot_drinks',
  'canned_fish',
  'snacks',
  'sauces',
] as const;

export type GrocerySubcategoryId = (typeof GROCERY_SUBCATEGORY_IDS)[number];

export const GROCERY_SUBCATEGORY_SET = new Set<string>(GROCERY_SUBCATEGORY_IDS);

export function isGrocerySubcategory(categoryId: string): categoryId is GrocerySubcategoryId {
  return GROCERY_SUBCATEGORY_SET.has(categoryId);
}

export function isGroceryProductCategory(categoryId: string): boolean {
  return categoryId === 'groceries' || GROCERY_SUBCATEGORY_SET.has(categoryId);
}

export const GROCERY_SUBCATEGORY_META: StoreCategory[] = [
  {
    id: 'dairy_eggs',
    nameAr: 'منتجات الألبان والبيض',
    shortDesc: 'أجبان معبأة وطازجة ومجمدة، كريمي، كريمة، زبادي وحلويات',
    imageUrl: '/assets/dairy/cs_domty_creamy_cheddar_220g.webp',
  },
  {
    id: 'milk',
    nameAr: 'الحليب',
    shortDesc: 'حليب معلب كامل ونصف وخالي الدسم وخالي اللاكتوز، حليب رايب ومشروب الزبادو',
    imageUrl: '/assets/milk/pm_juhayna_full_1000.webp',
  },
  {
    id: 'cooking',
    nameAr: 'الطهي',
    shortDesc: 'أرز مصري وبسمتي، معكرونة ونودلز، زيوت نباتية وذرة ودوار شمس، زبدة طبيعية وسمنة فاخرة',
    imageUrl: '/assets/cooking/oil_afia_corn_1_6l.webp',
  },
  {
    id: 'water',
    nameAr: 'المياه',
    shortDesc: 'مياه معدنية طبيعية زجاجات وكراتين عائلية وجالونات 18.9 لتر من نستله وحياة وايفانو واكوافينا',
    imageUrl: '/assets/water/water_hayat_1_5l.webp',
  },
  {
    id: 'cold_drinks',
    nameAr: 'مشروبات باردة',
    shortDesc: 'مشروبات غازية، شعير، طاقة ورياضة، عصائر معلبة، قهوة وشاي مثلج وعصائر بودرة',
    imageUrl: '/assets/cold_drinks/mt_fayrouz_pineapple_275.webp',
  },
  {
    id: 'hot_drinks',
    nameAr: 'مشروبات ساخنة',
    shortDesc: 'شاي أسود وأخضر، أعشاب طبيعية، قهوة سريعة التحضير، بن تركي، كاكاو وسحلب وكرك',
    imageUrl: '/assets/hot_drinks/icf_abuauf_gold_85.webp',
  },
  {
    id: 'canned_fish',
    nameAr: 'أسماك وتونة',
    shortDesc: 'تونة قطع ومفتتة وقطعة واحدة، سردين مغربي وماكريل، فيليه سالمون ورنجة مدخنة وأنشوجة',
    imageUrl: '/assets/canned_fish/category-cover.webp',
  },
  {
    id: 'snacks',
    nameAr: 'شوكولاتة وسناكس',
    shortDesc: 'شوكولاتة، شيبس وفشار، بسكويت، كيك، حلوى ولبان بنفس الأسعار الأصلية',
    imageUrl: '/assets/snacks/ch002.webp',
  },
  {
    id: 'sauces',
    nameAr: 'التوابل والصلصات',
    shortDesc: 'صلصة طماطم، هريسة شطة، طحينة، كاتشب، مايونيز، دبس رمان وصويا صوص',
    imageUrl: '/assets/sauces/hs004.webp',
  },
];

export const STORE_CATEGORIES: StoreCategory[] = [
  {
    id: 'matrouh_products',
    nameAr: 'سوق منتجات مطروح',
    shortDesc: 'فيرجينيا ومحمصة نصر: زيت زيتون بكر، لب وتسالي مطروح بالوزن، عسل، تمور، صابون وزيوت طبيعية',
    imageUrl: '/src/assets/images/cat_icon_matrouh_products_1796731952184.jpg',
  },
  {
    id: 'mobile_accessories',
    nameAr: 'إكسسوارات المحمول',
    shortDesc: 'ساعات ذكية، سماعات بلوتوث وسلك، باور بانك، صبات، شواحن وكابلات أصلية ومبردات ألعاب',
    imageUrl: '/assets/mobile_accessories/p_081.webp',
  },
  {
    id: 'fruits_veg',
    nameAr: 'الخضروات والفواكه',
    shortDesc: 'محاصيل طازجة يومياً من المزرعة',
    imageUrl: '/src/assets/images/cat_icon_fruits_veg_1796731712832.jpg',
  },
  {
    id: 'groceries',
    nameAr: 'البقالة',
    shortDesc:
      'منتجات الألبان والبيض، الحليب، الطهي، المياه، المشروبات الباردة والساخنة، الأسماك والتونة، الشوكولاتة والسناكس، التوابل والصلصات',
    imageUrl: '/src/assets/images/cat_icon_groceries_1797065513066.jpg',
  },
  {
    id: 'cleaners',
    nameAr: 'منظفات',
    shortDesc: 'منظفات ملابس، مزيلات البقع، صابون الأطباق والأقراص، العناية بالمطبخ ومبيدات حشرية',
    imageUrl: '/assets/cleaners/di_fairy_liquid_lemon_2l.webp',
  },
  {
    id: 'tissues',
    nameAr: 'المناديل الورقية والمبللة',
    shortDesc: 'مناديل مبللة، رولات مناديل الحمام، مناديل ورقية وسحب وجيب، ورولات مناديل المطبخ',
    imageUrl: '/assets/tissues/fac_fine_fluffy_3x480.webp',
  },
  {
    id: 'meat_frozen',
    nameAr: 'الدواجن واللحوم',
    shortDesc: 'لحوم طازجة بالوزن (بقري، مفروم، بفتيك، كبدة، ممبار، ضاني، موزة) ودواجن ومجمدات',
    imageUrl: '/src/assets/images/cat_icon_meat_frozen_1796731712709.jpg',
    isWeightBased: false,
  },
  {
    id: 'spices',
    nameAr: 'العطارة والتوابل',
    shortDesc: 'توابل مطحونة، أعشاب طبيعية، بهارات وحبوب بالوزن',
    imageUrl: '/src/assets/images/cat_icon_spices_1796731713881.jpg',
    isWeightBased: true,
  },
  {
    id: 'personal_care',
    nameAr: 'منتجات العناية',
    shortDesc: 'العناية بالبشرة، الشعر، الجسم، الفم والحلاقة',
    imageUrl:
      'https://assets.kenzz.com/processed/502c9c26e99485c7b7038382c824dc620fa11a3e83a881beba2acc4f74913349_400.webp',
  },
  {
    id: 'pharmacy',
    nameAr: 'الصيدلية',
    shortDesc: 'الفيتامينات والعناية الصحية اليومية',
    imageUrl: '/src/assets/images/cat_icon_pharmacy_1796731715366.jpg',
  },
  {
    id: 'cosmetics',
    nameAr: 'التجميل والعطور',
    shortDesc: 'عطور فاخرة، فواحات، مباخر ومستلزمات التجميل والهدايا العطرية',
    imageUrl:
      'https://fslbfweqydtwojccscmt.supabase.co/storage/v1/object/public/product-images/1775847034118.jpg',
  },
  {
    id: 'baby_care',
    nameAr: 'منتجات العناية بالطفل',
    shortDesc: 'ببرونات، سكاتات، عضاضات سيليكون، فرش أسنان ومستلزمات عناية آمنة لطفلك',
    imageUrl:
      'https://fslbfweqydtwojccscmt.supabase.co/storage/v1/object/public/product-images/1775861644444.jpg',
  },
  {
    id: 'kids_supplies',
    nameAr: 'البيبي كير ومستلزمات الأطفال',
    shortDesc: 'شنط البيبي من شيكو، كراسي طعام، بوتي، أطباق ومعالق سيليكون ومستلزمات الرضع',
    imageUrl:
      'https://fslbfweqydtwojccscmt.supabase.co/storage/v1/object/public/product-images/1775861595050.jpg',
  },
  {
    id: 'kids_toys',
    nameAr: 'لعب الأطفال',
    shortDesc: 'ألعاب تعليمية، كونكت فور، سلايم طبي، سكوشي، مكعبات وألعاب آمنة لجميع الأعمار',
    imageUrl:
      'https://fslbfweqydtwojccscmt.supabase.co/storage/v1/object/public/product-images/1775717957570.jpg',
  },
  {
    id: 'school_supplies',
    nameAr: 'الأدوات المدرسية',
    shortDesc: 'القرطاسية والحقائب والمستلزمات الدراسية',
    imageUrl: '/src/assets/images/cat_icon_school_supplies_1796731952872.jpg',
  },
  {
    id: 'gifts_occasions',
    nameAr: 'الهدايا والمناسبات',
    shortDesc: 'صناديق هدايا راقية لجميع المناسبات',
    imageUrl: '/src/assets/images/cat_icon_gifts_occasions_1796731954044.jpg',
  },
  {
    id: 'restaurants_cafes',
    nameAr: 'المطاعم والكافيهات',
    shortDesc: 'اطلب وجباتك ومشروباتك المفضلة من المطاعم والكافيهات المشاركة',
    imageUrl: '/src/assets/images/cat_icon_restaurants_1796731714670.jpg',
  },
  {
    id: 'bakery',
    nameAr: 'المخبوزات',
    shortDesc: 'عيش طازج، كرواسون، باتيه، فينو ومعجنات مخبوزة يومياً',
    imageUrl: '/src/assets/images/cat_icon_bakery_bread_1796731953177.jpg',
  },
  {
    id: 'oriental_sweets',
    nameAr: 'حلواني وحلويات شرقية',
    shortDesc: 'كنافة، بقلاوة، بسبوسة، جلاش، تورت وجاتوهات طازجة',
    imageUrl: '/src/assets/images/cat_icon_oriental_sweets_1796731953673.jpg',
  },
  {
    id: 'pet_supplies',
    nameAr: 'مستلزمات الحيوانات الأليفة',
    shortDesc: 'طعام جاف ورطب للقطط والكلاب، رمل، ألعاب ومستلزمات العناية',
    imageUrl: '/src/assets/images/cat_icon_pet_supplies_1796731955256.jpg',
  },
];

export const DEFAULT_CATEGORY_IDS = new Set<string>(STORE_CATEGORIES.map((c) => c.id));

const CATEGORY_EN_NAMES: Record<string, string> = {
  matrouh_products: 'Matrouh Products Market (Virginia)',
  mobile_accessories: 'Mobile Accessories',
  fruits_veg: 'Fruits & Vegetables',
  groceries: 'Groceries',
  dairy_eggs: 'Dairy, Cheese & Eggs',
  cold_drinks: 'Cold Drinks & Beverages',
  hot_drinks: 'Hot Drinks, Tea & Coffee',
  milk: 'Milk, Rayeb & Drinking Yogurt',
  canned_fish: 'Canned Fish, Tuna & Seafood',
  cooking: 'Cooking Essentials, Rice, Pasta & Oils',
  water: 'Mineral Water & Water Gallons',
  cleaners: 'Home Cleaners, Laundry & Dishwashing',
  tissues: 'Facial Tissues, Wet Wipes & Paper Rolls',
  snacks: 'Chocolate, Chips, Biscuits, Cake & Candy',
  sauces: 'Sauces, Tomato Paste, Tahini & Condiments',
  meat_frozen: 'Meat & Frozen',
  spices: 'Spices & Herbs',
  detergents: 'Detergents & Paper Goods',
  personal_care: 'Personal Care',
  pharmacy: 'Pharmacy',
  cosmetics: 'Beauty & Fragrances',
  baby_care: 'Baby Care',
  kids_supplies: 'Baby Gear & Kids Supplies',
  kids_toys: 'Kids Toys',
  school_supplies: 'School Supplies',
  gifts_occasions: 'Gifts & Occasions',
  restaurants_cafes: 'Restaurants & Cafes',
  bakery: 'Bakery & Pastries',
  oriental_sweets: 'Confectionery & Oriental Sweets',
  pet_supplies: 'Pet Supplies',
};

export function getCategoryName(categoryId: CategoryId): string {
  const isEn = typeof window !== 'undefined' && window.__sanadLang === 'en';
  if (isEn && CATEGORY_EN_NAMES[categoryId]) {
    return CATEGORY_EN_NAMES[categoryId];
  }
  const dynamicMatch = dynamicCategoriesRegistry.find((c) => c.id === categoryId);
  if (dynamicMatch) return dynamicMatch.nameAr;
  const grocerySubMatch = GROCERY_SUBCATEGORY_META.find((c) => c.id === categoryId);
  if (grocerySubMatch) return grocerySubMatch.nameAr;
  return STORE_CATEGORIES.find((c) => c.id === categoryId)?.nameAr ?? (isEn ? 'General Products' : 'منتجات عامة');
}

// ============================================================
// SANAD CLINIC (سند عيادة — خدمة مجتمعية مجانية تماماً)
// ============================================================

export type ClinicDoctorStatus = 'pending' | 'approved' | 'rejected';

export type ClinicWorkingDay = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export const CLINIC_WORKING_DAYS: Array<{ key: ClinicWorkingDay; label: string; jsDay: number }> = [
  { key: 'sat', label: 'السبت', jsDay: 6 },
  { key: 'sun', label: 'الأحد', jsDay: 0 },
  { key: 'mon', label: 'الإثنين', jsDay: 1 },
  { key: 'tue', label: 'الثلاثاء', jsDay: 2 },
  { key: 'wed', label: 'الأربعاء', jsDay: 3 },
  { key: 'thu', label: 'الخميس', jsDay: 4 },
  { key: 'fri', label: 'الجمعة', jsDay: 5 },
];

export interface ClinicDoctor {
  id: string;
  doctorName: string;
  specialty: string;
  address: string;
  clinicPhone: string;
  bookingHours: string;
  notes: string;
  status: ClinicDoctorStatus;
  active: boolean;
  submittedByUid: string;
  rejectionReason: string;
  approvedByName: string;
  checkupFeeEgp?: number;
  consultationFeeEgp?: number;
  sanadDiscountPercent?: number;
  workingDays?: ClinicWorkingDay[];
  dailyBookingLimit?: number;
  closedDates?: string[];
  vacationNote?: string;
  communityPartnerBadge?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ClinicVisitType = 'new_visit' | 'consultation';

export type ClinicBookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface ClinicBooking {
  id: string;
  bookingNumber: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  clinicAddress: string;
  clinicPhone: string;
  doctorOwnerUid: string;
  patientId: string;
  patientName: string;
  paymentMethod?: PaymentMethod;
  patientPhone: string;
  visitType: ClinicVisitType;
  preferredDate: string;
  patientNotes: string;
  status: ClinicBookingStatus;
  statusNote: string;
  confirmedVisitDate?: string;
  confirmedVisitTime?: string;
  confirmedAt?: unknown;
  doctorSeen?: boolean;
  patientConfirmationSeen?: boolean;
  queueNumber?: number;
  attendanceStatus?: 'unconfirmed' | 'confirmed_coming';
  cancellationReason?: string;
  cancelledByRole?: '' | 'patient' | 'doctor' | 'supervisor';
  postVisitSummary?: string;
  prescriptionText?: string;
  followUpDate?: string;
  voiceNoteDataUrl?: string;
  voiceNoteDurationSec?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClinicChat {
  id: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorOwnerUid: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  lastMessageText: string;
  lastMessageType: 'text' | 'voice';
  lastSenderRole: 'patient' | 'doctor';
  unreadForDoctor: number;
  unreadForPatient: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClinicChatMessage {
  id: string;
  chatId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'patient' | 'doctor';
  messageType: 'text' | 'voice';
  text: string;
  audioDataUrl: string;
  audioDurationSec: number;
  createdAt?: unknown;
}

export const CLINIC_SPECIALTIES: readonly string[] = [
  'باطنة',
  'أطفال وحديثي الولادة',
  'أسنان',
  'نساء وتوليد',
  'عظام ومفاصل',
  'جلدية وتناسلية',
  'أنف وأذن وحنجرة',
  'عيون ورمد',
  'قلب وأوعية دموية',
  'مخ وأعصاب',
  'جراحة عامة',
  'مسالك بولية',
  'صدر وجهاز تنفسي',
  'نفسية وعصبية',
  'علاج طبيعي وتأهيل',
  'تغذية علاجية',
  'مستشفيات ومراكز طبية',
  'تحاليل وأشعة',
  'تخصص آخر',
];

export const CLINIC_VISIT_TYPE_LABELS: Record<
  ClinicVisitType,
  { label: string; subtitle: string }
> = {
  new_visit: {
    label: 'كشف جديد',
    subtitle: 'حجز كشف طبي جديد لأول مرة أو لحالة جديدة',
  },
  consultation: {
    label: 'استشارة',
    subtitle: 'حجز استشارة متابعة بعد الكشف السابق',
  },
};

export const CLINIC_DOCTOR_STATUS_META: Record<
  ClinicDoctorStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد مراجعة المشرفين',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    label: 'معتمد وظاهر للحجز',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    label: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const CLINIC_BOOKING_STATUS_META: Record<
  ClinicBookingStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'قيد تأكيد الموعد',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  confirmed: {
    label: 'تم تأكيد الحجز',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  completed: {
    label: 'تم الكشف',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// External Storefront Hero Slides (Managed dynamically by Supervisors & Site Owner)
export type HeroSlideAction =
  | 'sanad_car'
  | 'sanad_beaches'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'sanad_delivery'
  | 'sanad_clinic'
  | 'sanad_occasions'
  | 'sanad_moving'
  | 'sanad_water'
  | 'sanad_car_sales'
  | 'sanad_lost_found'
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'salary_installment'
  | 'matrouh_virginia'
  | 'matrouh_nasr'
  | 'halawany_sweets'
  | 'store'
  | 'sanad_cash'
  | 'gameya'
  | 'none';

export interface HeroSlide {
  id: string;
  shortLabel: string;
  title: string;
  kicker: string;
  ctaLabel: string;
  imageUrl: string;
  serviceAction: HeroSlideAction;
  accentHex: string;
  sortOrder: number;
  active: boolean;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const HERO_SLIDE_ACTION_META: Record<
  HeroSlideAction,
  { label: string; defaultCta: string; defaultAccent: string }
> = {
  sanad_car: {
    label: 'سند كار (مشاوير وتوصيل للمحافظات)',
    defaultCta: 'احجز رحلتك الآن',
    defaultAccent: '#13202C',
  },
  sanad_beaches: {
    label: 'سند شواطئ (رحلات شواطئ مطروح والملاهي المائية ذهاب وعودة)',
    defaultCta: 'احجز سند شواطئ الآن',
    defaultAccent: '#0E7490',
  },
  sanad_roadside: {
    label: 'سند ونش وإنقاذ طريق (طوارئ 24/7)',
    defaultCta: 'اطلب إنقاذ طريق',
    defaultAccent: '#B45309',
  },
  sanad_craftsman: {
    label: 'سند صيانة وصنايعي (صيانة منزلية وأجهزة)',
    defaultCta: 'اطلب فني صيانة',
    defaultAccent: '#0F766E',
  },
  sanad_delivery: {
    label: 'سند توصيل سريع (وصّلي طلب)',
    defaultCta: 'اطلب مندوب توصيل',
    defaultAccent: '#C86D24',
  },
  sanad_clinic: {
    label: 'سند عيادة (الحجز الطبي المجاني)',
    defaultCta: 'احجز عيادتك الآن',
    defaultAccent: '#0F766E',
  },
  sanad_occasions: {
    label: 'سند مناسبات والسبوع (ورد، تورت، هدايا وسبوع)',
    defaultCta: 'جهّز مناسبتك الآن',
    defaultAccent: '#9F1239',
  },
  sanad_moving: {
    label: 'سند نقل عفش وفك وتركيب (سيارات مغلقة، ونش رفع ونجارين)',
    defaultCta: 'احجز نقل عفشك الآن',
    defaultAccent: '#C86D24',
  },
  sanad_water: {
    label: 'سند عربيات مياه (توصيل مياه للمنازل 5، 10، 20، 25 طن)',
    defaultCta: 'اطلب عربية مياه الآن',
    defaultAccent: '#0369A1',
  },
  sanad_car_sales: {
    label: 'سند بيع عربيتك (سوق السيارات المستعملة بوساطة وضمان سند)',
    defaultCta: 'تصفّح أو اعرض عربيتك',
    defaultAccent: '#13202C',
  },
  sanad_lost_found: {
    label: 'سند مفقودات ومعثورات مطروح (خدمة مجتمعية مجانية)',
    defaultCta: 'تصفّح المفقودات أو بلّغ الآن',
    defaultAccent: '#0F766E',
  },
  sanad_apartments: {
    label: 'سند شقق مصيفية وسنوية (إيجار يومي وسنوي بوساطة وضمان سند)',
    defaultCta: 'تصفّح الشقق أو اعرض شقتك',
    defaultAccent: '#0369A1',
  },
  sanad_home_care: {
    label: 'سند العلاج المنزلي (ممرض أو ممرضة للمنزل — حقن، محاليل، سكر وضغط)',
    defaultCta: 'اطلب تمريض منزلي الآن',
    defaultAccent: '#0F766E',
  },
  sanad_cleaning: {
    label: 'سند تنظيف منازل (تجهيز الشقق بين النزلاء، تنظيف بالساعة وعميق)',
    defaultCta: 'احجز فريق التنظيف الآن',
    defaultAccent: '#0369A1',
  },
  sanad_laundry: {
    label: 'سند دراي كلين وسجاد (غسيل ملابس وسجاد باستلام وإرجاع للمنزل)',
    defaultCta: 'اطلب غسيل سجاد أو ملابس',
    defaultAccent: '#4338CA',
  },
  matrouh_virginia: {
    label: 'سوق منتجات مطروح — فيرجينيا (زيت زيتون وعسل وتمور)',
    defaultCta: 'تسوّق فيرجينيا',
    defaultAccent: '#15803D',
  },
  matrouh_nasr: {
    label: 'سوق منتجات مطروح — محمصة نصر (لب وتسالي بالوزن)',
    defaultCta: 'اطلب من محمصة نصر',
    defaultAccent: '#0369A1',
  },
  halawany_sweets: {
    label: 'قسم الحلواني — بـ لبن وكنافة وبسبوسة (حلويات شرقية وتحلية)',
    defaultCta: 'اطلب الحلو الآن',
    defaultAccent: '#C86D24',
  },
  store: {
    label: 'متجر سند الإلكتروني (المنتجات والعروض)',
    defaultCta: 'تصفّح المتجر الآن',
    defaultAccent: '#047857',
  },
  salary_installment: {
    label: 'التقسيط من المرتب (شريط السداد)',
    defaultCta: 'استعرض أسعار التقسيط',
    defaultAccent: '#C86D24',
  },
  sanad_cash: {
    label: 'سند كاش (تحويل الرصيد لنقدية)',
    defaultCta: 'استكشف سند كاش',
    defaultAccent: '#047857',
  },
  gameya: {
    label: 'سند جمعية (الادخار الجماعي)',
    defaultCta: 'انضم لجمعية سند',
    defaultAccent: '#B45309',
  },
  none: {
    label: 'إعلان تعريفي فقط (بدون انتقال)',
    defaultCta: 'تصفّح المتجر',
    defaultAccent: '#13202C',
  },
};

// Restaurants & Cafes Section Animated Promotional Slides (Managed by Supervisors & Site Owner)
export type RestaurantPromoSlideAction =
  | 'offers'
  | 'restaurant'
  | 'group_order'
  | 'join_restaurant'
  | 'none';

export interface RestaurantPromoSlide {
  id: string;
  badgeLabel: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  actionType: RestaurantPromoSlideAction;
  targetRestaurantId: string;
  accentHex: string;
  sortOrder: number;
  active: boolean;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const RESTAURANT_PROMO_ACTION_META: Record<
  RestaurantPromoSlideAction,
  { label: string; defaultCta: string; defaultAccent: string }
> = {
  offers: {
    label: 'الانتقال لقائمة عروض المطاعم',
    defaultCta: 'استعرض العروض الآن',
    defaultAccent: '#C86D24',
  },
  restaurant: {
    label: 'فتح منيو مطعم محدد مباشرة',
    defaultCta: 'افتح منيو المطعم',
    defaultAccent: '#B45309',
  },
  group_order: {
    label: 'بدء طلب جماعي لموظفي القسم',
    defaultCta: 'ابدأ طلب جماعي',
    defaultAccent: '#13202C',
  },
  join_restaurant: {
    label: 'انضمام مطعم أو كافيه جديد',
    defaultCta: 'انضم كصاحب مطعم أو كافيه',
    defaultAccent: '#0F766E',
  },
  none: {
    label: 'سلايد دعائي فقط (بدون انتقال)',
    defaultCta: 'تصفّح المطاعم',
    defaultAccent: '#13202C',
  },
};

// ============================================================
// SANAD WASSALI TALAB (سند وصلي طلب — توصيل طلبات خارج خدمات سند)
// ============================================================

export const ERRAND_APP_SERVICE_FEE_PERCENT = 10;

export type ErrandDeliveryStatus =
  | 'pending_review'
  | 'assigned_to_courier'
  | 'courier_accepted'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export interface ErrandDelivery {
  id: string;
  errandNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod?: PaymentMethod;
  pickupAddress: string;
  itemNotes: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  status: ErrandDeliveryStatus;
  /** Base courier delivery price entered by Supervisor (hidden from customer) */
  deliveryFeeBase: number;
  /** Always 10% automatic invisible app service fee */
  appServiceFeePercent: number;
  /** Computed 10% app fee reported to Site Owner (invisible to customer) */
  appServiceFeeAmount: number;
  /** Total price shown to customer (deliveryFeeBase + appServiceFeeAmount) */
  finalCustomerFee: number;
  assignedCourierId: string;
  assignedCourierName: string;
  assignedCourierPhone: string;
  assignedByUid: string;
  assignedByName: string;
  supervisorNote: string;
  cancellationReason: string;
  supervisorSeen: boolean;
  courierSeen: boolean;
  customerNotified: boolean;
  assignedAt?: unknown;
  courierAcceptedAt?: unknown;
  deliveredAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function calculateErrandFeeBreakdown(baseDeliveryFee: number): {
  deliveryFeeBase: number;
  appServiceFeePercent: number;
  appServiceFeeAmount: number;
  finalCustomerFee: number;
} {
  const safeBase = Math.max(0, Math.min(50000, Math.round(baseDeliveryFee * 100) / 100));
  const appServiceFeeAmount =
    Math.round(safeBase * (ERRAND_APP_SERVICE_FEE_PERCENT / 100) * 100) / 100;
  const finalCustomerFee = Math.round((safeBase + appServiceFeeAmount) * 100) / 100;
  return {
    deliveryFeeBase: safeBase,
    appServiceFeePercent: ERRAND_APP_SERVICE_FEE_PERCENT,
    appServiceFeeAmount,
    finalCustomerFee,
  };
}

export const ERRAND_STATUS_META: Record<
  ErrandDeliveryStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    label: 'بانتظار مراجعة الإشراف',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  assigned_to_courier: {
    label: 'تم تعيين مندوب (بانتظار موافقته)',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  courier_accepted: {
    label: 'المندوب وافق وجارٍ التجهيز',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  in_transit: {
    label: 'جاري التوصيل الآن',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  delivered: {
    label: 'تم التسليم بنجاح',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================================
// Sanad Occasions, Gifts, Flowers & Sebou' (سند مناسبات والسبوع)
// ============================================================================
export type OccasionType = 'sebou' | 'flowers' | 'cakes' | 'gifts' | 'celebration';
export type OccasionDeliverySlot = 'morning' | 'afternoon' | 'evening' | 'night';
export type SebouBabyGender = '' | 'boy' | 'girl' | 'neutral';
export type OccasionStatus =
  | 'pending_review'
  | 'quoted'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface OccasionPackage {
  id: string;
  occasionType: OccasionType;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  startingPriceEgp: number;
  imageUrl: string;
  highlightsAr: string[];
  highlightsEn: string[];
  defaultSebouBoxes?: number;
  defaultSebouExtras?: string[];
  featured?: boolean;
}

export interface OccasionRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  companyName: string;
  occasionType: OccasionType;
  packageId: string;
  packageTitle: string;
  shopId?: string;
  shopName?: string;
  eventDate: string;
  deliverySlot: OccasionDeliverySlot;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  isSurprise: boolean;
  giftCardMessage: string;
  sebouBabyGender: SebouBabyGender;
  sebouBabyName: string;
  sebouBoxesCount: number;
  sebouExtras: string[];
  paymentMethod: PaymentMethod;
  notes: string;
  estimatedPriceEgp: number;
  finalPriceEgp: number;
  supervisorNote: string;
  handledByName: string;
  status: OccasionStatus;
  customerRating: number;
  customerRatingNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const OCCASION_TYPE_LABELS: Record<
  OccasionType,
  { ar: string; en: string; shortAr: string }
> = {
  sebou: { ar: 'السبوع والمواليد', en: "Sebou' & Newborn", shortAr: 'السبوع' },
  flowers: { ar: 'بوكيهات الورد والزهور', en: 'Fresh Flowers', shortAr: 'الورد' },
  cakes: { ar: 'تورت وحلويات المناسبات', en: 'Custom Cakes', shortAr: 'التورت' },
  gifts: { ar: 'بوكسات الهدايا الفورية', en: 'Gift Boxes', shortAr: 'الهدايا' },
  celebration: { ar: 'أعياد ميلاد ومناسبات عمل', en: 'Events & Birthdays', shortAr: 'الحفلات' },
};

export const OCCASION_DELIVERY_SLOT_LABELS: Record<
  OccasionDeliverySlot,
  { ar: string; en: string }
> = {
  morning: { ar: 'صباحاً (10 ص – 1 ظ)', en: 'Morning (10 AM – 1 PM)' },
  afternoon: { ar: 'ظهراً (1 ظ – 5 م)', en: 'Afternoon (1 PM – 5 PM)' },
  evening: { ar: 'مساءً (5 م – 9 م)', en: 'Evening (5 PM – 9 PM)' },
  night: { ar: 'ليلاً (9 م – 11 م)', en: 'Night (9 PM – 11 PM)' },
};

export const OCCASION_STATUS_META: Record<
  OccasionStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    labelAr: 'بانتظار مراجعة وتسعير الإشراف',
    labelEn: 'Pending Review & Quote',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  quoted: {
    labelAr: 'تم إرسال السعر النهائي — بانتظار موافقتك',
    labelEn: 'Quoted — Awaiting Your Approval',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  confirmed: {
    labelAr: 'مؤكد — جاري إدخاله للتنفيذ',
    labelEn: 'Confirmed',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  preparing: {
    labelAr: 'جاري التجهيز والتغليف الآن',
    labelEn: 'Being Prepared & Wrapped',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  out_for_delivery: {
    labelAr: 'خرج للتوصيل في الموعد المحدد',
    labelEn: 'Out for Scheduled Delivery',
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50 border-orange-200',
  },
  delivered: {
    labelAr: 'تم التسليم بنجاح',
    labelEn: 'Delivered Successfully',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    labelEn: 'Cancelled',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const SEBOU_EXTRAS_CATALOG: {
  id: string;
  labelAr: string;
  labelEn: string;
  priceEgp: number;
}[] = [
  { id: 'ghorbal_hawn', labelAr: 'غربال السبوع والهون المزخرف', labelEn: "Decorated Sebou' Ghorbal & Mortar", priceEgp: 380 },
  { id: 'candles_incense', labelAr: 'شموع السبوع المزينة + مبخرة وبخور', labelEn: 'Ribbons Candles & Incense Set', priceEgp: 190 },
  { id: 'balloons_banner', labelAr: 'ديكور بالونات + لافتة باسم المولود', labelEn: 'Balloon Arch & Baby Name Banner', priceEgp: 450 },
  { id: 'sebou_cake', labelAr: 'تورتة السبوع المخصصة باسم المولود', labelEn: "Custom Sebou' Celebration Cake", priceEgp: 650 },
  { id: 'mom_bouquet', labelAr: 'بوكيه ورد طبيعي لتهنئة الأم', labelEn: 'Fresh Rose Bouquet for Mom', priceEgp: 350 },
  { id: 'chocolate_tray', labelAr: 'صينية شوكولاتة فاخرة وملبس سبوع', labelEn: 'Gourmet Chocolate & Sugared Almonds Tray', priceEgp: 420 },
];

export type OccasionShopSpecialty =
  | 'sebou'
  | 'gifts'
  | 'flowers'
  | 'cakes'
  | 'all_occasions';

export type OccasionShopStatus = 'pending' | 'approved' | 'rejected';

export interface OccasionShop {
  id: string;
  shopName: string;
  specialty: OccasionShopSpecialty;
  ownerUid: string;
  ownerName: string;
  shopPhone: string;
  address: string;
  description: string;
  logoUrl: string;
  status: OccasionShopStatus;
  active: boolean;
  rejectionReason: string;
  approvedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OccasionProduct {
  id: string;
  shopId: string;
  shopName: string;
  ownerUid: string;
  occasionType: OccasionType;
  title: string;
  description: string;
  priceEgp: number;
  imageUrl: string;
  highlights: string[];
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const OCCASION_SHOP_SPECIALTY_LABELS: Record<
  OccasionShopSpecialty,
  { ar: string; en: string }
> = {
  sebou: { ar: 'محل مستلزمات السبوع والمواليد', en: "Sebou' & Newborn Boutique" },
  gifts: { ar: 'محل هدايا وتغليف فاخر', en: 'Gifts & Luxury Wrapping Shop' },
  flowers: { ar: 'محل ورد طبيعي وزهور', en: 'Fresh Flowers & Florist' },
  cakes: { ar: 'تورت وحلويات مناسبات', en: 'Custom Cakes & Patisserie' },
  all_occasions: { ar: 'هدايا وسبوع ومناسبات شاملة', en: 'All Occasions, Gifts & Sebou' },
};

// ============================================================================
// Sanad Furniture Moving, Disassembly & Assembly (سند نقل عفش وفك وتركيب)
// ============================================================================
export type MovingServiceType =
  | 'full_move'
  | 'disassembly_assembly'
  | 'packing_move'
  | 'single_items'
  | 'intercity_move';

export type MovingVehicleSize =
  | 'pickup_quarter'
  | 'closed_medium'
  | 'closed_large'
  | 'carpentry_only';

export type MovingRequestStatus =
  | 'pending_review'
  | 'quoted'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type MovingProviderSpecialty =
  | 'full_moving'
  | 'carpentry_assembly'
  | 'winch_lift'
  | 'packing_crew';

export type MovingProviderStatus = 'pending' | 'approved' | 'rejected';

export interface MovingProvider {
  id: string;
  companyName: string;
  specialty: MovingProviderSpecialty;
  ownerUid: string;
  ownerName: string;
  phone: string;
  coverageArea: string;
  vehicleInfo: string;
  hasWinch: boolean;
  hasCarpenters: boolean;
  priceNote: string;
  status: MovingProviderStatus;
  active: boolean;
  rejectionReason: string;
  approvedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MovingRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  companyName: string;
  serviceType: MovingServiceType;
  vehicleSize: MovingVehicleSize;
  roomsCount: number;
  needDisassembly: boolean;
  needPacking: boolean;
  needWinch: boolean;
  needAcTech: boolean;
  fromAddress: string;
  fromFloor: number;
  fromHasElevator: boolean;
  toAddress: string;
  toFloor: number;
  toHasElevator: boolean;
  preferredProviderId: string;
  preferredProviderName: string;
  moveDate: string;
  moveSlot: OccasionDeliverySlot;
  paymentMethod: PaymentMethod;
  notes: string;
  estimatedPriceEgp: number;
  finalPriceEgp: number;
  assignedTeamName: string;
  supervisorNote: string;
  handledByName: string;
  status: MovingRequestStatus;
  customerRating: number;
  customerRatingNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const MOVING_SERVICE_LABELS: Record<
  MovingServiceType,
  { ar: string; en: string; shortAr: string }
> = {
  full_move: {
    ar: 'نقل عفش شقة / فيلا كامل',
    en: 'Full Apartment / Villa Move',
    shortAr: 'نقل عفش كامل',
  },
  disassembly_assembly: {
    ar: 'فك وتركيب غرف ومطابخ فقط',
    en: 'Furniture Disassembly & Assembly Only',
    shortAr: 'فك وتركيب فقط',
  },
  packing_move: {
    ar: 'تغليف شامل + نقل + فك وتركيب',
    en: 'Full Packing + Moving + Assembly',
    shortAr: 'تغليف ونقل شامل',
  },
  single_items: {
    ar: 'نقل قطع محددة / سكن موظفين',
    en: 'Single Items / Staff Housing Move',
    shortAr: 'قطع محددة / سكن',
  },
  intercity_move: {
    ar: 'نقل عفش بين مطروح والمحافظات',
    en: 'Intercity Move (Matrouh ↔ Governorates)',
    shortAr: 'نقل للمحافظات',
  },
};

export const MOVING_VEHICLE_LABELS: Record<
  MovingVehicleSize,
  { ar: string; en: string; descAr: string }
> = {
  pickup_quarter: {
    ar: 'ربع نقل / دبابة مجهزة',
    en: 'Quarter Pickup Truck',
    descAr: 'مناسبة لسكن الموظفين أو نقل أجهزة وقطع محددة',
  },
  closed_medium: {
    ar: 'سيارة عفش مغلقة متوسطة',
    en: 'Medium Closed Box Truck',
    descAr: 'مناسبة لشقة غرفتين إلى 3 غرف مع الحماية من الأتربة',
  },
  closed_large: {
    ar: 'سيارة جامبو مغلقة كبيرة',
    en: 'Large Closed Jumbo Truck',
    descAr: 'مناسبة للشقق الواسعة والفيلات ونقل المحافظات',
  },
  carpentry_only: {
    ar: 'طاقم نجارين وفنيين فقط (بدون سيارة)',
    en: 'Assembly Carpenters Only (No Truck)',
    descAr: 'لفك وتركيب غرف النوم والدواليب والمطابخ داخل نفس المكان',
  },
};

export const MOVING_PROVIDER_SPECIALTY_LABELS: Record<
  MovingProviderSpecialty,
  { ar: string; en: string }
> = {
  full_moving: { ar: 'شركة نقل عفش متكاملة (سيارات + عمالة + نجارين)', en: 'Full-Service Moving Company' },
  carpentry_assembly: { ar: 'طاقم نجارين فك وتركيب أثاث ومطابخ', en: 'Furniture & Kitchen Assembly Crew' },
  winch_lift: { ar: 'ونش رفع أثاث هيدروليك للأدوار العليا', en: 'Hydraulic Furniture Hoist Winch' },
  packing_crew: { ar: 'فريق تغليف احترافي وكراتين وحماية عفش', en: 'Professional Packing Crew' },
};

export const MOVING_STATUS_META: Record<
  MovingRequestStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    labelAr: 'بانتظار المعاينة وتحديد السعر النهائي',
    labelEn: 'Pending Review & Final Quote',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  quoted: {
    labelAr: 'تم تسعير النقلة — بانتظار موافقتك',
    labelEn: 'Quoted — Awaiting Your Approval',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  confirmed: {
    labelAr: 'تم تأكيد الحجز وتخصيص الفريق والسيارة',
    labelEn: 'Confirmed & Crew Assigned',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  in_progress: {
    labelAr: 'جاري الفك والتغليف ونقل العفش الآن',
    labelEn: 'Moving & Assembly In Progress',
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50 border-orange-200',
  },
  completed: {
    labelAr: 'تم النقل والتركيب والتسليم بنجاح',
    labelEn: 'Completed & Reassembled',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    labelEn: 'Cancelled',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================
// Sanad Water Tankers (سند عربيات مياه — 5 / 10 / 20 / 25 طن)
// ============================================================
export type WaterTankerCapacity = 5 | 10 | 20 | 25;

export const WATER_TANKER_CAPACITIES: readonly WaterTankerCapacity[] = [5, 10, 20, 25] as const;

export const WATER_TANKER_APP_COMMISSION_PERCENT = 8;

export type WaterTankerWaterType = 'sweet_drinking' | 'utility_tank';

export type WaterTankerSourceType = 'desalination' | 'sweet_well' | 'municipality_approved';

export type WaterTankerUrgency = 'asap' | 'scheduled';

export type WaterTankerDriverStatus = 'pending' | 'approved' | 'rejected';

export type WaterTankerRequestStatus =
  | 'pending_supervisor'
  | 'dispatched_to_drivers'
  | 'driver_accepted'
  | 'on_the_way'
  | 'completed'
  | 'cancelled';

export interface WaterTankerPricingConfig {
  price5TonEgp: number;
  price10TonEgp: number;
  price20TonEgp: number;
  price25TonEgp: number;
  appCommissionPercent: number;
  priceNote: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface WaterTankerDriver {
  id: string;
  ownerUid: string;
  driverName: string;
  phone: string;
  truckPlate: string;
  capacities: WaterTankerCapacity[];
  waterSource: WaterTankerSourceType;
  coverageArea: string;
  hoseLengthMeters: number;
  hasPump: boolean;
  available: boolean;
  status: WaterTankerDriverStatus;
  active: boolean;
  rejectionReason: string;
  approvedByName: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const WATER_TANKER_PROXIMITY_OPTIONS = [250, 500, 1000, 2000] as const;
export const DEFAULT_WATER_TANKER_PROXIMITY_METERS = 500;

export function formatProximityDistanceAr(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return 'قريب جداً';
  if (meters < 1000) return `${Math.round(meters)} متر`;
  const km = Math.round((meters / 1000) * 10) / 10;
  return `${km % 1 === 0 ? km.toFixed(0) : km.toFixed(1)} كم`;
}

export interface WaterTankerRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  companyName: string;
  capacityTons: WaterTankerCapacity;
  waterType: WaterTankerWaterType;
  deliveryUrgency: WaterTankerUrgency;
  preferredDate: string;
  preferredSlot: OccasionDeliverySlot | '';
  areaName: string;
  address: string;
  locationLat: number;
  locationLng: number;
  locationLink: string;
  tankNotes: string;
  paymentMethod: PaymentMethod;
  quotedBasePriceEgp: number;
  finalPriceEgp: number;
  appCommissionPercent: number;
  appFeeEgp: number;
  driverNetEgp: number;
  targetDriverUid: string;
  assignedDriverUid: string;
  assignedDriverName: string;
  assignedDriverPhone: string;
  assignedTruckPlate: string;
  supervisorNote: string;
  handledByName: string;
  status: WaterTankerRequestStatus;
  customerRating: number;
  customerRatingNote: string;
  driverLat?: number;
  driverLng?: number;
  driverLastLocationAt?: unknown;
  proximityAlertMeters?: number;
  proximityAlertTriggeredAt?: unknown;
  proximityAlertDistanceMeters?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const WATER_TANKER_CAPACITY_META: Record<
  WaterTankerCapacity,
  { ar: string; en: string; descAr: string; litersLabel: string }
> = {
  5: {
    ar: 'عربية مياه 5 طن',
    en: '5-Ton Water Tanker',
    descAr: 'مثالية لملء خزانات الشقق والبيوت الصغيرة أو العاجلة',
    litersLabel: '5,000 لتر',
  },
  10: {
    ar: 'عربية مياه 10 طن',
    en: '10-Ton Water Tanker',
    descAr: 'الأكثر طلباً لملء خزانات العمارات المتوسطة والفيلات',
    litersLabel: '10,000 لتر',
  },
  20: {
    ar: 'عربية مياه 20 طن',
    en: '20-Ton Water Tanker',
    descAr: 'مناسبة للعمارات السكنية الكبيرة والخزانات الأرضية الواسعة',
    litersLabel: '20,000 لتر',
  },
  25: {
    ar: 'عربية مياه 25 طن',
    en: '25-Ton Water Tanker',
    descAr: 'تريلا / فنطاس كبير للكمباوندات، الفيلات، والمواقع والمشروعات',
    litersLabel: '25,000 لتر',
  },
};

export const WATER_TANKER_TYPE_LABELS: Record<
  WaterTankerWaterType,
  { ar: string; en: string }
> = {
  sweet_drinking: {
    ar: 'مياه حلوة نقية (تحلية / صالحة للاستخدام المنزلي)',
    en: 'Sweet Potable Water (Desalinated / Household)',
  },
  utility_tank: {
    ar: 'مياه خزانات / استخدام عام وحدائق وبناء',
    en: 'General Utility / Tank & Site Water',
  },
};

export const WATER_TANKER_SOURCE_LABELS: Record<
  WaterTankerSourceType,
  { ar: string; en: string }
> = {
  desalination: { ar: 'محطة تحلية معتمدة (مياه حلوة)', en: 'Certified Desalination Plant' },
  municipality_approved: { ar: 'خطوط ومأخذ مياه حكومي معتمد', en: 'Approved Municipal Station' },
  sweet_well: { ar: 'آبار مياه حلوة مفحوصة', en: 'Tested Fresh Well Water' },
};

export const WATER_TANKER_STATUS_META: Record<
  WaterTankerRequestStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending_supervisor: {
    labelAr: 'تم إرسال طلبك للمشرف — جاري مراجعة السعر والعربيات المتاحة',
    labelEn: 'Sent to Supervisor — Checking Available Tankers & Price',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  dispatched_to_drivers: {
    labelAr: 'تم تسعير الطلب وتعميمه على أصحاب عربيات المياه للقبول',
    labelEn: 'Priced & Dispatched to Available Water Tankers',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  driver_accepted: {
    labelAr: 'تم قبول الطلب — العربية جاهزة للتحرك إليك',
    labelEn: 'Accepted — Water Tanker Ready for Dispatch',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  on_the_way: {
    labelAr: 'عربية المياه في الطريق إلى موقعك الآن',
    labelEn: 'Water Tanker Is On The Way To You',
    textClass: 'text-cyan-800',
    bgClass: 'bg-cyan-50 border-cyan-200',
  },
  completed: {
    labelAr: 'تم تفريغ المياه وإتمام التوصيل بنجاح',
    labelEn: 'Water Delivered Successfully',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    labelEn: 'Cancelled',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================================
// Sanad Sell Your Car (سند بيع عربيتك — سوق السيارات المستعملة بوساطة سند)
// ============================================================================
export const CAR_SALE_PRICE_THRESHOLD_EGP = 1000000;
export const CAR_SALE_COMMISSION_UNDER_1M_EGP = 3000;
export const CAR_SALE_COMMISSION_1M_PLUS_EGP = 5000;

export type CarSaleTransmission = 'automatic' | 'manual';
export type CarSaleFuelType = 'petrol' | 'hybrid' | 'electric' | 'gas';
export type CarSaleBodyType = 'sedan' | 'suv' | 'hatchback' | 'coupe' | 'pickup' | 'van';
export type CarSalePaintCondition =
  | 'factory_full'
  | 'factory_inside'
  | 'clean_repaint'
  | 'partial_repaint';

export type CarSaleListingStatus =
  | 'pending_review'
  | 'approved'
  | 'reserved'
  | 'sold'
  | 'rejected'
  | 'withdrawn';

export type CarSaleInquiryStatus =
  | 'pending_supervisor'
  | 'supervisor_contacting'
  | 'inspection_scheduled'
  | 'deal_closed'
  | 'cancelled';

export interface CarSaleListing {
  id: string;
  listingNumber: string;
  sellerId: string;
  /** First-name / anonymized label only — NEVER contains phone or contact details */
  sellerDisplayLabel: string;
  brand: string;
  model: string;
  year: number;
  priceEgp: number;
  /** 3,000 EGP if priceEgp < 1,000,000; 5,000 EGP if priceEgp >= 1,000,000 */
  commissionEgp: number;
  mileageKm: number;
  transmission: CarSaleTransmission;
  fuelType: CarSaleFuelType;
  bodyType: CarSaleBodyType;
  engineCc: number;
  color: string;
  paintCondition: CarSalePaintCondition;
  licenseCity: string;
  licenseValidUntil: string;
  cityArea: string;
  title: string;
  description: string;
  /** 1 to 4 compressed vehicle photos */
  photoUrls: string[];
  acceptedTerms: boolean;
  acceptedCommissionProtection: boolean;
  status: CarSaleListingStatus;
  supervisorNote: string;
  rejectionReason: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CarSaleInquiry {
  id: string;
  inquiryNumber: string;
  listingId: string;
  listingNumber: string;
  carSummary: string;
  carPriceEgp: number;
  commissionEgp: number;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  offeredPriceEgp: number;
  preferredInspectionArea: string;
  buyerNotes: string;
  acceptedTerms: boolean;
  status: CarSaleInquiryStatus;
  supervisorNote: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CAR_SALE_TRANSMISSION_LABELS: Record<CarSaleTransmission, { ar: string; en: string }> =
  {
    automatic: { ar: 'أوتوماتيك', en: 'Automatic' },
    manual: { ar: 'مانيوال', en: 'Manual' },
  };

export const CAR_SALE_FUEL_LABELS: Record<CarSaleFuelType, { ar: string; en: string }> = {
  petrol: { ar: 'بنزين', en: 'Petrol' },
  hybrid: { ar: 'هايبرد', en: 'Hybrid' },
  electric: { ar: 'كهرباء', en: 'Electric' },
  gas: { ar: 'بنزين + غاز طبيعي', en: 'Petrol + Natural Gas' },
};

export const CAR_SALE_BODY_LABELS: Record<CarSaleBodyType, { ar: string; en: string }> = {
  sedan: { ar: 'سيدان', en: 'Sedan' },
  suv: { ar: 'SUV / دفع رباعي', en: 'SUV / Crossover' },
  hatchback: { ar: 'هاتشباك', en: 'Hatchback' },
  coupe: { ar: 'كوبيه / سبورت', en: 'Coupe / Sport' },
  pickup: { ar: 'بيك أب / دبل كابينة', en: 'Pickup' },
  van: { ar: 'عائلية / ميني فان', en: 'Family / Minivan' },
};

export const CAR_SALE_PAINT_LABELS: Record<CarSalePaintCondition, { ar: string; en: string }> = {
  factory_full: { ar: 'فابريكا بالكامل (داخلي وخارجي)', en: 'Full Factory Paint' },
  factory_inside: { ar: 'فابريكا دواخل — رشة خارجي نظافة', en: 'Factory Interior · Exterior Respray' },
  partial_repaint: { ar: 'فابريكا دواخل — رشة أجزاء خارجية', en: 'Factory Interior · Partial Touch-ups' },
  clean_repaint: { ar: 'مرشوشة بالكامل / مجددة', en: 'Full Repaint / Refurbished' },
};

export const CAR_SALE_LISTING_STATUS_META: Record<
  CarSaleListingStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    labelAr: 'قيد مراجعة الإشراف (للتأكد من البيانات وخلوها من أرقام اتصال)',
    labelEn: 'Pending Supervisor Moderation',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    labelAr: 'معروضة للبيع الآن عبر وساطة سند',
    labelEn: 'Live on Sanad Marketplace',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  reserved: {
    labelAr: 'محجوزة للمعاينة والفحص عبر سند',
    labelEn: 'Reserved for Inspection',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  sold: {
    labelAr: 'تم البيع بنجاح بوساطة سند',
    labelEn: 'Sold via Sanad Mediation',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-300',
  },
  rejected: {
    labelAr: 'مرفوضة — يرجى مراجعة ملاحظة المشرف',
    labelEn: 'Rejected — See Supervisor Note',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
  withdrawn: {
    labelAr: 'تم سحب الإعلان بواسطة المالك',
    labelEn: 'Withdrawn by Seller',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-50 border-slate-200',
  },
};

export const CAR_SALE_INQUIRY_STATUS_META: Record<
  CarSaleInquiryStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending_supervisor: {
    labelAr: 'وصل طلبك لإدارة الوساطة — جاري التواصل مع البائع',
    labelEn: 'Received by Mediation Team',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  supervisor_contacting: {
    labelAr: 'المشرف يتواصل مع الطرفين لتأكيد التفاوض',
    labelEn: 'Supervisor Coordinating Both Parties',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  inspection_scheduled: {
    labelAr: 'تم تحديد موعد المعاينة والفحص الفني',
    labelEn: 'Inspection Appointment Scheduled',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  deal_closed: {
    labelAr: 'تم إتمام الصفقة بنجاح بضمان سند',
    labelEn: 'Deal Closed Successfully',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    labelEn: 'Cancelled',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================================
// Sanad Lost & Found Matrouh (سند مفقودات ومعثورات مطروح — خدمة مجتمعية مجانية)
// ============================================================================
export type LostFoundReportType = 'lost' | 'found';

export type LostFoundCategory =
  | 'id_cards'
  | 'wallet'
  | 'keys'
  | 'phone'
  | 'bag'
  | 'jewelry'
  | 'other';

export type LostFoundReportStatus = 'active' | 'returned' | 'archived';

export type LostFoundClaimStatus = 'pending' | 'contacted' | 'handed_over' | 'declined';

export interface LostFoundReport {
  id: string;
  reportNumber: string;
  type: LostFoundReportType;
  category: LostFoundCategory;
  title: string;
  areaName: string;
  exactLandmark: string;
  incidentDate: string;
  description: string;
  verificationQuestion: string;
  photoUrl: string;
  preferSanadHandover: boolean;
  authorId: string;
  authorDisplayName: string;
  status: LostFoundReportStatus;
  returnedNote: string;
  supervisorNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LostFoundClaim {
  id: string;
  claimNumber: string;
  reportId: string;
  reportNumber: string;
  reportTitle: string;
  reportType: LostFoundReportType;
  reportAuthorId: string;
  claimantId: string;
  claimantName: string;
  claimantPhone: string;
  verificationAnswer: string;
  preferredHandoverNote: string;
  viaSanadSupervisor: boolean;
  status: LostFoundClaimStatus;
  authorResponseNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LOST_FOUND_CATEGORY_META: Record<
  LostFoundCategory,
  { ar: string; en: string; hintAr: string }
> = {
  id_cards: {
    ar: 'بطاقات وأوراق رسمية',
    en: 'IDs & Official Cards',
    hintAr: 'بطاقة رقم قومي، رخصة قيادة، كارنيه، جواز سفر',
  },
  wallet: {
    ar: 'محافظ وكروت بنكية',
    en: 'Wallets & Bank Cards',
    hintAr: 'محفظة جلد، فيزا، ميزة، شنطة كروت صغيرة',
  },
  keys: {
    ar: 'مفاتيح',
    en: 'Keys',
    hintAr: 'مفتاح سيارة، ريموت، ميدالية مفاتيح شقة أو محل',
  },
  phone: {
    ar: 'موبايلات وإلكترونيات',
    en: 'Phones & Electronics',
    hintAr: 'هاتف محمول، سماعات، تابلت، باور بانك',
  },
  bag: {
    ar: 'شنط وحقائب',
    en: 'Bags & Luggage',
    hintAr: 'حقيبة يد، شنطة ظهر، شنطة سفر أو مدرسة',
  },
  jewelry: {
    ar: 'نظارات وساعات ومتعلقات',
    en: 'Glasses, Watches & Personal',
    hintAr: 'نظارة طبية أو شمسية، ساعة يد، مشغولات شخصية',
  },
  other: {
    ar: 'مفقودات أخرى',
    en: 'Other Items',
    hintAr: 'أي متعلقات شخصية أخرى داخل محافظة مطروح',
  },
};

export const LOST_FOUND_REPORT_STATUS_META: Record<
  LostFoundReportStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  active: {
    labelAr: 'بلاغ نشط — جاري البحث / بانتظار صاحبه',
    labelEn: 'Active Notice',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  returned: {
    labelAr: 'تم التسليم بحمد الله',
    labelEn: 'Reunited with Owner',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  archived: {
    labelAr: 'مؤرشف / مغلق',
    labelEn: 'Archived',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100 border-slate-200',
  },
};

export const LOST_FOUND_CLAIM_STATUS_META: Record<
  LostFoundClaimStatus,
  { labelAr: string; labelEn: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'بانتظار مراجعة صاحب البلاغ',
    labelEn: 'Awaiting Author Review',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  contacted: {
    labelAr: 'تم التواصل وجاري ترتيب التسليم',
    labelEn: 'Contacted · Coordinating Handover',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  handed_over: {
    labelAr: 'تم التسليم بنجاح بحمد الله',
    labelEn: 'Handed Over Successfully',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  declined: {
    labelAr: 'غير مطابق / مغلق',
    labelEn: 'Not a Match / Closed',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================
// ACCOUNT SECURITY: LINKED DEVICES & ACTIVITY LOG
// ============================================================

export type UserDeviceType = 'mobile' | 'tablet' | 'desktop';

export type UserLoginMethod = 'google' | 'password' | 'phone' | 'biometric' | 'session';

export interface UserLinkedDevice {
  id: string;
  deviceId: string;
  userId: string;
  deviceName: string;
  deviceType: UserDeviceType;
  osName: string;
  browserName: string;
  locationLabel: string;
  timezone: string;
  loginMethod: UserLoginMethod;
  trusted: boolean;
  revoked: boolean;
  revokedAt?: unknown;
  revokedByDeviceId?: string;
  lastActiveAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserActivityCategory = 'login' | 'payment' | 'permission' | 'security';

export type UserActivityActionType =
  | 'login_success'
  | 'new_device_login'
  | 'new_location_login'
  | 'payment_success'
  | 'payment_failed'
  | 'payment_blocked'
  | 'profile_updated'
  | 'company_changed'
  | 'biometric_enabled'
  | 'biometric_disabled'
  | 'autologin_changed'
  | 'password_reset_requested'
  | 'device_revoked'
  | 'all_other_devices_revoked'
  | 'role_permissions_changed'
  | 'verification_status_changed';

export type UserActivityStatus = 'success' | 'warning' | 'failed';

export type SecurityEmailAlertStatus = 'none' | 'prepared' | 'sent';

export interface UserActivityLog {
  id: string;
  userId: string;
  category: UserActivityCategory;
  actionType: UserActivityActionType;
  title: string;
  details: string;
  status: UserActivityStatus;
  deviceId: string;
  deviceName: string;
  locationLabel: string;
  amountEgp?: number;
  paymentMethod?: PaymentMethod | '';
  orderNumber?: string;
  isUnrecognizedAlert: boolean;
  alertAcknowledged: boolean;
  emailAlertStatus?: SecurityEmailAlertStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const USER_ACTIVITY_CATEGORY_META: Record<
  UserActivityCategory,
  { labelAr: string; labelEn: string }
> = {
  login: { labelAr: 'تسجيلات الدخول', labelEn: 'Sign-ins' },
  payment: { labelAr: 'محاولات الدفع', labelEn: 'Payments' },
  permission: { labelAr: 'الصلاحيات والملف', labelEn: 'Permissions' },
  security: { labelAr: 'الأمان والأجهزة', labelEn: 'Security & Devices' },
};

export const USER_LOGIN_METHOD_LABELS: Record<UserLoginMethod, string> = {
  google: 'حساب جوجل',
  password: 'البريد الإلكتروني وكلمة المرور',
  phone: 'رقم الهاتف (SMS)',
  biometric: 'البصمة / قفل الجهاز',
  session: 'جلسة مسجّلة',
};

// ============================================================
// SANAD VACATION & ANNUAL APARTMENTS (سند شقق مصيفية وسنوية)
// ============================================================

export type ApartmentBookingPeriod = 'daily' | 'monthly' | 'annual';

export type ApartmentRentalType = 'daily' | 'monthly' | 'annual' | 'both' | 'flexible';

export type ApartmentFurnishing = 'fully_furnished' | 'semi_furnished' | 'unfurnished';

export type ApartmentListingStatus = 'pending' | 'approved' | 'rejected' | 'rented';

export type ApartmentBookingStatus =
  | 'pending'
  | 'contacting_owner'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

export type ApartmentWantedStatus =
  | 'pending'
  | 'approved'
  | 'matched'
  | 'fulfilled'
  | 'rejected';

export type ApartmentWantedOfferStatus =
  | 'pending_supervisor'
  | 'contacting_parties'
  | 'agreed'
  | 'declined';

/**
 * Public PII-free apartment listing document stored in `apartmentListings/{listingId}`.
 * Owner phone number is NEVER stored here — it is strictly isolated in `apartmentContacts/{listingId}`.
 */
export interface ApartmentListing {
  id: string;
  listingNumber: string;
  ownerId: string;
  ownerDisplayLabel: string;
  title: string;
  rentalType: ApartmentRentalType;
  dailyPriceEgp: number;
  monthlyPriceEgp?: number;
  annualPriceEgp: number;
  cityArea: string;
  distanceToSea: string;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  floorNumber: string;
  furnishing: ApartmentFurnishing;
  amenities: string[];
  description: string;
  photoUrls: string[];
  acceptedTerms?: boolean;
  status: ApartmentListingStatus;
  supervisorNote: string;
  rejectionReason: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Strictly isolated owner contact record stored in `apartmentContacts/{listingId}`.
 * Readable ONLY by the listing owner and authorized `sanad_apartments` supervisors.
 */
export interface ApartmentOwnerContact {
  id: string;
  listingId: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Mediated rental booking request stored in `apartmentBookings/{bookingId}`.
 * Readable ONLY by the renter and authorized `sanad_apartments` supervisors (never exposed directly to owners).
 */
export interface ApartmentBooking {
  id: string;
  bookingNumber: string;
  listingId: string;
  listingNumber: string;
  apartmentTitle: string;
  cityArea: string;
  ownerId: string;
  renterId: string;
  renterName: string;
  renterPhone: string;
  paymentMethod?: PaymentMethod;
  bookingType: ApartmentBookingPeriod;
  unitPriceEgp: number;
  checkInDate: string;
  checkOutDate?: string;
  durationCount: number;
  guestsCount: number;
  /** Base rental price before hidden 5% renter share (unitPriceEgp * durationCount) */
  baseRentEgp?: number;
  /** Hidden 5% renter fee included automatically inside estimatedTotalEgp */
  renterFeeEgp?: number;
  /** 5% owner fee settled upon booking confirmation */
  ownerFeeEgp?: number;
  /** Total 10% platform commission (5% owner + 5% renter) */
  totalAppFeeEgp?: number;
  /** Net payout to apartment owner after 5% owner share */
  ownerNetPayoutEgp?: number;
  /** Automatic total displayed to renter (baseRentEgp + 5% hidden renter share) */
  estimatedTotalEgp: number;
  acceptedTerms?: boolean;
  renterNotes: string;
  status: ApartmentBookingStatus;
  supervisorNote: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Public PII-free "Wanted for Rent" (مطلوب للإيجار) request stored in `apartmentWantedRequests/{requestId}`.
 * Requester phone number is NEVER stored here — it is isolated in `apartmentContacts/{requestId}`.
 */
export interface ApartmentWantedRequest {
  id: string;
  requestNumber: string;
  requesterId: string;
  requesterDisplayLabel: string;
  title: string;
  rentalPeriod: ApartmentBookingPeriod;
  budgetEgp: number;
  fromDate: string;
  toDate: string;
  durationCount: number;
  cityArea: string;
  bedrooms: number;
  furnishing: ApartmentFurnishing;
  guestsCount: number;
  specifications: string;
  acceptedTerms: boolean;
  status: ApartmentWantedStatus;
  supervisorNote: string;
  rejectionReason: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Isolated owner availability/approval offer on a "Wanted for Rent" request,
 * stored in `apartmentWantedOffers/{offerId}` and visible ONLY to the offering owner and Supervisors.
 */
export interface ApartmentWantedOffer {
  id: string;
  offerNumber: string;
  wantedRequestId: string;
  wantedRequestNumber: string;
  wantedTitle: string;
  requesterId: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  linkedListingId: string;
  apartmentSummary: string;
  offeredPriceEgp: number;
  ownerNotes: string;
  acceptedTerms: boolean;
  status: ApartmentWantedOfferStatus;
  supervisorNote: string;
  handledByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const APARTMENT_BOOKING_PERIOD_LABELS: Record<ApartmentBookingPeriod, string> = {
  daily: 'يومي (مصيفي)',
  monthly: 'شهري (بالشهر)',
  annual: 'سنوي (بالسنة)',
};

export const APARTMENT_RENTAL_TYPE_LABELS: Record<ApartmentRentalType, string> = {
  daily: 'مصيفي (باليوم)',
  monthly: 'شهري (بالشهر)',
  annual: 'سنوي (بالسنة)',
  both: 'مصيفي وسنوي',
  flexible: 'يومي / شهري / سنوي',
};

export const APARTMENT_WANTED_STATUS_META: Record<
  ApartmentWantedStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'قيد مراجعة المشرف',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    labelAr: 'منشور في مطلوب للإيجار',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  matched: {
    labelAr: 'يوجد مالك موافق — جاري التنسيق',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  fulfilled: {
    labelAr: 'تم توفير الشقة والاتفاق',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  rejected: {
    labelAr: 'مرفوض من المشرف',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const APARTMENT_WANTED_OFFER_STATUS_META: Record<
  ApartmentWantedOfferStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending_supervisor: {
    labelAr: 'بانتظار تواصل المشرف مع الطرفين',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  contacting_parties: {
    labelAr: 'المشرف ينسّق الاتفاق بين الطرفين',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  agreed: {
    labelAr: 'تم التوصل لاتفاق وتأكيد الحجز',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  declined: {
    labelAr: 'تم الإلغاء / عدم الاتفاق',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const APARTMENT_FURNISHING_LABELS: Record<ApartmentFurnishing, string> = {
  fully_furnished: 'مفروشة بالكامل',
  semi_furnished: 'نصف فرش',
  unfurnished: 'على الطوب / بدون فرش',
};

export const APARTMENT_LISTING_STATUS_META: Record<
  ApartmentListingStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'قيد مراجعة المشرف',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    labelAr: 'معتمدة ومنشورة',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rented: {
    labelAr: 'تم التأجير / محجوزة',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  rejected: {
    labelAr: 'مرفوضة من المشرف',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const APARTMENT_BOOKING_STATUS_META: Record<
  ApartmentBookingStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'بانتظار مراجعة المشرف',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  contacting_owner: {
    labelAr: 'المشرف يتواصل مع المالك',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  confirmed: {
    labelAr: 'تم تأكيد الحجز بنجاح',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  completed: {
    labelAr: 'تم التسليم والاستلام',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const APARTMENT_AREAS_LIST: readonly string[] = [
  'شاطئ روميل',
  'شاطئ البوسيت والليدو',
  'شاطئ عجيبة',
  'شاطئ الأبيض',
  'شاطئ كليوباترا والغرام',
  'علم الروم ومينا حشيش',
  'باب البحر والكورنيش',
  'وسط البلد وشارع الإسكندرية',
  'الليدو والفيروز',
  'الساحل الشمالي / العلمين',
  'منطقة أخرى بمطروح',
] as const;

export const APARTMENT_FLOOR_OPTIONS: readonly string[] = [
  'الدور الأرضي',
  'الدور الأول',
  'الدور الثاني',
  'الدور الثالث',
  'الدور الرابع',
  'الدور الخامس',
  'الدور السادس فأعلى',
  'رووف / بنتهاوس',
] as const;

export const APARTMENT_AMENITIES_META: readonly { id: string; labelAr: string }[] = [
  { id: 'sea_view', labelAr: 'إطلالة على البحر' },
  { id: 'ac', labelAr: 'تكييف' },
  { id: 'wifi', labelAr: 'واي فاي' },
  { id: 'elevator', labelAr: 'أسانسير' },
  { id: 'balcony', labelAr: 'تراس / بلكونة' },
  { id: 'kitchen', labelAr: 'مطبخ مجهز' },
  { id: 'washer', labelAr: 'غسالة أوتوماتيك' },
  { id: 'tv', labelAr: 'شاشة سمارت' },
  { id: 'parking', labelAr: 'جراج / ركنة' },
  { id: 'security', labelAr: 'أمن وحراسة' },
] as const;

// ============================================================
// Sanad Home Nursing & Medical Care (سند العلاج المنزلي)
// ============================================================
export type HomeCareServiceType =
  | 'injection'
  | 'iv_drip'
  | 'vitals_check'
  | 'wound_dressing'
  | 'catheter_elderly'
  | 'custom_nursing';

export type HomeCareNurseGender = 'any' | 'male' | 'female';
export type HomeCareUrgency = 'asap' | 'scheduled';
export type HomeCareStatus =
  | 'pending_review'
  | 'assigned'
  | 'on_the_way'
  | 'arrived'
  | 'completed'
  | 'cancelled';

export interface HomeCareRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  patientName: string;
  patientAge: number;
  preferredGender: HomeCareNurseGender;
  serviceTypes: HomeCareServiceType[];
  urgency: HomeCareUrgency;
  scheduledDate: string;
  scheduledTime: string;
  cityArea: string;
  addressDetails: string;
  medicalNotes: string;
  paymentMethod: PaymentMethod;
  companyName: string;
  /** Internal nurse net fee; hidden 5% commission is added automatically to customerTotalEgp */
  nurseNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  /** Final total shown automatically to customer (includes hidden 5% commission) */
  customerTotalEgp: number;
  assignedNurseUid?: string;
  assignedNurseName: string;
  assignedNursePhone: string;
  supervisorNote: string;
  handledByName: string;
  status: HomeCareStatus;
  customerRating: number;
  customerRatingNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const HOME_CARE_SERVICES_META: readonly {
  id: HomeCareServiceType;
  labelAr: string;
  descAr: string;
  baseNetEgp: number;
}[] = [
  {
    id: 'injection',
    labelAr: 'إعطاء حقن (عضل / وريد / تحت الجلد)',
    descAr: 'حقن آمن ومعقم بالمنزل وفق الروشتة الطبية',
    baseNetEgp: 100,
  },
  {
    id: 'iv_drip',
    labelAr: 'تركيب كانيولا ووضع محاليل وريدية',
    descAr: 'تركيب ومتابعة المحاليل الطبية بالمنزل',
    baseNetEgp: 220,
  },
  {
    id: 'vitals_check',
    labelAr: 'قياس السكر والضغط والعلامات الحيوية',
    descAr: 'قياس ضغط الدم، السكر، النبض والأكسجين',
    baseNetEgp: 120,
  },
  {
    id: 'wound_dressing',
    labelAr: 'غيار على الجروح والعمليات الجراحية',
    descAr: 'تطهير وغيار معقم للجروح والغرز بعد العمليات',
    baseNetEgp: 200,
  },
  {
    id: 'catheter_elderly',
    labelAr: 'رعاية مسنين / تركيب قسطرة أو جلسة تمريض',
    descAr: 'متابعة تمريضية متخصصة لكبار السن والحالات الخاصة',
    baseNetEgp: 350,
  },
  {
    id: 'custom_nursing',
    labelAr: 'خدمة تمريضية منزلية أخرى',
    descAr: 'جلسة بخار، متابعة دوائية أو رعاية حسب الوصف الطبي',
    baseNetEgp: 160,
  },
] as const;

export const HOME_CARE_GENDER_LABELS: Record<HomeCareNurseGender, string> = {
  any: 'أي متاح (ممرض أو ممرضة)',
  female: 'ممرضة (سيدة)',
  male: 'ممرض (رجل)',
};

export const HOME_CARE_STATUS_META: Record<
  HomeCareStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    labelAr: 'قيد المراجعة وتعيين ممرض',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  assigned: {
    labelAr: 'تم تعيين الممرض وتأكيد الموعد',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  on_the_way: {
    labelAr: 'الممرض في الطريق إليك',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  arrived: {
    labelAr: 'وصل الممرض للمنزل الآن',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  completed: {
    labelAr: 'تم تقديم الخدمة بنجاح',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================
// Sanad Home & Vacation Apartment Cleaning (سند تنظيف منازل)
// ============================================================
export type CleaningPackageType = 'checkout' | 'hourly' | 'deep' | 'post_finishing';

export type CleaningStatus =
  | 'pending_review'
  | 'confirmed'
  | 'on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type CleaningSettlementStatus = 'unsettled' | 'settled';

export interface CleaningRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  packageType: CleaningPackageType;
  roomsCount: number;
  areaSqm: number;
  hoursCount: number;
  includeSupplies: boolean;
  scheduledDate: string;
  scheduledTime: string;
  cityArea: string;
  addressDetails: string;
  mapLat?: number;
  mapLng?: number;
  linkedApartmentId: string;
  linkedApartmentTitle: string;
  customerNotes: string;
  paymentMethod: PaymentMethod;
  companyName: string;
  acceptedExclusiveTerms: boolean;
  /** Internal team net payout; hidden 10% commission is calculated automatically into customerTotalEgp */
  providerNetPriceEgp: number;
  appFeePercent: number;
  appFeeAmountEgp: number;
  /** Final total shown automatically to customer (includes hidden 10% commission) */
  customerTotalEgp: number;
  assignedProviderUid?: string;
  assignedTeamName: string;
  assignedTeamPhone: string;
  /** Handover verification photos taken after cleaning (for remote owners / quality proof) */
  completionPhotoUrls: string[];
  settlementStatus: CleaningSettlementStatus;
  supervisorNote: string;
  handledByName: string;
  status: CleaningStatus;
  customerRating: number;
  customerRatingNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CLEANING_PACKAGES_META: readonly {
  id: CleaningPackageType;
  titleAr: string;
  subtitleEn: string;
  descAr: string;
  baseNetEgp: number;
  perRoomNetEgp: number;
  perHourNetEgp?: number;
  suppliesExtraNetEgp: number;
}[] = [
  {
    id: 'checkout',
    titleAr: 'باقة تجهيز الشقق بين النزلاء',
    subtitleEn: 'Check-out Cleaning',
    descAr:
      'تنظيف سريع وشامل للغرف والحمامات والمطبخ وتغيير المفروشات فور مغادرة المستأجر وقبل وصول النزيل التالي.',
    baseNetEgp: 350,
    perRoomNetEgp: 100,
    suppliesExtraNetEgp: 120,
  },
  {
    id: 'hourly',
    titleAr: 'التنظيف الدوري بالساعة',
    subtitleEn: 'Hourly Cleaning',
    descAr:
      'خدمة مرنة للمقيمين أو المصيفين لطلب عامل أو فريق تنظيف لعدد محدد من الساعات مع خيار توفير أدوات ومواد التنظيف أو الاكتفاء بأدوات المنزل.',
    baseNetEgp: 0,
    perRoomNetEgp: 0,
    perHourNetEgp: 140,
    suppliesExtraNetEgp: 110,
  },
  {
    id: 'deep',
    titleAr: 'التنظيف العميق',
    subtitleEn: 'Deep Cleaning',
    descAr:
      'خدمة مخصصة قبل بداية الموسم الصيفي أو بعد انتهائه، وتشمل إزالة الأتربة الدقيقة وتنظيف الستائر والواجهات الزجاجية والمطابخ والأجهزة.',
    baseNetEgp: 650,
    perRoomNetEgp: 180,
    suppliesExtraNetEgp: 180,
  },
  {
    id: 'post_finishing',
    titleAr: 'التنظيف بعد التشطيب أو الصيانة',
    subtitleEn: 'Post-Finishing Cleaning',
    descAr:
      'إزالة بقايا الدهانات والأتربة الثقيلة للوحدات الجديدة أو المجددة قبل عرضها للإيجار على التطبيق.',
    baseNetEgp: 900,
    perRoomNetEgp: 240,
    suppliesExtraNetEgp: 220,
  },
] as const;

export interface CleaningPricingConfig {
  checkoutBaseNetEgp: number;
  checkoutPerRoomNetEgp: number;
  checkoutSuppliesNetEgp: number;
  hourlyPerHourNetEgp: number;
  hourlySuppliesNetEgp: number;
  deepBaseNetEgp: number;
  deepPerRoomNetEgp: number;
  deepSuppliesNetEgp: number;
  postFinishingBaseNetEgp: number;
  postFinishingPerRoomNetEgp: number;
  postFinishingSuppliesNetEgp: number;
  extraAreaPerSqmNetEgp: number;
  priceNote: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export const DEFAULT_CLEANING_PRICING_CONFIG: CleaningPricingConfig = {
  checkoutBaseNetEgp: 350,
  checkoutPerRoomNetEgp: 100,
  checkoutSuppliesNetEgp: 120,
  hourlyPerHourNetEgp: 140,
  hourlySuppliesNetEgp: 110,
  deepBaseNetEgp: 650,
  deepPerRoomNetEgp: 180,
  deepSuppliesNetEgp: 180,
  postFinishingBaseNetEgp: 900,
  postFinishingPerRoomNetEgp: 240,
  postFinishingSuppliesNetEgp: 220,
  extraAreaPerSqmNetEgp: 2.5,
  priceNote: '',
  updatedByName: '',
};

export const CLEANING_STATUS_META: Record<
  CleaningStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending_review: {
    labelAr: 'بانتظار تأكيد المشرف والفريق',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  confirmed: {
    labelAr: 'تم تأكيد الموعد وتخصيص الفريق',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  on_the_way: {
    labelAr: 'فريق التنظيف في الطريق للوحدة',
    textClass: 'text-blue-800',
    bgClass: 'bg-blue-50 border-blue-200',
  },
  arrived: {
    labelAr: 'وصل فريق التنظيف للوحدة',
    textClass: 'text-teal-800',
    bgClass: 'bg-teal-50 border-teal-200',
  },
  in_progress: {
    labelAr: 'فريق التنظيف يعمل حالياً بالوحدة',
    textClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  completed: {
    labelAr: 'تم التنظيف وتوثيق الجاهزية',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    labelAr: 'ملغي',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

// ============================================================
// Sanad Home Care Live Supervisor Pricing Config
// ============================================================
export interface HomeCarePricingConfig {
  injectionNetEgp: number;
  ivDripNetEgp: number;
  vitalsCheckNetEgp: number;
  woundDressingNetEgp: number;
  catheterElderlyNetEgp: number;
  customNursingNetEgp: number;
  extraServicePercent: number;
  urgentSurchargeNetEgp: number;
  priceNote: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export const DEFAULT_HOME_CARE_PRICING_CONFIG: HomeCarePricingConfig = {
  injectionNetEgp: 100,
  ivDripNetEgp: 220,
  vitalsCheckNetEgp: 120,
  woundDressingNetEgp: 200,
  catheterElderlyNetEgp: 350,
  customNursingNetEgp: 160,
  extraServicePercent: 65,
  urgentSurchargeNetEgp: 30,
  priceNote: '',
  updatedByName: '',
};

// ============================================================
// Sanad Apartments — PII-Free Owner Booking Summary (Remote Management Hub)
// Never contains renter phone number; synced atomically with apartmentBookings
// ============================================================
export interface ApartmentBookingSummary {
  id: string;
  bookingNumber: string;
  listingId: string;
  listingNumber: string;
  apartmentTitle: string;
  cityArea: string;
  ownerId: string;
  renterId: string;
  renterDisplayLabel: string;
  bookingType: ApartmentBookingPeriod;
  checkInDate: string;
  checkOutDate: string;
  durationCount: number;
  guestsCount: number;
  ownerNetPayoutEgp: number;
  status: ApartmentBookingStatus;
  supervisorNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================
// Nurse & Cleaning Team Provider Portals
// ============================================================
export type ServiceProviderApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export const SERVICE_PROVIDER_STATUS_META: Record<
  ServiceProviderApprovalStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'قيد مراجعة المشرف',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  approved: {
    labelAr: 'معتمد ونشط',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    labelAr: 'مرفوض',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
  suspended: {
    labelAr: 'موقوف مؤقتاً',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-300',
  },
};

export interface HomeCareNurseProvider {
  id: string;
  uid: string;
  fullName: string;
  gender: 'male' | 'female';
  phone: string;
  qualification: string;
  yearsExperience: number;
  specialties: HomeCareServiceType[];
  coverageArea: string;
  bioNote: string;
  available: boolean;
  status: ServiceProviderApprovalStatus;
  rejectionReason: string;
  reviewedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CleaningTeamProvider {
  id: string;
  uid: string;
  teamName: string;
  leadName: string;
  phone: string;
  teamSize: number;
  packages: CleaningPackageType[];
  providesSupplies: boolean;
  coverageArea: string;
  bioNote: string;
  available: boolean;
  status: ServiceProviderApprovalStatus;
  rejectionReason: string;
  reviewedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================
// Sanad Apartments — Public PII-Free Availability Calendar Blocks
// ============================================================
export type ApartmentCalendarBlockStatus =
  | 'pending'
  | 'confirmed'
  | 'blocked_by_owner'
  | 'cancelled';

export interface ApartmentCalendarBlock {
  id: string;
  listingId: string;
  bookingId: string;
  ownerId: string;
  renterId: string;
  checkInDate: string;
  checkOutDate: string;
  status: ApartmentCalendarBlockStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// ============================================================
// Unified In-App Real-Time Notification Center (sanadNotifications)
// ============================================================
export type SanadNotificationCategory =
  | 'apartments'
  | 'wanted_apartment'
  | 'home_care'
  | 'cleaning'
  | 'laundry'
  | 'mobile_accessories'
  | 'system';

export type SanadNotificationScope =
  | ''
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'mobile_accessories'
  | 'all_supervisors';

export type SanadNotificationTargetPage =
  | 'sanad_apartments'
  | 'sanad_home_care'
  | 'sanad_cleaning'
  | 'sanad_laundry'
  | 'sanad_car'
  | 'sanad_roadside'
  | 'sanad_craftsman'
  | 'sanad_clinic'
  | 'sanad_water'
  | 'sanad_moving'
  | 'sanad_occasions'
  | 'sanad_delivery'
  | 'supervisor'
  | 'careers'
  | 'owner'
  | 'track';

export interface SanadNotification {
  id: string;
  recipientUid: string;
  recipientScope: SanadNotificationScope;
  senderUid: string;
  category: SanadNotificationCategory;
  title: string;
  body: string;
  targetPage: SanadNotificationTargetPage;
  targetTab: string;
  refId: string;
  read: boolean;
  createdAt?: unknown;
}

// ============================================================
// Join Sanad Team — Field Service & Administrative Job Applications
// ============================================================
export type JobApplicationTrack = 'service_field' | 'administrative';

export type ServiceJobRoleId =
  | 'doctor'
  | 'nurse'
  | 'delivery_driver'
  | 'painter'
  | 'plumber'
  | 'electrician'
  | 'other_craftsman'
  | 'cleaning_worker'
  | 'moving_worker'
  | 'winch_owner'
  | 'car_owner'
  | 'water_tanker_owner'
  | 'laundry_owner';

export type AdminJobRoleId =
  | 'customer_service'
  | 'department_supervisor'
  | 'supervision_manager'
  | 'financial_manager'
  | 'hr_specialist';

export type JobRoleId = ServiceJobRoleId | AdminJobRoleId;

export type JobApplicationStatus = 'pending' | 'under_review' | 'accepted' | 'rejected';

export interface JobRoleMeta {
  id: JobRoleId;
  labelAr: string;
  subtitleAr: string;
  track: JobApplicationTrack;
}

export const SERVICE_JOB_ROLES: readonly JobRoleMeta[] = [
  { id: 'doctor', labelAr: 'دكتور / طبيب', subtitleAr: 'سند عيادة والخدمات الطبية', track: 'service_field' },
  { id: 'nurse', labelAr: 'ممرض / ممرضة', subtitleAr: 'سند العلاج المنزلي والتمريض', track: 'service_field' },
  { id: 'delivery_driver', labelAr: 'سائق دليفري / مندوب توصيل', subtitleAr: 'توصيل الطلبات والمطاعم ووصلي طلب', track: 'service_field' },
  { id: 'painter', labelAr: 'نقاش', subtitleAr: 'دهانات وتشطيبات (سند صنايعي)', track: 'service_field' },
  { id: 'plumber', labelAr: 'سباك', subtitleAr: 'أعمال السباكة والصيانة المنزلية', track: 'service_field' },
  { id: 'electrician', labelAr: 'كهربائي', subtitleAr: 'أعمال الكهرباء والتأسيس والصيانة', track: 'service_field' },
  { id: 'other_craftsman', labelAr: 'صنايعي / حرفي آخر', subtitleAr: 'نجار، تكييف، ألوميتال أو أي حرفة أخرى', track: 'service_field' },
  { id: 'cleaning_worker', labelAr: 'عامل / عاملة تنظيف', subtitleAr: 'سند تنظيف المنازل وتجهيز الشقق', track: 'service_field' },
  { id: 'moving_worker', labelAr: 'عامل نقل عفش', subtitleAr: 'فك وتركيب ونقل الأثاث والتغليف', track: 'service_field' },
  { id: 'winch_owner', labelAr: 'صاحب ونش رفع / إنقاذ', subtitleAr: 'ونش رفع أثاث أو ونش إنقاذ طريق', track: 'service_field' },
  { id: 'car_owner', labelAr: 'صاحب سيارة', subtitleAr: 'مشاوير سند كار والسفر بين المحافظات', track: 'service_field' },
  { id: 'water_tanker_owner', labelAr: 'صاحب عربية مياه', subtitleAr: 'توصيل مياه المنازل 5 / 10 / 20 / 25 طن', track: 'service_field' },
  { id: 'laundry_owner', labelAr: 'صاحب مغسلة / دراي كلين وسجاد', subtitleAr: 'سند دراي كلين وغسيل السجاد — تسجيل مغسلتك واستقبال الطلبات', track: 'service_field' },
];

export const ADMIN_JOB_ROLES: readonly JobRoleMeta[] = [
  { id: 'customer_service', labelAr: 'خدمة العملاء', subtitleAr: 'متابعة استفسارات العملاء وحل الشكاوى', track: 'administrative' },
  { id: 'department_supervisor', labelAr: 'مشرف قسم', subtitleAr: 'إدارة وتشغيل أحد أقسام أو خدمات سند', track: 'administrative' },
  { id: 'supervision_manager', labelAr: 'مدير إشراف', subtitleAr: 'قيادة فريق المشرفين ومتابعة جودة التشغيل', track: 'administrative' },
  { id: 'financial_manager', labelAr: 'مدير مالي', subtitleAr: 'الحسابات والتسويات والميزانية والتقارير المالية', track: 'administrative' },
  { id: 'hr_specialist', labelAr: 'الموارد البشرية (HR)', subtitleAr: 'التوظيف وشؤون العاملين والشيفتات والتقييم', track: 'administrative' },
];

export const JOB_APPLICATION_STATUS_META: Record<
  JobApplicationStatus,
  { labelAr: string; textClass: string; bgClass: string }
> = {
  pending: {
    labelAr: 'قيد الانتظار للمراجعة',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  under_review: {
    labelAr: 'جاري الدراسة من المالك',
    textClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  accepted: {
    labelAr: 'تم القبول المبدئي ✓',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  rejected: {
    labelAr: 'لم يتم القبول حالياً',
    textClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export type HrScreeningRecommendation = 'recommended' | 'hold' | 'not_suitable';

export const HR_SCREENING_RECOMMENDATION_META: Record<
  HrScreeningRecommendation,
  { labelAr: string; badgeClass: string }
> = {
  recommended: {
    labelAr: 'توصية HR: مُرشّح للمقابلة ✓',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  hold: {
    labelAr: 'توصية HR: قائمة انتظار',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  not_suitable: {
    labelAr: 'توصية HR: غير مناسب حالياً',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export interface JobApplication {
  id: string;
  applicationNumber: string;
  track: JobApplicationTrack;
  applicantUid: string;
  fullName: string;
  phone: string;
  address: string;
  roleId: JobRoleId;
  roleLabel: string;
  customSpecialty: string;
  idFrontPhotoUrl: string;
  idBackPhotoUrl: string;
  cvDataUrl: string;
  cvFileName: string;
  cvMimeType: string;
  notes: string;
  status: JobApplicationStatus;
  ownerReply: string;
  reviewedByName: string;
  hrRecommendation?: HrScreeningRecommendation | '';
  hrScreeningNote?: string;
  hrScreenedByName?: string;
  onboardedEmail?: string;
  onboardedRole?: SupervisorRole | '';
  onboardedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StaffShiftLogStatus = 'active' | 'completed';

export interface StaffShiftLog {
  id: string;
  staffUid: string;
  staffDocId: string;
  staffName: string;
  staffRole: string;
  shiftType: StaffShiftType;
  shiftDate: string; // YYYY-MM-DD
  status: StaffShiftLogStatus;
  checkInAt?: unknown;
  checkOutAt?: unknown;
  durationMinutes: number;
  handoverSummary: string;
  pendingItemsNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StaffTaskPriority = 'normal' | 'urgent';
export type StaffTaskStatus = 'todo' | 'in_progress' | 'done';

export interface StaffTask {
  id: string;
  title: string;
  description: string;
  assigneeDocId: string; // supervisor doc id or 'all'
  assigneeName: string;
  priority: StaffTaskPriority;
  status: StaffTaskStatus;
  dueDate: string; // YYYY-MM-DD or ''
  assignedByUid: string;
  assignedByName: string;
  assignedByRole: string;
  completionNote: string;
  completedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StaffAnnouncementAudience = 'all_staff' | 'supervisors' | 'customer_service';

export const STAFF_ANNOUNCEMENT_AUDIENCE_LABELS: Record<StaffAnnouncementAudience, string> = {
  all_staff: 'جميع الفريق الإداري',
  supervisors: 'المشرفون فقط',
  customer_service: 'خدمة العملاء فقط',
};

export interface StaffAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: StaffAnnouncementAudience;
  priority: StaffTaskPriority;
  pinned: boolean;
  createdByUid: string;
  createdByName: string;
  createdByRole: string;
  /** List of `staffDocId|staffName` markers for read receipts (max 80) */
  acknowledgedBy: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdminAuditCategory =
  | 'pricing'
  | 'careers'
  | 'staff_roles'
  | 'hr'
  | 'finance'
  | 'operations';

export const ADMIN_AUDIT_CATEGORY_LABELS: Record<AdminAuditCategory, string> = {
  pricing: 'تعديل الأسعار',
  careers: 'التوظيف والتعيين',
  staff_roles: 'الصلاحيات والشيفتات',
  hr: 'الموارد البشرية والإجازات',
  finance: 'المالية والدفتر',
  operations: 'المهام والتعميمات',
};

export interface AdminAuditLog {
  id: string;
  category: AdminAuditCategory;
  action: string;
  summary: string;
  targetId: string;
  targetLabel: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  createdAt?: unknown;
}

// ============================================================
// Sanad Dry Clean & Carpet Washing (سند دراي كلين وسجاد)
// ============================================================
export type LaundryServiceCategory = 'carpets' | 'clothes' | 'both';

export type LaundryStatus =
  | 'pending_review'
  | 'pickup_dispatched'
  | 'washing'
  | 'ready_for_return'
  | 'return_dispatched'
  | 'completed'
  | 'cancelled';

export interface LaundryPricingConfig {
  carpetPerSqmEgp: number;
  silkCarpetPerSqmEgp: number;
  suitDryCleanEgp: number;
  coatDressEgp: number;
  regularPieceEgp: number;
  abayaGalabeyaEgp: number;
  blanketDuvetEgp: number;
  beddingSetEgp: number;
  curtainPieceEgp: number;
  deliveryFeeEgp: number;
  freeDeliveryMinEgp: number;
  expressSurchargeEgp: number;
  priceNote?: string;
  updatedByName?: string;
  updatedAt?: unknown;
}

export const DEFAULT_LAUNDRY_PRICING_CONFIG: LaundryPricingConfig = {
  carpetPerSqmEgp: 25,
  silkCarpetPerSqmEgp: 40,
  suitDryCleanEgp: 140,
  coatDressEgp: 110,
  regularPieceEgp: 35,
  abayaGalabeyaEgp: 55,
  blanketDuvetEgp: 90,
  beddingSetEgp: 70,
  curtainPieceEgp: 65,
  deliveryFeeEgp: 30,
  freeDeliveryMinEgp: 400,
  expressSurchargeEgp: 50,
  priceNote: 'الأسعار شاملة الغسيل والتعقيم والتغليف — والتوصيل مجاني للطلبات فوق 400 ج.م داخل مرسى مطروح.',
};

export type LaundryPricingFieldKey =
  | 'carpetPerSqmEgp'
  | 'silkCarpetPerSqmEgp'
  | 'suitDryCleanEgp'
  | 'coatDressEgp'
  | 'regularPieceEgp'
  | 'abayaGalabeyaEgp'
  | 'blanketDuvetEgp'
  | 'beddingSetEgp'
  | 'curtainPieceEgp';

export interface LaundryCatalogItemMeta {
  itemKey: string;
  priceField: LaundryPricingFieldKey;
  group: 'carpets' | 'clothes';
  labelAr: string;
  descAr: string;
  unitLabelAr: string;
  step: number;
}

export const LAUNDRY_CATALOG_ITEMS: LaundryCatalogItemMeta[] = [
  {
    itemKey: 'carpet_regular',
    priceField: 'carpetPerSqmEgp',
    group: 'carpets',
    labelAr: 'سجاد عادي وموكيت (بالمتر المربع)',
    descAr: 'غسيل عميق بالفرش الآلية وتعقيم وتجفيف وتغليف',
    unitLabelAr: 'متر²',
    step: 1,
  },
  {
    itemKey: 'carpet_silk',
    priceField: 'silkCarpetPerSqmEgp',
    group: 'carpets',
    labelAr: 'سجاد شاج / حرير / هاند ميد (بالمتر المربع)',
    descAr: 'عناية فائقة بمواد مخصصة تحافظ على الألوان والوبرة',
    unitLabelAr: 'متر²',
    step: 1,
  },
  {
    itemKey: 'suit_dryclean',
    priceField: 'suitDryCleanEgp',
    group: 'clothes',
    labelAr: 'بدلة رجالي / طقم رسمي (دراي كلين وكي)',
    descAr: 'تنظيف جاف كامل مع كي بخار وتغليف على شماعة',
    unitLabelAr: 'طقم',
    step: 1,
  },
  {
    itemKey: 'coat_dress',
    priceField: 'coatDressEgp',
    group: 'clothes',
    labelAr: 'جاكيت / بالطو / فستان سهرة',
    descAr: 'تنظيف جاف وإزالة البقع وكي بخار احترافي',
    unitLabelAr: 'قطعة',
    step: 1,
  },
  {
    itemKey: 'regular_piece',
    priceField: 'regularPieceEgp',
    group: 'clothes',
    labelAr: 'قميص / بنطلون / بلوزة / تيشيرت',
    descAr: 'غسيل وكي بالبخار وتغليف جاهز للارتداء',
    unitLabelAr: 'قطعة',
    step: 1,
  },
  {
    itemKey: 'abaya_galabeya',
    priceField: 'abayaGalabeyaEgp',
    group: 'clothes',
    labelAr: 'عباية / جلابية / دريس',
    descAr: 'غسيل ناعم وكي بخار يحافظ على القماش والتطريز',
    unitLabelAr: 'قطعة',
    step: 1,
  },
  {
    itemKey: 'blanket_duvet',
    priceField: 'blanketDuvetEgp',
    group: 'clothes',
    labelAr: 'بطانية / لحاف فايبر',
    descAr: 'غسيل وتعقيم وتجفيف كامل ومعطر ملابس فاخر',
    unitLabelAr: 'قطعة',
    step: 1,
  },
  {
    itemKey: 'bedding_set',
    priceField: 'beddingSetEgp',
    group: 'clothes',
    labelAr: 'طقم ملايات ومفروشات سرير',
    descAr: 'مثالي للبيوت والشقق المصيفية — غسيل وكي وتعقيم',
    unitLabelAr: 'طقم',
    step: 1,
  },
  {
    itemKey: 'curtain_piece',
    priceField: 'curtainPieceEgp',
    group: 'clothes',
    labelAr: 'ستارة (غسيل وكي بخار)',
    descAr: 'تنظيف عميق من الأتربة وكي جاهز للتعليق',
    unitLabelAr: 'قطعة',
    step: 1,
  },
];

export interface LaundryOrderItem {
  itemKey: string;
  labelAr: string;
  unitLabelAr: string;
  quantity: number;
  unitPriceEgp: number;
  lineTotalEgp: number;
}

export interface LaundryRequest {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceCategory: LaundryServiceCategory;
  items: LaundryOrderItem[];
  isExpress: boolean;
  itemsSubtotalEgp: number;
  expressFeeEgp: number;
  deliveryFeeEgp: number;
  customerTotalEgp: number;
  pickupDate: string;
  pickupTimeSlot: OccasionDeliverySlot;
  cityArea: string;
  addressDetails: string;
  customerNotes: string;
  paymentMethod: PaymentMethod;
  companyName: string;
  pickupCourierName: string;
  pickupCourierPhone: string;
  returnCourierName: string;
  returnCourierPhone: string;
  assignedProviderUid?: string;
  assignedProviderName?: string;
  assignedProviderPhone?: string;
  supervisorNote: string;
  handledByName: string;
  status: LaundryStatus;
  customerRating: number;
  customerRatingNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LAUNDRY_STATUS_META: Record<
  LaundryStatus,
  { labelAr: string; shortDescAr: string; bgClass: string; textClass: string; stepIndex: number }
> = {
  pending_review: {
    labelAr: 'بانتظار مراجعة المشرف',
    shortDescAr: 'وصل طلبك لمشرف الدراي كلين والسجاد وجارٍ تجهيز الدليفري للاستلام',
    bgClass: 'bg-amber-50 border-amber-200',
    textClass: 'text-amber-800',
    stepIndex: 0,
  },
  pickup_dispatched: {
    labelAr: 'تم إرسال الدليفري للاستلام',
    shortDescAr: 'مندوب سند في طريقه إليك الآن لاستلام السجاد أو الملابس',
    bgClass: 'bg-sky-50 border-sky-200',
    textClass: 'text-sky-800',
    stepIndex: 1,
  },
  washing: {
    labelAr: 'جارٍ الغسيل والدراي كلين',
    shortDescAr: 'تم استلام طلبك وهو الآن في مرحلة الغسيل والتعقيم والكي بالمغسلة',
    bgClass: 'bg-indigo-50 border-indigo-200',
    textClass: 'text-indigo-800',
    stepIndex: 2,
  },
  ready_for_return: {
    labelAr: 'تم الانتهاء وجاهز للإرجاع ✓',
    shortDescAr: 'تم الانتهاء من غسيل وتغليف طلبك بالكامل وجاهز لرجوعه إليك مع الدليفري',
    bgClass: 'bg-emerald-50 border-emerald-300',
    textClass: 'text-emerald-800',
    stepIndex: 3,
  },
  return_dispatched: {
    labelAr: 'الدليفري في الطريق لإرجاع الطلب',
    shortDescAr: 'مندوب سند خرج بالطلب المغسول والمغلف وهو في طريقه لتسليمه لك الآن',
    bgClass: 'bg-teal-50 border-teal-200',
    textClass: 'text-teal-800',
    stepIndex: 4,
  },
  completed: {
    labelAr: 'تم الإرجاع والتسليم بنجاح',
    shortDescAr: 'تم تسليم طلبك وإرجاعه بنجاح — نرجو تقييم الخدمة',
    bgClass: 'bg-emerald-100 border-emerald-300',
    textClass: 'text-emerald-900',
    stepIndex: 5,
  },
  cancelled: {
    labelAr: 'ملغي',
    shortDescAr: 'تم إلغاء الطلب',
    bgClass: 'bg-rose-50 border-rose-200',
    textClass: 'text-rose-800',
    stepIndex: -1,
  },
};

export type LaundryProviderServiceType = 'carpets' | 'clothes';

export interface LaundryProvider {
  id: string;
  uid: string;
  laundryName: string;
  ownerName: string;
  phone: string;
  services: LaundryProviderServiceType[];
  hasOwnDelivery: boolean;
  coverageArea: string;
  addressDetails: string;
  bioNote: string;
  available: boolean;
  status: ServiceProviderApprovalStatus;
  rejectionReason: string;
  reviewedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}


