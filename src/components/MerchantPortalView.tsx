import React, { useEffect, useMemo, useRef, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  FileSpreadsheet,
  Flame,
  Image as ImageIcon,
  Lock,
  LogIn,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  Tag,
  Trash2,
  Unlock,
  UserPlus,
  UtensilsCrossed,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CategoryId,
  emailToId,
  getCategoryName,
  getDefaultMenuCategories,
  isWeightBasedProduct,
  MealAddonOption,
  MealSizeOption,
  Merchant,
  MerchantOrder,
  MerchantRatingSummary,
  MerchantType,
  Product,
  RETURN_REASON_LABELS,
  RETURN_STATUS_META,
  ReturnRequest,
  sanitizeMealAddons,
  sanitizeMealSizes,
  sanitizeMenuCategories,
  StoreCategory,
  UserProfile,
} from '../types';
import { formatEGP } from '../utils/pricing';
import {
  DEFAULT_BUSY_EXTRA_MINUTES,
  formatPrepAndDeliveryLabel,
  PREP_TIME_PRESETS,
} from '../utils/deliverySla';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { ProductImagePicker } from './ProductImagePicker';
import { MerchantAccountStatementPanel } from './MerchantAccountStatementPanel';
import { MerchantReviewsSection } from './MerchantReviewsSection';

export type MerchantWorkspaceTab = 'orders' | 'statement' | 'catalog' | 'reviews';

const DEFAULT_RESTAURANT_COVER = '/src/assets/images/cat_restaurants_cafes_1795184669133.jpg';

const MERCHANT_TYPE_LABELS: Record<MerchantType, string> = {
  shop: 'تاجر / محل تجاري',
  restaurant: 'مطعم',
  cafe: 'كافيه',
};

interface MerchantPortalViewProps {
  userUid: string | null;
  userEmail: string | null;
  userEmailVerified: boolean;
  userDisplayName: string | null;
  userProfile: UserProfile | null;
  isSiteOwner: boolean;
  myMerchant: Merchant | null;
  myMerchantLoaded: boolean;
  firestoreProducts: Product[];
  categories: StoreCategory[];
  initialMerchantType?: MerchantType;
  merchantOrders?: MerchantOrder[];
  unreadMerchantOrdersCount?: number;
  initialMerchantTab?: MerchantWorkspaceTab;
  merchantRating?: MerchantRatingSummary;
}

