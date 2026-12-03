import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Car,
  Check,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  FileText,
  HelpCircle,
  History,
  LifeBuoy,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Power,
  Radar,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Sun,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AccountType, PaymentMethodType, TabId } from '../types';
import { ResolvedTheme, ThemePreference } from '../utils/theme';

interface AppMenuDrawerProps {
  isOpen: boolean;
  activeTab: TabId;
  appMode: AccountType;
  isApprovedDriver: boolean;
  canPreviewDriverMode?: boolean;
  isDriverOnline: boolean;
  passengerName: string | null;
  passengerPhotoUrl?: string;
  isRegistered?: boolean;
  isMapBlocked?: boolean;
  isAuthorizedAdmin?: boolean;
  registeredAccountType?: AccountType;
  rating: number | null;
  paymentMethod: PaymentMethodType;
  activeVehicleFilterLabel?: string;
  driverTodayEarningsRD?: number;
  buzonUnreadCount?: number;
  geofenceEnabled?: boolean;
  geofenceRadiusKm?: number;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTimeLabel: string;
  onClose: () => void;
  onSelectTab: (tab: TabId) => void;
  onSwitchAppMode: (nextMode: AccountType) => void;
  onToggleDriverOnline: () => void;
  onOpenGeofence?: () => void;
  onOpenFilters?: () => void;
  onChangeThemePreference: (pref: ThemePreference) => void;
  onOpenTutorial: () => void;
  onOpenSupport: () => void;
  onOpenTerms: () => void;
  onSignOut: () => Promise<void> | void;
}

const PAYMENT_LABEL: Record<PaymentMethodType, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
};

