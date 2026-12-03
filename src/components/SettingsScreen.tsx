import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Bird,
  Car,
  Check,
  Clock,
  CreditCard,
  Drum,
  HelpCircle,
  Moon,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AccountType,
  PaymentCard,
  PaymentMethodType,
  UserApprovalStatus,
  VehicleType,
} from '../types';
import {
  NotificationPermissionState,
  playCiguaPalmeraSound,
  playMerengueTamboraSound,
} from '../utils/notifications';
import { ResolvedTheme, ThemePreference } from '../utils/theme';
import { AccountPaymentCardInput, AccountPaymentManager } from './AccountPaymentManager';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsScreenProps {
  soundEnabled: boolean;
  driverBirdSoundEnabled: boolean;
  passengerTamboraEnabled: boolean;
  vibrationEnabled: boolean;
  notificationPermission: NotificationPermissionState;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  systemTimeLabel: string;
  defaultVehicleType: VehicleType;
  defaultPaymentMethod: PaymentMethodType;
  cards: PaymentCard[];
  accountHolderName: string | null;
  isAuthenticatedAccount: boolean;
  accountRole?: AccountType;
  driverApprovalStatus?: UserApprovalStatus;
  onStartDriverUpgrade?: () => void;
  onPreviewDriverMode?: () => void;
  onToggleSound: () => void;
  onToggleDriverBirdSound: () => void;
  onTogglePassengerTambora: () => void;
  onToggleVibration: () => void;
  onEnablePush: () => void;
  onTestArrivalPush: () => void;
  onChangeThemePreference: (pref: ThemePreference) => void;
  onChangeDefaultVehicle: (vehicle: VehicleType) => void;
  onChangeDefaultPayment: (method: PaymentMethodType) => void;
  onSelectDefaultCard: (cardId: string) => Promise<void> | void;
  onSaveCard: (card: AccountPaymentCardInput) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onOpenTutorial: () => void;
  onResetDefaults: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  soundEnabled,
  driverBirdSoundEnabled,
  passengerTamboraEnabled,
  vibrationEnabled,
  notificationPermission,
  themePreference,
  resolvedTheme,
  systemTheme,
  systemTimeLabel,
  defaultVehicleType,
  defaultPaymentMethod,
  cards,
  accountHolderName,
  isAuthenticatedAccount,
  accountRole,
  driverApprovalStatus,
  onStartDriverUpgrade,
  onPreviewDriverMode,
  onToggleSound,
  onToggleDriverBirdSound,
  onTogglePassengerTambora,
  onToggleVibration,
  onEnablePush,
  onTestArrivalPush,
  onChangeThemePreference,
  onChangeDefaultVehicle,
  onChangeDefaultPayment,
  onSelectDefaultCard,
  onSaveCard,
  onDeleteCard,
  onOpenTutorial,
  onResetDefaults,
}) => {
  const [previewPlaying, setPreviewPlaying] = useState<'cigua' | 'tambora' | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const handlePreviewCigua = () => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    setPreviewPlaying('cigua');
    playCiguaPalmeraSound();
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewPlaying(null);
    }, 1050);
  };

  const handlePreviewTambora = () => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    setPreviewPlaying('tambora');
    playMerengueTamboraSound();
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewPlaying(null);
    }, 1250);
  };

  const handleReset = () => {
    onResetDefaults();
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 2600);
  };

  const permissionText =
    notificationPermission === 'granted'
      ? 'Activadas en el navegador'
      : notificationPermission === 'denied'
        ? 'Bloqueadas en el navegador (se mostrará aviso en pantalla)'
        : notificationPermission === 'unsupported'
          ? 'Modo aviso en pantalla activo'
          : 'Pendiente de autorización';

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-5">
      {/* Header */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 flex items-center gap-3.5 shadow-sm dark:shadow-none">
        <div className="w-12 h-12 rounded-2xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
          <Settings className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
            Configuración de la cuenta
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Administra tu método de pago opcional, sonidos dominicanos, notificaciones y preferencias.
          </p>
        </div>
      </section>

      {/* Passenger -> Driver Upgrade Entry Point ("Quiero ser conductor") */}
      {isAuthenticatedAccount && accountRole === 'pasajero' && onStartDriverUpgrade && (
        <section className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#082F49] text-white border border-[#1ECBE1]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1ECBE1]/20 border border-[#1ECBE1]/40 text-[#1ECBE1] flex items-center justify-center shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-bold text-white">
                Quiero ser conductor
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Registra tu cédula, placa, licencia de conducir y seguro vigente. Al ser aprobado
                por el administrador, se activará el cambio a modo conductor en tu menú.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStartDriverUpgrade}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1ECBE1] hover:bg-[#45D9EC] text-[#041317] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Registrarme como conductor
          </button>
        </section>
      )}

      {/* Unregistered guest: can explore Driver Mode screen or register directly as conductor */}
      {!isAuthenticatedAccount && (onPreviewDriverMode || onStartDriverUpgrade) && (
        <section className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#082F49] text-white border border-[#1ECBE1]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#1ECBE1]/20 border border-[#1ECBE1]/40 text-[#1ECBE1] flex items-center justify-center shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-display font-bold text-white">
                Modo Conductor FOKE
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Explora el mapa y panel de conductor sin registrarte. Para conectarte y aceptar viajes necesitarás crear tu cuenta de conductor.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onPreviewDriverMode && (
              <button
                type="button"
                onClick={onPreviewDriverMode}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                Explorar modo Conductor
              </button>
            )}
            {onStartDriverUpgrade && (
              <button
                type="button"
                onClick={onStartDriverUpgrade}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1ECBE1] hover:bg-[#45D9EC] text-[#041317] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors"
              >
                Registrarme como conductor
              </button>
            )}
          </div>
        </section>
      )}

      {isAuthenticatedAccount &&
        accountRole === 'conductor' &&
        driverApprovalStatus !== 'aprobado' && (
          <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {driverApprovalStatus === 'rechazado'
                  ? 'Solicitud de conductor rechazada'
                  : 'Solicitud de conductor en revisión'}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Puedes explorar la pantalla de conductor; cuando el administrador apruebe tus documentos podrás conectarte y aceptar viajes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onPreviewDriverMode && (
                <button
                  type="button"
                  onClick={onPreviewDriverMode}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CA] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Ver modo Conductor
                </button>
              )}
              {onStartDriverUpgrade && (
                <button
                  type="button"
                  onClick={onStartDriverUpgrade}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Revisar registro
                </button>
              )}
            </div>
          </section>
        )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Sonidos Dominicanos & Notificaciones */}
        <div className="lg:col-span-6 space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Sonidos y alertas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tonos distintivos para el conductor y para el pasajero en República Dominicana.
                </p>
              </div>
            </div>

            {/* Master Sound Switch */}
            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Sonido general de la aplicación
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {soundEnabled ? 'Todos los tonos habilitados' : 'Aplicación silenciada'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Activar o desactivar sonido general"
                onClick={onToggleSound}
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#0891B2] dark:bg-[#1ECBE1] justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>

            {/* Sonido de solicitud de viaje: Canto de Cigua Palmera */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5 space-y-3 bg-white dark:bg-[#0C0F15]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Bird className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Sonido de solicitud de viaje
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Canto de Cigua Palmera cuando entra un nuevo viaje al conductor.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={driverBirdSoundEnabled}
                  aria-label="Activar canto de Cigua Palmera para solicitud de viaje"
                  onClick={onToggleDriverBirdSound}
                  className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 cursor-pointer ${
                    driverBirdSoundEnabled && soundEnabled
                      ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                      : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>

              <button
                type="button"
                onClick={handlePreviewCigua}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 hover:border-emerald-500 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Bird className="w-4 h-4" />
                {previewPlaying === 'cigua'
                  ? 'Cantando Cigua Palmera…'
                  : 'Probar canto de Cigua Palmera'}
              </button>
            </div>

            {/* Sonido para el pasajero: Tambora al ritmo de merengue */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3.5 space-y-3 bg-white dark:bg-[#0C0F15]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                    <Drum className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Sonido para el pasajero
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Tambora al ritmo de merengue cuando te asignan conductor o llega a recogerte.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={passengerTamboraEnabled}
                  aria-label="Activar tambora al ritmo de merengue para el pasajero"
                  onClick={onTogglePassengerTambora}
                  className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 cursor-pointer ${
                    passengerTamboraEnabled && soundEnabled
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] justify-end'
                      : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>

              <button
                type="button"
                onClick={handlePreviewTambora}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-cyan-50 dark:bg-[#0B2228] border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-[#0891B2] dark:text-[#1ECBE1] hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Drum className="w-4 h-4" />
                {previewPlaying === 'tambora'
                  ? 'Sonando tambora de merengue…'
                  : 'Probar tambora al ritmo de merengue'}
              </button>
            </div>

            {/* Haptic Vibration Switch */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Vibración en alertas y llegada
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Vibración del dispositivo al llegar tu vehículo o activar SOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={vibrationEnabled}
                aria-label="Activar o desactivar vibración"
                onClick={onToggleVibration}
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 cursor-pointer ${
                  vibrationEnabled
                    ? 'bg-[#0891B2] dark:bg-[#1ECBE1] justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>
          </section>

          {/* Push Notifications */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3.5 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Notificaciones Push
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Avisos en tiempo real cuando tu conductor acepta o llega al punto.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Estado de permisos</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                  {permissionText}
                </p>
              </div>
              {notificationPermission !== 'granted' &&
                notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onEnablePush}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Activar Push
                  </button>
                )}
            </div>

            <button
              type="button"
              onClick={onTestArrivalPush}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-[#0891B2]/40 dark:border-[#1ECBE1]/40 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-[#0891B2] dark:text-[#1ECBE1] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
              Probar aviso de pasajero (banner + tambora)
            </button>
          </section>
        </div>

        {/* Right Column: Apariencia, Preferencias de Viaje & Sistema */}
        <div className="lg:col-span-6 space-y-4">
          {/* Theme */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3.5 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                {resolvedTheme === 'light' ? (
                  <Sun className="w-5 h-5" />
                ) : (
                  <Moon className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Apariencia y mapa
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sincroniza la interfaz y el mapa entre modo claro y oscuro.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                Hora local: <strong className="font-mono-num text-slate-900 dark:text-white">{systemTimeLabel}</strong>
              </span>
              <span className="font-semibold text-[#0891B2] dark:text-[#1ECBE1]">
                {systemTheme === 'light' ? 'Día (Claro)' : 'Noche (Oscuro)'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tema de la aplicación">
              {(
                [
                  { id: 'light', label: 'Claro', icon: <Sun className="w-3.5 h-3.5" /> },
                  { id: 'dark', label: 'Oscuro', icon: <Moon className="w-3.5 h-3.5" /> },
                  { id: 'auto', label: 'Automático', icon: <Clock className="w-3.5 h-3.5" /> },
                ] as const
              ).map((opt) => {
                const active = themePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeThemePreference(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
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

          {/* Account Payment Configuration & Ride Defaults */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Método de pago de la cuenta
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Opcional. Solo se requiere si decides pagar con tarjeta; las tarjetas deben estar a
                  nombre del titular de tu cuenta FOKE Drivers.
                </p>
              </div>
            </div>

            <AccountPaymentManager
              selectedMethod={defaultPaymentMethod}
              cards={cards}
              accountHolderName={accountHolderName}
              isAuthenticatedAccount={isAuthenticatedAccount}
              compact
              onSelectMethod={onChangeDefaultPayment}
              onSelectDefaultCard={onSelectDefaultCard}
              onSaveCard={onSaveCard}
              onDeleteCard={onDeleteCard}
            />

            <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Vehículo preferido
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'moto', label: 'Moto (desde RD$70)' },
                    { id: 'carro', label: 'Carro (desde RD$150)' },
                  ] as const
                ).map((item) => {
                  const active = defaultVehicleType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeDefaultVehicle(item.id)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                          : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <PWAInstallButton variant="card" />

          {/* Security, Tutorial & Reset */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Ayuda y restablecimiento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Revisa la guía inicial o vuelve a los valores recomendados de FOKE DRIVERS.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenTutorial}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                Ver tutorial inicial
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 hover:border-rose-500/60 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {resetDone ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    Restablecido
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    Restablecer ajustes
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
