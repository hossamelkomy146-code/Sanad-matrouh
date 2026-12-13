import heroOccasionsImg from '../assets/images/occasions_hero_sebou_floral_1795605177368.jpg';
import sebouBoxImg from '../assets/images/occasions_sebou_box_1795605193901.jpg';
import bouquetFlowersImg from '../assets/images/occasions_bouquet_flowers_1795605179069.jpg';
import customCakeGiftImg from '../assets/images/occasions_custom_cake_gift_1795605180122.jpg';
import { OccasionPackage } from '../types';

export const OCCASIONS_VISUALS = {
  hero: heroOccasionsImg,
  sebou: sebouBoxImg,
  flowers: bouquetFlowersImg,
  cakeGift: customCakeGiftImg,
};

export const SEBOU_BOX_UNIT_PRICE_EGP = 18;

export const CURATED_OCCASION_PACKAGES: OccasionPackage[] = [
  {
    id: 'sebou_royal',
    occasionType: 'sebou',
    titleAr: 'باقة السبوع الملكي المتكاملة',
    titleEn: "Complete Royal Sebou' Package",
    subtitleAr: 'كل ما تحتاجه لاحتفال سبوع متكامل باسم المولود — توزيعات، غربال، شموع، تورتة، وبوكيه للأم.',
    subtitleEn: "Everything for a complete newborn Sebou': custom favor boxes, decorated ghorbal, candles, cake, and mom's bouquet.",
    startingPriceEgp: 2290,
    imageUrl: sebouBoxImg,
    highlightsAr: [
      '40 علبة توزيعات سبوع باسم المولود محشوة ملبس وحلوى',
      'غربال السبوع المزخرف بالستان + شموع وبخور السبوع',
      'تورتة سبوع مخصصة + بوكيه ورد طبيعي لتهنئة الأم',
    ],
    highlightsEn: [
      '40 personalized favor boxes filled with sugared almonds',
      'Ribboned wicker ghorbal + decorated candles & incense',
      'Custom newborn cake + fresh rose bouquet for mom',
    ],
    defaultSebouBoxes: 40,
    defaultSebouExtras: ['ghorbal_hawn', 'candles_incense', 'sebou_cake', 'mom_bouquet'],
    featured: true,
  },
  {
    id: 'sebou_classic',
    occasionType: 'sebou',
    titleAr: 'باقة توزيعات السبوع الكلاسيك',
    titleEn: "Classic Sebou' Favor Set",
    subtitleAr: 'تجهيز أنيق وسريع للسبوع: 30 علبة توزيعات فاخرة بالاسم مع الغربال والشموع.',
    subtitleEn: 'Refined classic setup: 30 personalized favor boxes with decorated ghorbal and satin candles.',
    startingPriceEgp: 1110,
    imageUrl: sebouBoxImg,
    highlightsAr: [
      '30 علبة توزيعات سبوع بتصميم ولد أو بنت أو محايد',
      'غربال وهون السبوع المزخرف + طقم شموع السبوع',
      'إمكانية تعديل العدد وإضافة بالونات أو صينية شوكولاتة',
    ],
    highlightsEn: [
      '30 ribboned favor boxes in boy, girl, or neutral theme',
      'Decorated ghorbal & mortar + candle set',
      'Easily customize box count or add balloons & chocolates',
    ],
    defaultSebouBoxes: 30,
    defaultSebouExtras: ['ghorbal_hawn', 'candles_incense'],
  },
  {
    id: 'flowers_crimson_ivory',
    occasionType: 'flowers',
    titleAr: 'بوكيه الجوري الطبيعي الفاخر',
    titleEn: 'Crimson & Ivory Garden Bouquet',
    subtitleAr: 'تنسيق يدوي من الورد الجوري الأحمر والأبيض مع أوراق اليوكاليبتوس وتغليف كتان وشريط ستان.',
    subtitleEn: 'Hand-tied fresh crimson and ivory garden roses with eucalyptus in matte linen wrap and silk ribbon.',
    startingPriceEgp: 480,
    imageUrl: bouquetFlowersImg,
    highlightsAr: [
      '20 وردة طبيعية طازجة منتقاة يومياً',
      'بطاقة إهداء مطبوعة برسالتك الخاصة مجاناً',
      'توصيل مبرّد في الموعد المحدد داخل مطروح',
    ],
    highlightsEn: [
      '20 fresh daily-picked garden roses',
      'Complimentary printed gift message card',
      'Scheduled punctual delivery across Matrouh',
    ],
    featured: true,
  },
  {
    id: 'cake_signature_gift',
    occasionType: 'cakes',
    titleAr: 'تورتة مناسبات مصممة + بوكس شوكولاتة',
    titleEn: 'Artisan Celebration Cake & Gift Box',
    subtitleAr: 'تورتة كريمة فاخرة بالفواكه الطازجة مع إمكانية الكتابة بالاسم وبوكس شوكولاتة فاخر.',
    subtitleEn: 'Handcrafted buttercream celebration cake with fresh fruit garnish and signature chocolate gift box.',
    startingPriceEgp: 890,
    imageUrl: customCakeGiftImg,
    highlightsAr: [
      'تورتة طازجة مقاس 8–10 أفراد (فانيليا، شوكولاتة أو ريد فيلفيت)',
      'كتابة الاسم أو عبارة التهنئة بدقة على التورتة',
      'بوكس شوكولاتة بلجيكي مغلّف بشريط ستان + كارت إهداء',
    ],
    highlightsEn: [
      'Fresh cake serving 8–10 guests (vanilla, chocolate, or red velvet)',
      'Custom name or congratulation inscription',
      'Ribboned gourmet chocolate box + gift card',
    ],
  },
  {
    id: 'gift_executive_box',
    occasionType: 'gifts',
    titleAr: 'بوكس الهدية الفوري (مولود / ترقية / زواج)',
    titleEn: 'Signature Instant Gift Box',
    subtitleAr: 'صندوق هدايا راقٍ يجمع بين الشوكولاتة الفاخرة، الورد الطبيعي، وكارت التهنئة لتوصيل فوري أو مفاجأة.',
    subtitleEn: 'Curated navy & gold gift box pairing artisan chocolates, fresh blooms, and a personalized greeting card.',
    startingPriceEgp: 650,
    imageUrl: customCakeGiftImg,
    highlightsAr: [
      'تغليف فاخر جاهز للإهداء الفوري بدون عناء',
      'خيار التوصيل كمفاجأة مباشرة لزميلك أو أسرتك',
      'متاح الدفع كاش أو خصم من الراتب للموظفين',
    ],
    highlightsEn: [
      'Luxury gift-ready presentation',
      'Surprise direct delivery to colleague or family',
      'Cash on delivery or employee salary deduction',
    ],
  },
  {
    id: 'celebration_birthday_work',
    occasionType: 'celebration',
    titleAr: 'باقة عيد ميلاد أو احتفال مقر العمل',
    titleEn: 'Birthday & Office Celebration Pack',
    subtitleAr: 'تجهيز متكامل لاحتفالات أعياد الميلاد أو تكريم الزملاء: تورتة، بالونات ولافتة، وضيافة سريعة.',
    subtitleEn: 'All-in-one setup for birthdays or workplace milestones: custom cake, balloon banner, and hospitality.',
    startingPriceEgp: 1350,
    imageUrl: heroOccasionsImg,
    highlightsAr: [
      'تورتة احتفال مخصصة + شموع وأطباق ضيافة',
      'ديكور بالونات ولافتة تهنئة جاهزة للتركيب',
      'تنسيق الموعد مباشرة مع مقر الشركة أو المنزل',
    ],
    highlightsEn: [
      'Custom celebration cake + candles & serving set',
      'Balloon decoration & custom celebration banner',
      'Coordinated directly to your office or home',
    ],
  },
];
