import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  HeartHandshake,
  Hospital,
  Phone,
  PhoneCall,
  Search,
  ShieldAlert,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/appExperience';

interface ImportantNumbersViewProps {
  onBack: () => void;
}

type DirectoryCategoryId =
  | 'all'
  | 'emergency'
  | 'government'
  | 'medical'
  | 'restaurants'
  | 'charities';

interface DirectoryPhone {
  display: string;
  dial: string;
}

interface DirectoryEntry {
  id: string;
  name: string;
  category: Exclude<DirectoryCategoryId, 'all'>;
  subLabel?: string;
  phones: DirectoryPhone[];
}

const DIRECTORY_CATEGORIES: {
  id: Exclude<DirectoryCategoryId, 'all'>;
  title: string;
  shortLabel: string;
  subtitle: string;
}[] = [
  {
    id: 'emergency',
    title: '1. الطوارئ والخطوط الساخنة الموحدة',
    shortLabel: 'الطوارئ',
    subtitle: 'اتصال فوري على مدار الساعة للنجدة والإسعاف والحماية المدنية والمرافق',
  },
  {
    id: 'government',
    title: '2. الجهات والمديريات الحكومية',
    shortLabel: 'الجهات الحكومية',
    subtitle: 'ديوان عام محافظة مطروح، غرفة العمليات المركزية، والمديريات الخدمية',
  },
  {
    id: 'medical',
    title: '3. المستشفيات والصيدليات',
    shortLabel: 'المستشفيات والصيدليات',
    subtitle: 'المستشفيات الرئيسية والتخصصية وصيدليات مرسى مطروح',
  },
  {
    id: 'restaurants',
    title: '4. المطاعم',
    shortLabel: 'المطاعم',
    subtitle: 'أرقام الطلب السريع لأشهر مطاعم ومشويات وأسماك مطروح',
  },
  {
    id: 'charities',
    title: '5. الجمعيات الخيرية والأحزاب',
    shortLabel: 'الجمعيات والأحزاب',
    subtitle: 'المؤسسات الخيرية والخطوط الساخنة وخدمات التكافل الاجتماعي بمطروح',
  },
];

