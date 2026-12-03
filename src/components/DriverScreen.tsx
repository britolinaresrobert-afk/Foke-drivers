import React, { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  LocateFixed,
  Mail,
  MapPin,
  Navigation,
  Radar,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DailyTripUsage,
  DriverGeofence,
  DriverProfile,
  DriverPromotion,
  DriverReviewNotificationRecord,
  PaymentMethodType,
  TripRequest,
  UserApprovalStatus,
} from '../types';
import {
  calculateHaversineKm,
  calculateStraightDistanceKm,
  SDE_CENTER,
  SDE_NEIGHBORHOODS,
} from '../data/sdeData';
import { extractFirstName } from '../firebase';
import { BrandMapShell } from './BrandMapShell';
import { VehiclePhoto } from './VehicleIcons';
import { SdeMap } from './SdeMap';
import { TripQuickChat } from './TripQuickChat';
import { MonthlyTripsSummary } from './MonthlyTripsSummary';
import { DriverDashboardPanel } from './DriverDashboardPanel';
import { SosButton } from './SosEmergencyModal';
import { playCiguaPalmeraSound } from '../utils/notifications';

interface DriverScreenProps {
  activeView: 'conductor' | 'descubrir' | 'ganancias' | 'buzon';
  isMapExpanded: boolean;
  onToggleMapExpand: () => void;
  onLogoTap: () => void;
  onOpenSafetyShield: () => void;
  onOpenFilters: () => void;
  onSelectDriverTab: (tab: 'conductor' | 'descubrir' | 'ganancias' | 'buzon') => void;
  filterVehicle: 'all' | 'moto' | 'carro';
  onChangeFilterVehicle: (filter: 'all' | 'moto' | 'carro') => void;
  isOnline: boolean;
  driverApprovalStatus?: UserApprovalStatus | null;
  isRegisteredDriverAccount?: boolean;
  showConnectNotice?: boolean;
  onDismissConnectNotice?: () => void;
  onOpenDriverRegistration?: () => void;
  onSwitchToPassenger?: () => void;
  promotions?: DriverPromotion[];
  geofence?: DriverGeofence | null;
  isGeofenceModalOpen?: boolean;
  onOpenGeofenceModal?: () => void;
  onCloseGeofenceModal?: () => void;
  onUpdateGeofence?: (next: DriverGeofence) => void;
  isPickingGeofenceCenter?: boolean;
  onTogglePickGeofenceCenter?: (picking: boolean) => void;
  onUseGpsForGeofence?: () => void;
  todayEarningsRD: number;
  accumulatedEarningsRD?: number;
  completedTripsCount: number;
  totalCompletedTripsCount?: number;
  driverProfile: DriverProfile | null;
  pendingRequests: TripRequest[];
  activeDriverTrip: TripRequest | null;
  allDrivers: DriverProfile[];
  monthlyUsage: DailyTripUsage[];
  monthlySavedRD: number;
  reviewNotifications?: DriverReviewNotificationRecord[];
  onToggleOnline: () => void;
  onAcceptTrip: (trip: TripRequest) => void;
  onRejectTrip: (tripId: string) => void;
  onConfirmArrival: () => void;
  onStartTrip: () => void;
  onCompleteTrip: () => void;
  soundEnabled: boolean;
  driverBirdSoundEnabled: boolean;
  onAcknowledgeIncoming: (keys: string[]) => boolean;
  onSendMessage: (text: string) => void;
  isSosActive: boolean;
  onTriggerSos: () => void;
  onOpenSosOverlay: () => void;
}

const PAYMENT_LABEL: Record<PaymentMethodType, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
};

