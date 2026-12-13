/* Sanad PWA External & Background Mobile Notifications Service Worker */
var BG_CACHE_NAME = 'sanad-bg-notif-state-v1';
var BG_STATE_URL = '/__sanad_bg_notif_state__';
var SIX_HOURS_MS = 6 * 60 * 60 * 1000;

var FALLBACK_BG_PROMOS = [
  {
    id: 'bg-groceries',
    discountLabel: 'عرض كل 6 ساعات 🔥',
    title: 'وفّر في مصروف الشهر مع عروض البقالة والمنظفات!',
    message:
      'جهّز احتياجات بيتك الآن بأفضل الأسعار في متجر سند مع إمكانية الدفع عند المرتب أو بالتقسيط على 3 شهور.',
    category: 'groceries',
    productId: '',
  },
  {
    id: 'bg-restaurants',
    discountLabel: 'دلع نفسك 🍽️',
    title: 'وجبتك ومشروبك المفضل يوصلك لحد باب الشغل أو البيت!',
    message:
      'اطلب الآن من المطاعم والكافيهات المشاركة على سند واستمتع بتوصيل سريع وخيارات سداد مريحة.',
    category: 'restaurants_cafes',
    productId: '',
  },
  {
    id: 'bg-offers',
    discountLabel: 'توفير ذكي 💡',
    title: 'تصفح أقوى عروض وخصومات سند المتجددة اليوم!',
    message:
      'عروض حصرية وخصومات يومية لموظفي الشركات المتعاقدة — افتح تطبيق سند الآن واغتنم أفضل الأسعار.',
    category: 'all',
    productId: '',
  },
  {
    id: 'bg-detergents',
    discountLabel: 'عروض التنظيف 🧼',
    title: 'مستلزمات البيت والمنظفات بأسعار الجملة للموظفين!',
    message:
      'جدّد مخزون بيتك من المساحيق والمنظفات والورقيات بضغطة زر — وخلّي الباقي على مناديب سند.',
    category: 'detergents',
    productId: '',
  },
];

function readBgState() {
  return caches
    .open(BG_CACHE_NAME)
    .then(function (cache) {
      return cache.match(BG_STATE_URL);
    })
    .then(function (resp) {
      if (!resp) return null;
      return resp.json();
    })
    .catch(function () {
      return null;
    });
}

function writeBgState(state) {
  return caches
    .open(BG_CACHE_NAME)
    .then(function (cache) {
      return cache.put(
        BG_STATE_URL,
        new Response(JSON.stringify(state), {
          headers: { 'Content-Type': 'application/json' },
        })
      );
    })
    .catch(function () {});
}

function updateSwAppBadge(count) {
  try {
    if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
      if (typeof count === 'number' && count > 0) {
        self.navigator.setAppBadge(count).catch(function () {});
      } else if (typeof self.navigator.clearAppBadge === 'function') {
        self.navigator.clearAppBadge().catch(function () {});
      }
    }
  } catch (_e) {
    // Ignore badge API errors on unsupported browsers
  }
}

function showExternalSwNotification(title, options) {
  var safeOptions = Object.assign(
    {
      icon: '/pwa-192x192-v2.png',
      badge: '/pwa-192x192-v2.png',
      dir: 'rtl',
      lang: 'ar',
      renotify: true,
      silent: false,
      vibrate: [200, 80, 200],
      timestamp: Date.now(),
      actions: [
        { action: 'open', title: 'فتح في سند' },
        { action: 'dismiss', title: 'إغلاق' },
      ],
    },
    options || {}
  );
  return self.registration.showNotification(title, safeOptions);
}

function notifyClients(message) {
  return self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        try {
          clientList[i].postMessage(message);
        } catch (_e) {}
      }
    })
    .catch(function () {});
}