const DIRECTORY_ENTRIES: DirectoryEntry[] = [
  // 1. الطوارئ والخطوط الساخنة الموحدة
  {
    id: 'em-police',
    name: 'شرطة النجدة',
    category: 'emergency',
    subLabel: 'طوارئ أمنية',
    phones: [{ display: '122', dial: '122' }],
  },
  {
    id: 'em-ambulance',
    name: 'الإسعاف',
    category: 'emergency',
    subLabel: 'طوارئ طبية',
    phones: [{ display: '123', dial: '123' }],
  },
  {
    id: 'em-civil-defense',
    name: 'الإدارة العامة للحماية المدنية',
    category: 'emergency',
    subLabel: 'إطفاء وإنقاذ',
    phones: [{ display: '180', dial: '180' }],
  },
  {
    id: 'em-electricity',
    name: 'طوارئ الكهرباء',
    category: 'emergency',
    subLabel: 'أعطال وبلاغات',
    phones: [{ display: '121', dial: '121' }],
  },
  {
    id: 'em-water',
    name: 'طوارئ شركة مياه الشرب والصرف الصحي',
    category: 'emergency',
    subLabel: 'أعطال وبلاغات',
    phones: [{ display: '125', dial: '125' }],
  },
  {
    id: 'em-gas',
    name: 'طوارئ الغاز',
    category: 'emergency',
    subLabel: 'طوارئ المرافق',
    phones: [{ display: '129', dial: '129' }],
  },
  {
    id: 'em-tourism-police',
    name: 'شرطة / قطاع السياحة',
    category: 'emergency',
    subLabel: 'دعم الزوار والسياحة',
    phones: [{ display: '126', dial: '126' }],
  },
  {
    id: 'em-consumer',
    name: 'جهاز حماية المستهلك (الخط الساخن)',
    category: 'emergency',
    subLabel: 'شكاوى وبلاغات',
    phones: [{ display: '19588', dial: '19588' }],
  },

  // 2. الجهات والمديريات الحكومية
  {
    id: 'gov-diwan',
    name: 'ديوان عام محافظة مطروح',
    category: 'government',
    phones: [{ display: '0464935055', dial: '0464935055' }],
  },
  {
    id: 'gov-ops',
    name: 'غرفة العمليات المركزية',
    category: 'government',
    phones: [{ display: '0464933158', dial: '0464933158' }],
  },
  {
    id: 'gov-security',
    name: 'مديرية أمن مطروح',
    category: 'government',
    phones: [{ display: '4932199', dial: '0464932199' }],
  },
  {
    id: 'gov-health',
    name: 'مديرية الصحة بمطروح',
    category: 'government',
    phones: [{ display: '0464932188', dial: '0464932188' }],
  },
  {
    id: 'gov-education',
    name: 'مديرية التربية والتعليم',
    category: 'government',
    phones: [{ display: '0464941560', dial: '0464941560' }],
  },
  {
    id: 'gov-solidarity',
    name: 'مديرية التضامن الاجتماعي',
    category: 'government',
    phones: [{ display: '0464932860', dial: '0464932860' }],
  },
  {
    id: 'gov-post',
    name: 'مكتب بريد مطروح الرئيسي',
    category: 'government',
    phones: [{ display: '0464932367', dial: '0464932367' }],
  },

  // 3. المستشفيات والصيدليات
  {
    id: 'med-matrouh-general',
    name: 'مستشفى مطروح العام',
    category: 'medical',
    subLabel: 'مستشفى',
    phones: [{ display: '0464933355', dial: '0464933355' }],
  },
  {
    id: 'med-abdallah-eissa',
    name: 'مستشفى عبد الله عيسى التخصصي',
    category: 'medical',
    subLabel: 'مستشفى',
    phones: [{ display: '0464934823', dial: '0464934823' }],
  },
  {
    id: 'med-orabi',
    name: 'مستشفى عرابي التخصصي',
    category: 'medical',
    subLabel: 'مستشفى',
    phones: [
      { display: '0464935275', dial: '0464935275' },
      { display: '0464930263', dial: '0464930263' },
    ],
  },
  {
    id: 'ph-tohamy',
    name: 'صيدلية التهامي',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01008848918', dial: '01008848918' }],
  },
  {
    id: 'ph-hoda',
    name: 'صيدلية هدى',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '0464934902', dial: '0464934902' }],
  },
  {
    id: 'ph-saleh',
    name: 'صيدلية صالح',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '0464935255', dial: '0464935255' }],
  },
  {
    id: 'ph-stiha',
    name: 'صيدلية ستيحة',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '0464932346', dial: '0464932346' }],
  },
  {
    id: 'ph-sameh-noman',
    name: 'صيدلية دكتور سامح نعمان',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '0464942332', dial: '0464942332' }],
  },
  {
    id: 'ph-new-pharmacy',
    name: 'صيدلية نيوفارمسي',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '0464945575', dial: '0464945575' }],
  },
  {
    id: 'ph-omar-essam',
    name: 'صيدلية الدكتور عمر عصام سالم',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01120667997', dial: '01120667997' }],
  },
  {
    id: 'ph-khaled-morsi',
    name: 'صيدلية الدكتور خالد المرسي',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01018222199', dial: '01018222199' }],
  },
  {
    id: 'ph-farghaly',
    name: 'صيدلية فرغلي',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01229990999', dial: '01229990999' }],
  },
  {
    id: 'ph-ahmed-magdy',
    name: 'صيدلية أحمد مجدي (علم الروم)',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01090070105', dial: '01090070105' }],
  },
  {
    id: 'ph-hanan-abdelrahman',
    name: 'صيدلية الدكتورة حنان عبد الرحمن (بلو بيش)',
    category: 'medical',
    subLabel: 'صيدلية',
    phones: [{ display: '01010612299', dial: '01010612299' }],
  },

  // 4. المطاعم
  {
    id: 'rest-ahrar-old',
    name: 'مطعم الأحرار (الفرع القديم)',
    category: 'restaurants',
    phones: [{ display: '01033100442', dial: '01033100442' }],
  },
  {
    id: 'rest-ahrar-new',
    name: 'مطعم الأحرار (الفرع الجديد)',
    category: 'restaurants',
    phones: [{ display: '01099100442', dial: '01099100442' }],
  },
  {
    id: 'rest-khaled-fish',
    name: 'مطعم أسماك خالد وإخواته',
    category: 'restaurants',
    phones: [{ display: '01286696911', dial: '01286696911' }],
  },
  {
    id: 'rest-tekya',
    name: 'مطعم التكية (منطقة التحرير)',
    category: 'restaurants',
    phones: [{ display: '01223072072', dial: '01223072072' }],
  },
  {
    id: 'rest-taboula',
    name: 'مطعم تبولة (Taboula)',
    category: 'restaurants',
    phones: [{ display: '01021512143', dial: '01021512143' }],
  },
  {
    id: 'rest-beit-elez',
    name: 'مطعم بيت العز',
    category: 'restaurants',
    phones: [{ display: '0464947770', dial: '0464947770' }],
  },
  {
    id: 'rest-tokyo-smoke',
    name: 'مطعم طوكيو سموك هاوس',
    category: 'restaurants',
    phones: [{ display: '01101900800', dial: '01101900800' }],
  },
  {
    id: 'rest-ola-siwa',
    name: 'مطعم أولا (سيوة)',
    category: 'restaurants',
    phones: [{ display: '01099638526', dial: '01099638526' }],
  },
  {
    id: 'rest-kamna',
    name: 'قرية كمنه للمشويات',
    category: 'restaurants',
    phones: [{ display: '0464932107', dial: '0464932107' }],
  },
  {
    id: 'rest-magdy-seafood',
    name: 'مطعم مجدي للمأكولات البحرية',
    category: 'restaurants',
    phones: [{ display: '01271077771', dial: '01271077771' }],
  },
  {
    id: 'rest-mr-hunger',
    name: 'مستر هنجر',
    category: 'restaurants',
    phones: [{ display: '01004614615', dial: '01004614615' }],
  },

  // 5. الجمعيات الخيرية والأحزاب
  {
    id: 'ch-misr-elkheir',
    name: 'مؤسسة مصر الخير (مكتب مطروح)',
    category: 'charities',
    phones: [{ display: '0464930033', dial: '0464930033' }],
  },
  {
    id: 'ch-ekram',
    name: 'مؤسسة إكرام للتنمية',
    category: 'charities',
    phones: [{ display: '01286852872', dial: '01286852872' }],
  },
  {
    id: 'ch-orman',
    name: 'جمعية الأورمان (الخط الساخن)',
    category: 'charities',
    phones: [{ display: '19455', dial: '19455' }],
  },
  {
    id: 'ch-resala',
    name: 'جمعية رسالة (الخط الساخن)',
    category: 'charities',
    phones: [{ display: '19450', dial: '19450' }],
  },
  {
    id: 'ch-homat-elwatan',
    name: 'حزب حماة الوطن (أمانة مطروح)',
    category: 'charities',
    phones: [
      { display: '01222199698', dial: '01222199698' },
      { display: '01004917923', dial: '01004917923' },
    ],
  },
];

