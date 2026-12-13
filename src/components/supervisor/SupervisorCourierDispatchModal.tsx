import {
  BellRing,
  Bike,
  Check,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  Store,
  X,
} from 'lucide-react';
import {
  Courier,
  COURIER_VEHICLE_LABELS,
  Merchant,
  Order,
  PAYMENT_METHOD_LABELS,
} from '../../types';
import { formatEGP } from '../../utils/pricing';
import { rankCouriersForOrder } from '../../utils/deliverySla';
import { buildPickupMerchantsList, getOrderPickupGroups } from '../../utils/orderPickupSources';
import {
  buildCourierAssignmentWhatsAppMessage,
  buildWhatsAppUrl,
} from '../../utils/whatsappMessages';

export interface SupervisorCourierDispatchModalProps {
  order: Order | null;
  couriers: Courier[];
  orders: Order[];
  merchants: Merchant[];
  courierRatingsMap: Record<string, { avg: number; count: number }>;
  selectedCourierId: string;
  onSelectCourier: (courierId: string) => void;
  dispatchingCourier: boolean;
  dispatchSuccessMsg: string | null;
  onConfirmDispatch: () => Promise<void>;
  onClose: () => void;
}

export function SupervisorCourierDispatchModal({
  order,
  couriers,
  orders,
  merchants,
  courierRatingsMap,
  selectedCourierId,
  onSelectCourier,
  dispatchingCourier,
  dispatchSuccessMsg,
  onConfirmDispatch,
  onClose,
}: SupervisorCourierDispatchModalProps) {
  if (!order) return null;

  const rankedModalCouriers = rankCouriersForOrder(couriers, orders, order);
  const chosenCourier = couriers.find((c) => c.id === selectedCourierId);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#13202C]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-l from-[#13202C] to-[#1D3244] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C86D24] text-white flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold truncate">
                إسناد وإشعار مندوب التوصيل
              </h2>
              <p className="text-xs text-slate-300 truncate">
                طلب رقم{' '}
                <span className="font-mono-nums font-bold text-[#FCD34D]">
                  {order.orderNumber}
                </span>{' '}
                · {order.customerName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة اختيار المندوب"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Customer Address & Payment Summary */}
          <div className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-bold text-[#13202C]">
                <MapPin className="w-4 h-4 text-[#C86D24]" />
                <span>عنوان التوصيل للعميل</span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#9A4E12] font-bold">
                {order.paymentMethod === 'cod'
                  ? `تحصيل كاش: ${formatEGP(order.finalTotal)}`
                  : `${PAYMENT_METHOD_LABELS[order.paymentMethod]?.label} (${formatEGP(order.finalTotal)})`}
              </span>
            </div>
            <p className="text-slate-700 leading-relaxed font-medium">{order.detailedAddress}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span dir="ltr" className="font-mono-nums font-bold text-[#13202C]">
                  {order.phone}
                </span>
              </span>
              <span>الشركة: {order.companyName}</span>
            </div>
          </div>

          {/* Pickup Merchants & Stores Breakdown (Exact Details Sent to Courier) */}
          <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#13202C]">
                <Store className="w-4 h-4 text-[#C86D24]" />
                <span>التجار وأماكن استلام الحاجة (ستصل للمندوب في الإشعار)</span>
              </div>
              <span className="text-[11px] font-mono-nums font-bold text-[#9A4E12]">
                {order.totalUnits} قطعة
              </span>
            </div>
            <div className="space-y-2">
              {getOrderPickupGroups(order, merchants).map((group, idx) => (
                <div
                  key={`modal-grp-${idx}`}
                  className="bg-white border border-amber-200/80 rounded-lg p-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold text-[#13202C]">{group.shopName}</span>
                    {group.address && (
                      <span className="text-[11px] text-slate-500">📍 {group.address}</span>
                    )}
                  </div>
                  <ul className="text-[11px] text-slate-700 space-y-0.5 pr-3 list-disc">
                    {group.items.map((it, i) => (
                      <li key={i}>
                        {it.name}
                        {it.unitLabel ? ` (${it.unitLabel})` : ''} ×{' '}
                        <strong className="font-mono-nums">{it.quantity}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Courier Picker List (Smart Ranked by Zone Match & Lowest Active Load) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#13202C]">
                اختر مندوب التوصيل (مرتّب تلقائياً حسب المنطقة وأقل ضغط طلبات):
              </h3>
              <span className="text-[11px] text-slate-500">
                ({couriers.filter((c) => c.active).length} مندوب متاح)
              </span>
            </div>

            {rankedModalCouriers.length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 text-center text-xs text-slate-600">
                لا يوجد مناديب توصيل مفعّلون حالياً. يمكنك قبول طلبات الانضمام من «حساب المندوب» أو إضافة مندوب جديد من «لوحة صاحب الموقع».
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pl-0.5">
                {rankedModalCouriers.map(({ courier, activeOrderCount, zoneMatched }) => {
                  const isSelected = selectedCourierId === courier.id;
                  const cRating = courierRatingsMap[courier.id];
                  return (
                    <button
                      key={courier.id}
                      type="button"
                      onClick={() => onSelectCourier(courier.id)}
                      className={`text-right p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                        isSelected
                          ? 'bg-amber-50 border-[#C86D24] ring-2 ring-[#C86D24]/25'
                          : 'bg-white border-slate-200 hover:border-[#C86D24]/60'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-xs sm:text-sm font-extrabold text-[#13202C] truncate">
                            {courier.name}
                          </span>
                          {cRating && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-[#9A4E12] text-[10px] font-mono-nums font-extrabold">
                              <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                              <span>{cRating.avg.toFixed(1)}</span>
                              <span className="opacity-75">({cRating.count})</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              activeOrderCount === 0
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : activeOrderCount <= 2
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {activeOrderCount === 0
                              ? 'متاح الآن · 0 طلبات'
                              : `${activeOrderCount} طلب نشط حالياً`}
                          </span>
                          {zoneMatched && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold">
                              نفس النطاق ★
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span dir="ltr" className="font-mono-nums font-semibold">
                            {courier.phone}
                          </span>
                          {courier.vehicleType && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {COURIER_VEHICLE_LABELS[courier.vehicleType] || courier.vehicleType}
                            </span>
                          )}
                        </div>
                        {courier.zone && (
                          <div className="text-[11px] text-[#9A4E12] font-semibold truncate">
                            نطاق: {courier.zone}
                          </div>
                        )}
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                          isSelected
                            ? 'bg-[#C86D24] border-[#C86D24] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {dispatchSuccessMsg && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl p-3.5 text-xs font-bold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{dispatchSuccessMsg}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
          >
            إغلاق
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {chosenCourier?.phone && (
              <a
                href={buildWhatsAppUrl(
                  chosenCourier.phone,
                  buildCourierAssignmentWhatsAppMessage(
                    {
                      ...order,
                      assignedCourierId: chosenCourier.id,
                      assignedCourierName: chosenCourier.name,
                      assignedCourierPhone: chosenCourier.phone,
                      pickupMerchants: buildPickupMerchantsList(order, merchants),
                    },
                    merchants
                  )
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال عبر واتساب المندوب</span>
              </a>
            )}

            <button
              type="button"
              disabled={!selectedCourierId || dispatchingCourier}
              onClick={() => void onConfirmDispatch()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C86D24] hover:bg-[#AE5D1D] text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
            >
              <BellRing className="w-4 h-4" />
              <span>
                {dispatchingCourier
                  ? 'جاري الإسناد وإرسال الإشعار...'
                  : 'تأكيد الإسناد وإرسال الإشعار للمندوب الآن'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