export const DriverScreen: React.FC<DriverScreenProps> = ({
  activeView,
  isMapExpanded,
  onToggleMapExpand,
  onLogoTap,
  onOpenSafetyShield,
  onOpenFilters,
  onSelectDriverTab,
  filterVehicle,
  onChangeFilterVehicle,
  isOnline,
  driverApprovalStatus,
  isRegisteredDriverAccount = true,
  showConnectNotice = false,
  onDismissConnectNotice,
  onOpenDriverRegistration,
  onSwitchToPassenger,
  promotions = [],
  geofence = null,
  isGeofenceModalOpen = false,
  onOpenGeofenceModal,
  onCloseGeofenceModal,
  onUpdateGeofence,
  isPickingGeofenceCenter = false,
  onTogglePickGeofenceCenter,
  onUseGpsForGeofence,
  todayEarningsRD,
  accumulatedEarningsRD = 0,
  completedTripsCount,
  totalCompletedTripsCount,
  driverProfile,
  pendingRequests,
  activeDriverTrip,
  allDrivers,
  monthlyUsage,
  monthlySavedRD,
  reviewNotifications = [],
  onToggleOnline,
  onAcceptTrip,
  onRejectTrip,
  onConfirmArrival,
  onStartTrip,
  onCompleteTrip,
  soundEnabled,
  driverBirdSoundEnabled,
  onAcknowledgeIncoming,
  onSendMessage,
  isSosActive,
  onTriggerSos,
  onOpenSosOverlay,
}) => {
  const [showSampleAlert, setShowSampleAlert] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(25);
  const [isEarningsPopoverOpen, setIsEarningsPopoverOpen] = useState(false);
  const lastAlertedRequestIdRef = useRef<string | null>(null);

  const effectiveAccumulatedRD = Math.max(todayEarningsRD, accumulatedEarningsRD);
  const effectiveTripsCount = totalCompletedTripsCount ?? completedTripsCount;
  const hasAccumulatedEarnings = effectiveAccumulatedRD > 0;

  useEffect(() => {
    setIsEarningsPopoverOpen(false);
  }, [activeView]);

  useEffect(() => {
    if (!hasAccumulatedEarnings) {
      setIsEarningsPopoverOpen(false);
    }
  }, [hasAccumulatedEarnings]);

  const visibleRequests = pendingRequests.filter((r) =>
    filterVehicle === 'all' ? true : r.vehicleType === filterVehicle
  );

  const featuredRequest: TripRequest | null =
    visibleRequests.find((r) => r.isUserTrip) ?? visibleRequests[0] ?? null;

  const isApprovedDriver = Boolean(driverProfile) && driverApprovalStatus === 'aprobado';
  const effectiveOnline = isOnline && isApprovedDriver;

  const isAlertVisible =
    effectiveOnline &&
    showSampleAlert &&
    Boolean(featuredRequest) &&
    (!activeDriverTrip || activeDriverTrip.status === 'completed');

  useEffect(() => {
    if (!isAlertVisible) return;
    setSecondsLeft(25);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 25 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isAlertVisible, featuredRequest?.id]);

  useEffect(() => {
    if (!isAlertVisible || !featuredRequest) {
      lastAlertedRequestIdRef.current = null;
      return;
    }
    if (lastAlertedRequestIdRef.current !== featuredRequest.id) {
      lastAlertedRequestIdRef.current = featuredRequest.id;
      if (soundEnabled && driverBirdSoundEnabled) {
        playCiguaPalmeraSound();
      }
    }
  }, [isAlertVisible, featuredRequest?.id, soundEnabled, driverBirdSoundEnabled]);

  const getInitials = (name: string) =>
    extractFirstName(name, 'P').slice(0, 2).toUpperCase();

  const renderFloatingEarningsBubble = (placement: 'map' | 'corner') => {
    if (!hasAccumulatedEarnings) return null;

    const wrapperClass =
      placement === 'map'
        ? 'absolute top-3 left-1/2 -translate-x-1/2 z-[510] flex flex-col items-center pointer-events-none'
        : 'fixed bottom-[76px] right-3 z-30 flex flex-col items-end pointer-events-none';

    return (
      <div className={wrapperClass}>
        {isEarningsPopoverOpen && placement === 'corner' && (
          <div
            role="dialog"
            aria-label="Resumen rápido de ganancias acumuladas"
            className="mb-2 w-60 rounded-2xl bg-[#0D1016]/95 border border-[#1ECBE1]/45 p-3 text-white shadow-2xl backdrop-blur-md space-y-2.5 pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1ECBE1]">
                Ganancias acumuladas
              </span>
              <button
                type="button"
                onClick={() => setIsEarningsPopoverOpen(false)}
                aria-label="Cerrar resumen de ganancias"
                className="w-6 h-6 rounded-full bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-white/5 border border-white/10 p-2">
                <p className="text-[10px] text-slate-400">Acumulado</p>
                <p className="font-extrabold font-mono-num text-emerald-400">
                  DOP {effectiveAccumulatedRD.toLocaleString('es-DO')}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2">
                <p className="text-[10px] text-slate-400">Hoy</p>
                <p className="font-extrabold font-mono-num text-white">
                  DOP {todayEarningsRD.toLocaleString('es-DO')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsEarningsPopoverOpen(false);
                onSelectDriverTab('ganancias');
              }}
              className="w-full min-h-[34px] px-3 rounded-xl bg-[#1D63ED] hover:bg-[#1E50C5] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>Ver gráfico y viajes ({effectiveTripsCount})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsEarningsPopoverOpen((prev) => !prev)}
          aria-expanded={isEarningsPopoverOpen}
          aria-label={`Ganancias acumuladas: DOP ${effectiveAccumulatedRD.toLocaleString('es-DO')}`}
          className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-[#060709]/92 border border-emerald-400/55 text-white shadow-lg shadow-black/35 backdrop-blur-md flex items-center gap-2 hover:border-[#1ECBE1] transition-all cursor-pointer"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <Banknote className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-xs font-extrabold font-mono-num whitespace-nowrap">
            DOP {effectiveAccumulatedRD.toLocaleString('es-DO')}
          </span>
          <span className="text-[10px] font-semibold text-[#1ECBE1] whitespace-nowrap">
            {todayEarningsRD > 0 ? '· Hoy' : '· Acum.'}
          </span>
        </button>

        {isEarningsPopoverOpen && placement === 'map' && (
          <div
            role="dialog"
            aria-label="Resumen rápido de ganancias acumuladas"
            className="mt-2 w-60 rounded-2xl bg-[#0D1016]/95 border border-[#1ECBE1]/45 p-3 text-white shadow-2xl backdrop-blur-md space-y-2.5 pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1ECBE1]">
                Ganancias acumuladas
              </span>
              <button
                type="button"
                onClick={() => setIsEarningsPopoverOpen(false)}
                aria-label="Cerrar resumen de ganancias"
                className="w-6 h-6 rounded-full bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-white/5 border border-white/10 p-2">
                <p className="text-[10px] text-slate-400">Acumulado</p>
                <p className="font-extrabold font-mono-num text-emerald-400">
                  DOP {effectiveAccumulatedRD.toLocaleString('es-DO')}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2">
                <p className="text-[10px] text-slate-400">Hoy</p>
                <p className="font-extrabold font-mono-num text-white">
                  DOP {todayEarningsRD.toLocaleString('es-DO')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsEarningsPopoverOpen(false);
                onSelectDriverTab('ganancias');
              }}
              className="w-full min-h-[34px] px-3 rounded-xl bg-[#1D63ED] hover:bg-[#1E50C5] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>Ver gráfico y viajes ({effectiveTripsCount})</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderAccountPreviewNotice = (compact = false) => {
    if (isApprovedDriver) return null;

    const isRejected = isRegisteredDriverAccount && driverApprovalStatus === 'rechazado';
    const isPending = isRegisteredDriverAccount && driverApprovalStatus !== 'rechazado';

    return (
      <div
        role="alert"
        className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2 shadow-xl backdrop-blur-md ${
          isRejected
            ? 'bg-rose-50/95 dark:bg-rose-950/95 border-rose-300 dark:border-rose-500/45'
            : isPending
              ? 'bg-amber-50/95 dark:bg-amber-950/95 border-amber-300 dark:border-amber-500/45'
              : 'bg-cyan-50/95 dark:bg-[#0D1A22]/95 border-[#0891B2]/45 dark:border-[#1ECBE1]/45'
        } ${compact ? 'text-[11px]' : 'text-xs'}`}
      >
        <p className="font-semibold text-slate-800 dark:text-slate-100 leading-snug min-w-0">
          {isRejected
            ? 'Licencia rechazada · Actualiza tus documentos para conectarte y aceptar viajes.'
            : isPending
              ? 'Cuenta en revisión · Explora el panel mientras el administrador aprueba tu licencia.'
              : 'Vista previa de Conductor · Regístrate como conductor FOKE para conectarte y aceptar viajes.'}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          {onSwitchToPassenger && (
            <button
              type="button"
              onClick={() => {
                onDismissConnectNotice?.();
                onSwitchToPassenger();
              }}
              className="px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-white/10 text-slate-800 dark:text-slate-100 text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              Pasajero
            </button>
          )}
          {onOpenDriverRegistration && (
            <button
              type="button"
              onClick={() => {
                onDismissConnectNotice?.();
                onOpenDriverRegistration();
              }}
              className="px-2.5 py-1 rounded-lg bg-[#1D63ED] hover:bg-[#1552CA] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              {isRejected ? 'Actualizar' : isPending ? 'Ver estado' : 'Registrarme'}
            </button>
          )}
          {onDismissConnectNotice && (
            <button
              type="button"
              onClick={onDismissConnectNotice}
              aria-label="Cerrar aviso"
              className="w-6 h-6 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderActiveTripPanel = () => {
    if (!activeDriverTrip || activeDriverTrip.status === 'completed') return null;

    return (
      <section className="rounded-2xl bg-cyan-50/70 dark:bg-[#0E161B] border border-[#0891B2]/55 dark:border-[#1ECBE1]/60 p-4 space-y-3.5 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0891B2] dark:text-[#1ECBE1]">
            {activeDriverTrip.status === 'accepted' && 'Viaje aceptado · Dirígete al punto'}
            {activeDriverTrip.status === 'arrived' && 'En punto de recogida'}
            {activeDriverTrip.status === 'in_progress' && 'Viaje en curso'}
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
            RD${activeDriverTrip.priceRD}
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-slate-900 dark:text-white">
            Pasajero: {extractFirstName(activeDriverTrip.passengerName, 'Pasajero')}
          </p>
          <div className="rounded-xl bg-white dark:bg-[#060709] border border-slate-200 dark:border-white/10 p-3 space-y-2">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Recoger en</p>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {activeDriverTrip.pickupName} — {activeDriverTrip.pickupAddress}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Navigation className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Llevar a</p>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {activeDriverTrip.destinationName} — {activeDriverTrip.destinationAddress}
                </p>
              </div>
            </div>
          </div>
        </div>

        {activeDriverTrip.status === 'accepted' && (
          <button
            type="button"
            onClick={onConfirmArrival}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            Confirmar llegada al punto (Enviar Push)
          </button>
        )}

        {activeDriverTrip.status === 'arrived' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#0891B2] dark:text-[#1ECBE1]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Notificación push de llegada enviada al pasajero.</span>
            </div>
            <button
              type="button"
              onClick={onStartTrip}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Iniciar viaje ahora
            </button>
          </div>
        )}

        {activeDriverTrip.status === 'in_progress' && (
          <div className="space-y-2">
            <SosButton
              isSosActive={isSosActive}
              onTrigger={onTriggerSos}
              onOpenOverlay={onOpenSosOverlay}
            />
            <button
              type="button"
              onClick={onCompleteTrip}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] font-bold text-sm transition-colors cursor-pointer"
            >
              Completar viaje y cobrar RD${activeDriverTrip.priceRD}
            </button>
          </div>
        )}

        <TripQuickChat
          currentRole="driver"
          counterpartyName={extractFirstName(activeDriverTrip.passengerName, 'Pasajero')}
          messages={activeDriverTrip.messages ?? []}
          soundEnabled={soundEnabled}
          onAcknowledgeIncoming={onAcknowledgeIncoming}
          onSendMessage={onSendMessage}
        />
      </section>
    );
  };

  // TAB 2: DESCUBRIR (Zonas activas + Solicitudes en vivo + Viaje activo)
  if (activeView === 'descubrir') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Descubrir viajes y zonas
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Solicitudes en tiempo real y sectores con mayor demanda en RD
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectDriverTab('conductor')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
          >
            Ver mapa
          </button>
        </div>

        {/* Active Promotions, Bonuses & Dynamic Fares */}
        {promotions.length > 0 && (
          <section className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#082F49] border border-[#1ECBE1]/45 p-4 space-y-2.5 shadow-lg">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#1ECBE1]" />
              <h2 className="text-sm font-bold text-white">
                Promociones y tarifas dinámicas activas
              </h2>
            </div>
            <div className="space-y-2">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="rounded-xl bg-white/8 border border-white/15 px-3 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{promo.title}</p>
                    <p className="text-[11px] text-slate-300 truncate">{promo.subtitle}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/45 text-emerald-300 text-[11px] font-extrabold font-mono-num shrink-0">
                    {promo.badge}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* High-Demand Zones Summary */}
        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#86198F] dark:text-[#1ECBE1]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Zonas con alta demanda ahora
              </h2>
            </div>
            <button
              type="button"
              onClick={onToggleOnline}
              className={`px-3 py-1.5 rounded-full text-xs font-bold text-white cursor-pointer ${
                effectiveOnline ? 'bg-[#DC2626]' : 'bg-[#1D63ED]'
              }`}
            >
              {effectiveOnline ? 'Desconectarse' : 'Conectarse'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#86198F]/10 border border-[#86198F]/30 p-2.5">
              <p className="text-xs font-extrabold text-[#86198F] dark:text-[#F0ABFC] font-mono-num">
                +DOP 62
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Los Alcarrizos
              </p>
            </div>
            <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 p-2.5">
              <p className="text-xs font-extrabold text-orange-600 dark:text-orange-300 font-mono-num">
                1-6 min
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Sto. Dgo. Este
              </p>
            </div>
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-2.5">
              <p className="text-xs font-extrabold text-rose-600 dark:text-rose-300 font-mono-num">
                1 min
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Centro / Av. 27
              </p>
            </div>
          </div>
        </section>

        {renderActiveTripPanel()}

        {/* Incoming Trip Requests Queue */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Solicitudes disponibles ({visibleRequests.length})
            </h2>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'moto', label: 'Moto' },
                  { id: 'carro', label: 'Carro' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeFilterVehicle(tab.id)}
                  className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    filterVehicle === tab.id
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {!effectiveOnline ? (
            <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 text-center space-y-2 shadow-sm dark:shadow-none">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {isApprovedDriver
                  ? 'Estás desconectado'
                  : !isRegisteredDriverAccount
                    ? 'Requiere cuenta de conductor FOKE'
                    : driverApprovalStatus === 'rechazado'
                      ? 'Documentos rechazados en revisión'
                      : 'Cuenta de conductor en revisión'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isApprovedDriver
                  ? 'Conéctate para recibir solicitudes de pasajeros en tiempo real.'
                  : !isRegisteredDriverAccount
                    ? 'Puedes explorar las zonas de alta demanda libremente, pero para conectarte y aceptar viajes necesitas registrarte como conductor.'
                    : 'Cuando el administrador apruebe tu licencia y documentos podrás conectarte y aceptar solicitudes.'}
              </p>
              <button
                type="button"
                onClick={onToggleOnline}
                className="min-h-[42px] px-5 py-2 rounded-full bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
              >
                {isApprovedDriver
                  ? 'Conectarse ahora'
                  : !isRegisteredDriverAccount
                    ? 'Registrarme como conductor'
                    : 'Ver estado de verificación'}
              </button>
            </div>
          ) : visibleRequests.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 text-center space-y-1.5 shadow-sm dark:shadow-none">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Sin solicitudes por ahora. Cuando un pasajero real pida un viaje, aparecerá aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleRequests.map((req) => {
                const toPassengerKm = calculateHaversineKm(
                  driverProfile?.coords ?? SDE_CENTER,
                  req.pickupCoords
                );
                const toPassengerMin = Math.max(2, Math.round(toPassengerKm * 2.2));
                const geofenceDistKm =
                  geofence?.enabled
                    ? calculateStraightDistanceKm(geofence.center, req.pickupCoords)
                    : null;
                const isInsideGeofence =
                  geofenceDistKm !== null && geofence
                    ? geofenceDistKm <= geofence.radiusKm
                    : false;
                return (
                  <article
                    key={req.id}
                    className={`rounded-2xl p-3.5 bg-white dark:bg-[#101218] border space-y-2.5 shadow-sm dark:shadow-none ${
                      isInsideGeofence
                        ? 'border-emerald-400/70 ring-1 ring-emerald-400/25'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <VehiclePhoto type={req.vehicleType} className="w-14 h-11" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1]">
                              {req.isUserTrip ? 'Solicitud en vivo' : req.createdAt}
                            </span>
                            {isInsideGeofence && geofenceDistKm !== null && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/45 text-emerald-500 dark:text-emerald-300 text-[10px] font-bold">
                                En tu zona · {geofenceDistKm.toFixed(1)} km
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {req.vehicleType === 'moto' ? 'MOTO' : 'CARRO'} ·{' '}
                            {extractFirstName(req.passengerName, 'Pasajero')}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-num">
                          RD${req.priceRD}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {PAYMENT_LABEL[req.paymentMethod]}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] p-2.5 space-y-1.5 text-xs">
                      <p className="text-slate-800 dark:text-slate-200 truncate">
                        <strong className="font-mono-num text-[#0891B2] dark:text-[#1ECBE1]">
                          {toPassengerKm} km ({toPassengerMin} min)
                        </strong>{' '}
                        · {req.pickupName}
                      </p>
                      <p className="text-slate-800 dark:text-slate-200 truncate">
                        <strong className="font-mono-num text-[#E11D48]">
                          {req.distanceKm} km ({req.etaMinutes} min)
                        </strong>{' '}
                        · {req.destinationName}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(activeDriverTrip && activeDriverTrip.status !== 'completed')}
                        onClick={() => onAcceptTrip(req)}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1E50C5] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        Aceptar Viaje
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectTrip(req.id)}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        Rechazar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        {renderFloatingEarningsBubble('corner')}
      </div>
    );
  }

  // TAB 3: GANANCIAS (Recharts Driver Control Panel + Resumen Mensual)
  if (activeView === 'ganancias') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Ganancias del conductor
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ingresos diarios y viajes completados de lunes a domingo
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectDriverTab('conductor')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
          >
            Ir al mapa
          </button>
        </div>

        <DriverDashboardPanel
          weeklyMetrics={monthlyUsage}
          todayEarningsRD={todayEarningsRD}
          completedTripsCount={completedTripsCount}
        />

        <MonthlyTripsSummary
          dailyUsage={monthlyUsage}
          savedVsTraditionalRD={monthlySavedRD}
        />
      </div>
    );
  }

  // TAB 4: BUZÓN (Notificaciones de cuenta, mensajes y solicitudes)
  if (activeView === 'buzon') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Buzón del conductor
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Avisos de aprobación, chat del viaje y mensajes importantes
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectDriverTab('conductor')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
          >
            Ir al mapa
          </button>
        </div>

        {activeDriverTrip && activeDriverTrip.status !== 'completed' && (
          <div className="space-y-3">{renderActiveTripPanel()}</div>
        )}

        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Avisos y notificaciones ({reviewNotifications.length + visibleRequests.length})
            </h2>
          </div>

          {reviewNotifications.length === 0 && visibleRequests.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Tu buzón está al día. Aquí recibirás avisos de tus documentos y mensajes de viaje.
            </p>
          ) : (
            <div className="space-y-2">
              {visibleRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-cyan-50/70 dark:bg-[#111920] border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Nueva solicitud de {extractFirstName(req.passengerName, 'Pasajero')}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {req.pickupName} → {req.destinationName} · RD${req.priceRD}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDriverTab('descubrir')}
                    className="px-3 py-1.5 rounded-lg bg-[#1D63ED] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Ver
                  </button>
                </div>
              ))}

              {reviewNotifications.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-1"
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {note.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {note.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
        {renderFloatingEarningsBubble('corner')}
      </div>
    );
  }

  // TAB 1: INICIO (EXACT same Logo Header + Map + Expand Button as Passenger, plus Earnings Card & Conectarse button)
  return (
    <BrandMapShell
      isMapExpanded={isMapExpanded}
      onLogoTap={onLogoTap}
      onOpenSafetyShield={onOpenSafetyShield}
      hasActiveSafetyAlert={isSosActive}
      mapSlot={
        <>
          <SdeMap
            pickupCoords={
              activeDriverTrip?.pickupCoords ??
              (isAlertVisible && featuredRequest
                ? featuredRequest.pickupCoords
                : driverProfile?.coords ?? SDE_CENTER)
            }
            pickupName={
              activeDriverTrip?.pickupName ??
              (isAlertVisible && featuredRequest
                ? featuredRequest.pickupName
                : 'República Dominicana')
            }
            destinationCoords={
              activeDriverTrip?.destinationCoords ??
              (isAlertVisible && featuredRequest ? featuredRequest.destinationCoords : null)
            }
            destinationName={
              activeDriverTrip?.destinationName ??
              (isAlertVisible && featuredRequest ? featuredRequest.destinationName : 'Destino')
            }
            vehicleType={
              activeDriverTrip?.vehicleType ??
              (isAlertVisible && featuredRequest
                ? featuredRequest.vehicleType
                : driverProfile?.vehicleType ?? 'moto')
            }
            drivers={allDrivers}
            assignedDriver={activeDriverTrip && driverProfile ? driverProfile : undefined}
            tripStatus={activeDriverTrip?.status ?? 'idle'}
            isExpanded={isMapExpanded}
            onToggleExpand={onToggleMapExpand}
            showDemandZones
            geofence={geofence}
            showGeofenceOverlay={isGeofenceModalOpen}
            isPickingGeofenceCenter={isPickingGeofenceCenter}
            onPickGeofenceCenter={(coords) => {
              if (!geofence || !onUpdateGeofence) return;
              onUpdateGeofence({
                ...geofence,
                center: coords,
                label: `Mapa (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`,
                updatedAt: Date.now(),
              });
              onTogglePickGeofenceCenter?.(false);
              onOpenGeofenceModal?.();
            }}
          />

          {renderFloatingEarningsBubble('map')}

          {/* Floating Bottom-Right Geofencing Zone Control */}
          {onOpenGeofenceModal && (
            <div className="absolute right-3 bottom-3 z-[505]">
              {isPickingGeofenceCenter ? (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePickGeofenceCenter?.(false);
                    onOpenGeofenceModal();
                  }}
                  className="h-9 px-3 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar zona</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenGeofenceModal}
                  aria-label="Configurar zona de Geofencing"
                  className={`h-9 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 shadow-lg backdrop-blur-md transition-colors cursor-pointer ${
                    geofence?.enabled
                      ? 'bg-[#064E3B]/92 border-emerald-400/70 text-emerald-100 hover:border-emerald-300'
                      : 'bg-[#151A20]/90 border-white/15 text-slate-100 hover:border-[#1ECBE1]/60'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      geofence?.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  <Radar className="w-3.5 h-3.5 text-[#1ECBE1] shrink-0" />
                  <span>
                    {geofence?.enabled ? `Zona · ${geofence.radiusKm} km` : 'Zona alertas'}
                  </span>
                </button>
              )}
            </div>
          )}

          {activeDriverTrip?.status === 'in_progress' && (
            <div className="absolute left-3 top-14 z-[500]">
              <SosButton
                variant="floating"
                isSosActive={isSosActive}
                onTrigger={onTriggerSos}
                onOpenOverlay={onOpenSosOverlay}
              />
            </div>
          )}
          {showConnectNotice && !isApprovedDriver && (
            <div className="fixed bottom-[70px] inset-x-3 z-40 max-w-2xl mx-auto">
              {renderAccountPreviewNotice(true)}
            </div>
          )}

          {/* Geofencing Configuration Sheet */}
          {isGeofenceModalOpen && geofence && onUpdateGeofence && onCloseGeofenceModal && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Configurar zona de Geofencing"
              onClick={onCloseGeofenceModal}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl max-h-[88dvh] overflow-y-auto"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        geofence.enabled
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1]'
                      }`}
                    >
                      <Radar className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                        Zona de alertas (Geofencing)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Notificación push si entra un viaje en tu radio
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseGeofenceModal}
                    aria-label="Cerrar configuración de zona"
                    className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Enable / Disable Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={geofence.enabled}
                  onClick={() =>
                    onUpdateGeofence({
                      ...geofence,
                      enabled: !geofence.enabled,
                      updatedAt: Date.now(),
                    })
                  }
                  className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    geofence.enabled
                      ? 'bg-emerald-500/10 border-emerald-500/45'
                      : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {geofence.enabled ? 'Alertas activas en zona' : 'Alertas desactivadas'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {geofence.enabled
                        ? `Recibirás push al instante dentro de ${geofence.radiusKm} km`
                        : 'Activa para recibir alertas automáticas de viajes cercanos'}
                    </p>
                  </div>
                  <span
                    className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
                      geofence.enabled
                        ? 'bg-emerald-500 justify-end'
                        : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </span>
                </button>

                {/* Center selection */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Centro de la zona
                    </span>
                    <span className="text-[11px] font-medium text-[#0891B2] dark:text-[#1ECBE1] truncate max-w-[190px]">
                      {geofence.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onCloseGeofenceModal();
                        onTogglePickGeofenceCenter?.(true);
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CA] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>Elegir en el mapa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseGpsForGeofence?.()}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LocateFixed className="w-3.5 h-3.5 text-[#1ECBE1] shrink-0" />
                      <span>Mi GPS actual</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {SDE_NEIGHBORHOODS.slice(0, 6).map((zone) => (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() =>
                          onUpdateGeofence({
                            ...geofence,
                            center: zone.coords,
                            label: zone.name,
                            updatedAt: Date.now(),
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                          geofence.label === zone.name
                            ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-transparent'
                            : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {zone.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Radius Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="geofence-radius-slider"
                      className="text-xs font-bold text-slate-800 dark:text-slate-200"
                    >
                      Radio de cobertura
                    </label>
                    <span className="text-sm font-extrabold font-mono-num text-[#0891B2] dark:text-[#1ECBE1]">
                      {geofence.radiusKm} km
                    </span>
                  </div>

                  <input
                    id="geofence-radius-slider"
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={geofence.radiusKm}
                    onChange={(e) =>
                      onUpdateGeofence({
                        ...geofence,
                        radiusKm: Number(e.target.value),
                        updatedAt: Date.now(),
                      })
                    }
                    className="w-full accent-[#1ECBE1] cursor-pointer"
                  />

                  <div className="grid grid-cols-6 gap-1.5">
                    {[1, 2, 3, 5, 8, 12].map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() =>
                          onUpdateGeofence({
                            ...geofence,
                            radiusKm: km,
                            updatedAt: Date.now(),
                          })
                        }
                        className={`py-1.5 rounded-xl text-xs font-bold font-mono-num border transition-colors cursor-pointer ${
                          geofence.radiusKm === km
                            ? 'bg-[#1D63ED] text-white border-[#1D63ED]'
                            : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        {km}km
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {!isApprovedDriver
                    ? 'Zona guardada. Regístrate y conéctate como conductor FOKE para recibir notificaciones push en tiempo real cuando haya viajes en este radio.'
                    : !effectiveOnline
                      ? `Zona lista (${geofence.radiusKm} km). Presiona Conectarse para monitorear solicitudes dentro de esta área.`
                      : geofence.enabled
                        ? `Monitoreando solicitudes en vivo dentro de ${geofence.radiusKm} km alrededor de ${geofence.label}.`
                        : 'Activa el interruptor superior para recibir alertas push dentro de esta zona.'}
                </div>

                <button
                  type="button"
                  onClick={onCloseGeofenceModal}
                  className="w-full min-h-[44px] rounded-full bg-[#1D63ED] hover:bg-[#1552CA] text-white text-xs font-bold cursor-pointer"
                >
                  Guardar zona
                </button>
              </div>
            </div>
          )}
        </>
      }
      bottomSlot={
        activeDriverTrip && activeDriverTrip.status !== 'completed' ? (
          <div className="max-h-[34dvh] overflow-y-auto rounded-2xl">
            {renderActiveTripPanel()}
          </div>
        ) : isAlertVisible && featuredRequest ? (
          <section
            aria-label="Solicitud de viaje"
            className="max-w-2xl w-full mx-auto rounded-2xl bg-[#0D1016] border border-[#1ECBE1]/35 p-3 shadow-xl space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1ECBE1]" />
                <span className="text-xs font-extrabold tracking-wide text-[#1ECBE1] uppercase">
                  ¡Nueva solicitud! · 0:{String(secondsLeft).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSampleAlert(false)}
                aria-label="Ocultar aviso"
                className="w-7 h-7 rounded-lg bg-white/5 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden bg-[#1ECBE1]/15 border border-[#1ECBE1]/45 text-[#1ECBE1] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  {featuredRequest.passengerPhotoUrl ? (
                    <img
                      src={featuredRequest.passengerPhotoUrl}
                      alt={extractFirstName(featuredRequest.passengerName, 'Pasajero')}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(featuredRequest.passengerName)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {extractFirstName(featuredRequest.passengerName, 'Pasajero')} ·{' '}
                    <span className="font-mono-num text-[#1ECBE1]">RD${featuredRequest.priceRD}</span>
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {featuredRequest.pickupName} → {featuredRequest.destinationName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSampleAlert(false)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#170B0F] border border-[#E11D48]/60 text-[#F43F5E] text-xs font-extrabold cursor-pointer"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAcceptTrip(featuredRequest);
                    setShowSampleAlert(false);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1D63ED] hover:bg-[#1E50C5] text-white text-xs font-extrabold cursor-pointer"
                >
                  Aceptar
                </button>
              </div>
            </div>
          </section>
        ) : null
      }
    />
  );
};