export function MerchantPortalView({
  userUid,
  userEmail,
  userEmailVerified,
  userDisplayName,
  userProfile,
  isSiteOwner,
  myMerchant,
  myMerchantLoaded,
  firestoreProducts,
  categories,
  initialMerchantType,
  merchantOrders = [],
  unreadMerchantOrdersCount = 0,
  initialMerchantTab,
  merchantRating,
}: MerchantPortalViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [merchantTab, setMerchantTab] = useState<MerchantWorkspaceTab>(
    initialMerchantTab || 'orders'
  );
  const [ownerMerchantOrders, setOwnerMerchantOrders] = useState<MerchantOrder[]>([]);
  const [selectedStatementMerchantId, setSelectedStatementMerchantId] = useState<string>('');
  const [merchantReturnRequests, setMerchantReturnRequests] = useState<ReturnRequest[]>([]);

  // --- Customer Merchant / Restaurant / Cafe Join Application Form ---
  const [merchantType, setMerchantType] = useState<MerchantType>(initialMerchantType || 'shop');
  const [shopName, setShopName] = useState('');
  const [shopImageUrl, setShopImageUrl] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [appMenuCategories, setAppMenuCategories] = useState<string[]>(() =>
    getDefaultMenuCategories(initialMerchantType || 'shop')
  );
  const [newAppMenuCat, setNewAppMenuCat] = useState('');
  const [uploadingShopImg, setUploadingShopImg] = useState(false);
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [ownerName, setOwnerName] = useState(userProfile?.fullName || userDisplayName || '');
  const [notes, setNotes] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);

  // --- Owner: Direct Add Merchant / Restaurant + Manage All Merchants ---
  const [allMerchants, setAllMerchants] = useState<Merchant[]>([]);
  const [ownerAddType, setOwnerAddType] = useState<MerchantType>(initialMerchantType || 'shop');
  const [ownerAddEmail, setOwnerAddEmail] = useState('');
  const [ownerAddShop, setOwnerAddShop] = useState('');
  const [ownerAddImageUrl, setOwnerAddImageUrl] = useState('');
  const [ownerAddAddress, setOwnerAddAddress] = useState('');
  const [ownerAddMenuCatsText, setOwnerAddMenuCatsText] = useState('');
  const [ownerUploadingImg, setOwnerUploadingImg] = useState(false);
  const [ownerAddPhone, setOwnerAddPhone] = useState('');
  const [ownerAddName, setOwnerAddName] = useState('');
  const [ownerAddNotes, setOwnerAddNotes] = useState('');
  const [ownerAdding, setOwnerAdding] = useState(false);
  const [ownerFeedback, setOwnerFeedback] = useState<string | null>(null);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  // --- Approved Active Restaurant/Cafe Public Profile Editor ---
  const [profileImgDraft, setProfileImgDraft] = useState('');
  const [profileAddrDraft, setProfileAddrDraft] = useState('');
  const [profileDescDraft, setProfileDescDraft] = useState('');
  const [profileMenuCategories, setProfileMenuCategories] = useState<string[]>([]);
  const [newProfileMenuCat, setNewProfileMenuCat] = useState('');
  const [profileOpenTime, setProfileOpenTime] = useState('10:00');
  const [profileCloseTime, setProfileCloseTime] = useState('23:30');
  const [profileTempClosed, setProfileTempClosed] = useState(false);
  const [profileDeliveryTime, setProfileDeliveryTime] = useState('30 - 45 دقيقة');
  const [profileMinOrder, setProfileMinOrder] = useState('0');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  // --- Approved Active Merchant: Product Management ---
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<CategoryId>('groceries');
  const [prodMenuCategory, setProdMenuCategory] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodComparePrice, setProdComparePrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodUnit, setProdUnit] = useState('قطعة');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodOnOffer, setProdOnOffer] = useState(false);
  const [prodMealSizes, setProdMealSizes] = useState<MealSizeOption[]>([]);
  const [newSizeLabel, setNewSizeLabel] = useState('');
  const [newSizeExtra, setNewSizeExtra] = useState('0');
  const [prodMealAddons, setProdMealAddons] = useState<MealAddonOption[]>([]);
  const [newAddonLabel, setNewAddonLabel] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('15');
  const [savingProd, setSavingProd] = useState(false);
  const [prodError, setProdError] = useState<string | null>(null);
  const [prodSuccess, setProdSuccess] = useState<string | null>(null);

  const [editDrafts, setEditDrafts] = useState<
    Record<string, { price: string; stock: string; menuCategory: string }>
  >({});
  const [savedProdId, setSavedProdId] = useState<string | null>(null);
  const [confirmLockOpen, setConfirmLockOpen] = useState(false);
  const [lockingCatalog, setLockingCatalog] = useState(false);
  const busyActionRef = useRef(false);

  // Sync initialMerchantType when navigating from Restaurants & Cafes CTA
  useEffect(() => {
    if (initialMerchantType) {
      setMerchantType(initialMerchantType);
      setOwnerAddType(initialMerchantType);
      setAppMenuCategories(getDefaultMenuCategories(initialMerchantType));
    }
  }, [initialMerchantType]);

  // Sync merchantTab when navigated directly from an order alert toast
  useEffect(() => {
    if (initialMerchantTab) {
      setMerchantTab(initialMerchantTab);
    }
  }, [initialMerchantTab]);

  // Keep default phone & ownerName synced with userProfile when empty
  useEffect(() => {
    if (!phone && userProfile?.phone) setPhone(userProfile.phone);
    if (!ownerName && (userProfile?.fullName || userDisplayName)) {
      setOwnerName(userProfile?.fullName || userDisplayName || '');
    }
  }, [userProfile, userDisplayName, phone, ownerName]);

  // Live Prep Time & Peak Busy Mode State (available even after catalog submission)
  const [prepTimeDraft, setPrepTimeDraft] = useState<number>(15);
  const [busyModeDraft, setBusyModeDraft] = useState<boolean>(false);
  const [busyExtraDraft, setBusyExtraDraft] = useState<number>(DEFAULT_BUSY_EXTRA_MINUTES);
  const [savingPrepBusy, setSavingPrepBusy] = useState(false);
  const [prepBusyFeedback, setPrepBusyFeedback] = useState<string | null>(null);

  // Pre-fill resubmission form if merchant was rejected, or default restaurant product category if approved restaurant/cafe
  useEffect(() => {
    if (myMerchant && myMerchant.status === 'rejected') {
      const mType = myMerchant.merchantType || 'shop';
      setMerchantType(mType);
      setShopName(myMerchant.shopName);
      setShopImageUrl(myMerchant.shopImageUrl || '');
      setShopAddress(myMerchant.shopAddress || '');
      setAppMenuCategories(
        myMerchant.menuCategories && myMerchant.menuCategories.length > 0
          ? myMerchant.menuCategories
          : getDefaultMenuCategories(mType)
      );
      setPhone(myMerchant.phone);
      setOwnerName(myMerchant.ownerName);
      setNotes(myMerchant.notes);
    }
    if (myMerchant && myMerchant.status === 'approved') {
      setProfileImgDraft(myMerchant.shopImageUrl || '');
      setProfileAddrDraft(myMerchant.shopAddress || '');
      setProfileDescDraft(myMerchant.notes || '');
      setProfileOpenTime(myMerchant.openingTime || '10:00');
      setProfileCloseTime(myMerchant.closingTime || '23:30');
      setProfileTempClosed(Boolean(myMerchant.isTemporarilyClosed));
      setProfileDeliveryTime(myMerchant.deliveryTimeText || '30 - 45 دقيقة');
      const isFood =
        myMerchant.merchantType === 'restaurant' || myMerchant.merchantType === 'cafe';
      setPrepTimeDraft(
        typeof myMerchant.prepTimeMinutes === 'number' && myMerchant.prepTimeMinutes >= 5
          ? myMerchant.prepTimeMinutes
          : isFood
            ? 20
            : 15
      );
      setBusyModeDraft(Boolean(myMerchant.busyMode));
      setBusyExtraDraft(
        typeof myMerchant.busyExtraMinutes === 'number' && myMerchant.busyExtraMinutes >= 5
          ? myMerchant.busyExtraMinutes
          : DEFAULT_BUSY_EXTRA_MINUTES
      );
      setProfileMinOrder(
        typeof myMerchant.minOrderAmount === 'number' ? String(myMerchant.minOrderAmount) : '0'
      );
      if (isFood) {
        const resolvedMenuCats =
          myMerchant.menuCategories && myMerchant.menuCategories.length > 0
            ? sanitizeMenuCategories(myMerchant.menuCategories)
            : getDefaultMenuCategories(myMerchant.merchantType);
        setProfileMenuCategories(resolvedMenuCats);
        setProdCategory('restaurants_cafes');
        setProdUnit(myMerchant.merchantType === 'cafe' ? 'كوب' : 'وجبة');
        setProdMenuCategory((prev) => prev || resolvedMenuCats[0] || '');
      }
    }
  }, [myMerchant]);

  // Owner real-time list of all merchants
  useEffect(() => {
    if (!isSiteOwner) {
      setAllMerchants([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'merchants'),
      (snap) => {
        const list: Merchant[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Merchant, 'id'>) }))
          .sort((a, b) => {
            // Pending requests first, then newest
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (b.status === 'pending' && a.status !== 'pending') return 1;
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setAllMerchants(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
    );
    return () => unsub();
  }, [isSiteOwner]);

  // Owner real-time list of all merchant orders (for monthly statements & payout settlements)
  useEffect(() => {
    if (!isSiteOwner) {
      setOwnerMerchantOrders([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'merchantOrders'),
      (snap) => {
        const list: MerchantOrder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MerchantOrder, 'id'>),
        }));
        setOwnerMerchantOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'merchantOrders')
    );
    return () => unsub();
  }, [isSiteOwner]);

  // Approved merchant real-time visibility into return/exchange requests involving their store
  useEffect(() => {
    if (!myMerchant || myMerchant.status !== 'approved') {
      setMerchantReturnRequests([]);
      return;
    }
    const q = query(collection(db, 'returnRequests'), where('merchantId', '==', myMerchant.id));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ReturnRequest[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setMerchantReturnRequests(list);
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.LIST, 'returnRequests');
        }
      }
    );
    return () => unsub();
  }, [myMerchant?.id, myMerchant?.status]);

  const approvedMerchantsList = useMemo(
    () => allMerchants.filter((m) => m.status === 'approved'),
    [allMerchants]
  );

  // Default selected merchant for Owner statement viewer
  useEffect(() => {
    if (!isSiteOwner) return;
    if (
      selectedStatementMerchantId &&
      approvedMerchantsList.some((m) => m.id === selectedStatementMerchantId)
    ) {
      return;
    }
    if (approvedMerchantsList.length > 0) {
      setSelectedStatementMerchantId(approvedMerchantsList[0].id);
    }
  }, [isSiteOwner, approvedMerchantsList, selectedStatementMerchantId]);

  const ownerMerchantDuesMap = useMemo(() => {
    const map: Record<string, { unpaid: number; totalOrders: number }> = {};
    for (const ord of ownerMerchantOrders) {
      if (ord.orderStatus === 'cancelled') continue;
      if (!map[ord.merchantId]) {
        map[ord.merchantId] = { unpaid: 0, totalOrders: 0 };
      }
      map[ord.merchantId].totalOrders += 1;
      if (ord.payoutStatus !== 'paid') {
        map[ord.merchantId].unpaid =
          Math.round((map[ord.merchantId].unpaid + ord.merchantCostTotal) * 100) / 100;
      }
    }
    return map;
  }, [ownerMerchantOrders]);

  const myUnpaidBalance = useMemo(() => {
    return (
      Math.round(
        merchantOrders
          .filter((o) => o.orderStatus !== 'cancelled' && o.payoutStatus !== 'paid')
          .reduce((sum, o) => sum + o.merchantCostTotal, 0) * 100
      ) / 100
    );
  }, [merchantOrders]);

  // Products belonging to the currently logged-in merchant
  const myProducts = useMemo(() => {
    if (!myMerchant) return [];
    return firestoreProducts
      .filter((p) => p.merchantId === myMerchant.id)
      .sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return tb - ta;
      });
  }, [firestoreProducts, myMerchant]);

  // Count products per merchant for Owner's table
  const merchantProductCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of firestoreProducts) {
      if (p.merchantId) {
        counts[p.merchantId] = (counts[p.merchantId] || 0) + 1;
      }
    }
    return counts;
  }, [firestoreProducts]);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('تعذر تسجيل الدخول حالياً. يرجى السماح بالنوافذ المنبثقة والمحاولة مرة أخرى.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handlePickLogoFile(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
    busySetter: (busy: boolean) => void
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    busySetter(true);
    try {
      const { dataUrl } = await compressImageFileToDataUrl(file, 76000);
      setter(dataUrl);
    } catch {
      setAppError('تعذر قراءة الصورة المختارة. يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.');
    } finally {
      busySetter(false);
    }
  }

  // Sync PII-free public storefront card in /restaurants/{merchantId} for restaurants & cafes
  async function syncPublicRestaurantDoc(params: {
    merchantId: string;
    name: string;
    merchantType?: MerchantType;
    imageUrl?: string;
    description?: string;
    address?: string;
    menuCategories?: string[];
    openingTime?: string;
    closingTime?: string;
    isTemporarilyClosed?: boolean;
    deliveryTimeText?: string;
    minOrderAmount?: number;
    active: boolean;
  }) {
    if (params.merchantType !== 'restaurant' && params.merchantType !== 'cafe') return;
    const restRef = doc(db, 'restaurants', params.merchantId);
    const sanitizedCats = sanitizeMenuCategories(params.menuCategories);
    const finalMenuCats =
      sanitizedCats.length > 0 ? sanitizedCats : getDefaultMenuCategories(params.merchantType);
    const cleanOpen = (params.openingTime ?? '10:00').trim().slice(0, 10);
    const cleanClose = (params.closingTime ?? '23:30').trim().slice(0, 10);
    const cleanTempClosed = Boolean(params.isTemporarilyClosed);
    const cleanDelivery = (params.deliveryTimeText ?? '30 - 45 دقيقة').trim().slice(0, 60);
    const cleanMinOrder =
      typeof params.minOrderAmount === 'number' && Number.isFinite(params.minOrderAmount)
        ? Math.max(0, Math.min(50000, Math.round(params.minOrderAmount)))
        : 0;

    try {
      await setDoc(restRef, {
        merchantId: params.merchantId,
        name: params.name.trim().slice(0, 140),
        businessType: params.merchantType,
        imageUrl: (params.imageUrl || DEFAULT_RESTAURANT_COVER).trim().slice(0, 100000),
        description: (params.description || '').trim().slice(0, 400),
        address: (params.address || '').trim().slice(0, 200),
        menuCategories: finalMenuCats,
        openingTime: cleanOpen,
        closingTime: cleanClose,
        isTemporarilyClosed: cleanTempClosed,
        deliveryTimeText: cleanDelivery,
        minOrderAmount: cleanMinOrder,
        active: params.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // If doc already exists, update mutable fields cleanly
      try {
        await updateDoc(restRef, {
          name: params.name.trim().slice(0, 140),
          businessType: params.merchantType,
          imageUrl: (params.imageUrl || DEFAULT_RESTAURANT_COVER).trim().slice(0, 100000),
          description: (params.description || '').trim().slice(0, 400),
          address: (params.address || '').trim().slice(0, 200),
          menuCategories: finalMenuCats,
          openingTime: cleanOpen,
          closingTime: cleanClose,
          isTemporarilyClosed: cleanTempClosed,
          deliveryTimeText: cleanDelivery,
          minOrderAmount: cleanMinOrder,
          active: params.active,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.error(`Failed to sync public restaurant doc restaurants/${params.merchantId}:`, err);
      }
    }
  }

  // Sync PII-free public partner card in /publicPartners/{merchantId} for ALL approved shops, restaurants & cafes
  async function syncPublicPartnerDoc(params: {
    merchantId: string;
    name: string;
    merchantType?: MerchantType;
    imageUrl?: string;
    address?: string;
    active: boolean;
  }) {
    const businessType: MerchantType =
      params.merchantType === 'restaurant' || params.merchantType === 'cafe'
        ? params.merchantType
        : 'shop';
    const partnerRef = doc(db, 'publicPartners', params.merchantId);
    const payload = {
      merchantId: params.merchantId,
      name: params.name.trim().slice(0, 140),
      businessType,
      imageUrl: (params.imageUrl || '').trim().slice(0, 100000),
      address: (params.address || '').trim().slice(0, 200),
      active: params.active,
    };
    try {
      await setDoc(partnerRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      try {
        await updateDoc(partnerRef, {
          name: payload.name,
          businessType: payload.businessType,
          imageUrl: payload.imageUrl,
          address: payload.address,
          active: payload.active,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.error(`Failed to sync public partner doc publicPartners/${params.merchantId}:`, err);
      }
    }
  }

  // --- Merchant / Restaurant / Cafe Self-Registration or Resubmission ---
  async function handleSubmitJoinRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!userUid || !userEmail || !userEmailVerified || submittingApp) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAppError('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }

    const cleanShop = shopName.trim().slice(0, 140);
    const cleanPhone = phone.trim().slice(0, 25);
    const cleanOwner = (ownerName.trim() || userDisplayName || 'تاجر سند').slice(0, 120);
    const cleanNotes = notes.trim().slice(0, 400);
    const cleanImg = shopImageUrl.trim().slice(0, 100000);
    const cleanAddr = shopAddress.trim().slice(0, 200);

    if (cleanShop.length < 2) {
      setAppError(
        merchantType === 'restaurant'
          ? 'يرجى إدخال اسم المطعم (حرفان على الأقل).'
          : merchantType === 'cafe'
            ? 'يرجى إدخال اسم الكافيه (حرفان على الأقل).'
            : 'يرجى إدخال اسم المحل (حرفان على الأقل).'
      );
      return;
    }
    if (cleanPhone.length < 8) {
      setAppError('يرجى إدخال رقم تليفون صحيح للتواصل (8 أرقام على الأقل).');
      return;
    }
    if ((merchantType === 'restaurant' || merchantType === 'cafe') && !cleanImg) {
      setAppError('يرجى رفع صورة أو شعار للمطعم / الكافيه ليظهر بها للعملاء في قسم المطاعم والكافيهات.');
      return;
    }

    setSubmittingApp(true);
    setAppError(null);
    const normalizedEmail = userEmail.trim().toLowerCase();
    const merchantId = emailToId(normalizedEmail);
    const docRef = doc(db, 'merchants', merchantId);

    const isFoodApp = merchantType === 'restaurant' || merchantType === 'cafe';
    const cleanMenuCats = isFoodApp
      ? sanitizeMenuCategories(
          appMenuCategories.length > 0
            ? appMenuCategories
            : getDefaultMenuCategories(merchantType)
        )
      : [];

    try {
      if (myMerchant && myMerchant.status === 'rejected') {
        await updateDoc(docRef, {
          shopName: cleanShop,
          phone: cleanPhone,
          ownerName: cleanOwner,
          notes: cleanNotes,
          merchantType,
          shopImageUrl: cleanImg,
          shopAddress: cleanAddr,
          menuCategories: cleanMenuCats,
          status: 'pending',
          catalogSubmitted: false,
          approvedBy: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          email: normalizedEmail,
          shopName: cleanShop,
          phone: cleanPhone,
          ownerName: cleanOwner,
          notes: cleanNotes,
          merchantType,
          shopImageUrl: cleanImg,
          shopAddress: cleanAddr,
          menuCategories: cleanMenuCats,
          status: 'pending',
          catalogSubmitted: false,
          submittedByUid: userUid,
          approvedBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error('Failed to submit merchant join request:', err);
      setAppError('تعذر إرسال الطلب حالياً. يرجى التأكد من الاتصال والمحاولة مرة أخرى.');
    } finally {
      setSubmittingApp(false);
    }
  }

  // --- Owner: Add Approved Merchant / Restaurant / Cafe Directly ---
  async function handleOwnerAddMerchant(e: React.FormEvent) {
    e.preventDefault();
    if (!isSiteOwner || !userUid) return;

    const cleanEmail = ownerAddEmail.trim().toLowerCase();
    const cleanShop = ownerAddShop.trim().slice(0, 140);
    const cleanPhone = ownerAddPhone.trim().slice(0, 25);
    const cleanName = (ownerAddName.trim() || cleanShop).slice(0, 120);
    const cleanNotes = ownerAddNotes.trim().slice(0, 400);
    const cleanImg = ownerAddImageUrl.trim().slice(0, 100000);
    const cleanAddr = ownerAddAddress.trim().slice(0, 200);

    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      setOwnerError('يرجى إدخال بريد إلكتروني صحيح للتاجر أو صاحب المطعم.');
      return;
    }
    if (cleanShop.length < 2) {
      setOwnerError('يرجى إدخال اسم المحل أو المطعم أو الكافيه.');
      return;
    }
    if (cleanPhone.length < 8) {
      setOwnerError('يرجى إدخال رقم تليفون صحيح للتواصل.');
      return;
    }

    setOwnerAdding(true);
    setOwnerError(null);
    setOwnerFeedback(null);
    const merchantId = emailToId(cleanEmail);
    const docRef = doc(db, 'merchants', merchantId);

    const isOwnerFoodAdd = ownerAddType === 'restaurant' || ownerAddType === 'cafe';
    const parsedOwnerMenuCats = isOwnerFoodAdd
      ? sanitizeMenuCategories(
          ownerAddMenuCatsText.trim()
            ? ownerAddMenuCatsText.split(/[،,\n]/).map((s) => s.trim())
            : getDefaultMenuCategories(ownerAddType)
        )
      : [];
    const finalOwnerMenuCats = isOwnerFoodAdd
      ? parsedOwnerMenuCats.length > 0
        ? parsedOwnerMenuCats
        : getDefaultMenuCategories(ownerAddType)
      : [];

    try {
      const existing = allMerchants.find((m) => m.id === merchantId);
      if (existing) {
        await updateDoc(docRef, {
          shopName: cleanShop,
          phone: cleanPhone,
          ownerName: cleanName,
          notes: cleanNotes,
          merchantType: ownerAddType,
          shopImageUrl: cleanImg,
          shopAddress: cleanAddr,
          menuCategories: finalOwnerMenuCats,
          status: 'approved',
          catalogSubmitted: false,
          approvedBy: userUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(docRef, {
          email: cleanEmail,
          shopName: cleanShop,
          phone: cleanPhone,
          ownerName: cleanName,
          notes: cleanNotes,
          merchantType: ownerAddType,
          shopImageUrl: cleanImg,
          shopAddress: cleanAddr,
          menuCategories: finalOwnerMenuCats,
          status: 'approved',
          catalogSubmitted: false,
          submittedByUid: '',
          approvedBy: userUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (isOwnerFoodAdd) {
        await syncPublicRestaurantDoc({
          merchantId,
          name: cleanShop,
          merchantType: ownerAddType,
          imageUrl: cleanImg || DEFAULT_RESTAURANT_COVER,
          description: cleanNotes,
          address: cleanAddr,
          menuCategories: finalOwnerMenuCats,
          active: true,
        });
      }

      await syncPublicPartnerDoc({
        merchantId,
        name: cleanShop,
        merchantType: ownerAddType,
        imageUrl: cleanImg || (isOwnerFoodAdd ? DEFAULT_RESTAURANT_COVER : ''),
        address: cleanAddr,
        active: true,
      });

      setOwnerAddEmail('');
      setOwnerAddShop('');
      setOwnerAddPhone('');
      setOwnerAddName('');
      setOwnerAddNotes('');
      setOwnerAddImageUrl('');
      setOwnerAddAddress('');
      setOwnerAddMenuCatsText('');
      setOwnerFeedback(
        isOwnerFoodAdd
          ? `تم اعتماد وإضافة ${MERCHANT_TYPE_LABELS[ownerAddType]} «${cleanShop}» وإظهاره في قسم المطاعم والكافيهات بنجاح.`
          : `تم اعتماد وإضافة التاجر «${cleanShop}» بنجاح. يمكنه الآن الدخول وإضافة منتجاته.`
      );
    } catch (err) {
      console.error('Failed to add merchant directly:', err);
      setOwnerError('تعذر إضافة الحساب. يرجى التحقق من الاتصال والبيانات والمحاولة مرة أخرى.');
    } finally {
      setOwnerAdding(false);
    }
  }

  async function handleOwnerUpdateMerchantStatus(
    merchant: Merchant,
    status: 'approved' | 'rejected'
  ) {
    if (!isSiteOwner || !userUid || busyActionRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOwnerError('لا يوجد اتصال بالإنترنت حالياً. يرجى التحقق من الشبكة والمحاولة مرة أخرى.');
      return;
    }
    busyActionRef.current = true;
    setOwnerError(null);
    setOwnerFeedback(null);
    try {
      await updateDoc(doc(db, 'merchants', merchant.id), {
        status,
        approvedBy: status === 'approved' ? userUid : '',
        updatedAt: serverTimestamp(),
      });
      if (merchant.merchantType === 'restaurant' || merchant.merchantType === 'cafe') {
        await syncPublicRestaurantDoc({
          merchantId: merchant.id,
          name: merchant.shopName,
          merchantType: merchant.merchantType,
          imageUrl: merchant.shopImageUrl || DEFAULT_RESTAURANT_COVER,
          description: merchant.notes || '',
          address: merchant.shopAddress || '',
          menuCategories:
            merchant.menuCategories && merchant.menuCategories.length > 0
              ? merchant.menuCategories
              : getDefaultMenuCategories(merchant.merchantType),
          openingTime: merchant.openingTime,
          closingTime: merchant.closingTime,
          isTemporarilyClosed: merchant.isTemporarilyClosed,
          deliveryTimeText: merchant.deliveryTimeText,
          minOrderAmount: merchant.minOrderAmount,
          active: status === 'approved',
        });
      }
      await syncPublicPartnerDoc({
        merchantId: merchant.id,
        name: merchant.shopName,
        merchantType: merchant.merchantType || 'shop',
        imageUrl:
          merchant.shopImageUrl ||
          (merchant.merchantType === 'restaurant' || merchant.merchantType === 'cafe'
            ? DEFAULT_RESTAURANT_COVER
            : ''),
        address: merchant.shopAddress || '',
        active: status === 'approved',
      });
      setOwnerFeedback(
        status === 'approved'
          ? `تم اعتماد وتفعيل «${merchant.shopName}» بنجاح ✓`
          : `تم تحديث حالة «${merchant.shopName}» إلى مرفوض.`
      );
    } catch (err) {
      console.error('Failed to update merchant status:', err);
      setOwnerError('تعذر تحديث حالة التاجر حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      busyActionRef.current = false;
    }
  }

  async function handleOwnerToggleCatalogLock(merchant: Merchant) {
    if (!isSiteOwner || busyActionRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOwnerError('لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }
    busyActionRef.current = true;
    setOwnerError(null);
    try {
      await updateDoc(doc(db, 'merchants', merchant.id), {
        catalogSubmitted: !merchant.catalogSubmitted,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Failed to toggle merchant catalog lock:', err);
      setOwnerError('تعذر تغيير حالة قفل الكتالوج حالياً.');
    } finally {
      busyActionRef.current = false;
    }
  }

  async function handleOwnerDeleteMerchant(merchant: Merchant) {
    if (!isSiteOwner || busyActionRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOwnerError('لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }
    busyActionRef.current = true;
    setOwnerError(null);
    try {
      await deleteDoc(doc(db, 'merchants', merchant.id));
      if (merchant.merchantType === 'restaurant' || merchant.merchantType === 'cafe') {
        try {
          await deleteDoc(doc(db, 'restaurants', merchant.id));
        } catch {
          // Ignore if public restaurant doc didn't exist
        }
      }
      try {
        await deleteDoc(doc(db, 'publicPartners', merchant.id));
      } catch {
        // Ignore if public partner doc didn't exist
      }
      setOwnerFeedback(`تم حذف حساب «${merchant.shopName}» بنجاح.`);
    } catch (err) {
      console.error('Failed to delete merchant:', err);
      setOwnerError('تعذر حذف حساب التاجر حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      busyActionRef.current = false;
    }
  }

  // --- Approved Active Restaurant/Cafe Owner: Update Public Storefront Card ---
  async function handleSaveRestaurantPublicProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!myMerchant || myMerchant.status !== 'approved' || myMerchant.catalogSubmitted) return;
    const isFoodPartner =
      myMerchant.merchantType === 'restaurant' || myMerchant.merchantType === 'cafe';
    if (!isFoodPartner) return;

    const cleanImg = (profileImgDraft.trim() || DEFAULT_RESTAURANT_COVER).slice(0, 100000);
    const cleanAddr = profileAddrDraft.trim().slice(0, 200);
    const cleanDesc = profileDescDraft.trim().slice(0, 400);
    const cleanMenuCats = sanitizeMenuCategories(profileMenuCategories);
    const finalMenuCats =
      cleanMenuCats.length > 0
        ? cleanMenuCats
        : getDefaultMenuCategories(myMerchant.merchantType);
    const cleanOpen = profileOpenTime.trim().slice(0, 10) || '10:00';
    const cleanClose = profileCloseTime.trim().slice(0, 10) || '23:30';
    const cleanDelivery = profileDeliveryTime.trim().slice(0, 60);
    const parsedMinOrder = Number(profileMinOrder);
    const cleanMinOrder =
      Number.isFinite(parsedMinOrder) && parsedMinOrder >= 0
        ? Math.min(50000, Math.round(parsedMinOrder))
        : 0;

    setSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      await updateDoc(doc(db, 'merchants', myMerchant.id), {
        shopImageUrl: cleanImg,
        shopAddress: cleanAddr,
        notes: cleanDesc,
        menuCategories: finalMenuCats,
        openingTime: cleanOpen,
        closingTime: cleanClose,
        isTemporarilyClosed: profileTempClosed,
        deliveryTimeText: cleanDelivery,
        minOrderAmount: cleanMinOrder,
        updatedAt: serverTimestamp(),
      });
      await syncPublicRestaurantDoc({
        merchantId: myMerchant.id,
        name: myMerchant.shopName,
        merchantType: myMerchant.merchantType,
        imageUrl: cleanImg,
        description: cleanDesc,
        address: cleanAddr,
        menuCategories: finalMenuCats,
        openingTime: cleanOpen,
        closingTime: cleanClose,
        isTemporarilyClosed: profileTempClosed,
        deliveryTimeText: cleanDelivery,
        minOrderAmount: cleanMinOrder,
        active: true,
      });
      await syncPublicPartnerDoc({
        merchantId: myMerchant.id,
        name: myMerchant.shopName,
        merchantType: myMerchant.merchantType,
        imageUrl: cleanImg,
        address: cleanAddr,
        active: true,
      });
      setProfileMenuCategories(finalMenuCats);
      if (!prodMenuCategory && finalMenuCats[0]) {
        setProdMenuCategory(finalMenuCats[0]);
      }
      setProfileSavedMsg('تم حفظ وتحديث بيانات وساعات عمل وتصنيفات المكان بنجاح ✓');
      window.setTimeout(() => setProfileSavedMsg(null), 4000);
    } catch (err) {
      console.error('Failed to save restaurant public profile:', err);
      setProfileSavedMsg('تعذر حفظ التعديلات حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.');
    } finally {
      setSavingProfile(false);
    }
  }

  // --- Approved Merchant (Any Type, Even After Catalog Handoff): Update Live Prep Time & Peak Busy Mode ---
  async function handleSavePrepAndBusyMode(
    nextPrep: number,
    nextBusy: boolean,
    nextExtra = busyExtraDraft
  ) {
    if (!myMerchant || myMerchant.status !== 'approved' || savingPrepBusy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setPrepBusyFeedback('لا يوجد اتصال بالإنترنت حالياً. يرجى المحاولة عند عودة الشبكة.');
      return;
    }
    const safePrep = Math.max(5, Math.min(120, Math.round(nextPrep)));
    const safeExtra = Math.max(5, Math.min(60, Math.round(nextExtra || DEFAULT_BUSY_EXTRA_MINUTES)));
    const nextDeliveryLabel = formatPrepAndDeliveryLabel(safePrep, nextBusy, safeExtra);

    setPrepTimeDraft(safePrep);
    setBusyModeDraft(nextBusy);
    setBusyExtraDraft(safeExtra);
    setSavingPrepBusy(true);
    setPrepBusyFeedback(null);

    try {
      await updateDoc(doc(db, 'merchants', myMerchant.id), {
        prepTimeMinutes: safePrep,
        busyMode: nextBusy,
        busyExtraMinutes: safeExtra,
        deliveryTimeText: nextDeliveryLabel,
        updatedAt: serverTimestamp(),
      });

      try {
        await updateDoc(doc(db, 'publicPartners', myMerchant.id), {
          prepTimeMinutes: safePrep,
          busyMode: nextBusy,
          busyExtraMinutes: safeExtra,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if publicPartner card has not been created yet
      }

      if (myMerchant.merchantType === 'restaurant' || myMerchant.merchantType === 'cafe') {
        try {
          await updateDoc(doc(db, 'restaurants', myMerchant.id), {
            prepTimeMinutes: safePrep,
            busyMode: nextBusy,
            busyExtraMinutes: safeExtra,
            deliveryTimeText: nextDeliveryLabel,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if restaurant public profile has not been created yet
        }
      }

      setPrepBusyFeedback(
        nextBusy
          ? `تم تفعيل وضع الذروة (+${safeExtra} د) · وقت التوصيل المعروض للعميل الآن: ${nextDeliveryLabel}`
          : `تم تحديث وقت التحضير إلى ${safePrep} دقيقة · وقت التوصيل للعميل: ${nextDeliveryLabel}`
      );
      window.setTimeout(() => setPrepBusyFeedback(null), 4000);
    } catch (err) {
      console.error('Failed to update prep time and busy mode:', err);
      setPrepBusyFeedback('تعذر حفظ وقت التحضير حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.');
    } finally {
      setSavingPrepBusy(false);
    }
  }

  // --- Active Approved Merchant: Add, Price, Delete Own Products ---
  async function handleMerchantAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!myMerchant || myMerchant.status !== 'approved' || myMerchant.catalogSubmitted) return;

    const cleanName = prodName.trim().slice(0, 140);
    const priceVal = Number(prodPrice);
    const compareVal = prodComparePrice.trim() ? Number(prodComparePrice) : undefined;
    const stockVal = Math.max(0, Math.min(100000, Math.floor(Number(prodStock) || 0)));
    const catMeta = categories.find((c) => c.id === prodCategory);
    const resolvedImg = (
      prodImageUrl.trim() ||
      catMeta?.imageUrl ||
      '/src/assets/images/banner_groceries_1795051454377.jpg'
    ).slice(0, 100000);

    if (cleanName.length < 2) {
      setProdError('يرجى إدخال اسم المنتج (حرفان على الأقل).');
      return;
    }
    if (!Number.isFinite(priceVal) || priceVal <= 0 || priceVal > 500000) {
      setProdError('يرجى إدخال سعر منتج صحيح.');
      return;
    }

    setSavingProd(true);
    setProdError(null);
    setProdSuccess(null);
    const productId = `mprod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanMenuCat = prodMenuCategory.trim().slice(0, 40);

    try {
      const payload: Record<string, unknown> = {
        name: cleanName,
        description: (
          prodDesc.trim() ||
          `${cleanName} — منتج متوفر عبر ${myMerchant.shopName} في متجر سند.`
        ).slice(0, 600),
        category: prodCategory,
        basePrice: priceVal,
        merchantOriginalPrice: priceVal,
        supervisorPriceConfirmed: false,
        stock: stockVal,
        unitLabel: (
          prodUnit.trim() ||
          (isWeightBasedProduct({ category: prodCategory }) ? 'سعر الكيلو' : 'قطعة')
        ).slice(0, 40),
        imageUrl: resolvedImg,
        isBestSeller: false,
        isOnOffer: prodOnOffer,
        active: true,
        soldCount: 0,
        merchantId: myMerchant.id,
        merchantShopName: myMerchant.shopName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanMenuCat) {
        payload.menuCategory = cleanMenuCat;
      }
      if (compareVal && Number.isFinite(compareVal) && compareVal > priceVal && compareVal <= 500000) {
        payload.compareAtBasePrice = compareVal;
      }
      const cleanSizes = sanitizeMealSizes(prodMealSizes);
      if (cleanSizes.length > 0) {
        payload.mealSizes = cleanSizes;
      }
      const cleanAddons = sanitizeMealAddons(prodMealAddons);
      if (cleanAddons.length > 0) {
        payload.mealAddons = cleanAddons;
      }

      await setDoc(doc(db, 'products', productId), payload);
      setProdName('');
      setProdPrice('');
      setProdComparePrice('');
      setProdDesc('');
      setProdImageUrl('');
      setProdOnOffer(false);
      setProdMealSizes([]);
      setProdMealAddons([]);
      setNewSizeLabel('');
      setNewSizeExtra('0');
      setNewAddonLabel('');
      setNewAddonPrice('15');
      setProdSuccess(`تم إضافة «${cleanName}» إلى قائمة منتجات محلك بنجاح.`);
    } catch (err) {
      console.error('Failed to add merchant product:', err);
      setProdError('تعذر إضافة المنتج. يرجى مراجعة الاتصال والبيانات والمحاولة مرة أخرى.');
    } finally {
      setSavingProd(false);
    }
  }

  async function handleMerchantUpdateProduct(product: Product) {
    if (
      !myMerchant ||
      myMerchant.status !== 'approved' ||
      myMerchant.catalogSubmitted ||
      product.supervisorPriceConfirmed === true ||
      busyActionRef.current
    ) {
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setProdError('لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }
    const draft = editDrafts[product.id];
    const nextPrice = draft
      ? Number(draft.price)
      : product.merchantOriginalPrice ?? product.basePrice;
    const nextStock = draft ? Math.max(0, Math.min(100000, Math.floor(Number(draft.stock)))) : product.stock;
    const nextMenuCat = (draft ? draft.menuCategory : product.menuCategory || '').trim().slice(0, 40);

    if (!Number.isFinite(nextPrice) || nextPrice <= 0 || nextPrice > 500000) return;

    busyActionRef.current = true;
    setProdError(null);
    try {
      const updates: Record<string, unknown> = {
        basePrice: nextPrice,
        merchantOriginalPrice: nextPrice,
        stock: Number.isFinite(nextStock) ? nextStock : product.stock,
        updatedAt: serverTimestamp(),
      };
      if (
        myMerchant.merchantType === 'restaurant' ||
        myMerchant.merchantType === 'cafe' ||
        product.category === 'restaurants_cafes'
      ) {
        updates.menuCategory = nextMenuCat;
      }
      await updateDoc(doc(db, 'products', product.id), updates);
      setSavedProdId(product.id);
      window.setTimeout(() => setSavedProdId(null), 1600);
    } catch (err) {
      console.error('Failed to update merchant product:', err);
      setProdError('تعذر حفظ تعديل المنتج حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      busyActionRef.current = false;
    }
  }

  async function handleMerchantDeleteProduct(productId: string) {
    if (!myMerchant || myMerchant.status !== 'approved' || myMerchant.catalogSubmitted || busyActionRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setProdError('لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }
    busyActionRef.current = true;
    setProdError(null);
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (err) {
      console.error('Failed to delete merchant product:', err);
      setProdError('تعذر حذف المنتج حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      busyActionRef.current = false;
    }
  }

  async function handleFinalizeMerchantCatalog() {
    if (!myMerchant || myMerchant.status !== 'approved' || myMerchant.catalogSubmitted || lockingCatalog) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setProdError('لا يوجد اتصال بالإنترنت حالياً.');
      return;
    }
    setLockingCatalog(true);
    setProdError(null);
    try {
      await updateDoc(doc(db, 'merchants', myMerchant.id), {
        catalogSubmitted: true,
        updatedAt: serverTimestamp(),
      });
      setConfirmLockOpen(false);
    } catch (err) {
      console.error('Failed to finalize merchant catalog:', err);
      setProdError('تعذر تسليم الكتالوج حالياً. يرجى التحقق من الاتصال والمحاولة مرة أخرى.');
    } finally {
      setLockingCatalog(false);
    }
  }

  const pendingMerchants = allMerchants.filter((m) => m.status === 'pending');
  const reviewedMerchants = allMerchants.filter((m) => m.status !== 'pending');

  // =========================================================================
  // VIEW 1: SITE OWNER VIEW ON "انضم كتاجر" PAGE (Direct Add + Approvals)
  // =========================================================================
  if (isSiteOwner) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#13202C] text-white flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-[#F59E0B]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#13202C]">
                انضم كتاجر — إدارة التجار وطلبات الانضمام
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                يمكنك إضافة تاجر واعتماده مباشرةً، أو الموافقة على طلبات الانضمام الواردة ومتابعة تسليم منتجاتهم للمشرفين
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-mono-nums">
              طلبات معلقة: {pendingMerchants.length}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-mono-nums">
              تجار معتمدون: {allMerchants.filter((m) => m.status === 'approved').length}
            </span>
          </div>
        </div>

        {/* Owner Direct Add Merchant / Restaurant / Cafe Form */}
        <form
          onSubmit={handleOwnerAddMerchant}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#C86D24]" />
              <h2 className="font-display text-base font-bold text-[#13202C]">
                إضافة تاجر أو صاحب مطعم / كافيه واعتماده مباشرةً (صلاحية المالك)
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              {(['shop', 'restaurant', 'cafe'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setOwnerAddType(t)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                    ownerAddType === t
                      ? 'bg-[#C86D24] text-white border-[#C86D24]'
                      : 'bg-[#F8F9FA] text-slate-700 border-slate-200 hover:border-[#C86D24]'
                  }`}
                >
                  {MERCHANT_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {ownerAddType === 'restaurant'
                  ? 'اسم المطعم *'
                  : ownerAddType === 'cafe'
                    ? 'اسم الكافيه *'
                    : 'اسم المحل / المتجر *'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={ownerAddShop}
                onChange={(e) => setOwnerAddShop(e.target.value)}
                placeholder={
                  ownerAddType === 'restaurant'
                    ? 'مثال: مطعم البركة للمشويات'
                    : ownerAddType === 'cafe'
                      ? 'مثال: كافيه القهوة المختصة'
                      : 'مثال: أسواق الخير للتوريدات'
                }
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                رقم التليفون للتواصل *
              </label>
              <input
                type="tel"
                required
                minLength={8}
                maxLength={25}
                dir="ltr"
                value={ownerAddPhone}
                onChange={(e) => setOwnerAddPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                البريد الإلكتروني (Google) *
              </label>
              <input
                type="email"
                required
                maxLength={160}
                dir="ltr"
                value={ownerAddEmail}
                onChange={(e) => setOwnerAddEmail(e.target.value)}
                placeholder="partner@gmail.com"
                className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] text-left"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                اسم صاحب النشاط / المسؤول
              </label>
              <input
                type="text"
                maxLength={120}
                value={ownerAddName}
                onChange={(e) => setOwnerAddName(e.target.value)}
                placeholder="اختياري (يُستخدم اسم المكان افتراضياً)"
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>

            {(ownerAddType === 'restaurant' || ownerAddType === 'cafe') && (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    عنوان / منطقة الفرع (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={ownerAddAddress}
                    onChange={(e) => setOwnerAddAddress(e.target.value)}
                    placeholder="مثال: مدينة نصر — شارع عباس العقاد"
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    صورة / لوجو المطعم أو الكافيه
                  </label>
                  <div className="flex items-center gap-2.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-[#B45309] text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{ownerUploadingImg ? 'جاري الرفع...' : 'رفع صورة'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handlePickLogoFile(e, setOwnerAddImageUrl, setOwnerUploadingImg)
                        }
                      />
                    </label>
                    {ownerAddImageUrl && (
                      <img
                        src={ownerAddImageUrl}
                        alt="معاينة"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                      />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    تصنيفات المنيو (اختياري — مفصولة بفاصلة، وتُملأ افتراضياً إن تُركت فارغة)
                  </label>
                  <input
                    type="text"
                    maxLength={350}
                    value={ownerAddMenuCatsText}
                    onChange={(e) => setOwnerAddMenuCatsText(e.target.value)}
                    placeholder={
                      ownerAddType === 'cafe'
                        ? 'مشروبات ساخنة، مشروبات باردة، عصائر فريش، حلويات ومخبوزات'
                        : 'وجبات رئيسية، مقبلات، ساندوتشات، مشروبات، حلويات'
                    }
                    className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {ownerAddType === 'restaurant' || ownerAddType === 'cafe'
                  ? 'نبذة عن المأكولات / المشروبات (تظهر للعملاء)'
                  : 'ملاحظات أو نوع النشاط (اختياري)'}
              </label>
              <input
                type="text"
                maxLength={400}
                value={ownerAddNotes}
                onChange={(e) => setOwnerAddNotes(e.target.value)}
                placeholder={
                  ownerAddType === 'restaurant'
                    ? 'مثال: مشويات، وجبات عائلية، سندوتشات طازجة'
                    : ownerAddType === 'cafe'
                      ? 'مثال: قهوة مختصة، مشروبات باردة، وحلويات طازجة'
                      : 'مثال: مورد منتجات غذائية ومنظفات'
                }
                className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              />
            </div>
          </div>

          {ownerError && <p className="text-xs text-rose-700">{ownerError}</p>}
          {ownerFeedback && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {ownerFeedback}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={ownerAdding}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C86D24] text-white text-xs font-semibold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{ownerAdding ? 'جاري الإضافة...' : 'إضافة واعتماد التاجر فوراً'}</span>
            </button>
          </div>
        </form>

        {/* Pending Merchant Join Requests */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#13202C]">
                طلبات الانضمام بانتظار الموافقة ({pendingMerchants.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                بمجرد الموافقة على الطلب، تفتح للتاجر صفحة إضافة وحذف وتسعير منتجاته الخاصة
              </p>
            </div>
          </div>

          {pendingMerchants.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              لا توجد طلبات انضمام معلقة حالياً.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingMerchants.map((m) => (
                <div
                  key={m.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    {m.shopImageUrl && (
                      <img
                        src={m.shopImageUrl}
                        alt={m.shopName}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-[#13202C]">
                          {m.shopName}
                        </span>
                        {m.merchantType && m.merchantType !== 'shop' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded border bg-orange-50 border-orange-200 text-[#C86D24]">
                            {m.merchantType === 'cafe' ? (
                              <Coffee className="w-3 h-3" />
                            ) : (
                              <UtensilsCrossed className="w-3 h-3" />
                            )}
                            <span>{MERCHANT_TYPE_LABELS[m.merchantType]}</span>
                          </span>
                        )}
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-amber-50 border-amber-200 text-amber-800">
                          بانتظار الموافقة
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                        <span>المسؤول: <strong>{m.ownerName}</strong></span>
                        <a
                          href={`tel:${m.phone}`}
                          dir="ltr"
                          className="inline-flex items-center gap-1 font-mono-nums font-semibold text-[#C86D24] hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{m.phone}</span>
                        </a>
                        <span dir="ltr" className="font-mono-nums text-slate-500">
                          {m.email}
                        </span>
                      </div>
                      {m.shopAddress && (
                        <p className="text-xs text-slate-500">العنوان: {m.shopAddress}</p>
                      )}
                      {m.notes && <p className="text-xs text-slate-500">ملاحظات: {m.notes}</p>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOwnerUpdateMerchantStatus(m, 'approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>موافقة واعتماد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOwnerUpdateMerchantStatus(m, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* All Reviewed Merchants Directory */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-bold text-[#13202C]">
              سجل التجار المعتمدين ({reviewedMerchants.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              بعد قيام التاجر بتسليم منتجاته (أو قفل الإضافة)، ينتقل التحكم الكامل للمشرفين في لوحة المشرفين
            </p>
          </div>

          {reviewedMerchants.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              لم يتم اعتماد أي تاجر بعد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">اسم المحل والتاجر</th>
                    <th className="py-3 px-3">التواصل</th>
                    <th className="py-3 px-3">عدد المنتجات</th>
                    <th className="py-3 px-3">حالة الانضمام والتحكم</th>
                    <th className="py-3 px-4 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {reviewedMerchants.map((m) => {
                    const count = merchantProductCounts[m.id] || 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {m.shopImageUrl && (
                              <img
                                src={m.shopImageUrl}
                                alt={m.shopName}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[#13202C]">{m.shopName}</span>
                                {m.merchantType && m.merchantType !== 'shop' && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-[#B45309] border border-amber-200">
                                    {MERCHANT_TYPE_LABELS[m.merchantType]}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">{m.ownerName}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <a
                            href={`tel:${m.phone}`}
                            dir="ltr"
                            className="block font-mono-nums font-semibold text-[#13202C] hover:text-[#C86D24]"
                          >
                            {m.phone}
                          </a>
                          <span dir="ltr" className="font-mono-nums text-[11px] text-slate-500">
                            {m.email}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono-nums font-bold text-[#13202C]">
                          {count} منتج
                        </td>
                        <td className="py-3.5 px-3">
                          {m.status === 'rejected' ? (
                            <span className="inline-block px-2.5 py-1 rounded border bg-rose-50 border-rose-200 text-rose-800 text-[11px] font-semibold">
                              مرفوض
                            </span>
                          ) : m.catalogSubmitted ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border bg-slate-100 border-slate-300 text-[#13202C] text-[11px] font-semibold">
                              <Lock className="w-3 h-3 text-[#C86D24]" />
                              <span>تم التسليم — التحكم للمشرفين فقط</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded border bg-emerald-50 border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>معتمد — يضيف منتجاته حالياً</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          <div className="inline-flex items-center gap-2">
                            {m.status === 'approved' ? (
                              <button
                                type="button"
                                onClick={() => handleOwnerToggleCatalogLock(m)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 bg-[#F8F9FA] text-[#13202C] hover:border-[#C86D24] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {m.catalogSubmitted ? (
                                  <>
                                    <Unlock className="w-3.5 h-3.5 text-emerald-700" />
                                    <span>إعادة فتح الإضافة</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5 text-[#C86D24]" />
                                    <span>قفل وتسليم للمشرفين</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOwnerUpdateMerchantStatus(m, 'approved')}
                                className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                اعتماد التاجر
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOwnerDeleteMerchant(m)}
                              aria-label="حذف التاجر"
                              className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Owner Section: Monthly Merchant Statements & Payout Settlements */}
        {approvedMerchantsList.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#13202C]">
                    كشوف حسابات التجار وتسوية المستحقات الشهرية
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اختر أي تاجر أو مطعم لمراجعة المسحوبات الشهرية وتسجيل تسوية المبالغ المستحقة له.
                  </p>
                </div>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-[#9A4E12] whitespace-nowrap">
                إجمالي المستحق لجميع التجار:{' '}
                <span className="font-mono-nums text-sm text-[#13202C]">
                  {formatEGP(
                    Object.values(ownerMerchantDuesMap).reduce((s, v) => s + v.unpaid, 0)
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {approvedMerchantsList.map((m) => {
                const stats = ownerMerchantDuesMap[m.id] || { unpaid: 0, totalOrders: 0 };
                const active = selectedStatementMerchantId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedStatementMerchantId(m.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#13202C] text-white border-[#13202C] shadow-xs'
                        : 'bg-[#F8F9FA] text-[#13202C] border-slate-200 hover:border-[#C86D24]'
                    }`}
                  >
                    <Store className={`w-3.5 h-3.5 ${active ? 'text-[#F59E0B]' : 'text-[#C86D24]'}`} />
                    <span>{m.shopName}</span>
                    {stats.unpaid > 0 && (
                      <span
                        className={`font-mono-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                          active
                            ? 'bg-[#C86D24] text-white'
                            : 'bg-amber-100 text-[#9A4E12]'
                        }`}
                      >
                        مستحق {formatEGP(stats.unpaid)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedStatementMerchantId && (() => {
              const selectedM = approvedMerchantsList.find(
                (m) => m.id === selectedStatementMerchantId
              );
              if (!selectedM) return null;
              const ordersForSelected = ownerMerchantOrders.filter(
                (o) => o.merchantId === selectedM.id
              );
              return (
                <MerchantAccountStatementPanel
                  merchantShopName={selectedM.shopName}
                  merchantPhone={selectedM.phone}
                  merchantOrders={ordersForSelected}
                  mode="statement"
                  canManagePayouts
                  operatorUid={userUid}
                />
              );
            })()}
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: NOT SIGNED IN (GUEST)
  // =========================================================================
  if (!userUid || !userEmail || !userEmailVerified) {
    return (
      <div className="max-w-2xl mx-auto my-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#13202C]">
              انضم كتاجر في منصة سند
            </h1>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              اعرض منتجات محلك لآلاف الموظفين في الشركات والهيئات عبر منصة سند — شركة سند
              للتوريدات والتجارة الإلكترونية، وفق ضوابط البيع المتوافقة مع أحكام الشريعة الإسلامية.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
          <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-1.5">
            <div className="font-mono-nums font-bold text-[#C86D24]">01</div>
            <div className="font-bold text-[#13202C]">تقديم بيانات المحل</div>
            <p className="text-slate-600 leading-relaxed">
              سجّل اسم المحل ورقم التليفون للتواصل ليتم مراجعة طلبك من قِبل المالك.
            </p>
          </div>
          <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-1.5">
            <div className="font-mono-nums font-bold text-[#C86D24]">02</div>
            <div className="font-bold text-[#13202C]">إضافة وتسعير منتجاتك</div>
            <p className="text-slate-600 leading-relaxed">
              عند الموافقة، تفتح لك لوحة التاجر لإضافة منتجاتك وتحديد أسعارها أو حذفها بحرية.
            </p>
          </div>
          <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 space-y-1.5">
            <div className="font-mono-nums font-bold text-[#C86D24]">03</div>
            <div className="font-bold text-[#13202C]">إدارة كاملة عبر المشرفين</div>
            <p className="text-slate-600 leading-relaxed">
              بعد الانتهاء من وضع جميع منتجاتك، يتولى مشرفو سند التحكم والإشراف الكامل عليها.
            </p>
          </div>
        </div>

        {authError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
            {authError}
          </p>
        )}

        <button
          type="button"
          disabled={signingIn}
          onClick={handleGoogleSignIn}
          className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-5 bg-[#13202C] text-white text-sm font-bold rounded-xl hover:bg-[#1E3142] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4 text-[#F59E0B]" />
          <span>{signingIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بحساب جوجل للانضمام كتاجر'}</span>
        </button>
      </div>
    );
  }

  // Wait briefly until merchant doc status loads
  if (!myMerchantLoaded) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        جاري التحقق من حالة حساب التاجر...
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: NEW APPLICANT OR REJECTED APPLICANT FORM
  // =========================================================================
  if (!myMerchant || myMerchant.status === 'rejected') {
    const isFoodMode = merchantType === 'restaurant' || merchantType === 'cafe';
    return (
      <div className="max-w-xl mx-auto my-4 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-100 border border-amber-200 text-[#C86D24] flex items-center justify-center shrink-0">
            {merchantType === 'restaurant' ? (
              <UtensilsCrossed className="w-5 h-5" />
            ) : merchantType === 'cafe' ? (
              <Coffee className="w-5 h-5" />
            ) : (
              <Store className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#13202C]">
              {merchantType === 'restaurant'
                ? 'طلب الانضمام كصاحب مطعم'
                : merchantType === 'cafe'
                  ? 'طلب الانضمام كصاحب كافيه'
                  : 'طلب الانضمام كتاجر أو صاحب مطعم / كافيه'}
            </h1>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {isFoodMode
                ? 'أدخل اسم مطعمك أو كافيهك وارفَع صورته أو شعاره ليظهر في قسم «المطاعم والكافيهات» ويتمكن العملاء من تصفح منتجاتك والطلب مباشرة.'
                : 'اختر نوع نشاطك وأدخل بياناتك ليقوم مالك منصة سند بمراجعة طلبك واعتماده.'}
            </p>
          </div>
        </div>

        {/* Business Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700">نوع الحساب / النشاط *</label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'shop' as const, label: 'تاجر / محل', icon: Store },
              { id: 'restaurant' as const, label: 'صاحب مطعم', icon: UtensilsCrossed },
              { id: 'cafe' as const, label: 'صاحب كافيه', icon: Coffee },
            ]).map((opt) => {
              const Icon = opt.icon;
              const active = merchantType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMerchantType(opt.id);
                    if (opt.id === 'restaurant' || opt.id === 'cafe') {
                      setAppMenuCategories(getDefaultMenuCategories(opt.id));
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-50 border-[#C86D24] text-[#13202C] shadow-2xs'
                      : 'bg-[#F8F9FA] border-slate-200 text-slate-600 hover:border-amber-300'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? 'text-[#C86D24]' : 'text-slate-400'}`} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {myMerchant?.status === 'rejected' && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-900 leading-relaxed">
            لم تتم الموافقة على الطلب السابق لـ <strong>{myMerchant.shopName}</strong>. يمكنك تحديث
            البيانات وإعادة إرسال الطلب للمراجعة.
          </div>
        )}

        <form onSubmit={handleSubmitJoinRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {merchantType === 'restaurant'
                ? 'اسم المطعم *'
                : merchantType === 'cafe'
                  ? 'اسم الكافيه *'
                  : 'اسم المحل / النشاط التجاري *'}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={
                merchantType === 'restaurant'
                  ? 'مثال: مطعم أبو شقرة للمشويات / مطعم الشام'
                  : merchantType === 'cafe'
                    ? 'مثال: كافيه روما / أرابيكا كافيه'
                    : 'مثال: سوبرماركت البركة / معرض النور'
              }
              className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
            />
          </div>

          {/* Restaurant / Cafe / Shop Photo Upload */}
          <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4 space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
              <ImageIcon className="w-4 h-4 text-[#C86D24]" />
              <span>
                {isFoodMode
                  ? 'صورة / شعار (لوجو) المطعم أو الكافيه (تظهر للعملاء) *'
                  : 'صورة أو شعار المحل (اختياري)'}
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold transition-colors cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>{uploadingShopImg ? 'جاري معالجة الصورة...' : 'اختيار / تصوير الصورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePickLogoFile(e, setShopImageUrl, setUploadingShopImg)}
                />
              </label>
              {shopImageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={shopImageUrl}
                    alt="معاينة الصورة"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-amber-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShopImageUrl('')}
                    className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                  >
                    إزالة
                  </button>
                </div>
              )}
            </div>
          </div>

          {isFoodMode && (
            <>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>عنوان / منطقة المطعم أو الكافيه (اختياري)</span>
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  placeholder="مثال: مدينة نصر — شارع مصطفى النحاس"
                  className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                />
              </div>

              <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                  <Tag className="w-3.5 h-3.5 text-[#C86D24]" />
                  <span>تصنيفات المنيو (لتنظيم وجباتك ومشروباتك للعملاء)</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {appMenuCategories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-[#13202C]"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAppMenuCategories((prev) => prev.filter((c) => c !== cat))
                        }
                        aria-label={`حذف تصنيف ${cat}`}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newAppMenuCat}
                    onChange={(e) => setNewAppMenuCat(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const next = sanitizeMenuCategories([
                          ...appMenuCategories,
                          newAppMenuCat,
                        ]);
                        setAppMenuCategories(next);
                        setNewAppMenuCat('');
                      }
                    }}
                    placeholder="أضف تصنيفاً جديداً (مثال: بيتزا، مشويات، عصائر)..."
                    className="flex-1 text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = sanitizeMenuCategories([
                        ...appMenuCategories,
                        newAppMenuCat,
                      ]);
                      setAppMenuCategories(next);
                      setNewAppMenuCat('');
                    }}
                    className="px-3 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + إضافة
                  </button>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              رقم التليفون للتواصل *
            </label>
            <input
              type="tel"
              required
              minLength={8}
              maxLength={25}
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010xxxxxxxx"
              className="w-full font-mono-nums text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isFoodMode ? 'اسم صاحب المطعم / الكافيه *' : 'اسم التاجر / المسؤول *'}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="الاسم الكامل لصاحب النشاط أو المسؤول"
              className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              البريد الإلكتروني المرتبط بالحساب
            </label>
            <input
              type="email"
              disabled
              dir="ltr"
              value={userEmail}
              className="w-full font-mono-nums text-xs px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-slate-500 text-left"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {isFoodMode
                ? 'نبذة عن المأكولات / المشروبات (تظهر تحت اسم مطعمك)'
                : 'نوع المنتجات / ملاحظات إضافية (اختياري)'}
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                merchantType === 'restaurant'
                  ? 'مثال: مشويات فحم، وجبات غداء للموظفين، شاورما وسندوتشات طازجة...'
                  : merchantType === 'cafe'
                    ? 'مثال: قهوة مختصة، لاتيه ومشروبات باردة، وافل وكيك طازج...'
                    : 'اذكر أبرز الأقسام والمنتجات التي يوفرها محلك...'
              }
              className="w-full text-sm px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white resize-none"
            />
          </div>

          {appError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              {appError}
            </p>
          )}

          <button
            type="submit"
            disabled={submittingApp || uploadingShopImg}
            className="w-full py-3 px-5 bg-[#C86D24] text-white text-sm font-bold rounded-xl hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submittingApp
              ? 'جاري إرسال الطلب...'
              : merchantType === 'restaurant'
                ? 'إرسال طلب الانضمام كصاحب مطعم'
                : merchantType === 'cafe'
                  ? 'إرسال طلب الانضمام كصاحب كافيه'
                  : 'إرسال طلب الانضمام كتاجر'}
          </button>
        </form>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: PENDING OWNER APPROVAL
  // =========================================================================
  if (myMerchant.status === 'pending') {
    return (
      <div className="max-w-xl mx-auto my-8 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
          <Clock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#13202C]">
          طلب الانضمام قيد المراجعة
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          تم استلام طلب انضمام محلك <strong className="text-[#13202C]">{myMerchant.shopName}</strong>{' '}
          بنجاح. سيقوم مالك متجر سند بالتواصل معك على الرقم{' '}
          <strong dir="ltr" className="font-mono-nums text-[#C86D24]">
            {myMerchant.phone}
          </strong>{' '}
          وفور الموافقة ستفتح لك هنا لوحة إضافة وحذف وتسعير منتجاتك تلقائياً.
        </p>
        <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5 text-right">
          <div>
            اسم المحل: <strong className="text-[#13202C]">{myMerchant.shopName}</strong>
          </div>
          <div>
            اسم المسؤول: <strong className="text-[#13202C]">{myMerchant.ownerName}</strong>
          </div>
          <div>
            رقم التواصل:{' '}
            <strong dir="ltr" className="font-mono-nums text-[#13202C]">
              {myMerchant.phone}
            </strong>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // APPROVED MERCHANT ACCOUNT SHELL (ORDERS ALERTS + MONTHLY STATEMENT + CATALOG)
  // =========================================================================
  const isFoodPartner =
    myMerchant.merchantType === 'restaurant' || myMerchant.merchantType === 'cafe';

  const approvedMerchantHeaderAndTabs = (
    <>
      {/* Merchant Account Identity & Balance Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex items-start gap-3.5">
          {myMerchant.shopImageUrl ? (
            <img
              src={myMerchant.shopImageUrl}
              alt={myMerchant.shopName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover border border-amber-200 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-[#13202C] text-[#F59E0B] flex items-center justify-center shrink-0">
              {myMerchant.merchantType === 'restaurant' ? (
                <UtensilsCrossed className="w-6 h-6" />
              ) : myMerchant.merchantType === 'cafe' ? (
                <Coffee className="w-6 h-6" />
              ) : (
                <Store className="w-6 h-6" />
              )}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-[#13202C]">
                حساب التاجر — {myMerchant.shopName}
              </h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
                {myMerchant.catalogSubmitted
                  ? 'حساب نشط — الكتالوج مسلّم للمشرفين ✓'
                  : isFoodPartner
                    ? 'مطعم / كافيه معتمد ✓'
                    : 'تاجر معتمد ✓'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              تابع إشعارات الطلبات الواردة فور طلب العملاء من منتجاتك بتكلفتها الدقيقة، وراجع كشف
              حسابك الشهري ومستحقاتك المالية في أي وقت.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl text-center">
            <div className="text-[11px] font-semibold text-[#9A4E12]">المستحق لك حالياً</div>
            <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
              {formatEGP(myUnpaidBalance)}
            </div>
          </div>
          <div className="px-4 py-2 bg-[#F8F9FA] border border-slate-200 rounded-xl text-center">
            <div className="text-[11px] text-slate-500">
              {isFoodPartner ? 'أصناف المنيو' : 'منتجاتك'}
            </div>
            <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
              {myProducts.length}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMerchantTab('reviews')}
            className="px-4 py-2 bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200 rounded-xl text-center transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-semibold text-[#9A4E12] flex items-center justify-center gap-1">
              <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
              <span>تقييم العملاء</span>
            </div>
            <div className="font-mono-nums text-base sm:text-lg font-extrabold text-[#13202C]">
              {merchantRating && merchantRating.count > 0
                ? `${merchantRating.average.toFixed(1)} (${merchantRating.count})`
                : '—'}
            </div>
          </button>
        </div>
      </div>

      {/* Live Prep Time & Peak Busy Mode Quick Control Bar */}
      <div
        className={`rounded-2xl border p-4 space-y-3 print:hidden transition-colors ${
          busyModeDraft
            ? 'bg-amber-50/90 border-amber-300'
            : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                busyModeDraft
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-[#13202C] text-[#F59E0B]'
              }`}
            >
              {busyModeDraft ? <Flame className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xs sm:text-sm font-extrabold text-[#13202C]">
                  وقت التحضير المتوقع ووضع الذروة
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[#13202C]">
                  يظهر للعميل: {formatPrepAndDeliveryLabel(prepTimeDraft, busyModeDraft, busyExtraDraft)}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                حدّد وقت تجهيز الطلب بدقة وفعّل «وضع الذروة» وقت الضغط لتحديث موعد التوصيل تلقائياً للعملاء ومنع التأخير.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={savingPrepBusy}
            onClick={() =>
              void handleSavePrepAndBusyMode(prepTimeDraft, !busyModeDraft, busyExtraDraft)
            }
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              busyModeDraft
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                : 'bg-amber-100 hover:bg-amber-200 text-[#9A4E12] border border-amber-300'
            }`}
          >
            <Flame className="w-4 h-4 shrink-0" />
            <span>
              {busyModeDraft
                ? `وضع الذروة مفعّل (+${busyExtraDraft} د) — اضغط للإيقاف`
                : `تفعيل وضع الذروة (+${busyExtraDraft} دقيقة)`}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-600 ml-1">وقت التحضير:</span>
            {PREP_TIME_PRESETS.map((mins) => {
              const active = prepTimeDraft === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  disabled={savingPrepBusy}
                  onClick={() =>
                    void handleSavePrepAndBusyMode(mins, busyModeDraft, busyExtraDraft)
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono-nums transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[#13202C] text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {mins} د
                </button>
              );
            })}
          </div>

          {prepBusyFeedback && (
            <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{prepBusyFeedback}</span>
            </span>
          )}
        </div>
      </div>

      {/* 4-Tab Merchant Account Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 print:hidden">
        <button
          type="button"
          onClick={() => setMerchantTab('orders')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            merchantTab === 'orders'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <BellRing
            className={`w-4 h-4 ${
              merchantTab === 'orders' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
            }`}
          />
          <span>إشعارات الطلبات الواردة</span>
          {unreadMerchantOrdersCount > 0 && (
            <span className="font-mono-nums text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white leading-none">
              {unreadMerchantOrdersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMerchantTab('statement')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            merchantTab === 'statement'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <FileSpreadsheet
            className={`w-4 h-4 ${
              merchantTab === 'statement' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
            }`}
          />
          <span>كشف الحساب الشهري</span>
          {myUnpaidBalance > 0 && (
            <span
              className={`inline-flex items-center gap-1 font-mono-nums text-[11px] font-bold px-2 py-0.5 rounded-full leading-none ${
                merchantTab === 'statement'
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-amber-100 text-[#9A4E12]'
              }`}
            >
              <Wallet className="w-3 h-3" />
              {formatEGP(myUnpaidBalance)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setMerchantTab('catalog')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            merchantTab === 'catalog'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <Package
            className={`w-4 h-4 ${
              merchantTab === 'catalog' ? 'text-[#F59E0B]' : 'text-[#C86D24]'
            }`}
          />
          <span>{isFoodPartner ? 'المنيو وإعدادات المكان' : 'منتجاتي وإعدادات المتجر'}</span>
          <span
            className={`font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
              merchantTab === 'catalog'
                ? 'bg-white/15 text-white'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {myProducts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMerchantTab('reviews')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            merchantTab === 'reviews'
              ? 'bg-[#13202C] text-white shadow-xs'
              : 'text-[#13202C] hover:bg-slate-50'
          }`}
        >
          <Star
            className={`w-4 h-4 ${
              merchantTab === 'reviews'
                ? 'text-[#F59E0B] fill-[#F59E0B]'
                : 'text-[#C86D24] fill-amber-400'
            }`}
          />
          <span>تقييمات العملاء</span>
          {merchantRating && merchantRating.count > 0 && (
            <span
              className={`font-mono-nums text-[11px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                merchantTab === 'reviews'
                  ? 'bg-[#C86D24] text-white'
                  : 'bg-amber-100 text-[#9A4E12]'
              }`}
            >
              {merchantRating.average.toFixed(1)} ★
            </span>
          )}
        </button>
      </div>
    </>
  );

  // If the approved merchant is viewing Customer Reviews tab
  if (merchantTab === 'reviews') {
    return (
      <div className="space-y-6">
        {approvedMerchantHeaderAndTabs}
        <MerchantReviewsSection
          merchantId={myMerchant.id}
          merchantName={myMerchant.shopName}
          merchantType={myMerchant.merchantType || 'shop'}
          userUid={userUid}
          userDisplayName={userDisplayName}
          isSupervisor={isSiteOwner}
          readOnly
        />
      </div>
    );
  }

  // If the approved merchant is viewing Incoming Orders or Monthly Statement tabs
  if (merchantTab === 'orders' || merchantTab === 'statement') {
    return (
      <div className="space-y-6">
        {approvedMerchantHeaderAndTabs}
        {merchantTab === 'orders' && merchantReturnRequests.length > 0 && (
          <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#C86D24]" />
                <h3 className="font-display text-sm font-extrabold text-[#13202C]">
                  إشعارات طلبات الاستبدال والاسترجاع المرتبطة بمتجرك ({merchantReturnRequests.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">تُدار التسوية بالتنسيق مع إدارة سند</span>
            </div>
            <div className="space-y-2">
              {merchantReturnRequests.slice(0, 6).map((req) => {
                const st = RETURN_STATUS_META[req.status];
                return (
                  <div
                    key={req.id}
                    className="rounded-xl bg-[#F8F9FA] border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-[#13202C]">
                        <span className="font-mono-nums text-[#C86D24]">{req.requestNumber}</span> ·{' '}
                        {req.requestType === 'exchange' ? 'استبدال' : 'استرجاع'} — {req.itemNamesSummary}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        طلب أصلي: {req.orderNumber} · السبب: {RETURN_REASON_LABELS[req.reason]} · العميل:{' '}
                        {req.customerName}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-bold shrink-0 ${st.bgClass} ${st.textClass}`}
                    >
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <MerchantAccountStatementPanel
          merchantShopName={myMerchant.shopName}
          merchantPhone={myMerchant.phone}
          merchantOrders={merchantOrders}
          mode={merchantTab}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 5: APPROVED MERCHANT — LOCKED CATALOG TAB (SUPERVISOR CONTROL ONLY)
  // =========================================================================
  if (myMerchant.catalogSubmitted) {
    return (
      <div className="space-y-6">
        {approvedMerchantHeaderAndTabs}

        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <Lock className="w-5 h-5 text-[#C86D24] shrink-0 mt-0.5" />
          <p className="text-xs text-amber-950 leading-relaxed">
            تم اعتماد واستلام جميع منتجاتك بنجاح. وفق سياسة متجر سند، انتقل التحكم الكامل في تعديل
            الأسعار والمخزون أو حذف المنتجات حصرياً إلى <strong>المشرفين وصاحب الموقع</strong>،
            ويمكنك متابعة كل طلباتك وكشف حسابك الشهري من التبويبات أعلاه.
          </p>
        </div>

        {/* Read-Only Product List */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#13202C]">
              منتجات محلك المعروضة في المتجر (للاطلاع فقط)
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#C86D24]" />
              <span>تحت إدارة المشرفين</span>
            </span>
          </div>

          {myProducts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              لا توجد منتجات مسجلة حالياً تحت اسم محلك.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">المنتج</th>
                    <th className="py-3 px-3">القسم</th>
                    <th className="py-3 px-3">السعر الأساسي</th>
                    <th className="py-3 px-3">المخزون</th>
                    <th className="py-3 px-4 text-left">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {myProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-md object-cover bg-slate-100 shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-[#13202C]">{p.name}</div>
                            <div className="text-[11px] text-slate-500">{p.unitLabel}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{getCategoryName(p.category)}</td>
                      <td className="py-3 px-3 font-mono-nums font-bold text-[#13202C]">
                        {formatEGP(p.merchantOriginalPrice ?? p.basePrice)}
                      </td>
                      <td className="py-3 px-3 font-mono-nums">{p.stock}</td>
                      <td className="py-3 px-4 text-left">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>بيد المشرفين</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 6: APPROVED ACTIVE MERCHANT WORKSPACE (ADD / PRICE / DELETE OWN PRODUCTS)
  // =========================================================================
  return (
    <div className="space-y-6">
      {approvedMerchantHeaderAndTabs}

      {/* Restaurant / Cafe Storefront Card Editor (Photo, Address, Bio) */}
      {isFoodPartner && (
        <form
          onSubmit={handleSaveRestaurantPublicProfile}
          className="bg-gradient-to-l from-amber-50/60 via-white to-orange-50/40 border border-amber-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#C86D24]" />
            <h2 className="font-display text-base font-bold text-[#13202C]">
              صورة وبيانات {myMerchant.merchantType === 'cafe' ? 'الكافيه' : 'المطعم'} في واجهة
              العملاء
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            <div className="space-y-2">
              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-amber-200 bg-white">
                <img
                  src={profileImgDraft || DEFAULT_RESTAURANT_COVER}
                  alt={myMerchant.shopName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-[#B45309] text-xs font-bold cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>{uploadingShopImg ? 'جاري الرفع...' : 'تغيير صورة / لوجو المكان'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePickLogoFile(e, setProfileImgDraft, setUploadingShopImg)}
                />
              </label>
            </div>

            <div className="md:col-span-2 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  العنوان / المنطقة الظاهرة للعملاء
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={profileAddrDraft}
                  onChange={(e) => setProfileAddrDraft(e.target.value)}
                  placeholder="مثال: مدينة نصر — شارع عباس العقاد"
                  className="w-full text-xs px-3 py-2.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  نبذة تعريفية عن الأصناف والمأكولات
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={profileDescDraft}
                  onChange={(e) => setProfileDescDraft(e.target.value)}
                  placeholder="مثال: مشويات فحم طازجة ووجبات غداء للموظفين"
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] resize-none"
                />
              </div>

              {/* Menu Categories Manager for Restaurant / Cafe */}
              <div className="bg-white/90 border border-amber-200/80 rounded-xl p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                    <Tag className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>تصنيفات المنيو ({profileMenuCategories.length}/15)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setProfileMenuCategories(
                        getDefaultMenuCategories(myMerchant.merchantType)
                      )
                    }
                    className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    استعادة التصنيفات الافتراضية
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profileMenuCategories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-[#13202C]"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setProfileMenuCategories((prev) => prev.filter((c) => c !== cat))
                        }
                        aria-label={`حذف تصنيف ${cat}`}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newProfileMenuCat}
                    onChange={(e) => setNewProfileMenuCat(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const next = sanitizeMenuCategories([
                          ...profileMenuCategories,
                          newProfileMenuCat,
                        ]);
                        setProfileMenuCategories(next);
                        setNewProfileMenuCat('');
                      }
                    }}
                    placeholder="أضف تصنيف منيو جديد (مثال: مقبلات، مشويات، عصائر)..."
                    className="flex-1 text-xs px-3 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = sanitizeMenuCategories([
                        ...profileMenuCategories,
                        newProfileMenuCat,
                      ]);
                      setProfileMenuCategories(next);
                      setNewProfileMenuCat('');
                    }}
                    className="px-3 py-2 bg-amber-100 hover:bg-[#C86D24] text-[#9A4E12] hover:text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + إضافة تصنيف
                  </button>
                </div>
              </div>

              {/* Operating Hours, Delivery Time, Minimum Order & Temp Pause */}
              <div className="bg-white/90 border border-amber-200/80 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#13202C]">
                    <Clock className="w-3.5 h-3.5 text-[#C86D24]" />
                    <span>مواعيد العمل وحالة الاستقبال والتوصيل</span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profileTempClosed}
                      onChange={(e) => setProfileTempClosed(e.target.checked)}
                      className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span>إغلاق مؤقت الآن (إيقاف استقبال الطلبات)</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      وقت الفتح
                    </label>
                    <input
                      type="time"
                      value={profileOpenTime}
                      onChange={(e) => setProfileOpenTime(e.target.value)}
                      className="w-full font-mono-nums text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      وقت الإغلاق
                    </label>
                    <input
                      type="time"
                      value={profileCloseTime}
                      onChange={(e) => setProfileCloseTime(e.target.value)}
                      className="w-full font-mono-nums text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      وقت التوصيل المتوقع
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={profileDeliveryTime}
                      onChange={(e) => setProfileDeliveryTime(e.target.value)}
                      placeholder="مثال: 30 - 45 دقيقة"
                      className="w-full text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      الحد الأدنى للطلب (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={profileMinOrder}
                      onChange={(e) => setProfileMinOrder(e.target.value)}
                      placeholder="0 = بدون حد أدنى"
                      className="w-full font-mono-nums text-xs px-2.5 py-2 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24] focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {profileSavedMsg ? (
                  <span className="text-xs font-semibold text-emerald-700">{profileSavedMsg}</span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    تُحدَّث الصورة والبيانات وتصنيفات المنيو فوراً في خانة «المطاعم والكافيهات»
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingProfile || uploadingShopImg}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingProfile ? 'جاري الحفظ...' : 'حفظ بيانات وتصنيفات المكان'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Add Merchant / Restaurant Menu Product Form */}
      <form
        onSubmit={handleMerchantAddProduct}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#C86D24]" />
          <h2 className="font-display text-base font-bold text-[#13202C]">
            {isFoodPartner
              ? `إضافة وجبة / مشروب جديد في منيو (${myMerchant.shopName})`
              : `إضافة منتج جديد لمحلك (${myMerchant.shopName})`}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isFoodPartner ? 'اسم الوجبة / المشروب / الصنف *' : 'اسم المنتج *'}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder={
                myMerchant.merchantType === 'restaurant'
                  ? 'مثال: وجبة شاورما عربي مع بطاطس وثومية'
                  : myMerchant.merchantType === 'cafe'
                    ? 'مثال: أيس لاتيه كراميل حجم كبير'
                    : 'مثال: زيت عباد الشمس صافي 1 لتر'
              }
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">القسم *</label>
            <select
              value={prodCategory}
              onChange={(e) => setProdCategory(e.target.value as CategoryId)}
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameAr}
                </option>
              ))}
            </select>
          </div>

          {(isFoodPartner || prodCategory === 'restaurants_cafes') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                تصنيف المنيو (مثال: مقبلات، وجبات رئيسية، مشروبات)
              </label>
              <select
                value={prodMenuCategory}
                onChange={(e) => setProdMenuCategory(e.target.value)}
                className="w-full text-xs px-3 py-2.5 bg-amber-50/60 border border-amber-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
              >
                <option value="">بدون تصنيف محدد</option>
                {(profileMenuCategories.length > 0
                  ? profileMenuCategories
                  : getDefaultMenuCategories(myMerchant.merchantType || 'restaurant')
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">الوحدة / الحجم</label>
            <input
              type="text"
              required
              maxLength={40}
              value={prodUnit}
              onChange={(e) => setProdUnit(e.target.value)}
              placeholder="قطعة / 1 كجم / عبوة"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              السعر (ج.م) *
            </label>
            <input
              type="number"
              required
              min={1}
              max={500000}
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="مثال: 120"
              className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              السعر قبل الخصم (اختياري)
            </label>
            <input
              type="number"
              min={0}
              max={500000}
              value={prodComparePrice}
              onChange={(e) => setProdComparePrice(e.target.value)}
              placeholder="اختياري"
              className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              الكمية المتاحة بالمخزون *
            </label>
            <input
              type="number"
              required
              min={0}
              max={100000}
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
              className="w-full font-mono-nums text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              وصف المنتج (اختياري)
            </label>
            <input
              type="text"
              maxLength={600}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="مواصفات ومميزات المنتج"
              className="w-full text-xs px-3 py-2.5 bg-[#F8F9FA] border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <ProductImagePicker value={prodImageUrl} onChange={setProdImageUrl} />
          </div>

          {(isFoodPartner || prodCategory === 'restaurants_cafes') && (
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 lg:grid-cols-2 gap-3.5 pt-1">
              {/* Meal Sizes Builder */}
              <div className="bg-amber-50/40 border border-amber-200/80 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#13202C]">
                    أحجام الوجبة / المشروب (اختياري)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProdMealSizes([
                        { label: 'صغير', extraPrice: 0 },
                        { label: 'وسط', extraPrice: 25 },
                        { label: 'كبير', extraPrice: 45 },
                      ])
                    }
                    className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    + أحجام قياسية (صغير / وسط / كبير)
                  </button>
                </div>
                {prodMealSizes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {prodMealSizes.map((sz) => (
                      <span
                        key={sz.label}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-xs font-semibold text-[#13202C]"
                      >
                        <span>
                          {sz.label}
                          {sz.extraPrice > 0 ? ` (+${sz.extraPrice} ج.م)` : ' (السعر الأساسي)'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setProdMealSizes((prev) => prev.filter((item) => item.label !== sz.label))
                          }
                          aria-label={`حذف حجم ${sz.label}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newSizeLabel}
                    onChange={(e) => setNewSizeLabel(e.target.value)}
                    placeholder="اسم الحجم (مثال: دبل / عائلي)"
                    className="flex-1 text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={newSizeExtra}
                    onChange={(e) => setNewSizeExtra(e.target.value)}
                    placeholder="+ فرق السعر"
                    className="w-24 font-mono-nums text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const label = newSizeLabel.trim().slice(0, 40);
                      const extra = Math.max(0, Math.min(50000, Number(newSizeExtra) || 0));
                      if (!label) return;
                      setProdMealSizes((prev) =>
                        sanitizeMealSizes([...prev, { label, extraPrice: extra }])
                      );
                      setNewSizeLabel('');
                      setNewSizeExtra('0');
                    }}
                    className="px-3 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + إضافة
                  </button>
                </div>
              </div>

              {/* Meal Add-ons Builder */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#13202C]">
                    إضافات اختيارية للوجبة (اختياري)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProdMealAddons([
                        { label: 'جبنة شيدر إضافية', price: 15 },
                        { label: 'صوص ثومية / باربيكيو', price: 10 },
                        { label: 'بطاطس محمرة', price: 25 },
                        { label: 'مشروب غازي', price: 20 },
                      ])
                    }
                    className="text-[11px] font-semibold text-[#C86D24] hover:underline cursor-pointer"
                  >
                    + إضافات سريعة جاهزة
                  </button>
                </div>
                {prodMealAddons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {prodMealAddons.map((ad) => (
                      <span
                        key={ad.label}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#13202C]"
                      >
                        <span>
                          {ad.label} (+{ad.price} ج.م)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setProdMealAddons((prev) => prev.filter((item) => item.label !== ad.label))
                          }
                          aria-label={`حذف إضافة ${ad.label}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={newAddonLabel}
                    onChange={(e) => setNewAddonLabel(e.target.value)}
                    placeholder="اسم الإضافة (مثال: جبنة زيادة)"
                    className="flex-1 text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={newAddonPrice}
                    onChange={(e) => setNewAddonPrice(e.target.value)}
                    placeholder="السعر"
                    className="w-24 font-mono-nums text-xs px-2.5 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#C86D24]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const label = newAddonLabel.trim().slice(0, 40);
                      const price = Math.max(0, Math.min(50000, Number(newAddonPrice) || 0));
                      if (!label) return;
                      setProdMealAddons((prev) =>
                        sanitizeMealAddons([...prev, { label, price }])
                      );
                      setNewAddonLabel('');
                      setNewAddonPrice('15');
                    }}
                    className="px-3 py-2 bg-[#13202C] hover:bg-[#C86D24] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + إضافة
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {prodError && <p className="text-xs text-rose-700">{prodError}</p>}
        {prodSuccess && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {prodSuccess}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={prodOnOffer}
              onChange={(e) => setProdOnOffer(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>إدراج المنتج ضمن العروض</span>
          </label>
          <button
            type="submit"
            disabled={savingProd}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C86D24] text-white text-xs font-bold rounded-lg hover:bg-[#AE5D1D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{savingProd ? 'جاري الإضافة...' : 'إضافة المنتج'}</span>
          </button>
        </div>
      </form>

      {/* Merchant's Own Products Management Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#13202C]">
              منتجات محلك ({myProducts.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكنك تعديل الأسعار والمخزون أو حذف أي منتج خاص بك قبل التسليم النهائي للمشرفين
            </p>
          </div>
        </div>

        {myProducts.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            لم تقم بإضافة منتجات بعد. استخدم النموذج أعلاه لإضافة أول منتج لمحلك.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-3">{isFoodPartner ? 'تصنيف المنيو' : 'القسم'}</th>
                  <th className="py-3 px-3">السعر (ج.م)</th>
                  <th className="py-3 px-3">المخزون</th>
                  <th className="py-3 px-4 text-left">حفظ / حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {myProducts.map((p) => {
                  const draft = editDrafts[p.id] ?? {
                    price: String(p.merchantOriginalPrice ?? p.basePrice),
                    stock: String(p.stock),
                    menuCategory: p.menuCategory || '',
                  };
                  const availableMenuCats =
                    profileMenuCategories.length > 0
                      ? profileMenuCategories
                      : getDefaultMenuCategories(myMerchant.merchantType || 'restaurant');
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-md object-cover bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#13202C] truncate max-w-[220px]">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-500">{p.unitLabel}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {isFoodPartner ? (
                          <select
                            value={draft.menuCategory}
                            onChange={(e) =>
                              setEditDrafts((prev) => ({
                                ...prev,
                                [p.id]: {
                                  price: draft.price,
                                  stock: draft.stock,
                                  menuCategory: e.target.value,
                                },
                              }))
                            }
                            className="text-xs px-2 py-1.5 bg-amber-50/50 border border-amber-200 rounded-md focus:outline-none focus:border-[#C86D24]"
                          >
                            <option value="">أصناف أخرى</option>
                            {availableMenuCats.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                            {draft.menuCategory && !availableMenuCats.includes(draft.menuCategory) && (
                              <option value={draft.menuCategory}>{draft.menuCategory}</option>
                            )}
                          </select>
                        ) : (
                          getCategoryName(p.category)
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={1}
                          max={500000}
                          value={draft.price}
                          onChange={(e) =>
                            setEditDrafts((prev) => ({
                              ...prev,
                              [p.id]: {
                                price: e.target.value,
                                stock: draft.stock,
                                menuCategory: draft.menuCategory,
                              },
                            }))
                          }
                          className="w-24 font-mono-nums px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md text-xs"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          value={draft.stock}
                          onChange={(e) =>
                            setEditDrafts((prev) => ({
                              ...prev,
                              [p.id]: {
                                price: draft.price,
                                stock: e.target.value,
                                menuCategory: draft.menuCategory,
                              },
                            }))
                          }
                          className="w-20 font-mono-nums px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-200 rounded-md text-xs"
                        />
                      </td>
                      <td className="py-3 px-4 text-left">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleMerchantUpdateProduct(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#13202C] text-white rounded-md hover:bg-[#C86D24] transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{savedProdId === p.id ? 'تم الحفظ' : 'حفظ التعديل'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMerchantDeleteProduct(p.id)}
                            aria-label="حذف المنتج"
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Finalize & Handoff Control to Supervisors */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-amber-950 flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C86D24]" />
              <span>إنهاء إضافة المنتجات وتسليم التحكم للمشرفين</span>
            </h3>
            <p className="text-xs text-amber-900 leading-relaxed">
              عند الانتهاء من إدخال جميع منتجات محلك وتحديد أسعارها، اضغط على زر التسليم النهائي. بعد
              التأكيد، لن يمكنك تعديل أو حذف المنتجات وسيكون التحكم فيها حصرياً لمشرفي المتجر.
            </p>
          </div>

          {!confirmLockOpen ? (
            <button
              type="button"
              disabled={myProducts.length === 0}
              onClick={() => setConfirmLockOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-lg hover:bg-[#1E3142] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-[#F59E0B]" />
              <span>اعتماد وتسليم جميع المنتجات للمشرفين</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={lockingCatalog}
                onClick={handleFinalizeMerchantCatalog}
                className="px-4 py-2 bg-rose-700 text-white text-xs font-bold rounded-lg hover:bg-rose-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {lockingCatalog ? 'جاري التسليم...' : 'تأكيد التسليم النهائي للمشرفين'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmLockOpen(false)}
                className="px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                تراجع
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
