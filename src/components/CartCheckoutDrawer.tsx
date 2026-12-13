import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BellRing,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  LocateFixed,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  CartItem,
  CompanyLimit,
  companyNameToId,
  DEFAULT_MONTHLY_CREDIT_LIMIT_EGP,
  EmployeeVerification,
  EmployeeVerificationStatus,
  isWeightBasedProduct,
  Order,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Product,
  PromoCode,
  PublicPartner,
  RecurringShoppingList,
  RecurringShoppingListItem,
  RestaurantProfile,
  TRANSFER_CHANNEL_LABELS,
  TransferChannel,
  UserProfile,
  WEIGHT_OPTIONS,
} from '../types';
import { useStorePaymentAccounts } from '../utils/servicePayments';
import { sanitizeStoreShippingFee, useStoreShippingSettings } from '../utils/storeShipping';
import {
  calculateCartFinancials,
  calculateFinalUnitPrice,
  calculateMonthlyAmount,
  calculateWeightedUnitPrice,
  formatEGP,
} from '../utils/pricing';
import {
  calculateRevolvingCreditSummary,
  resolveEffectiveCreditLimit,
} from '../utils/creditLimit';
import { computeMealExtrasBasePrice } from '../utils/restaurantHelpers';
import { captureCurrentGpsLocation, triggerHaptic } from '../utils/appExperience';
import { logUserActivity } from '../utils/accountSecurity';
import { buildMerchantOrderEntries } from '../utils/merchantOrdersSync';
import { calculateCartDeliveryEta } from '../utils/deliverySla';
import { sendSanadNotification } from '../utils/sanadNotifications';
import {
  calculateMaxRedeemableForOrder,
  calculateOrderEarnedPoints,
  LOYALTY_CONFIG,
  pointsToEgp,
} from '../utils/loyaltyPoints';
import { CartRewardProgressBar } from './CartRewardProgressBar';
import { CartSmartAssistant } from './CartSmartAssistant';
import { useLanguage } from '../i18n/LanguageContext';
import {
  createPaymobCheckoutIntention,
  fetchPaymobGatewayStatus,
  PaymobStatusResponse,
} from '../utils/paymob';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  products: Product[];
  publicPartners?: PublicPartner[];
  restaurants?: RestaurantProfile[];
  wishlistProducts: Product[];
  recurringLists: RecurringShoppingList[];
  onApplyRecurringList: (list: RecurringShoppingList) => { addedCount: number; skippedCount: number };
  paymentMethod: PaymentMethod;
  onChangePaymentMethod: (method: PaymentMethod) => void;
  onUpdateQty: (cartKey: string, qty: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onChangeItemWeight: (cartKey: string, weightKg: number) => void;
  onAddToCart?: (product: Product, qty?: number) => void;
  onClearCart: () => void;
  userUid: string | null;
  userProfile: UserProfile | null;
  customerOrders?: Order[];
  employeeVerification?: EmployeeVerification | null;
  isVerifiedEmployee: boolean;
  employeeVerificationStatus: EmployeeVerificationStatus | null;
  onGoToAuth: () => void;
  onGoToVerify: () => void;
  onGoToOrders: () => void;
  abandonedCartReminderEnabled?: boolean;
  abandonedCartStatusText?: string;
  onToggleAbandonedCartReminder?: (enabled: boolean) => void;
  onTestAbandonedCartNotification?: () => Promise<string>;
  onOpenReturnPolicy?: () => void;
  loyaltyAvailablePoints?: number;
  onGoToLoyalty?: () => void;
}

const PRESET_LIST_NAMES = [
  'تموين الشهر',
  'خضار ولحوم الأسبوع',
  'منظفات البيت',
  'مستلزمات الأطفال',
];

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'cod',
  'instapay_wallet',
  'visa',
  'salary',
  'installment3',
];
const TRANSFER_CHANNELS: TransferChannel[] = [
  'instapay',
  'vodafone_cash',
  'orange_cash',
  'etisalat_cash',
  'we_pay',
];
const CODE_FORMAT_REGEX = /^[A-Z0-9_-]{3,24}$/;

const STARTER_FALLBACK_PROMOS: Record<string, Omit<PromoCode, 'id' | 'createdBy'>> = {
  SANAD10: {
    code: 'SANAD10',
    discountType: 'percent',
    discountValue: 10,
    companyRestriction: '',
    minOrderAmount: 200,
    expiresAt: '2028-12-31',
    active: true,
  },
  WELCOME50: {
    code: 'WELCOME50',
    discountType: 'fixed',
    discountValue: 50,
    companyRestriction: '',
    minOrderAmount: 400,
    expiresAt: '2028-12-31',
    active: true,
  },
};

function computePromoDiscount(baseFinalTotal: number, promo: PromoCode | null): number {
  if (!promo || baseFinalTotal <= 1) return 0;
  if (promo.minOrderAmount > 0 && baseFinalTotal < promo.minOrderAmount) return 0;
  const raw =
    promo.discountType === 'percent'
      ? Math.round((baseFinalTotal * promo.discountValue) / 100)
      : Math.round(promo.discountValue);
  return Math.max(0, Math.min(baseFinalTotal - 1, raw));
}

