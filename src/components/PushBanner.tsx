import React from 'react';
import { AlertTriangle, BellRing, CheckCircle2, MapPin, X } from 'lucide-react';
import { PushNotificationPayload } from '../types';

interface PushBannerProps {
  notification: PushNotificationPayload | null;
  onDismiss: () => void;
  onAction?: () => void;
}

export const PushBanner: React.FC<PushBannerProps> = ({
  notification,
  onDismiss,
  onAction,
}) => {
  if (!notification) return null;

  const isArrival = notification.type === 'arrival';
  const isDriverApproved = notification.type === 'driver_approved';
  const isDriverRejected = notification.type === 'driver_rejected';
  const isDriverReview = isDriverApproved || isDriverRejected;

  const cardSurfaceClass = isDriverApproved
    ? 'bg-white/95 dark:bg-[#091812]/95 border-emerald-500/50 dark:border-emerald-400/60 shadow-emerald-500/15 dark:shadow-emerald-500/15'
    : isDriverRejected
      ? 'bg-white/95 dark:bg-[#190A0F]/95 border-rose-500/50 dark:border-rose-400/60 shadow-rose-500/15 dark:shadow-rose-500/15'
      : isArrival
        ? 'bg-white/95 dark:bg-[#0B1418]/95 border-[#0891B2]/50 dark:border-[#1ECBE1]/60 shadow-[#0891B2]/15 dark:shadow-[#1ECBE1]/15'
        : 'bg-white/95 dark:bg-[#101218]/95 border-slate-200 dark:border-white/15 shadow-slate-900/15 dark:shadow-black/60';

  const iconBoxClass = isDriverApproved
    ? 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
    : isDriverRejected
      ? 'bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300'
      : isArrival
        ? 'bg-[#0891B2]/15 dark:bg-[#1ECBE1]/20 text-[#0891B2] dark:text-[#1ECBE1]'
        : 'bg-[#E11D48]/15 dark:bg-[#E11D48]/20 text-[#E11D48] dark:text-[#F43F5E]';

  const headerTextClass = isDriverApproved
    ? 'text-emerald-700 dark:text-emerald-300'
    : isDriverRejected
      ? 'text-rose-700 dark:text-rose-300'
      : 'text-[#0891B2] dark:text-[#1ECBE1]';

  const actionButtonClass = isDriverApproved
    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
    : isDriverRejected
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC]';

  return (
    <div
      key={notification.id}
      role="alert"
      aria-live="assertive"
      className={`fixed top-3 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-1.5rem)] max-w-md ${
        isArrival || isDriverApproved
          ? 'animate-[bannerVibrate_760ms_cubic-bezier(0.16,1,0.3,1)]'
          : 'animate-[slideDown_220ms_cubic-bezier(0.16,1,0.3,1)]'
      }`}
    >
      <div
        className={`rounded-2xl border backdrop-blur-xl shadow-2xl p-3.5 transition-colors ${cardSurfaceClass}`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBoxClass}`}
          >
            {(isArrival || isDriverApproved) && (
              <span
                className={`absolute inset-0 rounded-xl border animate-ping opacity-40 pointer-events-none ${
                  isDriverApproved
                    ? 'border-emerald-500/70'
                    : 'border-[#0891B2]/60 dark:border-[#1ECBE1]/70'
                }`}
              />
            )}
            {isDriverRejected ? (
              <AlertTriangle className="w-5 h-5" />
            ) : isArrival || isDriverApproved ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${headerTextClass}`}>
                {isDriverReview
                  ? 'Revisión de Licencia · FOKE Drivers'
                  : 'Notificación Push · Foke Drivers'}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num shrink-0">
                {notification.timestamp}
              </span>
            </div>

            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 leading-snug">
              {notification.title}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {notification.body}
            </p>

            {(notification.pickupName || notification.plate) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                {notification.pickupName && (
                  <span className="inline-flex items-center gap-1 text-[#0891B2] dark:text-[#1ECBE1]">
                    <MapPin className="w-3.5 h-3.5" />
                    {notification.pickupName}
                  </span>
                )}
                {notification.pickupName && notification.plate && (
                  <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
                )}
                {notification.plate && (
                  <span className="font-mono-num text-slate-800 dark:text-slate-200">
                    Placa {notification.plate}
                  </span>
                )}
              </div>
            )}

            {onAction && (
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAction();
                    onDismiss();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${actionButtonClass}`}
                >
                  {notification.actionLabel || 'Ver viaje en mapa'}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar notificación"
            className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