export const AppMenuDrawer: React.FC<AppMenuDrawerProps> = ({
  isOpen,
  activeTab,
  appMode,
  isApprovedDriver,
  canPreviewDriverMode = false,
  isDriverOnline,
  passengerName,
  passengerPhotoUrl,
  isRegistered,
  isMapBlocked,
  isAuthorizedAdmin = false,
  registeredAccountType,
  rating,
  paymentMethod,
  activeVehicleFilterLabel = 'Todos',
  driverTodayEarningsRD = 0,
  buzonUnreadCount = 0,
  geofenceEnabled = false,
  geofenceRadiusKm = 3,
  themePreference,
  resolvedTheme,
  systemTimeLabel,
  onClose,
  onSelectTab,
  onSwitchAppMode,
  onToggleDriverOnline,
  onOpenGeofence,
  onOpenFilters,
  onChangeThemePreference,
  onOpenTutorial,
  onOpenSupport,
  onOpenTerms,
  onSignOut,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const cleanReferralSlug = (passengerName ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const referralCode = cleanReferralSlug ? `FOKE-${cleanReferralSlug}` : 'FOKE-RD';
  const shareBaseUrl =
    typeof window !== 'undefined' &&
    !window.location.hostname.startsWith('ais-dev-') &&
    window.location.hostname !== 'localhost'
      ? window.location.origin
      : 'https://ais-pre-v7twu5wir6nu4b5efrzce5-929325744525.us-east1.run.app';
  const referralUrl = `${shareBaseUrl}/?ref=${encodeURIComponent(referralCode)}`;
  const referralMessage = `¡Únete a FOKE DRIVERS! Motoconcho y taxi en República Dominicana. Descarga e instala la app con mi código ${referralCode}: ${referralUrl}`;

  const copyReferralLink = async (feedbackMessage = '¡Enlace copiado!') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(referralUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = referralUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedReferral(true);
      setShareFeedback(feedbackMessage);
      window.setTimeout(() => {
        setCopiedReferral(false);
        setShareFeedback(null);
      }, 2600);
    } catch {
      setShareFeedback('Comparte usando WhatsApp o copia el enlace.');
      window.setTimeout(() => setShareFeedback(null), 2600);
    }
  };

  const handleShareApp = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Descarga FOKE DRIVERS',
          text: `¡Usa FOKE DRIVERS para motoconcho y taxi! Descarga la app con mi código ${referralCode}:`,
          url: referralUrl,
        });
        setShareFeedback('¡Invitación compartida!');
        window.setTimeout(() => setShareFeedback(null), 2600);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
    await copyReferralLink('Enlace listo para compartir');
  };

  useEffect(() => {
    setAvatarFailed(false);
  }, [passengerPhotoUrl]);

  useEffect(() => {
    if (!isOpen) {
      setDragOffsetY(0);
      setIsDragging(false);
      touchStartYRef.current = null;
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleTouchStart = (e: React.TouchEvent, forceAllow = false) => {
    const scrollTop = scrollContainerRef.current?.scrollTop ?? 0;
    if (!forceAllow && scrollTop > 4) {
      touchStartYRef.current = null;
      return;
    }
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? 0;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0) {
      setDragOffsetY(Math.min(delta, 360));
    } else {
      setDragOffsetY(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartYRef.current === null) return;
    if (dragOffsetY > 80) {
      onClose();
    }
    setDragOffsetY(0);
    setIsDragging(false);
    touchStartYRef.current = null;
  };

  const handleNavigate = (tab: TabId) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <>
      {/* Backdrop Scrim */}
      <div
        onClick={onClose}
        aria-hidden={!isOpen}
        className={`fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Bottom Sheet Menu (Cortina que sube de abajo para arriba y baja deslizando) */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menú principal"
        style={{
          transform: isOpen ? `translateY(${dragOffsetY}px)` : 'translateY(100%)',
        }}
        className={`fixed inset-x-0 bottom-0 z-50 mx-auto max-w-2xl max-h-[88dvh] rounded-t-3xl bg-[#F4F7FA] dark:bg-[#0B0D12] border-t border-x border-slate-200 dark:border-white/15 shadow-2xl flex flex-col ${
          isDragging ? '' : 'transition-transform duration-300 ease-out'
        }`}
      >
        {/* Drag Handle Bar + Header (Swipe down to close) */}
        <div
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pt-2.5 pb-3 px-4 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#101218] rounded-t-3xl shrink-0 touch-none select-none"
        >
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-3" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Menú FOKE
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar menú"
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div
          ref={scrollContainerRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex-1 overflow-y-auto px-4 py-4 pb-8 space-y-3.5"
        >
          {/* BIG CONECTARSE / DESCONECTARSE BUTTON (ONLY visible for approved drivers; NEVER shown to passengers) */}
          {isApprovedDriver && (
            <button
              type="button"
              onClick={() => {
                onToggleDriverOnline();
                onClose();
              }}
              aria-pressed={isDriverOnline}
              className={`w-full min-h-[56px] px-4 py-3.5 rounded-full text-white font-display font-extrabold text-base flex items-center justify-center gap-2.5 shadow-lg transition-colors cursor-pointer ${
                isDriverOnline
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C] shadow-rose-600/25'
                  : 'bg-[#1D63ED] hover:bg-[#1E50C5] shadow-blue-600/25'
              }`}
            >
              <Power className="w-5 h-5" />
              <span>{isDriverOnline ? 'Desconectarse' : 'Conectarse'}</span>
            </button>
          )}

          {/* OWNER-ONLY ADMIN BUTTON: NEVER visible to any other user */}
          {isAuthorizedAdmin && (
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-[#0891B2]/10 dark:bg-[#1ECBE1]/10 border-[#0891B2]/40 dark:border-[#1ECBE1]/40 hover:border-[#0891B2] dark:hover:border-[#1ECBE1]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Panel de Administrador
                  </p>
                  <p className="text-xs text-[#0891B2] dark:text-[#1ECBE1] font-medium truncate">
                    Registros, cédulas, placas y descargas
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
            </button>
          )}

          {/* Quick Profile Card */}
          <button
            type="button"
            onClick={() => handleNavigate(isRegistered ? 'perfil' : 'registro')}
            className="w-full rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 p-3.5 flex items-center justify-between gap-3 text-left transition-colors shadow-sm dark:shadow-none cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/40 dark:border-[#1ECBE1]/45 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                {isRegistered && passengerPhotoUrl && !avatarFailed ? (
                  <img
                    src={passengerPhotoUrl}
                    alt={`Foto de perfil de ${passengerName ?? 'usuario'}`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <User className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {isRegistered && passengerName ? passengerName : 'Sin cuenta todavía'}
                </p>
                {isRegistered ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    {rating !== null ? (
                      <>
                        <Star className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1] fill-[#0891B2] dark:fill-[#1ECBE1]" />
                        <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                          {rating.toFixed(2)}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    ) : null}
                    <span>Mi perfil</span>
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1] mt-0.5">
                    Crear cuenta / Registrarme
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* CAMBIAR MODO: STRICTLY HIDDEN FOR REGISTERED PASSENGERS. Shown for approved drivers, conductor applicants, or unregistered guests exploring the app */}
          {(isApprovedDriver || canPreviewDriverMode) && (
            <button
              type="button"
              onClick={() => {
                onSwitchAppMode(appMode === 'conductor' ? 'pasajero' : 'conductor');
                onClose();
              }}
              className={`w-full min-h-[56px] px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                appMode === 'conductor'
                  ? 'bg-emerald-500/10 dark:bg-emerald-500/12 border-emerald-500/45 hover:border-emerald-500'
                  : 'bg-[#0891B2] dark:bg-[#1ECBE1] border-[#0891B2] dark:border-[#1ECBE1] text-white dark:text-[#041317] shadow-sm hover:opacity-95'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    appMode === 'conductor'
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                      : 'bg-white/20 dark:bg-[#041317]/15 text-white dark:text-[#041317]'
                  }`}
                >
                  {appMode === 'conductor' ? (
                    <User className="w-4 h-4" />
                  ) : (
                    <Car className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold leading-tight ${
                      appMode === 'conductor'
                        ? 'text-slate-900 dark:text-white'
                        : 'text-white dark:text-[#041317]'
                    }`}
                  >
                    {appMode === 'conductor'
                      ? 'Cambiar a modo Pasajero'
                      : isApprovedDriver
                        ? 'Cambiar a modo Conductor'
                        : 'Explorar modo Conductor'}
                  </p>
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      appMode === 'conductor'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-white/85 dark:text-[#041317]/80'
                    }`}
                  >
                    {appMode === 'conductor'
                      ? 'Modo actual: Conductor · Volver a pedir viajes'
                      : isApprovedDriver
                        ? 'Modo actual: Pasajero · Abrir panel de conductor'
                        : 'Mapa, zonas y ganancias (requiere registro para aceptar viajes)'}
                  </p>
                </div>
              </div>
              <ArrowLeftRight
                className={`w-4 h-4 shrink-0 ${
                  appMode === 'conductor'
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-white dark:text-[#041317]'
                }`}
              />
            </button>
          )}

          {/* Primary Menu Navigation Items */}
          <nav aria-label="Opciones del menú" className="space-y-2">
            {/* Driver-specific shortcuts moved from bottom bar into Menú: Ganancias & Buzón */}
            {(appMode === 'conductor' || isApprovedDriver) && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate('ganancias')}
                  className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    activeTab === 'ganancias'
                      ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                      : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Ganancias
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono-num">
                        Hoy: DOP {driverTodayEarningsRD.toLocaleString('es-DO')} · Resumen semanal
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('buzon')}
                  className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    activeTab === 'buzon'
                      ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                      : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                      {buzonUnreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#1D63ED] text-white text-[10px] font-bold font-mono-num flex items-center justify-center">
                          {buzonUnreadCount}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Buzón del conductor
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {buzonUnreadCount > 0
                          ? `${buzonUnreadCount} aviso${buzonUnreadCount === 1 ? '' : 's'} o solicitud${buzonUnreadCount === 1 ? '' : 'es'}`
                          : 'Avisos, verificación y mensajes'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {onOpenGeofence && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGeofence();
                    }}
                    className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      geofenceEnabled
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/12 border-emerald-500/45 hover:border-emerald-500'
                        : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          geofenceEnabled
                            ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                            : 'bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1]'
                        }`}
                      >
                        <Radar className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          Zona de alertas (Geofencing)
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {geofenceEnabled
                            ? `Activa · Radio de ${geofenceRadiusKm} km con push`
                            : 'Configurar zona personalizada en el mapa'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}
              </>
            )}

            {/* Actividades / Historial de viajes */}
            <button
              type="button"
              onClick={() => handleNavigate('actividades')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'actividades'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                  <History className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Actividades / Historial de viajes
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Tus viajes realizados y rutas completadas
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Filtrar vehículos en el mapa (movido desde la esquina superior al menú) */}
            {onOpenFilters && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFilters();
                }}
                className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 flex items-center justify-between gap-3 text-left transition-colors shadow-sm dark:shadow-none cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Filtrar vehículos
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Activo: {activeVehicleFilterLabel} · Todos, Solo Moto o Solo Carro
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            )}

            {/* Mi Perfil */}
            <button
              type="button"
              onClick={() => handleNavigate('perfil')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'perfil'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Mi perfil</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Tus datos personales y lugares guardados
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Métodos de pago */}
            <button
              type="button"
              onClick={() => handleNavigate('pagos')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'pagos'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Métodos de pago</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Activo: {PAYMENT_LABEL[paymentMethod]} · Tarjetas e historial
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Configuración (Passengers go here for "Quiero ser conductor") */}
            <button
              type="button"
              onClick={() => handleNavigate('configuracion')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'configuracion'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Configuración de la app
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {registeredAccountType === 'pasajero'
                      ? 'Pagos, sonidos, alertas y Quiero ser conductor'
                      : 'Método de pago, sonidos, alertas y preferencias'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            {/* Registro / Cuenta */}
            <button
              type="button"
              onClick={() => handleNavigate('registro')}
              className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                activeTab === 'registro'
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50 shadow-sm dark:shadow-none'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Mi registro y documentos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {isRegistered
                      ? 'Ver o actualizar tus datos personales'
                      : 'Completa tu registro de cuenta'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </nav>

          {/* Ayuda, Soporte & Términos */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTutorial();
              }}
              className="min-h-[48px] px-2.5 py-2 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
              <span>Ayuda</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSupport();
              }}
              className="min-h-[48px] px-2.5 py-2 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <LifeBuoy className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
              <span>Soporte</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTerms();
              }}
              className="min-h-[48px] px-2.5 py-2 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
              <span>Términos</span>
            </button>
          </div>

          {/* Theme Switcher: Claro / Oscuro / Automático */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-3.5 space-y-2.5 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {resolvedTheme === 'light' ? (
                  <Sun className="w-4 h-4 text-[#0891B2]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#1ECBE1]" />
                )}
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Tema de la aplicación
                </p>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                {systemTimeLabel}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tema de la aplicación">
              {(
                [
                  { id: 'light', label: 'Claro', icon: <Sun className="w-3.5 h-3.5" /> },
                  { id: 'dark', label: 'Oscuro', icon: <Moon className="w-3.5 h-3.5" /> },
                  { id: 'auto', label: 'Auto', icon: <Clock className="w-3.5 h-3.5" /> },
                ] as const
              ).map((opt) => {
                const active = themePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeThemePreference(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                        : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Referir personas y compartir la app */}
          <section className="rounded-2xl bg-gradient-to-br from-[#0891B2]/12 via-white to-emerald-500/10 dark:from-[#1ECBE1]/14 dark:via-[#101218] dark:to-emerald-500/12 border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-3.5 space-y-3 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] flex items-center justify-center shrink-0 shadow-sm">
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                    Referir personas y compartir la app
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-[#0891B2]/15 dark:bg-[#1ECBE1]/20 text-[#0891B2] dark:text-[#1ECBE1] text-[10px] font-mono-num font-bold">
                    {referralCode}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  Invita a pasajeros y conductores a descargar FOKE DRIVERS con tu enlace personal.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleShareApp();
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:opacity-95 text-white dark:text-[#041317] text-xs font-display font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-opacity cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Referir y compartir app</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  void copyReferralLink();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B0D12] border border-slate-200 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedReferral ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                    <span>Copiar enlace</span>
                  </>
                )}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(referralMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>

            {shareFeedback && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 text-center">
                {shareFeedback}
              </p>
            )}
          </section>

          {/* Cerrar sesión */}
          {isRegistered && (
            <button
              type="button"
              onClick={() => {
                onClose();
                void onSignOut();
              }}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-rose-50 dark:bg-[#170B0F] border border-rose-200 dark:border-[#E11D48]/40 hover:bg-rose-100 dark:hover:bg-[#E11D48]/20 text-rose-700 dark:text-[#FB7185] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Cerrar sesión</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