export function CartCheckoutDrawer({
  open,
  onClose,
  items,
  products,
  publicPartners = [],
  restaurants = [],
  wishlistProducts,
  recurringLists,
  onApplyRecurringList,
  paymentMethod,
  onChangePaymentMethod,
  onUpdateQty,
  onRemoveItem,
  onChangeItemWeight,
  onAddToCart,
  onClearCart,
  userUid,
  userProfile,
  customerOrders = [],
  employeeVerification = null,
  isVerifiedEmployee,
  employeeVerificationStatus,
  onGoToAuth,
  onGoToVerify,
  onGoToOrders,
  abandonedCartReminderEnabled = true,
  abandonedCartStatusText,
  onToggleAbandonedCartReminder,
  onTestAbandonedCartNotification,
  onOpenReturnPolicy,
  loyaltyAvailablePoints = 0,
  onGoToLoyalty,
}: CartCheckoutDrawerProps) {
  const { dir, isEn } = useLanguage();
  const [drawerTab, setDrawerTab] = useState<'cart' | 'lists'>('cart');
  const [activeHelperTool, setActiveHelperTool] = useState<
    'none' | 'promo' | 'loyalty' | 'assistant' | 'rewards' | 'extras'
  >('none');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrderNum, setConfirmedOrderNum] = useState<string | null>(null);
  const [paymobReceiptNotice, setPaymobReceiptNotice] = useState<{
    type: 'redirecting' | 'pending_setup' | 'error';
    text: string;
    checkoutUrl?: string;
    mode?: 'live' | 'test';
  } | null>(null);
  const [paymobStatus, setPaymobStatus] = useState<PaymobStatusResponse | null>(null);
  const storePaymentAccounts = useStorePaymentAccounts();
  const [transferChannel, setTransferChannel] = useState<TransferChannel>('instapay');
  const [transferSenderInfo, setTransferSenderInfo] = useState('');
  const [transferReceiptDataUrl, setTransferReceiptDataUrl] = useState<string>('');
  const [transferReceiptKb, setTransferReceiptKb] = useState<number>(0);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [copiedAccountField, setCopiedAccountField] = useState<'instapay' | 'wallet' | null>(null);
  const [confirmedWasTransfer, setConfirmedWasTransfer] = useState(false);
  const [testingCartReminder, setTestingCartReminder] = useState(false);
  const [cartReminderFeedback, setCartReminderFeedback] = useState<string | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Recurring Shopping Lists UI State
  const [saveListOpen, setSaveListOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [savingList, setSavingList] = useState(false);
  const [listFeedback, setListFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(null);
  const [updatingListId, setUpdatingListId] = useState<string | null>(null);

  // Promo Code / Corporate Coupon State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  // Sanad Loyalty Points Instant Redemption State
  const [redeemLoyalty, setRedeemLoyalty] = useState(false);

  // Company Monthly Credit Limit Info
  const [companyLimitEgp, setCompanyLimitEgp] = useState<number>(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);

  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const deliveryEta = useMemo(
    () => calculateCartDeliveryEta(items, publicPartners, restaurants),
    [items, publicPartners, restaurants]
  );

  useEffect(() => {
    if (!open || !userUid || !userProfile?.companyName?.trim()) {
      setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      return;
    }

    let cancelled = false;
    const compId = companyNameToId(userProfile.companyName);
    getDoc(doc(db, 'companyLimits', compId))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as Omit<CompanyLimit, 'id'>;
          if (typeof data.monthlyLimitEgp === 'number' && data.monthlyLimitEgp >= 500) {
            setCompanyLimitEgp(data.monthlyLimitEgp);
            return;
          }
        }
        setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      })
      .catch(() => {
        if (!cancelled) setCompanyLimitEgp(DEFAULT_MONTHLY_CREDIT_LIMIT_EGP);
      });

    return () => {
      cancelled = true;
    };
  }, [open, userUid, userProfile?.companyName]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetchPaymobGatewayStatus().then((status) => {
      if (!cancelled) setPaymobStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const hasCompanyAffiliation = Boolean(
    userProfile?.companyName && userProfile.companyName.trim().length >= 2
  );
  const visiblePaymentOptions: PaymentMethod[] = hasCompanyAffiliation
    ? PAYMENT_OPTIONS
    : ['cod', 'instapay_wallet', 'visa'];

  useEffect(() => {
    if (
      open &&
      !hasCompanyAffiliation &&
      paymentMethod !== 'cod' &&
      paymentMethod !== 'instapay_wallet' &&
      paymentMethod !== 'visa'
    ) {
      onChangePaymentMethod('cod');
    }
  }, [open, hasCompanyAffiliation, paymentMethod, onChangePaymentMethod]);

  const storeShipping = useStoreShippingSettings();

  if (!open) return null;

  const financials = calculateCartFinancials(items, paymentMethod, storeShipping.shippingFeeEgp);
  const activePromoDiscount = computePromoDiscount(financials.itemsAfterRewards, appliedPromo);
  const subtotalAfterPromo =
    items.length > 0 ? Math.max(1, financials.itemsAfterRewards - activePromoDiscount) : 0;
  const loyaltyCap = calculateMaxRedeemableForOrder(loyaltyAvailablePoints, subtotalAfterPromo);
  const activeLoyaltyPoints = redeemLoyalty && loyaltyCap.canRedeem ? loyaltyCap.maxPoints : 0;
  const activeLoyaltyDiscount =
    redeemLoyalty && loyaltyCap.canRedeem ? loyaltyCap.maxDiscountEgp : 0;
  const netFinalTotal =
    items.length > 0
      ? Math.max(1, subtotalAfterPromo - activeLoyaltyDiscount) + financials.codShippingFee
      : 0;
  const expectedEarnedPoints = items.length > 0 ? calculateOrderEarnedPoints(netFinalTotal) : 0;
  const netMonthlyInstallment = calculateMonthlyAmount(netFinalTotal, paymentMethod);

  const profileComplete =
    !!userUid &&
    !!userProfile &&
    userProfile.fullName.trim().length >= 2 &&
    userProfile.detailedAddress.trim().length >= 5 &&
    userProfile.phone.trim().length >= 8;

  const isCreditPayment = paymentMethod === 'salary' || paymentMethod === 'installment3';
  const creditBlockedNoCompany = isCreditPayment && !hasCompanyAffiliation;
  const creditBlockedUnverified =
    isCreditPayment && !creditBlockedNoCompany && !isVerifiedEmployee;
  const resolvedLimit = resolveEffectiveCreditLimit(
    employeeVerification,
    companyLimitEgp,
    userProfile
  );
  const creditSummary = calculateRevolvingCreditSummary(customerOrders, resolvedLimit.totalLimit);
  const accountStatus = userProfile?.accountStatus ?? 'active';
  const isAccountSuspended =
    accountStatus === 'suspended' || accountStatus === 'pending_owner_confirmation';
  const exceedsAvailableCredit =
    isCreditPayment &&
    hasCompanyAffiliation &&
    isVerifiedEmployee &&
    netFinalTotal > creditSummary.availableCredit;
  const projectedRemainingAfterOrder = Math.max(0, creditSummary.availableCredit - netFinalTotal);

  async function handleApplyPromoCode() {
    const cleanCode = promoInput.trim().toUpperCase();
    if (!CODE_FORMAT_REGEX.test(cleanCode)) {
      setPromoFeedback({
        type: 'error',
        text: 'يرجى إدخال كود خصم صحيح بحروف إنجليزية أو أرقام (مثال: SANAD10).',
      });
      return;
    }

    setPromoLoading(true);
    setPromoFeedback(null);

    try {
      const snap = await getDoc(doc(db, 'promoCodes', cleanCode));
      let resolved: PromoCode | null = null;

      if (snap.exists()) {
        resolved = { id: snap.id, ...(snap.data() as Omit<PromoCode, 'id'>) };
      } else if (STARTER_FALLBACK_PROMOS[cleanCode]) {
        resolved = {
          id: cleanCode,
          createdBy: 'system',
          ...STARTER_FALLBACK_PROMOS[cleanCode],
        };
      }

      if (!resolved) {
        setAppliedPromo(null);
        setPromoFeedback({ type: 'error', text: 'كود الخصم غير موجود أو غير صحيح.' });
        return;
      }

      if (!resolved.active) {
        setAppliedPromo(null);
        setPromoFeedback({ type: 'error', text: 'هذا الكوبون متوقف حالياً.' });
        return;
      }

      if (resolved.expiresAt) {
        const todayStr = new Date().toISOString().slice(0, 10);
        if (resolved.expiresAt < todayStr) {
          setAppliedPromo(null);
          setPromoFeedback({ type: 'error', text: 'انتهت صلاحية هذا الكوبون.' });
          return;
        }
      }

      if (resolved.companyRestriction && resolved.companyRestriction.trim().length > 0) {
        const restriction = resolved.companyRestriction.trim().toLowerCase();
        const userCompany = (userProfile?.companyName || '').trim().toLowerCase();
        if (!userCompany || !userCompany.includes(restriction)) {
          setAppliedPromo(null);
          setPromoFeedback({
            type: 'error',
            text: `هذا الكوبون مخصص لموظفي "${resolved.companyRestriction}" فقط.`,
          });
          return;
        }
      }

      if (resolved.minOrderAmount > 0 && financials.itemsAfterRewards < resolved.minOrderAmount) {
        setAppliedPromo(null);
        setPromoFeedback({
          type: 'error',
          text: `الحد الأدنى لتفعيل هذا الكوبون هو ${formatEGP(resolved.minOrderAmount)}.`,
        });
        return;
      }

      setAppliedPromo(resolved);
      const saved = computePromoDiscount(financials.itemsAfterRewards, resolved);
      setPromoFeedback({
        type: 'success',
        text: `تم تفعيل الكوبون ${resolved.code} بنجاح — وفّرت ${formatEGP(saved)}.`,
      });
    } catch (err) {
      console.error(`Firestore GET failed at promoCodes/${cleanCode}:`, err);
      setPromoFeedback({ type: 'error', text: 'تعذر التحقق من الكوبون حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setPromoLoading(false);
    }
  }

  function handleRemovePromoCode() {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoFeedback(null);
  }

  function serializeCartForList(): RecurringShoppingListItem[] {
    return items.slice(0, 30).map((item) => {
      const entry: RecurringShoppingListItem = {
        productId: item.product.id,
        name: item.product.name.slice(0, 140),
        quantity: Math.max(1, Math.floor(item.quantity)),
        unitLabel: (item.selectedUnitLabel || item.product.unitLabel || 'قطعة').slice(0, 40),
      };
      if (typeof item.weightKg === 'number' && item.weightKg > 0) {
        entry.weightKg = item.weightKg;
      }
      return entry;
    });
  }

  async function handleSaveCartAsList(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!userUid) {
      onClose();
      onGoToAuth();
      return;
    }
    if (items.length === 0) return;

    const cleanName = newListName.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setListFeedback({
        type: 'error',
        text: 'يرجى كتابة اسم للقائمة المتكررة (من حرفين إلى 80 حرفاً).',
      });
      return;
    }

    setSavingList(true);
    setListFeedback(null);
    const listId = `slist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `shoppingLists/${listId}`;

    try {
      await setDoc(doc(db, 'shoppingLists', listId), {
        userId: userUid,
        name: cleanName.slice(0, 80),
        items: serializeCartForList(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewListName('');
      setSaveListOpen(false);
      setListFeedback({
        type: 'success',
        text: `تم حفظ «${cleanName}» في قوائمك المتكررة — يمكنك إعادة طلبها بضغطة زر في أي وقت!`,
      });
    } catch (err) {
      console.error(`Firestore CREATE failed at ${path}:`, err);
      setListFeedback({ type: 'error', text: 'تعذر حفظ القائمة حالياً. يرجى المحاولة مرة أخرى.' });
    } finally {
      setSavingList(false);
    }
  }

  async function handleSaveWishlistAsList() {
    if (!userUid) {
      onClose();
      onGoToAuth();
      return;
    }
    const availableWishlist = wishlistProducts.filter((p) => p.stock > 0).slice(0, 30);
    if (availableWishlist.length === 0) {
      setListFeedback({
        type: 'error',
        text: 'لا توجد منتجات متاحة حالياً في المفضلة لحفظها كقائمة متكررة.',
      });
      return;
    }

    setSavingList(true);
    setListFeedback(null);
    const listId = `slist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `shoppingLists/${listId}`;
    const listName = `قائمة المفضلة (${availableWishlist.length} منتج)`;

    try {
      const listItems: RecurringShoppingListItem[] = availableWishlist.map((p) => {
        const entry: RecurringShoppingListItem = {
          productId: p.id,
          name: p.name.slice(0, 140),
          quantity: 1,
          unitLabel: (isWeightBasedProduct(p) ? '1 كيلو' : p.unitLabel || 'قطعة').slice(0, 40),
        };
        if (isWeightBasedProduct(p)) {
          entry.weightKg = 1;
        }
        return entry;
      });

      await setDoc(doc(db, 'shoppingLists', listId), {
        userId: userUid,
        name: listName.slice(0, 80),
        items: listItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setListFeedback({
        type: 'success',
        text: `تم حفظ منتجات المفضلة كقائمة متكررة «${listName}» بنجاح.`,
      });
    } catch (err) {
      console.error(`Firestore CREATE failed at ${path}:`, err);
      setListFeedback({ type: 'error', text: 'تعذر حفظ قائمة المفضلة حالياً.' });
    } finally {
      setSavingList(false);
    }
  }

  async function handleOverwriteListWithCart(list: RecurringShoppingList) {
    if (!userUid || items.length === 0) return;
    setUpdatingListId(list.id);
    setListFeedback(null);
    const path = `shoppingLists/${list.id}`;
    try {
      await updateDoc(doc(db, 'shoppingLists', list.id), {
        items: serializeCartForList(),
        updatedAt: serverTimestamp(),
      });
      setListFeedback({
        type: 'success',
        text: `تم تحديث قائمة «${list.name}» بمنتجات السلة الحالية بنجاح.`,
      });
    } catch (err) {
      console.error(`Firestore UPDATE failed at ${path}:`, err);
      setListFeedback({ type: 'error', text: 'تعذر تحديث القائمة حالياً.' });
    } finally {
      setUpdatingListId(null);
    }
  }

  async function handleSaveRenameList(list: RecurringShoppingList) {
    const cleanName = renameDraft.trim();
    if (cleanName.length < 2 || cleanName.length > 80) return;
    setUpdatingListId(list.id);
    setListFeedback(null);
    const path = `shoppingLists/${list.id}`;
    try {
      await updateDoc(doc(db, 'shoppingLists', list.id), {
        name: cleanName.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setRenamingListId(null);
      setRenameDraft('');
      setListFeedback({ type: 'success', text: `تم تغيير اسم القائمة إلى «${cleanName}».` });
    } catch (err) {
      console.error(`Firestore UPDATE failed at ${path}:`, err);
      setListFeedback({ type: 'error', text: 'تعذر تعديل اسم القائمة حالياً.' });
    } finally {
      setUpdatingListId(null);
    }
  }

  async function handleDeleteRecurringList(list: RecurringShoppingList) {
    setUpdatingListId(list.id);
    setListFeedback(null);
    const path = `shoppingLists/${list.id}`;
    try {
      await deleteDoc(doc(db, 'shoppingLists', list.id));
      setConfirmDeleteListId(null);
      setListFeedback({ type: 'success', text: `تم حذف القائمة المتكررة «${list.name}».` });
    } catch (err) {
      console.error(`Firestore DELETE failed at ${path}:`, err);
      setListFeedback({ type: 'error', text: 'تعذر حذف القائمة حالياً.' });
    } finally {
      setUpdatingListId(null);
    }
  }

  function handleReorderListNow(list: RecurringShoppingList) {
    const { addedCount, skippedCount } = onApplyRecurringList(list);
    if (addedCount > 0) {
      setDrawerTab('cart');
      setListFeedback({
        type: 'success',
        text:
          skippedCount > 0
            ? `تمت إضافة ${addedCount} منتج من «${list.name}» إلى السلة (تم تخطي ${skippedCount} منتج غير متوفر حالياً).`
            : `تمت إضافة جميع منتجات «${list.name}» (${addedCount} منتج) إلى السلة بنجاح!`,
      });
    } else {
      setListFeedback({
        type: 'error',
        text: `منتجات قائمة «${list.name}» غير متوفرة في المخزون حالياً.`,
      });
    }
  }

  function estimateListLiveTotal(list: RecurringShoppingList): {
    total: number;
    availableCount: number;
  } {
    let total = 0;
    let availableCount = 0;
    for (const item of list.items) {
      const liveProd = productsById.get(item.productId);
      if (!liveProd || liveProd.stock <= 0) continue;
      availableCount += 1;
      const weightBased = isWeightBasedProduct(liveProd);
      const w = weightBased ? item.weightKg ?? 1 : 1;
      total += calculateWeightedUnitPrice(liveProd.basePrice, paymentMethod, w) * item.quantity;
    }
    return { total, availableCount };
  }

  async function handleConfirmOrder() {
    if (submittingRef.current || submitting) return;
    if (items.length === 0) return;
    if (!profileComplete || !userUid || !userProfile) {
      onClose();
      onGoToAuth();
      return;
    }
    if (creditBlockedNoCompany) {
      setErrorMsg(
        'حسابك مسجّل بدون شركة (عميل فردي)، لذا يُتاح إتمام الطلبات بـ «كاش عند الاستلام» أو «إنستا باي / المحافظ الإلكترونية» أو «الفيزا» بدون حد ائتماني.'
      );
      return;
    }
    if (creditBlockedUnverified) {
      onClose();
      onGoToVerify();
      return;
    }
    if (isAccountSuspended) {
      setErrorMsg(
        accountStatus === 'pending_owner_confirmation'
          ? 'حسابك مقيّد مؤقتاً من قِبل الإدارة وبانتظار مراجعة صاحب الموقع — لا يمكن إتمام طلبات جديدة حالياً.'
          : 'حسابك موقوف حالياً ولا يمكن إتمام طلبات جديدة. يرجى التواصل مع خدمة العملاء للمراجعة.'
      );
      return;
    }
    if (exceedsAvailableCredit) {
      void logUserActivity(userUid, {
        category: 'payment',
        actionType: 'payment_blocked',
        title: 'محاولة دفع مرفوضة — تجاوز الرصيد المتاح',
        details: `قيمة المحاولة ${formatEGP(netFinalTotal)} تتجاوز الرصيد المتاح (${formatEGP(creditSummary.availableCredit)}).`,
        status: 'failed',
        amountEgp: netFinalTotal,
        paymentMethod,
        userProfile,
      });
      setErrorMsg(
        `قيمة الطلب (${formatEGP(netFinalTotal)}) تتجاوز رصيدك المتاح حالياً (${formatEGP(
          creditSummary.availableCredit
        )}). يمكنك تقليل الأصناف أو التبديل لـ «كاش عند الاستلام» أو «إنستا باي / المحافظ» أو «الفيزا»، وسيعود حدك تلقائياً مع سداد كل قسط.`
      );
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('لا يوجد اتصال بالإنترنت حالياً — يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }

    if (paymentMethod === 'instapay_wallet') {
      if (!storePaymentAccounts.isConfigured) {
        setErrorMsg(
          'حسابات التحويل الإلكتروني (إنستا باي / المحافظ) قيد التفعيل من إدارة الموقع حالياً — يرجى اختيار «الدفع عند الاستلام (كاش)» أو الفيزا مؤقتاً.'
        );
        return;
      }
      if (!transferReceiptDataUrl) {
        setErrorMsg(
          'يرجى إرفاق صورة واضحة (سكرين شوت) لإيصال التحويل ليتمكن المشرف من التأكد من السداد فوراً.'
        );
        return;
      }
    }

    // Re-check live availability against latest catalog snapshot before committing
    const unavailableItem = items.find((item) => {
      const liveProd = productsById.get(item.product.id);
      return liveProd && (liveProd.active === false || liveProd.stock <= 0);
    });
    if (unavailableItem) {
      setErrorMsg(
        `المنتج «${unavailableItem.product.name}» نفد من المخزون مؤخراً — يرجى إزالته من السلة لإتمام الطلب.`
      );
      return;
    }

    // Re-validate applied promo expiration right before submitting
    let validPromo = appliedPromo;
    if (validPromo?.expiresAt) {
      const todayStr = new Date().toISOString().slice(0, 10);
      if (validPromo.expiresAt < todayStr) {
        validPromo = null;
        setAppliedPromo(null);
        setPromoFeedback({ type: 'error', text: 'انتهت صلاحية كوبون الخصم وتمت إزالته.' });
      }
    }

    const activeAuthUser = auth.currentUser;
    if (activeAuthUser && !activeAuthUser.emailVerified && !activeAuthUser.phoneNumber) {
      setErrorMsg(
        'يرجى تأكيد بريدك الإلكتروني أولاً من الرابط المرسل إلى إيميلك قبل إتمام الطلب.'
      );
      return;
    }

    const submitItems = items.slice(0, 30);

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = `SND-${Math.floor(100000 + Math.random() * 900000)}`;
    const path = `orders/${orderId}`;

    let finalTotalToSubmit = netFinalTotal;

    try {
      // Fetch latest configured shipping fee directly so codShippingFee always matches Firestore rules
      let liveShippingFee = storeShipping.shippingFeeEgp;
      try {
        const shipSnap = await getDoc(doc(db, 'storeSettings', 'store_shipping'));
        if (shipSnap.exists()) {
          liveShippingFee = sanitizeStoreShippingFee(shipSnap.data()?.shippingFeeEgp);
        }
      } catch {
        // Fall back to already-subscribed storeShipping.shippingFeeEgp
      }

      const submitFinancials = calculateCartFinancials(submitItems, paymentMethod, liveShippingFee);
      if (submitFinancials.totalUnits < 1 || submitFinancials.totalUnits > 500) {
        setErrorMsg('الحد الأقصى للوحدات في الطلب الواحد هو 500 وحدة — يرجى تقليل الكمية والمحاولة مرة أخرى.');
        return;
      }

      const livePromoDiscount = computePromoDiscount(submitFinancials.itemsAfterRewards, validPromo);
      const finalSubtotalAfterPromo = Math.max(1, submitFinancials.itemsAfterRewards - livePromoDiscount);
      const finalLoyaltyCap = calculateMaxRedeemableForOrder(
        loyaltyAvailablePoints,
        finalSubtotalAfterPromo
      );
      const finalLoyaltyPoints =
        redeemLoyalty && finalLoyaltyCap.canRedeem ? finalLoyaltyCap.maxPoints : 0;
      const finalLoyaltyDiscount =
        redeemLoyalty && finalLoyaltyCap.canRedeem ? finalLoyaltyCap.maxDiscountEgp : 0;

      finalTotalToSubmit =
        Math.max(1, finalSubtotalAfterPromo - finalLoyaltyDiscount) + submitFinancials.codShippingFee;
      const monthlyToSubmit = calculateMonthlyAmount(finalTotalToSubmit, paymentMethod);

      const orderItemsSlice = submitFinancials.orderItems.slice(0, 30);
      const cleanBaseTotal = Math.max(0.01, Math.round(submitFinancials.baseTotal * 100) / 100);
      const orderPayload: Record<string, unknown> = {
        orderNumber,
        customerId: userUid,
        customerName: userProfile.fullName.trim().slice(0, 120),
        companyName: (userProfile.companyName || '').trim().slice(0, 140),
        detailedAddress: userProfile.detailedAddress.trim().slice(0, 400),
        phone: userProfile.phone.trim().slice(0, 25),
        email: (userProfile.email || '').trim().slice(0, 160),
        paymentMethod,
        status: 'pending',
        items: orderItemsSlice,
        totalUnits: submitFinancials.totalUnits,
        baseTotal: cleanBaseTotal,
        shippingTotal: submitFinancials.shippingTotal,
        codShippingFee: submitFinancials.codShippingFee,
        finalTotal: finalTotalToSubmit,
        monthlyInstallment: monthlyToSubmit,
        notes: notes.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (paymentMethod === 'visa') {
        orderPayload.onlinePaymentStatus = 'pending_payment';
      }

      if (paymentMethod === 'instapay_wallet') {
        orderPayload.transferChannel = transferChannel;
        orderPayload.transferReference = '';
        if (transferSenderInfo.trim()) {
          orderPayload.transferSenderInfo = transferSenderInfo.trim().slice(0, 80);
        }
        orderPayload.transferReceiptDataUrl = transferReceiptDataUrl;
        orderPayload.transferVerificationStatus = 'pending_review';
      }

      if (submitFinancials.merchantAppProfitTotal > 0) {
        orderPayload.merchantAppProfitTotal = submitFinancials.merchantAppProfitTotal;
      }

      if (validPromo && livePromoDiscount > 0) {
        orderPayload.promoCode = validPromo.code;
        orderPayload.promoDiscount = livePromoDiscount;
      }

      if (finalLoyaltyPoints > 0 && finalLoyaltyDiscount > 0) {
        orderPayload.loyaltyPointsUsed = finalLoyaltyPoints;
        orderPayload.loyaltyDiscount = finalLoyaltyDiscount;
      }

      // Commit the primary customer order first so any missing/unregistered merchant doc
      // (e.g. seeded directory restaurants) can never abort customer checkout.
      await setDoc(doc(db, 'orders', orderId), orderPayload);

      const merchantEntries = buildMerchantOrderEntries({
        orderId,
        orderNumber,
        customerId: userUid,
        orderItems: orderItemsSlice,
      });

      if (merchantEntries.length > 0) {
        await Promise.allSettled(
          merchantEntries.map((entry) =>
            setDoc(doc(db, 'merchantOrders', entry.merchantOrderId), entry.payload)
          )
        );
      }

      const mobileAccessoryItems = orderItemsSlice.filter(
        (item) => item.category === 'mobile_accessories'
      );
      if (mobileAccessoryItems.length > 0) {
        const mobUnits = mobileAccessoryItems.reduce((sum, item) => sum + item.quantity, 0);
        const mobSample = mobileAccessoryItems
          .slice(0, 2)
          .map((item) => item.name)
          .join('، ');
        void sendSanadNotification({
          recipientScope: 'mobile_accessories',
          senderUid: userUid,
          category: 'mobile_accessories',
          title: `طلب جديد في إكسسوارات المحمول #${orderNumber}`,
          body: `طلب العميل ${(userProfile.fullName || 'عميل سند').trim()} (${mobUnits} قطعة: ${mobSample}${mobileAccessoryItems.length > 2 ? '…' : ''}) بقيمة ${formatEGP(finalTotalToSubmit)} — جاهز للتنسيق مع الدليفري وتوصيل الطلب.`,
          targetPage: 'supervisor',
          targetTab: 'mobile_accessories',
          refId: orderId,
        });
      }

      if (paymentMethod === 'instapay_wallet') {
        void sendSanadNotification({
          recipientScope: 'all_supervisors',
          senderUid: userUid,
          category: 'system',
          title: `إيصال تحويل جديد لطلب المتجر #${orderNumber}`,
          body: `أرفق العميل ${(userProfile.fullName || 'عميل سند').trim()} صورة إيصال تحويل (${TRANSFER_CHANNEL_LABELS[transferChannel]}) بقيمة ${formatEGP(finalTotalToSubmit)} بانتظار المراجعة.`,
          targetPage: 'supervisor',
          refId: orderId,
        });
      }

      void logUserActivity(userUid, {
        category: 'payment',
        actionType: 'payment_success',
        title:
          paymentMethod === 'visa'
            ? `إنشاء طلب للدفع عبر Paymob — #${orderNumber}`
            : paymentMethod === 'instapay_wallet'
              ? `إرسال إيصال تحويل (${TRANSFER_CHANNEL_LABELS[transferChannel]}) — #${orderNumber}`
              : `عملية دفع وطلب ناجح — #${orderNumber}`,
        details:
          paymentMethod === 'visa'
            ? `تم تسجيل الطلب بقيمة ${formatEGP(finalTotalToSubmit)} (${financials.totalUnits} صنف) وجاري التحويل لبوابة الدفع Paymob.`
            : paymentMethod === 'instapay_wallet'
              ? `تم تسجيل الطلب بقيمة ${formatEGP(finalTotalToSubmit)} مع صورة إيصال التحويل بانتظار مراجعة المشرف.`
              : `تم اعتماد الطلب بقيمة ${formatEGP(finalTotalToSubmit)} (${financials.totalUnits} صنف) بنجاح.`,
        status: 'success',
        amountEgp: finalTotalToSubmit,
        paymentMethod,
        orderNumber,
        userProfile,
      });

      triggerHaptic('success');
      setConfirmedOrderNum(orderNumber);
      setConfirmedWasTransfer(paymentMethod === 'instapay_wallet');
      setPaymobReceiptNotice(null);
      setNotes('');
      setGpsFeedback(null);
      setAppliedPromo(null);
      setPromoInput('');
      setPromoFeedback(null);
      setRedeemLoyalty(false);
      setTransferSenderInfo('');
      setTransferReceiptDataUrl('');
      setTransferReceiptKb(0);
      setReceiptError(null);
      onClearCart();

      if (paymentMethod === 'visa') {
        const paymobRes = await createPaymobCheckoutIntention({
          orderId,
          orderNumber,
          amountEgp: finalTotalToSubmit,
          customerName: userProfile.fullName.trim(),
          email: userProfile.email.trim(),
          phone: userProfile.phone.trim(),
          address: userProfile.detailedAddress.trim(),
        });

        if (paymobRes.ok && paymobRes.checkoutUrl) {
          const safeIntentionId = (paymobRes.intentionId || `pm_${Date.now()}`).slice(0, 120);
          await updateDoc(doc(db, 'orders', orderId), {
            paymobIntentionId: safeIntentionId,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setPaymobReceiptNotice({
            type: 'redirecting',
            text: 'جاري تحويلك الآن إلى صفحة الدفع الآمن Paymob (3D-Secure) لإتمام سداد الطلب بالبطاقة...',
            checkoutUrl: paymobRes.checkoutUrl,
            mode: paymobRes.mode,
          });
          window.location.assign(paymobRes.checkoutUrl);
        } else {
          setPaymobReceiptNotice({
            type: paymobRes.errorCode === 'PAYMOB_NOT_CONFIGURED' ? 'pending_setup' : 'error',
            text:
              paymobRes.messageAr ||
              'تم حفظ طلبك بحالة «بانتظار الدفع الإلكتروني»، ويمكنك إتمام الدفع من صفحة تتبع الطلبات.',
          });
        }
      }
    } catch (err) {
      console.error(`Firestore CREATE failed at ${path}:`, err);
      const code = (err as { code?: string } | null)?.code;
      void logUserActivity(userUid, {
        category: 'payment',
        actionType: 'payment_failed',
        title: `فشل محاولة دفع للطلب #${orderNumber}`,
        details: `تعذر إتمام عملية الدفع بقيمة ${formatEGP(finalTotalToSubmit)} (${code || 'خطأ تقني'}).`,
        status: 'failed',
        amountEgp: finalTotalToSubmit,
        paymentMethod,
        orderNumber,
        userProfile,
      });
      if (code === 'permission-denied') {
        setErrorMsg(
          'تعذر إتمام الطلب — يرجى التأكد من توثيق حسابك واكتمال بيانات الملف الشخصي أو صلاحية الكوبون.'
        );
      } else if (code === 'unavailable' || code === 'deadline-exceeded') {
        setErrorMsg('انقطع الاتصال بالخادم أثناء إرسال الطلب. يرجى التحقق من الإنترنت والمحاولة مرة أخرى.');
      } else {
        setErrorMsg('تعذر إتمام الطلب حالياً. يرجى المحاولة مرة أخرى.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div dir={dir} className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={isEn ? 'Shopping Cart' : 'سلة المشتريات'}>
      <div
        className="fixed inset-0 bg-[#13202C]/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`fixed top-0 bottom-0 z-10 w-[92vw] max-w-md bg-white h-[100dvh] flex flex-col border-slate-200 shadow-2xl overflow-hidden ${
          isEn ? 'left-0 border-r' : 'right-0 border-l'
        }`}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#C86D24]" />
            <h2 className="font-display text-lg font-bold text-[#13202C]">سلة المشتريات</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrderNum(null);
              onClose();
            }}
            aria-label="إغلاق السلة"
            className="p-2 text-slate-500 hover:text-[#13202C] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart vs Recurring Shopping Lists Tab Switch */}
        {!confirmedOrderNum && (
          <div className="px-4 py-2.5 bg-[#F8F9FA] border-b border-slate-200 grid grid-cols-2 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerTab('cart')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                drawerTab === 'cart'
                  ? 'bg-[#13202C] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-[#13202C]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>السلة الحالية ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('lists')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                drawerTab === 'lists'
                  ? 'bg-[#C86D24] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-[#C86D24]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>قوائمي المتكررة ({recurringLists.length})</span>
            </button>
          </div>
        )}

        {/* Confirmed Receipt State */}
        {confirmedOrderNum ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center overflow-y-auto">
            <div
              className={`w-14 h-14 rounded-full border flex items-center justify-center mb-4 ${
                paymobReceiptNotice?.type === 'redirecting'
                  ? 'bg-sky-50 border-sky-200 text-sky-700'
                  : paymobReceiptNotice
                    ? 'bg-amber-50 border-amber-200 text-[#C86D24]'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {paymobReceiptNotice?.type === 'redirecting' ? (
                <CreditCard className="w-7 h-7" />
              ) : (
                <CheckCircle2 className="w-7 h-7" />
              )}
            </div>
            <h3 className="font-display text-xl font-bold text-[#13202C]">
              {paymobReceiptNotice?.type === 'redirecting'
                ? 'جاري التحويل لبوابة الدفع Paymob'
                : paymobReceiptNotice
                  ? 'تم تسجيل طلبك بانتظار إتمام الدفع'
                  : confirmedWasTransfer
                    ? 'تم استلام طلبك وإيصال التحويل بنجاح'
                    : 'تم استلام طلبك بنجاح'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              رقم الطلب الخاص بك هو{' '}
              <strong className="font-mono-nums text-[#13202C]">{confirmedOrderNum}</strong>.
              {paymobReceiptNotice
                ? ''
                : confirmedWasTransfer
                  ? ' سيقوم مشرف المتجر بمراجعة صورة إيصال التحويل وتأكيد السداد والبدء في التجهيز فوراً.'
                  : ' سيقوم فريق مشرفي سند بمراجعته وتأكيد التوصيل إليك.'}
            </p>
            {paymobReceiptNotice && (
              <div
                className={`mt-4 w-full rounded-xl border p-3.5 text-xs leading-relaxed text-right ${
                  paymobReceiptNotice.type === 'redirecting'
                    ? 'bg-sky-50 border-sky-200 text-sky-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <p className="font-semibold">{paymobReceiptNotice.text}</p>
                {paymobReceiptNotice.checkoutUrl && (
                  <a
                    href={paymobReceiptNotice.checkoutUrl}
                    target="_top"
                    rel="noopener noreferrer"
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#13202C] hover:bg-[#1E3142] text-white font-bold rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>اضغط هنا لفتح صفحة الدفع الآمن Paymob الآن</span>
                  </a>
                )}
              </div>
            )}
            <div className="mt-6 w-full space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrderNum(null);
                  setPaymobReceiptNotice(null);
                  onClose();
                  onGoToOrders();
                }}
                className="w-full py-3 bg-[#13202C] text-white text-sm font-semibold rounded-xl hover:bg-[#1E3142] transition-colors cursor-pointer"
              >
                متابعة حالة الطلب
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrderNum(null);
                  setPaymobReceiptNotice(null);
                  onClose();
                }}
                className="w-full py-2.5 text-sm font-medium text-slate-600 hover:text-[#13202C] cursor-pointer"
              >
                العودة للتسوق
              </button>
            </div>
          </div>
        ) : drawerTab === 'lists' ? (
          /* RECURRING SHOPPING LISTS TAB */
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <BookmarkCheck className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-sm font-bold text-[#13202C]">
                    قوائم التسوق المتكررة
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                    احفظ مشترياتك الدورية (مثل تموين الشهر أو احتياجات الأسبوع) وأعد إضافتها للسلة
                    كاملة بضغطة زر في المرات القادمة.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSaveListOpen(true);
                      setDrawerTab('cart');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#13202C] hover:bg-[#1E3142] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>حفظ السلة الحالية كقائمة ({items.length})</span>
                  </button>
                )}

                {wishlistProducts.length > 0 && (
                  <button
                    type="button"
                    disabled={savingList}
                    onClick={handleSaveWishlistAsList}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:border-[#C86D24] text-[#13202C] border border-slate-200 text-[11px] font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                    <span>
                      {savingList
                        ? 'جاري الحفظ...'
                        : `حفظ المفضلة كقائمة (${wishlistProducts.length})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {listFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  listFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {listFeedback.text}
              </div>
            )}

            {!userUid ? (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-center space-y-3">
                <p className="text-xs text-amber-950 leading-relaxed">
                  سجّل دخولك لحفظ قوائم التسوق المتكررة والوصول إليها من أي جهاز بضغطة زر.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAuth();
                  }}
                  className="px-5 py-2 bg-[#13202C] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  تسجيل الدخول
                </button>
              </div>
            ) : recurringLists.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-7 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="font-display text-sm font-bold text-[#13202C]">
                  لا توجد قوائم تسوق متكررة محفوظة بعد
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  أضف منتجاتك المفضلة إلى السلة ثم اضغط «حفظ السلة كقائمة متكررة» لإعادة طلبها
                  بضغطة زر في أي وقت.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('cart');
                    if (items.length === 0) onClose();
                  }}
                  className="px-4 py-2 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] transition-colors cursor-pointer"
                >
                  {items.length > 0 ? 'العودة للسلة لحفظ القائمة' : 'تصفح المنتجات الآن'}
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {recurringLists.map((list) => {
                  const { total, availableCount } = estimateListLiveTotal(list);
                  const isRenaming = renamingListId === list.id;
                  const isDeleting = confirmDeleteListId === list.id;
                  const isBusy = updatingListId === list.id;

                  return (
                    <div
                      key={list.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {isRenaming ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                maxLength={80}
                                className="flex-1 text-xs px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded-lg focus:outline-none focus:border-[#C86D24]"
                              />
                              <button
                                type="button"
                                disabled={isBusy || renameDraft.trim().length < 2}
                                onClick={() => handleSaveRenameList(list)}
                                className="px-2.5 py-1.5 bg-[#13202C] text-white text-[11px] font-bold rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingListId(null);
                                  setRenameDraft('');
                                }}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <h4 className="font-display text-sm font-bold text-[#13202C] truncate">
                              {list.name}
                            </h4>
                          )}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            <span className="font-mono-nums">{list.items.length} صنف</span>
                            <span>·</span>
                            <span className="font-mono-nums font-bold text-[#C86D24]">
                              {availableCount > 0 ? formatEGP(total) : 'غير متاح حالياً'}
                            </span>
                            {availableCount < list.items.length && (
                              <span className="text-amber-700 font-semibold">
                                ({list.items.length - availableCount} غير متوفر)
                              </span>
                            )}
                          </div>
                        </div>

                        {!isRenaming && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingListId(list.id);
                                setRenameDraft(list.name);
                                setConfirmDeleteListId(null);
                              }}
                              title="تعديل اسم القائمة"
                              aria-label={`تعديل اسم قائمة ${list.name}`}
                              className="p-1.5 text-slate-500 hover:text-[#C86D24] bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteListId(isDeleting ? null : list.id);
                                setRenamingListId(null);
                              }}
                              title="حذف القائمة"
                              aria-label={`حذف قائمة ${list.name}`}
                              className="p-1.5 text-slate-500 hover:text-rose-600 bg-[#F8F9FA] border border-slate-200 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Preview Items */}
                      <div className="flex flex-wrap gap-1.5">
                        {list.items.slice(0, 6).map((item, idx) => {
                          const liveProd = productsById.get(item.productId);
                          const outOfStock = !liveProd || liveProd.stock <= 0;
                          return (
                            <span
                              key={`${item.productId}_${idx}`}
                              className={`text-[11px] px-2 py-0.5 rounded-md border ${
                                outOfStock
                                  ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                                  : 'bg-[#F8F9FA] text-slate-700 border-slate-200/80'
                              }`}
                            >
                              {item.name} ×{item.quantity}
                              {item.weightKg ? ` (${item.unitLabel})` : ''}
                            </span>
                          );
                        })}
                        {list.items.length > 6 && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold">
                            +{list.items.length - 6} أخرى
                          </span>
                        )}
                      </div>

                      {isDeleting && (
                        <div className="flex items-center justify-between gap-2 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                          <span className="text-[11px] font-semibold text-rose-800">
                            تأكيد حذف هذه القائمة المتكررة؟
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteRecurringList(list)}
                              className="px-2.5 py-1 bg-rose-600 text-white text-[11px] font-bold rounded hover:bg-rose-700 cursor-pointer"
                            >
                              حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteListId(null)}
                              className="px-2 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Primary Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={availableCount === 0}
                          onClick={() => handleReorderListNow(list)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold rounded-lg disabled:opacity-45 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إضافة القائمة للسلة بضغطة زر</span>
                        </button>

                        {items.length > 0 && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOverwriteListWithCart(list)}
                            title="تحديث القائمة بمنتجات السلة الحالية"
                            className="inline-flex items-center gap-1 py-2.5 px-2.5 bg-[#F8F9FA] hover:bg-slate-100 text-[#13202C] border border-slate-200 text-[11px] font-semibold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-[#C86D24]" />
                            <span>تحديث بالسلة</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-between gap-5">
            <CartRewardProgressBar reward={financials.reward} />

            {listFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  listFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {listFeedback.text}
              </div>
            )}

            <div className="flex-1 py-4 flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#13202C]">السلة فارغة حالياً</h3>
              <p className="mt-1.5 text-sm text-slate-500 max-w-xs">
                أضف المنتجات التي تحتاجها من الأقسام المتنوعة أو أعد طلب إحدى قوائمك المتكررة بضغطة
                زر.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-6 py-2.5 bg-[#13202C] text-white text-sm font-semibold rounded-lg hover:bg-[#1E3142] transition-colors cursor-pointer"
              >
                تصفح المنتجات
              </button>
            </div>

            {/* Quick 1-Click Reorder of Saved Recurring Lists Directly in Empty Cart */}
            {recurringLists.length > 0 && (
              <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                    <BookmarkCheck className="w-4 h-4 text-[#C86D24]" />
                    <span>إعادة طلب سريع من قوائمك المتكررة</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('lists')}
                    className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    عرض الكل
                  </button>
                </div>
                <div className="space-y-2">
                  {recurringLists.slice(0, 3).map((list) => {
                    const { total, availableCount } = estimateListLiveTotal(list);
                    return (
                      <div
                        key={list.id}
                        className="bg-white border border-slate-200 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#13202C] truncate">
                            {list.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-nums">
                            {list.items.length} صنف · {formatEGP(total)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={availableCount === 0}
                          onClick={() => handleReorderListNow(list)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold rounded-lg disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>أضف للسلة</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Compact Top Checkout Overview: Total Price · Delivery ETA · Shipping */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#13202C] text-white border border-slate-800">
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-300 truncate">الإجمالي النهائي</div>
                  <div className="font-mono-nums text-sm font-extrabold text-[#FCD34D] truncate">
                    {formatEGP(netFinalTotal)}
                  </div>
                </div>
                <div className="min-w-0 border-r border-white/15 pr-2">
                  <div className="text-[10px] text-slate-300 truncate">مدة التوصيل</div>
                  <div className="font-mono-nums text-xs font-extrabold text-white truncate flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-[#F59E0B] shrink-0" />
                    <span className="truncate">{isEn ? deliveryEta.labelEn : deliveryEta.labelAr}</span>
                  </div>
                </div>
                <div className="min-w-0 border-r border-white/15 pr-2">
                  <div className="text-[10px] text-slate-300 truncate">الشحن والتوصيل</div>
                  <div className="font-mono-nums text-xs font-extrabold text-emerald-300 truncate mt-0.5">
                    {storeShipping.shippingFeeEgp === 0
                      ? 'مجاني'
                      : formatEGP(storeShipping.shippingFeeEgp)}
                  </div>
                </div>
              </div>

              {listFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border flex items-center justify-between gap-2 ${
                    listFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <span>{listFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setListFeedback(null)}
                    aria-label="إغلاق الرسالة"
                    className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Items List — Direct Final Prices Only */}
              <div className="space-y-3">
                {items.map(
                  ({
                    cartKey,
                    product,
                    quantity,
                    weightKg,
                    selectedUnitLabel,
                    selectedSize,
                    selectedAddons,
                  }) => {
                    const weightBased = isWeightBasedProduct(product);
                    const activeWeight = weightBased ? weightKg ?? 1 : 1;
                    const extrasBase = computeMealExtrasBasePrice(selectedSize, selectedAddons);
                    const unitFinal = calculateFinalUnitPrice(
                      product.basePrice * activeWeight + extrasBase,
                      paymentMethod
                    );
                    return (
                      <div
                        key={cartKey}
                        className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0"
                      >
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-[#13202C] line-clamp-1">
                            {product.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {selectedUnitLabel || product.unitLabel}
                          </div>
                          {(selectedSize || (selectedAddons && selectedAddons.length > 0)) && (
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {selectedSize && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-[#13202C]">
                                  الحجم: {selectedSize.label}
                                </span>
                              )}
                              {selectedAddons &&
                                selectedAddons.map((addon) => (
                                  <span
                                    key={addon.label}
                                    className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-[#9A4E12]"
                                  >
                                    + {addon.label}
                                  </span>
                                ))}
                            </div>
                          )}

                        {weightBased && (
                          <div className="mt-1.5 grid grid-cols-4 gap-1">
                            {WEIGHT_OPTIONS.map((opt) => {
                              const isCurrent = activeWeight === opt.kg;
                              return (
                                <button
                                  key={opt.kg}
                                  type="button"
                                  onClick={() => onChangeItemWeight(cartKey, opt.kg)}
                                  className={`py-1 px-1 text-[10px] font-semibold rounded border transition-colors whitespace-nowrap cursor-pointer ${
                                    isCurrent
                                      ? 'bg-[#13202C] text-white border-[#13202C]'
                                      : 'bg-[#F8F9FA] text-slate-600 border-slate-200 hover:border-[#C86D24]'
                                  }`}
                                >
                                  {opt.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-md bg-[#F8F9FA]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(cartKey, quantity - 1)}
                              aria-label="تقليل"
                              className="p-1.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 font-mono-nums text-xs font-bold text-[#13202C]">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(cartKey, Math.min(product.stock || 99, quantity + 1))
                              }
                              aria-label="زيادة"
                              className="p-1.5 text-slate-600 hover:text-[#13202C] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono-nums text-sm font-bold text-[#13202C]">
                              {formatEGP(unitFinal * quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(cartKey)}
                              aria-label="إزالة المنتج"
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2.5 pt-3 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#13202C]">
                    {hasCompanyAffiliation ? 'اختر طريقة السداد' : 'طريقة السداد المتاحة'}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                      storeShipping.shippingFeeEgp === 0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-[#9A4E12] border-amber-200'
                    }`}
                  >
                    <Truck className="w-3 h-3 shrink-0" />
                    <span>
                      {storeShipping.shippingFeeEgp === 0
                        ? 'شحن وتوصيل مجاني (0 ج.م)'
                        : `+ ${formatEGP(storeShipping.shippingFeeEgp)} مصاريف التوصيل لجميع طرق الدفع`}
                    </span>
                  </span>
                </div>
                <div className="space-y-2">
                  {visiblePaymentOptions.map((method) => {
                    const preview = calculateCartFinancials(
                      items,
                      method,
                      storeShipping.shippingFeeEgp
                    );
                    const previewPromoDisc = computePromoDiscount(
                      preview.itemsAfterRewards,
                      appliedPromo
                    );
                    const previewNetTotal =
                      Math.max(1, preview.itemsAfterRewards - previewPromoDisc) +
                      preview.codShippingFee;
                    const previewMonthly = calculateMonthlyAmount(previewNetTotal, method);
                    const isSelected = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => onChangePaymentMethod(method)}
                        className={`w-full flex items-center justify-between gap-2 p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#13202C] text-white border-[#13202C]'
                            : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#C86D24] border-[#C86D24] text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                              <span>{PAYMENT_METHOD_LABELS[method].label}</span>
                              {method === 'instapay_wallet' && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                    isSelected
                                      ? 'bg-indigo-400/25 text-indigo-100 border border-indigo-300/40'
                                      : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                                  }`}
                                >
                                  <Smartphone className="w-2.5 h-2.5" />
                                  <span>مراجعة إيصال التحويل</span>
                                </span>
                              )}
                              {method === 'visa' && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                    isSelected
                                      ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  <ShieldCheck className="w-2.5 h-2.5" />
                                  <span>
                                    {paymobStatus?.configured
                                      ? paymobStatus.mode === 'test'
                                        ? 'Paymob وضع تجريبي'
                                        : 'Paymob 3D-Secure'
                                      : 'Paymob (قريباً عند التفعيل)'}
                                  </span>
                                </span>
                              )}
                              {(method === 'salary' || method === 'installment3') && !isVerifiedEmployee ? (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                    isSelected
                                      ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>يتطلب توثيق</span>
                                </span>
                              ) : null}
                            </div>
                            {method === 'cod' && (
                              <div
                                className={`text-[11px] mt-0.5 inline-flex items-center gap-1 font-semibold ${
                                  isSelected ? 'text-amber-300' : 'text-[#C86D24]'
                                }`}
                              >
                                <Truck className="w-3 h-3 shrink-0" />
                                <span>
                                  الدفع نقداً للمندوب عند استلام الطلب
                                  {storeShipping.shippingFeeEgp > 0
                                    ? ` · شامل ${formatEGP(storeShipping.shippingFeeEgp)} توصيل`
                                    : ' · توصيل مجاني'}
                                </span>
                              </div>
                            )}
                            {method === 'instapay_wallet' && (
                              <div
                                className={`text-[11px] mt-0.5 inline-flex items-center gap-1 font-semibold ${
                                  isSelected ? 'text-indigo-200' : 'text-indigo-700'
                                }`}
                              >
                                <Wallet className="w-3 h-3 shrink-0" />
                                <span>
                                  إنستا باي / فودافون / أورنج / اتصالات / WE
                                  {storeShipping.shippingFeeEgp > 0
                                    ? ` · شامل ${formatEGP(storeShipping.shippingFeeEgp)} توصيل`
                                    : ' · توصيل مجاني'}
                                </span>
                              </div>
                            )}
                            {method === 'visa' && (
                              <div
                                className={`text-[11px] mt-0.5 inline-flex items-center gap-1 font-semibold ${
                                  isSelected ? 'text-emerald-300' : 'text-emerald-700'
                                }`}
                              >
                                <CreditCard className="w-3 h-3 shrink-0" />
                                <span>
                                  دفع فوري وآمن بالبطاقة البنكية
                                  {storeShipping.shippingFeeEgp > 0
                                    ? ` · شامل ${formatEGP(storeShipping.shippingFeeEgp)} توصيل`
                                    : ' · توصيل مجاني'}
                                </span>
                              </div>
                            )}
                            {method === 'installment3' && (
                              <div
                                className={`text-[11px] mt-0.5 ${
                                  isSelected ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {formatEGP(previewMonthly)} شهرياً × 3 شهور
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="font-mono-nums text-xs font-bold whitespace-nowrap">
                          {formatEGP(previewNetTotal)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* InstaPay & E-Wallet Transfer Details + Receipt Upload Box */}
                {paymentMethod === 'instapay_wallet' && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                        <Smartphone className="w-4 h-4 text-indigo-700" />
                        <span>بيانات التحويل وإرفاق صورة الإيصال</span>
                      </div>
                      <span className="font-mono-nums text-xs font-extrabold text-indigo-900 bg-white border border-indigo-200 px-2 py-0.5 rounded-md">
                        المطلوب: {formatEGP(netFinalTotal)}
                      </span>
                    </div>

                    {/* Store Destination Accounts */}
                    {!storePaymentAccounts.isConfigured ? (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
                        <div className="font-bold">
                          حسابات إنستا باي والمحافظ قيد التفعيل من إدارة الموقع
                        </div>
                        <p className="text-[11px] text-amber-900/90 leading-relaxed">
                          لم يقم مالك الموقع بحفظ أرقام التحويل الرسمية بعد، لذلك لا نعرض أي أرقام افتراضية حفاظاً على أموالك. يرجى اختيار «كاش عند الاستلام» أو الدفع بالفيزا مؤقتاً.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 text-xs">
                        <div className="bg-white border border-indigo-200/80 rounded-lg p-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-indigo-700">
                              عنوان إنستا باي (InstaPay) — {storePaymentAccounts.instapayAccountName}
                            </div>
                            <div
                              className="font-mono-nums text-xs font-extrabold text-[#13202C] truncate mt-0.5"
                              dir="ltr"
                            >
                              {storePaymentAccounts.instapayHandle}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(storePaymentAccounts.instapayHandle);
                                setCopiedAccountField('instapay');
                                window.setTimeout(() => setCopiedAccountField(null), 1600);
                              } catch {
                                // ignore clipboard errors
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-md cursor-pointer shrink-0"
                          >
                            {copiedAccountField === 'instapay' ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-700" />
                                <span>تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="bg-white border border-indigo-200/80 rounded-lg p-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-indigo-700">
                              المحفظة الإلكترونية ({storePaymentAccounts.walletProviderLabel})
                            </div>
                            <div
                              className="font-mono-nums text-xs font-extrabold text-[#13202C] mt-0.5"
                              dir="ltr"
                            >
                              {storePaymentAccounts.walletNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(storePaymentAccounts.walletNumber);
                                setCopiedAccountField('wallet');
                                window.setTimeout(() => setCopiedAccountField(null), 1600);
                              } catch {
                                // ignore clipboard errors
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-md cursor-pointer shrink-0"
                          >
                            {copiedAccountField === 'wallet' ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-700" />
                                <span>تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Transfer Channel Selector */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-[#13202C]">
                        وسيلة التحويل المستخدمة *
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {TRANSFER_CHANNELS.map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setTransferChannel(ch)}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                              transferChannel === ch
                                ? 'bg-[#13202C] text-white border-[#13202C]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
                            }`}
                          >
                            {TRANSFER_CHANNEL_LABELS[ch]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Sender Info */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        رقم المحفظة أو حساب إنستا باي المحوّل منه (اختياري)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={transferSenderInfo}
                        onChange={(e) => setTransferSenderInfo(e.target.value)}
                        maxLength={80}
                        placeholder="مثال: 010xxxxxxxx أو user@instapay"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                      />
                    </div>

                    {/* Transfer Receipt Screenshot Upload */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-[#13202C]">
                        صورة إيصال التحويل (سكرين شوت للإيصال) *
                      </label>
                      {transferReceiptDataUrl ? (
                        <div className="bg-white border border-emerald-200 rounded-xl p-2.5 flex items-center gap-3">
                          <img
                            src={transferReceiptDataUrl}
                            alt="معاينة إيصال التحويل"
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>تم إرفاق صورة الإيصال</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 font-mono-nums">
                              الحجم بعد الضغط: {transferReceiptKb} KB
                            </div>
                            <div className="mt-1.5 flex items-center gap-2">
                              <label className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-md cursor-pointer hover:bg-indigo-100">
                                <Upload className="w-3 h-3" />
                                <span>تغيير الصورة</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    setUploadingReceipt(true);
                                    setReceiptError(null);
                                    try {
                                      const { dataUrl, sizeKb } = await compressImageFileToDataUrl(
                                        file,
                                        95000
                                      );
                                      setTransferReceiptDataUrl(dataUrl);
                                      setTransferReceiptKb(sizeKb);
                                      setErrorMsg(null);
                                    } catch (err) {
                                      setReceiptError(
                                        err instanceof Error
                                          ? err.message
                                          : 'تعذر معالجة صورة الإيصال.'
                                      );
                                    } finally {
                                      setUploadingReceipt(false);
                                    }
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setTransferReceiptDataUrl('');
                                  setTransferReceiptKb(0);
                                }}
                                className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                              >
                                حذف
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-1.5 p-4 bg-white border-2 border-dashed border-indigo-300 hover:border-indigo-500 rounded-xl text-center cursor-pointer transition-colors">
                          <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center">
                            {uploadingReceipt ? (
                              <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                              <ImageIcon className="w-4 h-4" />
                            )}
                          </div>
                          <div className="text-xs font-bold text-[#13202C]">
                            {uploadingReceipt
                              ? 'جاري ضغط وتجهيز صورة الإيصال...'
                              : 'اضغط لرفع صورة إيصال التحويل أو التقاطها'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            JPG / PNG / WebP — تُضغط تلقائياً لتصل للمشرف بوضوح وسرعة
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingReceipt}
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingReceipt(true);
                              setReceiptError(null);
                              try {
                                const { dataUrl, sizeKb } = await compressImageFileToDataUrl(
                                  file,
                                  95000
                                );
                                setTransferReceiptDataUrl(dataUrl);
                                setTransferReceiptKb(sizeKb);
                                setErrorMsg(null);
                              } catch (err) {
                                setReceiptError(
                                  err instanceof Error
                                    ? err.message
                                    : 'تعذر معالجة صورة الإيصال.'
                                );
                              } finally {
                                setUploadingReceipt(false);
                              }
                            }}
                          />
                        </label>
                      )}
                      {receiptError && (
                        <p className="text-[11px] font-semibold text-rose-700">{receiptError}</p>
                      )}
                    </div>
                  </div>
                )}

                {!hasCompanyAffiliation && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between gap-2.5 leading-relaxed">
                    <span>
                      متاح <strong className="text-[#13202C]">الدفع عند الاستلام</strong> أو{' '}
                      <strong className="text-[#13202C]">إنستا باي / المحافظ الإلكترونية</strong> أو{' '}
                      <strong className="text-[#13202C]">الفيزا</strong> بدون حد ائتماني للحسابات
                      غير المرتبطة بشركة.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToAuth();
                      }}
                      className="px-2.5 py-1 bg-white border border-slate-300 text-[#13202C] hover:border-[#C86D24] hover:text-[#C86D24] text-[11px] font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {userProfile ? 'ربط بشركة' : 'تسجيل الدخول'}
                    </button>
                  </div>
                )}

                {creditBlockedNoCompany && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5">
                    <div className="flex items-start gap-2 leading-relaxed">
                      <Lock className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                      <span>
                        حسابك مسجّل <strong>بدون شركة (عميل فردي)</strong> — يمكنك التسوق وطلب جميع
                        المنتجات بحرية بـ <strong>كاش عند الاستلام</strong> أو{' '}
                        <strong>إنستا باي / المحافظ الإلكترونية</strong> أو <strong>الفيزا</strong>{' '}
                        بدون حد ائتماني. لتفعيل الدفع عند المرتب أو التقسيط، أضف اسم شركتك في حسابك أولاً.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onChangePaymentMethod('instapay_wallet');
                          setErrorMsg(null);
                        }}
                        className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        الدفع بإنستا باي / محفظة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangePaymentMethod('visa');
                          setErrorMsg(null);
                        }}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        الدفع بالفيزا
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangePaymentMethod('cod');
                          setErrorMsg(null);
                        }}
                        className="px-3 py-1.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        كاش عند الاستلام
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoToAuth();
                        }}
                        className="px-3 py-1.5 bg-white border border-amber-300 text-amber-950 text-[11px] font-semibold rounded-lg hover:bg-amber-100/60 transition-colors cursor-pointer"
                      >
                        إضافة اسم الشركة بحسابي
                      </button>
                    </div>
                  </div>
                )}

                {creditBlockedUnverified && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5">
                    <div className="flex items-start gap-2 leading-relaxed">
                      <ShieldCheck className="w-4 h-4 text-[#C86D24] shrink-0 mt-0.5" />
                      <span>
                        {employeeVerificationStatus === 'pending'
                          ? 'طلب توثيق حسابك قيد المراجعة الآن. يمكنك إتمام هذا الطلب فوراً بـ «كاش عند الاستلام» أو «إنستا باي / المحافظ» أو «الفيزا»، أو الانتظار لحين اعتماد التوثيق.'
                          : 'لتفعيل «الدفع عند المرتب» أو «التقسيط على 3 شهور»، يرجى توثيق حسابك مرة واحدة فقط بصورة البطاقة الشخصية وكارنيه العمل.'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoToVerify();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {employeeVerificationStatus === 'pending'
                            ? 'متابعة حالة التوثيق'
                            : 'وثّق حسابك الآن'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangePaymentMethod('cod')}
                        className="px-3 py-1.5 bg-white border border-amber-300 text-amber-950 text-[11px] font-semibold rounded-lg hover:bg-amber-100/60 transition-colors cursor-pointer"
                      >
                        التبديل للدفع عند الاستلام
                      </button>
                    </div>
                  </div>
                )}

                {isCreditPayment && hasCompanyAffiliation && isVerifiedEmployee && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                      exceedsAvailableCredit
                        ? 'bg-rose-50 border-rose-300 text-rose-950'
                        : 'bg-emerald-50/70 border-emerald-200 text-[#13202C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            exceedsAvailableCredit ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        />
                        <span>
                          {resolvedLimit.source === 'employee'
                            ? 'حدك الائتماني المتجدد المخصص'
                            : 'حدك الائتماني المتجدد'}
                        </span>
                      </span>
                      <span className="font-mono-nums font-extrabold">
                        المتاح الآن:{' '}
                        <span
                          className={
                            exceedsAvailableCredit ? 'text-rose-700' : 'text-emerald-700'
                          }
                        >
                          {formatEGP(creditSummary.availableCredit)}
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono-nums">
                      <div className="bg-white/85 border border-slate-200/80 rounded-lg px-2 py-1.5">
                        <div className="text-[10px] text-slate-500">إجمالي الحد</div>
                        <div className="font-bold text-[#13202C]">
                          {formatEGP(creditSummary.totalLimit)}
                        </div>
                      </div>
                      <div className="bg-white/85 border border-slate-200/80 rounded-lg px-2 py-1.5">
                        <div className="text-[10px] text-slate-500">المستخدم حالياً</div>
                        <div className="font-bold text-[#C86D24]">
                          {formatEGP(creditSummary.usedCredit)}
                        </div>
                      </div>
                      <div className="bg-white/85 border border-slate-200/80 rounded-lg px-2 py-1.5">
                        <div className="text-[10px] text-slate-500">المتبقي بعد الطلب</div>
                        <div className="font-bold text-emerald-700">
                          {exceedsAvailableCredit
                            ? 'غير كافٍ'
                            : formatEGP(projectedRemainingAfterOrder)}
                        </div>
                      </div>
                    </div>

                    {creditSummary.restoredCredit > 0 && (
                      <div className="text-[11px] font-semibold text-emerald-800">
                        ✓ تم تجديد حدك بمبلغ{' '}
                        <strong className="font-mono-nums">
                          {formatEGP(creditSummary.restoredCredit)}
                        </strong>{' '}
                        من الأقساط المسددة سابقاً.
                      </div>
                    )}

                    <p className="text-[11px] leading-relaxed text-slate-600">
                      ينزل رصيدك المتاح بقيمة الطلب عند الشراء، ومع سداد كل قسط (الأول ثم الثاني ثم
                      الثالث) يعود مبلغ القسط مباشرة لرصيدك المتاح تلقائياً.
                    </p>
                  </div>
                )}
              </div>

              {/* Compact Collapsible Helper Tools & Suggestions (Collapsed by Default to Reduce Clutter) */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500">
                    أدوات مساعدة وخصومات (اختياري)
                  </span>
                  {activeHelperTool !== 'none' && (
                    <button
                      type="button"
                      onClick={() => setActiveHelperTool('none')}
                      className="text-[11px] font-semibold text-slate-400 hover:text-[#13202C] cursor-pointer"
                    >
                      إخفاء
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveHelperTool((prev) => (prev === 'promo' ? 'none' : 'promo'))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeHelperTool === 'promo' || appliedPromo
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    <Tag className="w-3 h-3 shrink-0" />
                    <span>{appliedPromo ? `كوبون: ${appliedPromo.code}` : 'كود خصم'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveHelperTool((prev) => (prev === 'loyalty' ? 'none' : 'loyalty'))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeHelperTool === 'loyalty' || (redeemLoyalty && loyaltyCap.canRedeem)
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>
                      {redeemLoyalty && loyaltyCap.canRedeem
                        ? `نقاط (-${formatEGP(loyaltyCap.maxDiscountEgp)})`
                        : 'نقاط الولاء'}
                    </span>
                  </button>

                  {onAddToCart && items.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveHelperTool((prev) => (prev === 'assistant' ? 'none' : 'assistant'))
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        activeHelperTool === 'assistant'
                          ? 'bg-[#C86D24] text-white border-[#C86D24]'
                          : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>اقتراحات ذكية</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setActiveHelperTool((prev) => (prev === 'rewards' ? 'none' : 'rewards'))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeHelperTool === 'rewards'
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    <Truck className="w-3 h-3 shrink-0" />
                    <span>مكافآت السلة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveHelperTool((prev) => (prev === 'extras' ? 'none' : 'extras'))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeHelperTool === 'extras'
                        ? 'bg-[#13202C] text-white border-[#13202C]'
                        : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    <Bookmark className="w-3 h-3 shrink-0" />
                    <span>قائمة / تذكير</span>
                  </button>
                </div>

                {/* Expanded Tool: Promo Code */}
                {activeHelperTool === 'promo' && (
                  <div className="p-3 rounded-xl bg-[#F8F9FA] border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                        <Tag className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>كود الخصم / كوبون الشركة</span>
                      </span>
                      {appliedPromo && (
                        <button
                          type="button"
                          onClick={handleRemovePromoCode}
                          className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                        >
                          إزالة الكوبون
                        </button>
                      )}
                    </div>

                    {appliedPromo ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono-nums font-bold text-emerald-900">
                            {appliedPromo.code}
                          </span>
                          <span className="text-emerald-700 mr-1.5">
                            (
                            {appliedPromo.discountType === 'percent'
                              ? `خصم ${appliedPromo.discountValue}%`
                              : `خصم ${formatEGP(appliedPromo.discountValue)}`}
                            )
                          </span>
                        </div>
                        <span className="font-mono-nums font-bold text-emerald-800 whitespace-nowrap">
                          - {formatEGP(activePromoDiscount)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyPromoCode();
                            }
                          }}
                          maxLength={24}
                          dir="ltr"
                          placeholder="SANAD10"
                          className="flex-1 font-mono-nums text-xs text-right uppercase px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                        />
                        <button
                          type="button"
                          disabled={promoLoading || !promoInput.trim()}
                          onClick={handleApplyPromoCode}
                          className="px-4 py-2 bg-[#13202C] text-white text-xs font-semibold rounded-lg hover:bg-[#C86D24] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {promoLoading ? 'جاري...' : 'تطبيق'}
                        </button>
                      </div>
                    )}

                    {promoFeedback && (
                      <p
                        className={`text-[11px] font-medium ${
                          promoFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {promoFeedback.text}
                      </p>
                    )}
                  </div>
                )}

                {/* Expanded Tool: Loyalty Points */}
                {activeHelperTool === 'loyalty' && (
                  <div className="p-3 rounded-xl bg-[#F8F9FA] border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                        <Award className="w-4 h-4 text-[#C86D24]" />
                        <span>{isEn ? 'Sanad Loyalty Points' : 'نقاط سند للولاء'}</span>
                      </div>
                      {onGoToLoyalty && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onGoToLoyalty();
                          }}
                          className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                        >
                          {isEn ? 'Points & Referrals' : 'إدارة النقاط والإحالة'}
                        </button>
                      )}
                    </div>

                    {userUid ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600">
                            {isEn ? 'Available balance' : 'رصيدك المتاح'}
                          </span>
                          <span className="font-mono-nums font-extrabold text-[#13202C]">
                            {loyaltyAvailablePoints.toLocaleString('en-US')}{' '}
                            {isEn ? 'pts' : 'نقطة'} (
                            {formatEGP(pointsToEgp(loyaltyAvailablePoints))})
                          </span>
                        </div>

                        {loyaltyCap.canRedeem ? (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
                            <div className="text-[11px] text-slate-700 leading-snug">
                              {redeemLoyalty ? (
                                <span className="font-bold text-emerald-800">
                                  سيتم خصم {formatEGP(loyaltyCap.maxDiscountEgp)} باستخدام{' '}
                                  {loyaltyCap.maxPoints.toLocaleString('en-US')} نقطة
                                </span>
                              ) : (
                                <span>
                                  استبدل {loyaltyCap.maxPoints.toLocaleString('en-US')} نقطة لخصم{' '}
                                  {formatEGP(loyaltyCap.maxDiscountEgp)}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setRedeemLoyalty((prev) => !prev);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                redeemLoyalty
                                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                  : 'bg-[#13202C] hover:bg-[#C86D24] text-white'
                              }`}
                            >
                              {redeemLoyalty ? 'مُفعّل ✓' : 'استبدال'}
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            {loyaltyAvailablePoints < LOYALTY_CONFIG.minRedeemPoints
                              ? `تحتاج ${(LOYALTY_CONFIG.minRedeemPoints - loyaltyAvailablePoints).toLocaleString('en-US')} نقطة إضافية لتفعيل الخصم الفوري.`
                              : 'يمكن استبدال النقاط حتى 25% من قيمة الطلب بحد أدنى 5 ج.م.'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        سجّل دخولك لتكسب +{expectedEarnedPoints} نقطة ولاء على هذا الطلب وتستبدلها بخصم فوري.
                      </p>
                    )}
                  </div>
                )}

                {/* Expanded Tool: Smart Assistant */}
                {activeHelperTool === 'assistant' && onAddToCart && items.length > 0 && (
                  <CartSmartAssistant
                    open={open && drawerTab === 'cart'}
                    items={items}
                    products={products}
                    paymentMethod={paymentMethod}
                    reward={financials.reward}
                    onAddProduct={onAddToCart}
                  />
                )}

                {/* Expanded Tool: Cart Rewards Progress */}
                {activeHelperTool === 'rewards' && (
                  <CartRewardProgressBar reward={financials.reward} />
                )}

                {/* Expanded Tool: Recurring List & 24h Reminder */}
                {activeHelperTool === 'extras' && (
                  <div className="space-y-2.5 p-3 rounded-xl bg-[#F8F9FA] border border-slate-200">
                    {!saveListOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (!userUid) {
                            onClose();
                            onGoToAuth();
                            return;
                          }
                          setSaveListOpen(true);
                          setListFeedback(null);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 bg-white hover:bg-amber-50 border border-dashed border-[#C86D24]/60 text-[#13202C] hover:text-[#C86D24] text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#C86D24]" />
                        <span>حفظ السلة كقائمة تسوق متكررة</span>
                      </button>
                    ) : (
                      <form
                        onSubmit={handleSaveCartAsList}
                        className="bg-amber-50/60 border border-amber-200 rounded-lg p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                            <BookmarkCheck className="w-3.5 h-3.5 text-[#C86D24]" />
                            <span>تسمية القائمة</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSaveListOpen(false)}
                            className="text-[11px] font-semibold text-slate-500 cursor-pointer"
                          >
                            إغلاق
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {PRESET_LIST_NAMES.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setNewListName(preset)}
                              className={`px-2 py-1 text-[10px] font-semibold rounded border cursor-pointer ${
                                newListName === preset
                                  ? 'bg-[#13202C] text-white border-[#13202C]'
                                  : 'bg-white text-slate-700 border-slate-200'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={80}
                            value={newListName}
                            onChange={(e) => setNewListName(e.target.value)}
                            placeholder="مثال: مشتريات الشهر"
                            className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                          />
                          <button
                            type="submit"
                            disabled={savingList || newListName.trim().length < 2}
                            className="px-3 py-1.5 bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 cursor-pointer"
                          >
                            {savingList ? 'جاري...' : 'حفظ'}
                          </button>
                        </div>
                      </form>
                    )}

                    {onToggleAbandonedCartReminder && (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <BellRing className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-[#13202C]">
                                تذكير السلة المتروكة (24 ساعة)
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {abandonedCartReminderEnabled
                                  ? abandonedCartStatusText || 'مُفعّل تلقائياً'
                                  : 'متوقف حالياً'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            dir="ltr"
                            aria-checked={abandonedCartReminderEnabled}
                            aria-label="تفعيل تذكير السلة المتروكة"
                            onClick={() => {
                              const next = !abandonedCartReminderEnabled;
                              onToggleAbandonedCartReminder(next);
                              setCartReminderFeedback(
                                next ? 'تم تفعيل التذكير.' : 'تم إيقاف التذكير.'
                              );
                            }}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                              abandonedCartReminderEnabled ? 'bg-[#C86D24]' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                abandonedCartReminderEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </div>
                        {abandonedCartReminderEnabled && onTestAbandonedCartNotification && (
                          <button
                            type="button"
                            disabled={testingCartReminder}
                            onClick={async () => {
                              setTestingCartReminder(true);
                              setCartReminderFeedback(null);
                              try {
                                const statusMsg = await onTestAbandonedCartNotification();
                                setCartReminderFeedback(statusMsg);
                              } finally {
                                setTestingCartReminder(false);
                              }
                            }}
                            className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                          >
                            {testingCartReminder ? 'جاري الإرسال...' : 'تجربة إشعار التذكير الآن'}
                          </button>
                        )}
                        {cartReminderFeedback && (
                          <p className="text-[10px] text-slate-600">{cartReminderFeedback}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Customer Delivery Preview or Login Prompt */}
              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#13202C]">بيانات التوصيل والعميل</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToAuth();
                    }}
                    className="text-xs font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    {profileComplete ? 'تعديل البيانات' : 'تسجيل / إكمال البيانات'}
                  </button>
                </div>

                {profileComplete && userProfile ? (
                  <div className="p-3.5 rounded-xl bg-[#F8F9FA] border border-slate-200 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-[#13202C]">{userProfile.fullName}</div>
                    {userProfile.companyName?.trim() ? (
                      <div>الشركة: {userProfile.companyName}</div>
                    ) : (
                      <div className="text-slate-500">
                        نوع الحساب: عميل فردي (كاش · إنستا باي / محافظ · فيزا)
                      </div>
                    )}
                    <div>العنوان: {userProfile.detailedAddress}</div>
                    <div dir="ltr" className="text-right font-mono-nums">
                      {userProfile.phone}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                    لإتمام الطلب، يرجى تسجيل الدخول وإدخال العنوان بالتفصيل ورقم التليفون والإيميل
                    (اسم الشركة اختياري إن وجد — بدون شركة تتاح جميع طرق الدفع الفوري: كاش، إنستا باي / المحافظ الإلكترونية، والفيزا).
                  </div>
                )}

                {exceedsAvailableCredit && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-950 space-y-2.5">
                    <div className="flex items-start gap-2 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        إجمالي السلة (
                        <strong className="font-mono-nums">{formatEGP(netFinalTotal)}</strong>)
                        يتجاوز رصيدك المتاح حالياً (
                        <strong className="font-mono-nums">
                          {formatEGP(creditSummary.availableCredit)}
                        </strong>
                        ) بفارق{' '}
                        <strong className="font-mono-nums">
                          {formatEGP(netFinalTotal - creditSummary.availableCredit)}
                        </strong>
                        . يمكنك تعديل السلة أو إتمام الطلب الآن بـ كاش أو إنستا باي / المحافظ أو الفيزا، وسيتجدد حدك
                        تلقائياً فور سداد القسط القادم.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onChangePaymentMethod('instapay_wallet')}
                        className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        إنستا باي / محفظة
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangePaymentMethod('visa')}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        فيزا / ماستركارد
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangePaymentMethod('cod')}
                        className="px-3 py-1.5 bg-[#13202C] hover:bg-[#1E3142] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        كاش عند الاستلام
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      ملاحظات إضافية على الطلب (اختياري)
                    </label>
                    <button
                      type="button"
                      disabled={capturingGps}
                      onClick={async () => {
                        setCapturingGps(true);
                        setGpsFeedback(null);
                        try {
                          const res = await captureCurrentGpsLocation();
                          setNotes((prev) => {
                            const cleaned = prev
                              .replace(/📍 موقع GPS: https:\/\/maps\.google\.com\/\?q=[^\s]+/g, '')
                              .trim();
                            return (cleaned ? `${cleaned} — ${res.formattedSnippet}` : res.formattedSnippet).slice(
                              0,
                              500
                            );
                          });
                          setGpsFeedback({
                            type: 'success',
                            text: `تم إرفاق موقعك بدقة (~${res.accuracyMeters} م) للمندوب ✓`,
                          });
                        } catch (err) {
                          setGpsFeedback({
                            type: 'error',
                            text:
                              err instanceof Error
                                ? err.message
                                : 'تعذر تحديد الموقع الجغرافي حالياً.',
                          });
                        } finally {
                          setCapturingGps(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#B45309] border border-amber-200 text-[11px] font-bold transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <LocateFixed className={`w-3.5 h-3.5 ${capturingGps ? 'animate-spin' : ''}`} />
                      <span>{capturingGps ? 'جاري التحديد...' : 'إرفاق موقعي (GPS)'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={500}
                    placeholder="مثال: موعد التوصيل المفضل أو علامة مميزة للعنوان"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  {gpsFeedback && (
                    <p
                      className={`text-[11px] font-semibold ${
                        gpsFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {gpsFeedback.text}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Totals & Submit CTA */}
            <div className="p-6 border-t border-slate-200 bg-[#F8F9FA] space-y-2.5">
              {/* Realistic Delivery ETA Window */}
              <div
                className={`rounded-xl border px-3 py-2.5 flex items-start justify-between gap-2 text-xs ${
                  deliveryEta.hasBusyStore
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-white border-slate-200 text-[#13202C]'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <Clock
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      deliveryEta.hasBusyStore ? 'text-[#C86D24]' : 'text-emerald-600'
                    }`}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-bold">
                      {isEn ? 'Estimated delivery window' : 'الوقت المتوقع للتوصيل'}
                    </div>
                    {deliveryEta.hasBusyStore ? (
                      <div className="text-[11px] text-[#9A4E12] leading-snug">
                        {isEn
                          ? `Includes +${deliveryEta.busyExtraMinutes} mins peak-hour buffer`
                          : `يشمل +${deliveryEta.busyExtraMinutes} دقيقة لضغط الذروة (${deliveryEta.busyStoreNames.slice(0, 2).join('، ')})`}
                      </div>
                    ) : deliveryEta.storeCount > 1 ? (
                      <div className="text-[11px] text-slate-500">
                        {isEn
                          ? `Prepared from ${deliveryEta.storeCount} partner stores`
                          : `يتم التجهيز من ${deliveryEta.storeCount} متاجر شريكة`}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        {isEn
                          ? `Prep ~${deliveryEta.prepMinutes} mins + courier delivery`
                          : `يشمل وقت التحضير (~${deliveryEta.prepMinutes} د) والتوصيل`}
                      </div>
                    )}
                  </div>
                </div>
                <span className="font-mono-nums text-xs sm:text-sm font-extrabold px-2.5 py-1 rounded-lg bg-[#13202C] text-white whitespace-nowrap shrink-0">
                  {isEn ? deliveryEta.labelEn : deliveryEta.labelAr}
                </span>
              </div>

              {(financials.codShippingFee > 0 ||
                financials.discountTotal > 0 ||
                activePromoDiscount > 0 ||
                activeLoyaltyDiscount > 0) && (
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>إجمالي المنتجات ({financials.totalUnits} وحدة)</span>
                  <span className="font-mono-nums font-semibold text-[#13202C]">
                    {formatEGP(financials.subtotal)}
                  </span>
                </div>
              )}

              {financials.discountTotal > 0 && (
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                  <span>
                    {financials.reward.extraDiscountUnlocked
                      ? 'توفير مكافآت السلة + خصم إضافي 5%'
                      : 'توفير مكافآت السلة'}
                  </span>
                  <span className="font-mono-nums">- {formatEGP(financials.discountTotal)}</span>
                </div>
              )}

              {activePromoDiscount > 0 && appliedPromo && (
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                  <span>خصم الكوبون ({appliedPromo.code})</span>
                  <span className="font-mono-nums">- {formatEGP(activePromoDiscount)}</span>
                </div>
              )}

              {activeLoyaltyDiscount > 0 && activeLoyaltyPoints > 0 && (
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                  <span>
                    {isEn
                      ? `Sanad Points (${activeLoyaltyPoints} pts)`
                      : `خصم نقاط سند (${activeLoyaltyPoints.toLocaleString('en-US')} نقطة)`}
                  </span>
                  <span className="font-mono-nums">- {formatEGP(activeLoyaltyDiscount)}</span>
                </div>
              )}

              {financials.codShippingFee > 0 ? (
                <div className="flex items-center justify-between text-xs font-bold text-[#9A4E12] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#C86D24] shrink-0" />
                    <span>مصاريف الشحن والتوصيل (ديليفري)</span>
                  </span>
                  <span className="font-mono-nums">+ {formatEGP(financials.codShippingFee)}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>مصاريف الشحن والتوصيل (ديليفري)</span>
                  </span>
                  <span className="font-mono-nums">مجاناً ({formatEGP(0)})</span>
                </div>
              )}

              <div
                className={`flex items-center justify-between ${
                  financials.codShippingFee > 0 ||
                  financials.discountTotal > 0 ||
                  activePromoDiscount > 0 ||
                  activeLoyaltyDiscount > 0
                    ? 'pt-2 border-t border-slate-200/80'
                    : ''
                }`}
              >
                <span className="text-sm font-semibold text-slate-700">الإجمالي النهائي الشامل</span>
                <div className="flex items-baseline gap-2">
                  {(financials.discountTotal > 0 ||
                    activePromoDiscount > 0 ||
                    activeLoyaltyDiscount > 0) &&
                    financials.codShippingFee === 0 && (
                      <span className="font-mono-nums text-xs text-slate-400 line-through">
                        {formatEGP(financials.subtotal)}
                      </span>
                    )}
                  <span className="font-mono-nums text-xl font-extrabold text-[#13202C]">
                    {formatEGP(netFinalTotal)}
                  </span>
                </div>
              </div>
              {paymentMethod === 'installment3' && (
                <div className="flex items-center justify-between text-xs text-[#C86D24] font-semibold">
                  <span>القسط الشهري (3 شهور)</span>
                  <span className="font-mono-nums">{formatEGP(netMonthlyInstallment)} / شهر</span>
                </div>
              )}

              {isAccountSuspended && (
                <div className="text-xs text-rose-800 bg-rose-50 border border-rose-300 rounded-xl p-3 space-y-1">
                  <div className="font-bold">
                    {accountStatus === 'pending_owner_confirmation'
                      ? 'تم تقييد حسابك مؤقتاً بانتظار قرار صاحب الموقع'
                      : 'حسابك موقوف حالياً عن إنشاء طلبات جديدة'}
                  </div>
                  {userProfile?.suspensionReason && (
                    <p className="text-[11px] text-rose-700 leading-relaxed">
                      السبب: {userProfile.suspensionReason}
                    </p>
                  )}
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={
                  submitting ||
                  isAccountSuspended ||
                  exceedsAvailableCredit ||
                  creditBlockedNoCompany
                }
                onClick={handleConfirmOrder}
                className="w-full py-3.5 px-5 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? paymentMethod === 'visa'
                    ? 'جاري تجهيز صفحة الدفع الآمن Paymob...'
                    : 'جاري تأكيد الطلب...'
                  : isAccountSuspended
                  ? 'الحساب مقيّد — لا يمكن إتمام الطلب حالياً'
                  : !profileComplete
                  ? 'تسجيل الدخول وإكمال بيانات التوصيل'
                  : creditBlockedNoCompany
                  ? 'الدفع كاش أو فيزا فقط للحساب بدون شركة'
                  : creditBlockedUnverified
                  ? 'توثيق الحساب أولاً لتفعيل الدفع الآجل'
                  : exceedsAvailableCredit
                  ? 'الرصيد المتاح لا يكفي — عدّل السلة أو اختر كاش أو إنستا باي'
                  : paymentMethod === 'instapay_wallet'
                  ? 'تأكيد الطلب وإرسال إيصال التحويل للمراجعة'
                  : paymentMethod === 'visa'
                  ? 'الانتقال للدفع الآمن بالفيزا (Paymob)'
                  : 'تأكيد الطلب الآن'}
              </button>
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-slate-500 text-center">
                <span>كافة المعاملات تتم طبقاً لأحكام الشريعة الإسلامية</span>
                {onOpenReturnPolicy && (
                  <>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReturnPolicy();
                      }}
                      className="font-semibold text-[#C86D24] hover:underline cursor-pointer"
                    >
                      سياسة الاسترجاع والاستبدال
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
