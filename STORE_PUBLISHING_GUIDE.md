# دليل نشر متجر سند (SANAD) على Google Play و Apple App Store

تم تجهيز المشروع بالمتطلبات الأساسية للقبول في متجري **Google Play** و **App Store**:
- صفحة سياسة خصوصية عامة مستقلة على الرابط: `https://YOUR_DOMAIN/privacy.html` (وداخل التطبيق عبر `#/privacy`).
- ميزة **حذف الحساب والبيانات الشخصية** داخل صفحة حساب العميل (إلزامية لشروط Apple و Google).
- إعدادات **PWA** كاملة (Manifest + Service Worker + أيقونات `192×192` و `512×512` + أيقونة `maskable` + أيقونة iOS).
- ملفات التغليف المبدئية: `capacitor.config.ts` و `public/.well-known/assetlinks.json` و `public/.well-known/apple-app-site-association`.

---

## الخطوة 1: استضافة الموقع على دومين رسمي دائم (HTTPS)
1. صدّر المشروع ثم انشره على **Firebase Hosting** أو **Vercel** أو **Cloudflare Pages**.
2. من لوحة **Firebase Console**:
   - افتح `Authentication → Settings → Authorized domains` وأضف الدومين الرسمي (مثل `sanadstore.com`).

---

## الخطوة 2: بناء نسخة أندرويد محلياً (APK للتجربة / AAB لمتجر Google Play)

تم توليد مشروع أندرويد الأصلي (`android/`) وتهيئته بالكامل بـ **Capacitor 8** (معرف الحزمة: `com.amwajmall.sanad`، الاسم: `سند`، دعم RTL، شريط الحالة، شاشة البداية، وزر الرجوع في أندرويد).

### المتطلبات على جهازك الشخصي
1. **Node.js 20+**
2. **Android Studio** (يتضمن Android SDK 36 و **JDK 21** تلقائياً)

### خطوات البناء السريعة على جهازك
بعد تحميل المشروع وفك ضغطه، افتح الطرفية (Terminal / PowerShell) داخل مجلد المشروع ونفّذ:

```bash
# 1. تثبيت الحزم
npm install

# 2. التحقق من خلو الكود من أخطاء TypeScript
npm run lint

# 3. تنظيف الملفات المبنية القديمة وبناء نسخة الويب ومزامنتها داخل مجلد android/
npm run android:sync
```

#### الخيار الأول: البناء عبر Android Studio (الأسهل — ينتج APK أو AAB موقّع)
```bash
npm run android:open
```
- انتظر اكتمال مزامنة Gradle داخل Android Studio.
- لاستخراج **APK للتجربة على هاتفك**: `Build → Build Bundle(s) / APK(s) → Build APK(s)`.
- لاستخراج **AAB موقّع للنشر على Google Play**: `Build → Generate Signed Bundle / APK → Android App Bundle` ثم أنشئ ملف Keystore جديد أو اختر الموجود.

#### الخيار الثاني: إخراج ملف `.aab` موقّع من سطر الأوامر (Gradle Release)
1. أنشئ شهادة التوقيع (`Keystore`) مرة واحدة فقط واحتفظ بنسخة آمنة منها (لا ترفعها أبداً على Git):
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore android/sanad-release.jks -alias sanad-release -keyalg RSA -keysize 2048 -validity 10000
   ```
2. انسخ الملف `android/keystore.properties.example` إلى `android/keystore.properties` وأدخل كلمات المرور فيه.
3. نفّذ بناء الحزمة الموقّعة:
   - **على macOS / Linux**:
     ```bash
     npm run android:aab
     ```
   - **على Windows (PowerShell)**:
     ```powershell
     npm run android:sync
     cd android
     .\gradlew.bat bundleRelease
     ```
4. ستجد ملف الحزمة النهائي الموقّع الجاهز للرفع على Google Play في:
   `android/app/build/outputs/bundle/release/app-release.aab`

> **تنظيف وتقليص الحجم التلقائي**: يقوم أمر `npm run android:sync` تلقائياً بتنظيف مجلد `dist/` ومجلد أصول أندرويد قبل كل بناء لمنع تراكم ملفات قديمة أو متضاربة، مع الإبقاء فقط على صور السلايدات النشطة المستخدمة فعلياً وحذف لقطات الشاشة غير المستخدمة وملفات PWA/SEO الخاصة بالمتصفح فقط. كما يتم تحميل كتالوجات المنتجات الضخمة على أجزاء منفصلة (Lazy Chunks) لتسريع فتح التطبيق.

> **متغيرات البيئة في GitHub Actions**: عند البناء التلقائي عبر `.github/workflows/android-release-aab.yml`، أضف `VITE_GOOGLE_MAPS_API_KEY` في GitHub Secrets بجانب أسرار التوقيع (`ANDROID_KEYSTORE_BASE64` و `ANDROID_KEYSTORE_PASSWORD` و `ANDROID_KEY_ALIAS` و `ANDROID_KEY_PASSWORD`) لتعمل خرائط التتبع المباشر في نسخة المتجر.

> **ملاحظة Firebase Auth**: تأكد من إضافة `localhost` ضمن `Authentication → Settings → Authorized domains` في لوحة Firebase Console ليعمل تسجيل الدخول بحساب Google بسلاسة داخل تطبيق أندرويد.

### بديل سريع (TWA عبر PWABuilder)
1. افتح [pwabuilder.com](https://www.pwabuilder.com) وأدخل رابط موقعك الرسمي.
2. اختر **Package for Stores → Android** واستخدم معرف الحزمة: `com.amwajmall.sanad`.
3. حمّل حزمة **AAB** وارفعها في [Google Play Console](https://play.google.com/console)، ثم انسخ بصمة **SHA-256** إلى `public/.well-known/assetlinks.json`.

---

## الخطوة 3: النشر على Apple App Store (آيفون)
1. اشترك في [Apple Developer Program](https://developer.apple.com) (99 دولاراً سنوياً).
2. على جهاز **Mac** (أو عبر خدمة بناء سحابية مثل **Codemagic**):
```bash
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```
3. حدّث ملف `public/.well-known/apple-app-site-association` برقم **Team ID** الخاص بحساب Apple Developer.
4. **قبل الرفع للمراجعة على App Store Connect تأكد من**:
   - تفعيل **Sign in with Apple** في Firebase Console (`Authentication → Sign-in method → Apple`) بجانب تسجيل الدخول بحساب Google.
   - إدخال رابط سياسة الخصوصية: `https://YOUR_DOMAIN/privacy.html`.
   - إدخال رابط حذف الحساب (إن طُلب): `https://YOUR_DOMAIN/privacy.html#delete-account`.
   - رفع النسخة عبر `Product → Archive` في Xcode ثم اختبارها بـ **TestFlight** وتقديمها للمراجعة.