const QUICK_EMERGENCY_STRIP = [
  { label: 'شرطة النجدة', number: '122' },
  { label: 'الإسعاف', number: '123' },
  { label: 'الحماية المدنية', number: '180' },
  { label: 'الكهرباء', number: '121' },
  { label: 'المياه والصرف', number: '125' },
  { label: 'طوارئ الغاز', number: '129' },
];

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .trim();
}

function getCategoryIcon(category: Exclude<DirectoryCategoryId, 'all'>) {
  switch (category) {
    case 'emergency':
      return ShieldAlert;
    case 'government':
      return Building2;
    case 'medical':
      return Hospital;
    case 'restaurants':
      return UtensilsCrossed;
    case 'charities':
      return HeartHandshake;
  }
}

export function ImportantNumbersView({ onBack }: ImportantNumbersViewProps) {
  const [activeCategory, setActiveCategory] = useState<DirectoryCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<DirectoryCategoryId, number> = {
      all: DIRECTORY_ENTRIES.length,
      emergency: 0,
      government: 0,
      medical: 0,
      restaurants: 0,
      charities: 0,
    };
    for (const entry of DIRECTORY_ENTRIES) {
      counts[entry.category] += 1;
    }
    return counts;
  }, []);

  const filteredSections = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const categoriesToShow =
      activeCategory === 'all'
        ? DIRECTORY_CATEGORIES
        : DIRECTORY_CATEGORIES.filter((cat) => cat.id === activeCategory);

    return categoriesToShow
      .map((section) => {
        const items = DIRECTORY_ENTRIES.filter((entry) => {
          if (entry.category !== section.id) return false;
          if (!q) return true;
          const matchesName = normalizeSearchText(entry.name).includes(q);
          const matchesSub = entry.subLabel
            ? normalizeSearchText(entry.subLabel).includes(q)
            : false;
          const matchesPhone = entry.phones.some(
            (p) => p.display.includes(q) || p.dial.includes(q)
          );
          const matchesSection = normalizeSearchText(section.title).includes(q);
          return matchesName || matchesSub || matchesPhone || matchesSection;
        });
        return { ...section, items };
      })
      .filter((section) => section.items.length > 0);
  }, [activeCategory, searchQuery]);

  const totalMatches = useMemo(
    () => filteredSections.reduce((sum, sec) => sum + sec.items.length, 0),
    [filteredSections]
  );

  const handleCopyPhone = async (phoneValue: string) => {
    triggerHaptic('light');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(phoneValue);
      } else {
        const ta = document.createElement('textarea');
        ta.value = phoneValue;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedPhone(phoneValue);
      window.setTimeout(() => {
        setCopiedPhone((current) => (current === phoneValue ? null : current));
      }, 1800);
    } catch {
      // Fallback ignored gracefully if clipboard permissions are restricted
    }
  };

  return (
    <div dir="rtl" className="max-w-5xl mx-auto py-4 space-y-6">
      {/* Header Hero */}
      <header className="bg-[#13202C] text-white rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="font-mono-nums font-bold text-white">{DIRECTORY_ENTRIES.length}</span>
            <span>جهة ورقم موثّق</span>
            <span aria-hidden="true">·</span>
            <span>اتصال مباشر بضغطة واحدة</span>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <PhoneCall className="w-6 h-6 text-[#F59E0B]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-balance">
              أرقام تخصك — دليل أرقام وخدمات محافظة مطروح
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed max-w-2xl">
              قائمة شاملة ومجمعة بأرقام الطوارئ، الجهات الحكومية، المستشفيات، الصيدليات، المطاعم،
              والجمعيات الخيرية للتواصل السريع في أي وقت.
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الجهة، المستشفى، الصيدلية، المطعم أو الرقم..."
            aria-label="ابحث في دليل الأرقام"
            className="w-full min-h-[46px] pr-10 pl-10 py-2.5 bg-white text-[#13202C] placeholder:text-slate-400 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#13202C] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Rapid Emergency Dial Strip */}
      {!searchQuery.trim() && (activeCategory === 'all' || activeCategory === 'emergency') && (
        <section
          aria-label="أرقام الطوارئ السريعة"
          className="bg-rose-50/70 border border-rose-200/80 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-rose-900">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <h2 className="font-display text-sm sm:text-base font-bold">
                الاتصال السريع للطوارئ
              </h2>
            </div>
            <span className="text-xs text-rose-700">اضغط على الرقم للاتصال فوراً</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {QUICK_EMERGENCY_STRIP.map((item) => (
              <a
                key={item.number}
                href={`tel:${item.number}`}
                onClick={() => triggerHaptic('medium')}
                className="flex flex-col items-center justify-center min-h-[68px] px-3 py-2.5 rounded-xl bg-white border border-rose-200/90 hover:border-rose-500 hover:bg-rose-600 hover:text-white text-rose-950 transition-colors group"
              >
                <span className="font-mono-nums text-lg font-extrabold tracking-wide text-rose-700 group-hover:text-white">
                  {item.number}
                </span>
                <span className="text-[11px] font-bold text-slate-700 group-hover:text-rose-50 mt-0.5 text-center truncate max-w-full">
                  {item.label}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Category Filter Bar */}
      <nav aria-label="تصنيفات دليل الأرقام" className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl min-w-full sm:min-w-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveCategory('all');
            }}
            className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-[#13202C] text-white shadow-xs'
                : 'text-slate-700 hover:text-[#13202C] hover:bg-white/70'
            }`}
          >
            الكل ({categoryCounts.all})
          </button>
          {DIRECTORY_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveCategory(cat.id);
              }}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-[#C86D24] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#13202C] hover:bg-white/70'
              }`}
            >
              {cat.shortLabel} ({categoryCounts[cat.id]})
            </button>
          ))}
        </div>
      </nav>

      {/* Search Summary */}
      {searchQuery.trim() && (
        <div className="flex items-center justify-between gap-3 px-1 text-xs text-slate-600">
          <span>
            نتائج البحث عن «<strong className="text-[#13202C]">{searchQuery.trim()}</strong>» ·{' '}
            <span className="font-mono-nums font-bold">{totalMatches}</span> نتيجة
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            className="text-[#C86D24] font-bold hover:underline cursor-pointer"
          >
            عرض الدليل كاملاً
          </button>
        </div>
      )}

      {/* Empty Search State */}
      {filteredSections.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-base font-bold text-[#13202C]">
            لا توجد أرقام مطابقة لبحثك
          </p>
          <p className="text-xs text-slate-500">
            جرّب البحث بكلمة أخرى مثل «مستشفى»، «صيدلية»، «مطعم» أو رقم الهاتف.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-[#13202C] text-white text-xs font-bold rounded-xl hover:bg-[#C86D24] transition-colors cursor-pointer"
          >
            إعادة عرض جميع الأرقام
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredSections.map((section) => {
            const SectionIcon = getCategoryIcon(section.id);
            const isEmergency = section.id === 'emergency';

            return (
              <section key={section.id} className="space-y-3.5">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isEmergency
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-[#C86D24]'
                      }`}
                    >
                      <SectionIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#13202C]">
                        {section.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500 font-mono-nums">
                    {section.items.length} رقم
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {section.items.map((entry) => (
                    <div
                      key={entry.id}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#13202C] leading-snug">
                          {entry.name}
                        </h3>
                        {entry.subLabel && (
                          <p className="text-[11px] text-slate-500 mt-1">{entry.subLabel}</p>
                        )}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {entry.phones.map((phone) => {
                          const isCopied = copiedPhone === phone.display;
                          return (
                            <div
                              key={phone.display}
                              className="flex items-center justify-between gap-2"
                            >
                              <a
                                href={`tel:${phone.dial}`}
                                onClick={() => triggerHaptic('light')}
                                dir="ltr"
                                className="font-mono-nums text-sm sm:text-base font-extrabold text-[#13202C] hover:text-[#C86D24] tracking-wide transition-colors"
                              >
                                {phone.display}
                              </a>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleCopyPhone(phone.display)}
                                  aria-label={`نسخ رقم ${entry.name}`}
                                  className={`inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                    isCopied
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>تم النسخ</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>نسخ</span>
                                    </>
                                  )}
                                </button>

                                <a
                                  href={`tel:${phone.dial}`}
                                  onClick={() => triggerHaptic('medium')}
                                  aria-label={`اتصال بـ ${entry.name}`}
                                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                                    isEmergency
                                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                      : 'bg-[#C86D24] hover:bg-[#AE5D1D] text-white'
                                  }`}
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>اتصال</span>
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