function runDueBackgroundNotifications() {
  return readBgState().then(function (state) {
    if (!state) return;
    var now = Date.now();
    var prefs = state.prefs || {};
    var tasks = [];
    var changed = false;

    // 1. Check 6-hour automatic promotional alert (works even when app is closed!)
    if (
      state.autoPromoEnabled !== false &&
      prefs.offers !== false &&
      state.lastSentAtMs > 0 &&
      now - state.lastSentAtMs >= SIX_HOURS_MS
    ) {
      var pool =
        Array.isArray(state.promoPool) && state.promoPool.length > 0
          ? state.promoPool
          : FALLBACK_BG_PROMOS;
      var idx = typeof state.rotationIndex === 'number' ? state.rotationIndex : 0;
      var picked = pool[idx % pool.length] || FALLBACK_BG_PROMOS[0];
      var promoId = 'auto-6h-bg-' + now + '-' + idx;
      var targetUrl =
        picked.category && picked.category !== 'all'
          ? '/#/category/' + picked.category
          : '/#/offers';

      tasks.push(
        showExternalSwNotification(
          'سند · ' + (picked.discountLabel || 'عرض سند') + ' — ' + picked.title,
          {
            body: picked.message || 'تصفح أحدث عروض وخصومات متجر سند الآن!',
            tag: 'sanad-bg-offer-' + idx,
            data: {
              notificationType: 'promo',
              promoId: promoId,
              category: picked.category || 'all',
              productId: picked.productId || '',
              url: targetUrl,
            },
          }
        )
      );

      state.lastSentAtMs = now;
      state.rotationIndex = idx + 1;
      state.unreadCount = (typeof state.unreadCount === 'number' ? state.unreadCount : 0) + 1;
      changed = true;

      tasks.push(
        notifyClients({
          type: 'SANAD_BG_PROMO_SENT',
          lastSentAtMs: state.lastSentAtMs,
          rotationIndex: state.rotationIndex,
          promo: {
            id: promoId,
            discountLabel: picked.discountLabel || 'عرض كل 6 ساعات 🔥',
            title: picked.title,
            message: picked.message,
            category: picked.category || 'all',
            productId: picked.productId || '',
          },
        })
      );
    }

    // 2. Check Abandoned Cart 24h Reminder while app is closed
    if (
      prefs.abandonedCart !== false &&
      state.abandonedCart &&
      state.abandonedCart.dueAtMs > 0 &&
      !state.abandonedCart.sent &&
      now >= state.abandonedCart.dueAtMs
    ) {
      var cartInfo = state.abandonedCart;
      tasks.push(
        showExternalSwNotification('سند · سلة التسوق بانتظارك!', {
          body:
            'لديك ' +
            (cartInfo.itemCount || 1) +
            ' منتجات في السلة (منها «' +
            (cartInfo.firstProductName || 'منتجك المختار') +
            '» — الإجمالي ' +
            (cartInfo.totalFormatted || '') +
            '). اضغط لإكمال الطلب الآن!',
          tag: 'sanad-abandoned-cart-24h',
          data: {
            notificationType: 'abandoned_cart',
            url: '/#/cart',
          },
        })
      );
      state.abandonedCart.sent = true;
      state.unreadCount = (typeof state.unreadCount === 'number' ? state.unreadCount : 0) + 1;
      changed = true;
    }

    if (changed) {
      updateSwAppBadge(state.unreadCount || 1);
      tasks.push(writeBgState(state));
    }

    return Promise.all(tasks);
  });
}

// 1. Web Push Event (fires on phone outside the app even when completely closed)
self.addEventListener('push', function (event) {
  var payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_e) {
      payload = { body: event.data.text() };
    }
  }

  var title = payload.title || 'سند · إشعار وعرض جديد';
  var body =
    payload.body ||
    payload.message ||
    'لديك تحديث أو عرض جديد في متجر سند — اضغط لفتح التطبيق.';
  var targetUrl = payload.url || '/';

  event.waitUntil(
    showExternalSwNotification(title, {
      body: body,
      icon: payload.icon || '/pwa-192x192-v2.png',
      badge: payload.badge || '/pwa-192x192-v2.png',
      tag: payload.tag || 'sanad-push-' + Date.now(),
      data: {
        notificationType: payload.notificationType || 'promo',
        promoId: payload.promoId || '',
        category: payload.category || 'all',
        productId: payload.productId || '',
        orderId: payload.orderId || '',
        orderNumber: payload.orderNumber || '',
        url: targetUrl,
      },
    }).then(function () {
      updateSwAppBadge(payload.badgeCount || 1);
    })
  );
});

// 2. Periodic Background Sync (fires every ~6 hours on installed Android PWAs even when app is closed)
self.addEventListener('periodicsync', function (event) {
  if (event.tag === 'sanad-promo-periodic-sync') {
    event.waitUntil(runDueBackgroundNotifications());
  }
});

// 3. Background Sync (fires on connectivity resume even after app was closed)
self.addEventListener('sync', function (event) {
  if (event.tag === 'sanad-bg-notif-check') {
    event.waitUntil(runDueBackgroundNotifications());
  }
});

// 4. Receive state & direct external notification requests from the main app
self.addEventListener('message', function (event) {
  var data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SANAD_SYNC_BG_STATE' && data.state) {
    event.waitUntil(
      writeBgState(data.state).then(function () {
        if (typeof data.state.unreadCount === 'number') {
          updateSwAppBadge(data.state.unreadCount);
        }
      })
    );
    return;
  }

  if (data.type === 'SANAD_CHECK_DUE_NOTIFICATIONS') {
    event.waitUntil(runDueBackgroundNotifications());
    return;
  }

  if (data.type === 'SANAD_SHOW_EXTERNAL_NOTIFICATION' && data.title) {
    event.waitUntil(showExternalSwNotification(data.title, data.options || {}));
  }
});

// 5. Handle tapping an external mobile notification (focuses app or opens it if closed)
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  var data = (event.notification && event.notification.data) || {};
  var targetUrl = data.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        var sameOriginClient = null;
        for (var i = 0; i < clientList.length; i++) {
          var candidate = clientList[i];
          if ('focus' in candidate) {
            if (!sameOriginClient) sameOriginClient = candidate;
            if (candidate.url && candidate.url.indexOf(self.location.origin) === 0) {
              sameOriginClient = candidate;
              break;
            }
          }
        }
        if (sameOriginClient) {
          try {
            sameOriginClient.postMessage({
              type: 'SANAD_NOTIFICATION_CLICK',
              notificationType: data.notificationType || 'promo',
              promoId: data.promoId || '',
              category: data.category || 'all',
              productId: data.productId || '',
              orderId: data.orderId || '',
              orderNumber: data.orderNumber || '',
              bookingId: data.bookingId || '',
              url: targetUrl,
            });
          } catch (_e) {
            // Ignore postMessage issues
          }
          return sameOriginClient.focus();
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
