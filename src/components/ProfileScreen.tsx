import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Bookmark,
  Car,
  ChevronRight,
  Clock,
  HelpCircle,
  Lock,
  MapPin,
  Moon,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Volume2,
} from 'lucide-react';
import { AccountType, CompletedTripRecord, LatLng, SavedPlace, UserApprovalStatus, VehicleType } from '../types';
import { NotificationPermissionState } from '../utils/notifications';
import { ResolvedTheme, ThemePreference } from '../utils/theme';
import { DestinationInput } from './DestinationInput';
import { PWAInstallButton } from './PWAInstallButton';
import { TripHistorySection } from './TripHistorySection';

interface ProfileScreenProps {
  passengerName: string | null;
  passengerPhone: string | null;
  passengerEmail: string | null;
  passengerPhotoUrl?: string;
  passengerSector?: string;
  isRegistered?: boolean;
  registeredAccountType?: AccountType;
  reviewStatus?: UserApprovalStatus;
  registeredVehicleType?: VehicleType;
  registeredVehicleModel?: string;
  registeredVehicleColor?: string;
  registeredPlate?: string;
  tripsCount: number;
  rating: number | null;
  tripHistory: CompletedTripRecord[];
  savedPlaces: SavedPlace[];
  notificationPermission: NotificationPermissionState;
  soundEnabled: boolean;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  systemTimeLabel: string;
  onChangeThemePreference: (pref: ThemePreference) => void;
  onToggleSound: () => void;
  onEnablePush: () => void;
  onTestArrivalPush: () => void;
  onSelectSavedPlace: (place: SavedPlace) => void;
  onAddSavedPlace?: (place: Omit<SavedPlace, 'id'>) => Promise<void>;
  onDeleteSavedPlace?: (placeId: string) => Promise<void>;
  onOpenTutorial: () => void;
  onOpenRegistration: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  passengerName,
  passengerPhone,
  passengerEmail,
  passengerPhotoUrl,
  passengerSector,
  isRegistered,
  registeredAccountType,
  reviewStatus,
  registeredVehicleType,
  registeredVehicleModel,
  registeredVehicleColor,
  registeredPlate,
  tripsCount,
  rating,
  tripHistory,
  savedPlaces,
  notificationPermission,
  soundEnabled,
  themePreference,
  resolvedTheme,
  systemTheme,
  systemTimeLabel,
  onChangeThemePreference,
  onToggleSound,
  onEnablePush,
  onTestArrivalPush,
  onSelectSavedPlace,
  onAddSavedPlace,
  onDeleteSavedPlace,
  onOpenTutorial,
  onOpenRegistration,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isAddingPlace, setIsAddingPlace] = useState(false);
  const [placeLabel, setPlaceLabel] = useState('Casa');
  const [placeSearchText, setPlaceSearchText] = useState('');
  const [placePickedAddress, setPlacePickedAddress] = useState('');
  const [placePickedCoords, setPlacePickedCoords] = useState<LatLng | null>(null);
  const [placePickedNeighborhoodId, setPlacePickedNeighborhoodId] = useState<string | null>(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [passengerPhotoUrl]);

  const permissionText =
    notificationPermission === 'granted'
      ? 'Activadas en el navegador'
      : notificationPermission === 'denied'
        ? 'Bloqueadas en el navegador (se mostrará alerta en pantalla)'
        : notificationPermission === 'unsupported'
          ? 'Modo alerta en pantalla activo'
          : 'Pendiente de permiso';

  // Strict empty state when the app opens without a completed real registration
  if (!isRegistered) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 pb-24 lg:pb-12">
        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-8 flex flex-col items-center text-center gap-5 shadow-sm dark:shadow-none">
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-400 dark:text-slate-500 flex items-center justify-center">
            <User className="w-9 h-9" />
          </div>

          <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
            Sin cuenta todavía
          </h1>

          <button
            type="button"
            onClick={onOpenRegistration}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Crear cuenta / Registrarme
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-5">
      {/* Registered User Header Card: Photo Centered Above Name & Info */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-6 flex flex-col items-center text-center gap-3.5 shadow-sm dark:shadow-none">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border-2 border-[#0891B2]/45 dark:border-[#1ECBE1]/50 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0 shadow-md">
          {passengerPhotoUrl && !avatarFailed ? (
            <img
              src={passengerPhotoUrl}
              alt={`Foto de perfil de ${passengerName ?? 'usuario'}`}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <User className="w-11 h-11" />
          )}
        </div>

        <div className="min-w-0 max-w-full space-y-1">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
              {passengerName}
            </h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
              {registeredAccountType === 'conductor' ? 'Conductor' : 'Pasajero'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {passengerSector ? `${passengerSector}, República Dominicana` : 'República Dominicana'}
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 font-mono-num">
            {passengerPhone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                {passengerPhone}
              </span>
            )}
            {passengerPhone && passengerEmail && (
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
            )}
            {passengerEmail && <span className="truncate font-sans">{passengerEmail}</span>}
          </div>
          {registeredAccountType === 'conductor' && registeredVehicleModel && (
            <div className="pt-1 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <Car className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
              <span>
                {registeredVehicleType === 'moto' ? 'Moto' : 'Carro'} · {registeredVehicleModel}
                {registeredVehicleColor ? ` (${registeredVehicleColor})` : ''}
                {registeredPlate ? ` · ${registeredPlate}` : ''}
              </span>
            </div>
          )}
          <div className="pt-1.5 flex items-center justify-center">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                reviewStatus === 'aprobado'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : reviewStatus === 'rechazado'
                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
              }`}
            >
              {reviewStatus === 'aprobado' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {reviewStatus === 'aprobado'
                ? 'Estado: Aprobado'
                : reviewStatus === 'rechazado'
                  ? 'Estado: Rechazado · Actualiza tus documentos'
                  : 'Estado: Pendiente de aprobación'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 border-t pt-3.5 w-full max-w-xs border-slate-200 dark:border-white/10">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Calificación</p>
            {rating !== null ? (
              <p className="text-lg font-bold text-[#0891B2] dark:text-[#1ECBE1] font-mono-num inline-flex items-center gap-1">
                {rating.toFixed(2)}
                <Star className="w-4 h-4 fill-[#0891B2] dark:fill-[#1ECBE1]" />
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Sin calificaciones
              </p>
            )}
          </div>
          <div className="w-px h-8 bg-slate-200 dark:bg-white/10" />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Viajes</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white font-mono-num">{tripsCount}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenRegistration}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-[#0891B2]/40 dark:border-[#1ECBE1]/40 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-[#0891B2] dark:text-[#1ECBE1] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <UserCheck className="w-4 h-4" />
          Editar cuenta y registro
        </button>
      </section>

      {/* Detailed Past Trips History with Route Map & Final Price Paid */}
      <TripHistorySection trips={tripHistory} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left column: Appearance by System Time & Push Notifications */}
        <div className="lg:col-span-6 space-y-4">
          {/* System-Time Automatic Theme Card */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3.5 shadow-sm dark:shadow-none">
            <div className="flex items-start justify-between gap-3">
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
                    Tema según hora del sistema
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Cambia automáticamente la interfaz entre modo claro (06:00–18:59) y oscuro
                    (19:00–05:59) según la hora del sistema.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                Hora detectada: <strong className="font-mono-num text-slate-900 dark:text-white">{systemTimeLabel}</strong>
              </span>
              <span className="font-semibold text-[#0891B2] dark:text-[#1ECBE1]">
                {systemTheme === 'light' ? 'Horario diurno (Claro)' : 'Horario nocturno (Oscuro)'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Modo de apariencia">
              {(
                [
                  { id: 'auto', label: 'Automático' },
                  { id: 'light', label: 'Claro' },
                  { id: 'dark', label: 'Oscuro' },
                ] as const
              ).map((opt) => {
                const active = themePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeThemePreference(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                        : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Push Notifications Configuration */}
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Notificaciones Push de llegada
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Recibe una confirmación inmediata cuando tu Moto o Carro llegue al punto
                  solicitado en República Dominicana.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Estado de permisos</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">{permissionText}</p>
              </div>
              {notificationPermission !== 'granted' &&
                notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onEnablePush}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors whitespace-nowrap shrink-0"
                  >
                    Activar Push
                  </button>
                )}
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-y border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <Volume2 className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Sonidos de la aplicación y vibración
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Aviso sonoro en mensajes del chat y llegada, más vibración
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                onClick={onToggleSound}
                className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                  soundEnabled ? 'bg-[#0891B2] dark:bg-[#1ECBE1] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>

            <button
              type="button"
              onClick={onTestArrivalPush}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-[#0891B2]/40 dark:border-[#1ECBE1]/40 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-[#0891B2] dark:text-[#1ECBE1] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <BellRing className="w-4 h-4" />
              Probar notificación push de llegada
            </button>
          </section>
        </div>

        {/* Saved Places & Safety */}
        <div className="lg:col-span-6 space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#E11D48]" />
                Lugares guardados
              </h2>
              {onAddSavedPlace && (
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingPlace((prev) => !prev);
                    setPlaceError(null);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isAddingPlace ? 'Cerrar' : 'Agregar'}
                </button>
              )}
            </div>

            {isAddingPlace && onAddSavedPlace && (
              <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['Casa', 'Trabajo', 'Gimnasio'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPlaceLabel(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        placeLabel === preset
                          ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                          : 'bg-white dark:bg-[#101218] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={placeLabel}
                  maxLength={40}
                  onChange={(e) => setPlaceLabel(e.target.value)}
                  placeholder="Nombre del lugar (ej. Casa, Trabajo)"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 focus:border-[#0891B2] dark:focus:border-[#1ECBE1] focus:outline-none text-xs text-slate-900 dark:text-white"
                />

                <DestinationInput
                  value={placeSearchText}
                  selectedNeighborhoodId={placePickedNeighborhoodId}
                  onChangeText={(text) => {
                    setPlaceSearchText(text);
                    setPlacePickedCoords(null);
                    setPlacePickedAddress('');
                    setPlacePickedNeighborhoodId(null);
                  }}
                  onSelectPlace={(name, address, coords, neighborhoodId) => {
                    setPlaceSearchText(name);
                    setPlacePickedAddress(address || name);
                    setPlacePickedCoords(coords);
                    setPlacePickedNeighborhoodId(neighborhoodId ?? null);
                    setPlaceError(null);
                  }}
                  onClear={() => {
                    setPlaceSearchText('');
                    setPlacePickedAddress('');
                    setPlacePickedCoords(null);
                    setPlacePickedNeighborhoodId(null);
                  }}
                />

                {placeError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                    {placeError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={savingPlace}
                  onClick={async () => {
                    const cleanLabel = placeLabel.trim();
                    if (!cleanLabel) {
                      setPlaceError('Escribe un nombre como Casa o Trabajo.');
                      return;
                    }
                    if (!placePickedCoords) {
                      setPlaceError('Selecciona una dirección de la lista de sugerencias.');
                      return;
                    }
                    setSavingPlace(true);
                    setPlaceError(null);
                    try {
                      await onAddSavedPlace({
                        label: cleanLabel,
                        address: placePickedAddress || placeSearchText,
                        coords: placePickedCoords,
                        neighborhoodId: placePickedNeighborhoodId ?? '',
                      });
                      setPlaceSearchText('');
                      setPlacePickedAddress('');
                      setPlacePickedCoords(null);
                      setPlacePickedNeighborhoodId(null);
                      setIsAddingPlace(false);
                    } catch {
                      setPlaceError('No se pudo guardar este lugar ahora. Intenta nuevamente.');
                    } finally {
                      setSavingPlace(false);
                    }
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  {savingPlace ? 'Guardando...' : 'Guardar lugar favorito'}
                </button>
              </div>
            )}

            {savedPlaces.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                Aún no tienes lugares guardados. Agrega Casa o Trabajo arriba.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-white/10">
                {savedPlaces.map((place) => (
                  <div
                    key={place.id}
                    className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSavedPlace(place)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] rounded-lg p-1.5 transition-colors min-h-[48px] cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <MapPin className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{place.label}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{place.address}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1] shrink-0">
                        Ir
                        <ChevronRight className="w-4 h-4" />
                      </span>
                    </button>
                    {onDeleteSavedPlace && (
                      <button
                        type="button"
                        onClick={() => void onDeleteSavedPlace(place.id)}
                        aria-label={`Eliminar ${place.label}`}
                        className="w-9 h-9 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <PWAInstallButton variant="card" />

          <section className="rounded-2xl bg-rose-50 dark:bg-[#170B0F] border border-[#E11D48]/30 dark:border-[#E11D48]/35 p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#E11D48] dark:text-[#F43F5E] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Seguridad en ruta · 911 RD</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Todos los viajes de Moto y Carro cuentan con monitoreo en tiempo real
                en todo el país y línea directa de asistencia 911.
              </p>
            </div>
          </section>

          <button
            type="button"
            onClick={onOpenTutorial}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm dark:shadow-none cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
            Ver tutorial de bienvenida
          </button>
        </div>
      </div>
    </div>
  );
};
