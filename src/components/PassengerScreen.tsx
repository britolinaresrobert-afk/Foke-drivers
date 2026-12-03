import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  MapPin,
  Navigation,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Wallet,
} from 'lucide-react';
import { extractFirstName } from '../firebase';
import {
  CompletedTripRecord,
  DriverProfile,
  DriverVehicleFilter,
  FrequentDestination,
  LatLng,
  PaymentMethodType,
  TripRequest,
  VehicleType,
} from '../types';
import {
  calculateTripFare,
  VEHICLE_OPTIONS,
} from '../data/sdeData';
import { NotificationPermissionState } from '../utils/notifications';
import { BrandMapShell } from './BrandMapShell';
import { CarroIcon, MotoIcon, VehiclePhoto } from './VehicleIcons';
import { PickupInput } from './PickupInput';
import { DestinationInput } from './DestinationInput';
import { FrequentDestinations } from './FrequentDestinations';
import { SdeMap } from './SdeMap';
import { TripQuickChat } from './TripQuickChat';
import { ShareTripTracking } from './ShareTripTracking';
import { SosButton } from './SosEmergencyModal';
import { FareValidationTest } from './FareValidationTest';
import { TripHistorySection } from './TripHistorySection';

interface PassengerScreenProps {
  activeView: 'pasajero' | 'actividades' | 'opciones';
  isMapExpanded: boolean;
  onToggleMapExpand: () => void;
  onLogoTap: () => void;
  onOpenSafetyShield: () => void;
  onOpenFilters: () => void;
  onSelectPassengerTab: (tab: 'pasajero' | 'actividades' | 'opciones') => void;
  canUseDriverMode?: boolean;
  isRegisteredAccount?: boolean;
  onOpenRegistration?: () => void;
  passengerName?: string | null;
  pickupText: string;
  pickupCoords: LatLng | null;
  selectedPickupNeighborhoodId: string | null;
  destinationText: string;
  destinationCoords: LatLng | null;
  selectedNeighborhoodId: string | null;
  frequentDestinations: FrequentDestination[];
  vehicleType: VehicleType;
  driverVehicleFilter: DriverVehicleFilter;
  driverAvailabilityCounts: {
    all: number;
    moto: number;
    carro: number;
  };
  paymentMethod: PaymentMethodType;
  hasActiveCard?: boolean;
  estimatedKm: number;
  estimatedMin: number;
  drivers: DriverProfile[];
  activeTrip: TripRequest | null;
  tripHistory: CompletedTripRecord[];
  notificationPermission: NotificationPermissionState;
  onEnablePush: () => void;
  onChangeDriverVehicleFilter: (filter: DriverVehicleFilter) => void;
  onChangePickupText: (text: string) => void;
  onSelectPickup: (
    name: string,
    address: string,
    coords: LatLng,
    neighborhoodId?: string
  ) => void;
  onClearPickup: () => void;
  onUseCurrentLocation: () => void;
  onChangeDestinationText: (text: string) => void;
  onSelectDestination: (
    name: string,
    address: string,
    coords: LatLng,
    neighborhoodId?: string
  ) => void;
  onClearDestination: () => void;
  onSelectVehicle: (type: VehicleType) => void;
  onOpenPayments: () => void;
  onRequestTrip: () => void;
  onCancelTrip: () => void;
  onRateTrip: (stars: number) => void;
  onResetCompletedTrip: () => void;
  onGoToDriverTab: () => void;
  onRouteComputed: (km: number, mins: number) => void;
  soundEnabled: boolean;
  onAcknowledgeIncoming: (keys: string[]) => boolean;
  onSendMessage: (text: string) => void;
  isSosActive: boolean;
  onTriggerSos: () => void;
  onOpenSosOverlay: () => void;
  onCreateShareUrl?: (trip: TripRequest) => Promise<string>;
}

const PAYMENT_LABEL: Record<PaymentMethodType, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
};

export const PassengerScreen: React.FC<PassengerScreenProps> = ({
  activeView,
  isMapExpanded,
  onToggleMapExpand,
  onLogoTap,
  onOpenSafetyShield,
  onOpenFilters,
  onSelectPassengerTab,
  canUseDriverMode = false,
  isRegisteredAccount = true,
  onOpenRegistration,
  passengerName,
  pickupText,
  pickupCoords,
  selectedPickupNeighborhoodId,
  destinationText,
  destinationCoords,
  selectedNeighborhoodId,
  frequentDestinations,
  vehicleType,
  driverVehicleFilter,
  driverAvailabilityCounts,
  paymentMethod,
  hasActiveCard = false,
  estimatedKm,
  estimatedMin,
  drivers,
  activeTrip,
  tripHistory,
  notificationPermission,
  onEnablePush,
  onChangeDriverVehicleFilter,
  onChangePickupText,
  onSelectPickup,
  onClearPickup,
  onUseCurrentLocation,
  onChangeDestinationText,
  onSelectDestination,
  onClearDestination,
  onSelectVehicle,
  onOpenPayments,
  onRequestTrip,
  onCancelTrip,
  onRateTrip,
  onResetCompletedTrip,
  onGoToDriverTab,
  onRouteComputed,
  soundEnabled,
  onAcknowledgeIncoming,
  onSendMessage,
  isSosActive,
  onTriggerSos,
  onOpenSosOverlay,
  onCreateShareUrl,
}) => {
  const tripStatus = activeTrip?.status ?? 'idle';
  const [mapPickTarget, setMapPickTarget] = useState<'pickup' | 'destination'>(() =>
    pickupCoords ? 'destination' : 'pickup'
  );

  useEffect(() => {
    if (!pickupCoords) {
      setMapPickTarget('pickup');
    } else if (!destinationCoords) {
      setMapPickTarget('destination');
    }
  }, [pickupCoords, destinationCoords]);

  const hasCompleteRoute = Boolean(pickupCoords && destinationCoords);
  const selectedFare = calculateTripFare(vehicleType, estimatedKm, estimatedMin);

  const handleMapPickPoint = (coords: LatLng) => {
    if (tripStatus !== 'idle') return;
    if (mapPickTarget === 'pickup') {
      onSelectPickup(
        'Punto en mapa',
        `República Dominicana (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
        coords
      );
      if (!destinationCoords) {
        setMapPickTarget('destination');
      }
      return;
    }

    onSelectDestination(
      'Punto en mapa',
      `República Dominicana (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      coords
    );
  };

  const renderPaymentIcon = () => {
    if (paymentMethod === 'efectivo') {
      return <Wallet className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />;
    }
    return <CreditCard className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />;
  };

  const renderActiveTripCard = () => {
    if (!activeTrip || tripStatus === 'idle') return null;

    return (
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-4 space-y-3.5 shadow-sm dark:shadow-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1]">
              {activeTrip.status === 'searching' && 'Buscando conductor cercano…'}
              {activeTrip.status === 'accepted' && 'Conductor en camino a tu punto'}
              {activeTrip.status === 'arrived' && '¡Tu conductor ha llegado!'}
              {activeTrip.status === 'in_progress' && 'Viaje en curso'}
              {activeTrip.status === 'completed' && 'Viaje completado'}
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {activeTrip.vehicleType === 'moto' ? 'MOTO' : 'CARRO'} ·{' '}
              <span className="font-mono-num">RD${activeTrip.priceRD}</span>
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num shrink-0">
            {PAYMENT_LABEL[activeTrip.paymentMethod]}
          </span>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-2 text-sm">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Recogida</p>
              <p className="font-medium text-slate-900 dark:text-white truncate">{activeTrip.pickupName}</p>
            </div>
          </div>
          <div className="border-t border-slate-200 dark:border-white/5" />
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Destino</p>
              <p className="font-medium text-slate-900 dark:text-white truncate">{activeTrip.destinationName}</p>
            </div>
          </div>
        </div>

        {(activeTrip.status === 'searching' || activeTrip.status === 'accepted') &&
          notificationPermission !== 'granted' &&
          notificationPermission !== 'unsupported' && (
            <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D1A22] border border-[#0891B2]/35 dark:border-[#1ECBE1]/30 px-3 py-2 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-snug">
                  Activa las notificaciones para avisarte cuando llegue tu conductor.
                </p>
              </div>
              <button
                type="button"
                onClick={onEnablePush}
                className="px-2.5 py-1.5 min-h-[30px] rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-[11px] font-semibold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Activar
              </button>
            </div>
          )}

        {activeTrip.status === 'searching' && (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Buscando conductor de{' '}
              <strong className="text-slate-900 dark:text-white">
                {activeTrip.vehicleType === 'moto' ? 'Solo Moto' : 'Solo Carro'}
              </strong>{' '}
              en tiempo real ({drivers.length} disponible{drivers.length === 1 ? '' : 's'}).
            </p>
            {canUseDriverMode && (
              <button
                type="button"
                onClick={onGoToDriverTab}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors cursor-pointer"
              >
                Abrir Conductor
              </button>
            )}
            <button
              type="button"
              onClick={onCancelTrip}
              className="w-full min-h-[44px] py-2.5 rounded-xl border border-[#E11D48]/40 text-[#E11D48] dark:text-[#F43F5E] text-xs font-semibold hover:bg-[#E11D48]/10 transition-colors cursor-pointer"
            >
              Cancelar solicitud
            </button>
          </div>
        )}

        {/* Assigned Driver Card: ONLY first name, profile photo, vehicle type, plate, and rating */}
        {activeTrip.driver && activeTrip.status !== 'searching' && (() => {
          const driverFirstName = extractFirstName(activeTrip.driver.name, 'Conductor');
          const driverVehicleLabel =
            activeTrip.driver.vehicleType === 'moto' ? 'Moto' : 'Carro';
          return (
            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full overflow-hidden bg-[#0891B2]/15 dark:bg-[#1ECBE1]/20 border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-[#0891B2] dark:text-[#1ECBE1] font-display font-bold flex items-center justify-center shrink-0">
                    {activeTrip.driver.photoUrl ? (
                      <img
                        src={activeTrip.driver.photoUrl}
                        alt={`Foto de ${driverFirstName}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      driverFirstName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {driverFirstName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {driverVehicleLabel}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {activeTrip.driver.rating > 0 ? (
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white font-mono-num">
                      <Star className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1] fill-[#0891B2] dark:fill-[#1ECBE1]" />
                      {activeTrip.driver.rating.toFixed(2)}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sin calificaciones
                    </span>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-mono-num mt-0.5">
                    Placa: {activeTrip.driver.plate}
                  </p>
                </div>
              </div>

              {activeTrip.status === 'arrived' && (
                <div className="rounded-xl bg-[#0891B2]/10 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/45 dark:border-[#1ECBE1]/50 p-3 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#0891B2] dark:text-[#1ECBE1]">
                      Notificación push confirmada
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-100 mt-0.5">
                      {driverFirstName} te espera en {activeTrip.pickupName} ({activeTrip.driver.plate}).
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {activeTrip.status === 'accepted' && (
                  <div className="w-full space-y-2">
                    <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D1A22] border border-[#0891B2]/35 dark:border-[#1ECBE1]/30 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                      {driverFirstName} aceptó tu viaje y va rumbo a {activeTrip.pickupName}. Verás su ubicación en tiempo real en el mapa.
                    </div>
                    <div className={`grid gap-2 ${canUseDriverMode ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {canUseDriverMode && (
                        <button
                          type="button"
                          onClick={onGoToDriverTab}
                          className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors cursor-pointer"
                        >
                          Abrir Conductor
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onCancelTrip}
                        className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E11D48]/40 text-[#E11D48] dark:text-[#F43F5E] text-xs font-semibold hover:bg-[#E11D48]/10 transition-colors cursor-pointer"
                      >
                        Cancelar viaje
                      </button>
                    </div>
                  </div>
                )}

                {activeTrip.status === 'arrived' && (
                  <div className="w-full space-y-2">
                    <div className="rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                      Aborda el vehículo ({driverVehicleLabel} · {activeTrip.driver.plate}). El conductor iniciará el viaje al salir.
                    </div>
                    {canUseDriverMode && (
                      <button
                        type="button"
                        onClick={onGoToDriverTab}
                        className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors cursor-pointer"
                      >
                        Abrir Conductor
                      </button>
                    )}
                  </div>
                )}

                {activeTrip.status === 'in_progress' && (
                  <div className="w-full space-y-2">
                    <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D1A22] border border-[#0891B2]/35 dark:border-[#1ECBE1]/30 px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200">
                      En camino hacia {activeTrip.destinationName} · RD${activeTrip.priceRD}.
                    </div>
                    <SosButton
                      isSosActive={isSosActive}
                      onTrigger={onTriggerSos}
                      onOpenOverlay={onOpenSosOverlay}
                    />
                  </div>
                )}
              </div>

              {activeTrip.status !== 'completed' && (
                <TripQuickChat
                  currentRole="passenger"
                  counterpartyName={driverFirstName}
                  messages={activeTrip.messages ?? []}
                  soundEnabled={soundEnabled}
                  onAcknowledgeIncoming={onAcknowledgeIncoming}
                  onSendMessage={onSendMessage}
                />
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-white/5">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                  Viaje verificado RD
                </span>
                <span className="font-mono-num">
                  {driverVehicleLabel} · {activeTrip.driver.plate}
                </span>
              </div>
            </div>
          );
        })()}

        {activeTrip.status !== 'completed' && (
          <ShareTripTracking trip={activeTrip} onCreateShareUrl={onCreateShareUrl} />
        )}

        {activeTrip.status === 'completed' && (
          <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 space-y-3 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              ¿Cómo estuvo tu viaje con {extractFirstName(activeTrip.driver?.name, 'tu conductor')}?
            </p>
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => onRateTrip(star)}
                  aria-label={`Calificar con ${star} estrellas`}
                  className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      (activeTrip.rating ?? 0) >= star
                        ? 'text-[#0891B2] dark:text-[#1ECBE1] fill-[#0891B2] dark:fill-[#1ECBE1]'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onResetCompletedTrip}
              className="w-full min-h-[46px] rounded-xl bg-[#E11D48] text-white text-sm font-bold hover:bg-[#BE123C] transition-colors cursor-pointer"
            >
              Pedir nuevo viaje
            </button>
          </div>
        )}
      </section>
    );
  };

  // TAB 2: ACTIVIDADES (Historial de viajes + viaje activo)
  if (activeView === 'actividades') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Actividades
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tu viaje en curso y el historial completo en República Dominicana
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPassengerTab('pasajero')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold cursor-pointer"
          >
            Ir al mapa
          </button>
        </div>

        {!isRegisteredAccount && (
          <section className="rounded-2xl bg-cyan-50/70 dark:bg-[#0D1A22] border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Inicia sesión o regístrate para ver tus viajes
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Necesitas una cuenta FOKE Drivers para solicitar viajes y guardar tu historial.
              </p>
            </div>
            {onOpenRegistration && (
              <button
                type="button"
                onClick={onOpenRegistration}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Registrarme / Entrar
              </button>
            )}
          </section>
        )}

        {activeTrip && tripStatus !== 'idle' && renderActiveTripCard()}
        <TripHistorySection trips={tripHistory} />
      </div>
    );
  }

  // TAB 3: OPCIONES (Ruta, Filtro Solo Moto/Carro, Vehículo, Pago y Tarifas)
  if (activeView === 'opciones') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-5 pb-24 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Opciones de viaje
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Elige origen, destino, vehículo y método de pago
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPassengerTab('pasajero')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-[#161A23] text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
          >
            Ver mapa
          </button>
        </div>

        {/* Pickup & Destination */}
        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3.5 shadow-sm dark:shadow-none">
          <PickupInput
            value={pickupText}
            pickupCoords={pickupCoords}
            selectedNeighborhoodId={selectedPickupNeighborhoodId}
            isPickingOnMap={mapPickTarget === 'pickup'}
            onChangeText={onChangePickupText}
            onSelectPlace={(name, address, coords, neighborhoodId) => {
              onSelectPickup(name, address, coords, neighborhoodId);
              if (!destinationCoords) {
                setMapPickTarget('destination');
              }
            }}
            onClear={() => {
              onClearPickup();
              setMapPickTarget('pickup');
            }}
            onTogglePickOnMap={() => {
              setMapPickTarget('pickup');
              onSelectPassengerTab('pasajero');
            }}
            onUseCurrentLocation={onUseCurrentLocation}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#E11D48]" />
                Destino
              </span>
              <button
                type="button"
                onClick={() => {
                  setMapPickTarget('destination');
                  onSelectPassengerTab('pasajero');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded-lg border bg-slate-100 dark:bg-[#161A23] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                <MapPin className="w-3 h-3" />
                Marcar en mapa
              </button>
            </div>
            <DestinationInput
              value={destinationText}
              selectedNeighborhoodId={selectedNeighborhoodId}
              onChangeText={onChangeDestinationText}
              onSelectPlace={onSelectDestination}
              onClear={onClearDestination}
            />
            <FrequentDestinations
              destinations={frequentDestinations}
              selectedDestinationName={destinationText}
              onSelect={onSelectDestination}
            />
          </div>

          {hasCompleteRoute && (
            <div className="pt-1 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 font-mono-num">
              <Navigation className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
              <span>{estimatedKm} km</span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
              <span>{estimatedMin} min estimados</span>
            </div>
          )}
        </section>

        {/* Real-time Driver Filter + Vehicle Options */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Filtrar conductores en tiempo real
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {driverVehicleFilter === 'moto'
                ? `${driverAvailabilityCounts.moto} moto${driverAvailabilityCounts.moto === 1 ? '' : 's'}`
                : driverVehicleFilter === 'carro'
                  ? `${driverAvailabilityCounts.carro} carro${driverAvailabilityCounts.carro === 1 ? '' : 's'}`
                  : `${driverAvailabilityCounts.all} en línea`}
            </span>
          </div>

          <div
            role="group"
            aria-label="Filtrar búsqueda de conductores por vehículo"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-[#101218] border border-slate-200 dark:border-white/10"
          >
            <button
              type="button"
              onClick={() => onChangeDriverVehicleFilter('all')}
              aria-pressed={driverVehicleFilter === 'all'}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                driverVehicleFilter === 'all'
                  ? 'bg-white dark:bg-[#1ECBE1] text-[#0891B2] dark:text-[#041317] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>Todos</span>
              <span className="font-mono-num opacity-75">{driverAvailabilityCounts.all}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDriverVehicleFilter('moto')}
              aria-pressed={driverVehicleFilter === 'moto'}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                driverVehicleFilter === 'moto'
                  ? 'bg-white dark:bg-[#1ECBE1] text-[#0891B2] dark:text-[#041317] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MotoIcon className="w-4 h-4 shrink-0" />
              <span>Solo Moto</span>
              <span className="font-mono-num opacity-75">{driverAvailabilityCounts.moto}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDriverVehicleFilter('carro')}
              aria-pressed={driverVehicleFilter === 'carro'}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                driverVehicleFilter === 'carro'
                  ? 'bg-white dark:bg-[#1ECBE1] text-[#0891B2] dark:text-[#041317] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <CarroIcon className="w-4 h-4 shrink-0" />
              <span>Solo Carro</span>
              <span className="font-mono-num opacity-75">{driverAvailabilityCounts.carro}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {VEHICLE_OPTIONS.filter(
              (opt) => driverVehicleFilter === 'all' || opt.id === driverVehicleFilter
            ).map((option) => {
              const isSelected = vehicleType === option.id;
              const fare = calculateTripFare(option.id, estimatedKm, estimatedMin);
              const liveTypeCount =
                option.id === 'moto'
                  ? driverAvailabilityCounts.moto
                  : driverAvailabilityCounts.carro;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectVehicle(option.id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left rounded-2xl p-3 border transition-all flex items-center justify-between gap-3 min-h-[80px] cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1] ring-1 ring-[#0891B2]/35 dark:ring-[#1ECBE1]/40'
                      : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <VehiclePhoto type={option.id} className="w-20 h-14" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {option.label}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        {option.subtitle} · {liveTypeCount} disponible{liveTypeCount === 1 ? '' : 's'}
                      </p>
                      <p className="text-xs text-[#0891B2] dark:text-[#1ECBE1] mt-0.5 font-mono-num">
                        {hasCompleteRoute
                          ? `Base RD$${option.baseFareRD} · RD$${option.perKmRD}/km`
                          : `Llega en ${option.etaMinutes} min · ${option.capacity}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white font-mono-num">
                      RD${hasCompleteRoute ? fare.totalRD : option.minFareRD}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Payment & Request CTA */}
        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {renderPaymentIcon()}
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">Método de pago</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {PAYMENT_LABEL[paymentMethod]}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPayments}
              className="px-3 py-2 min-h-[40px] rounded-lg bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1] cursor-pointer"
            >
              {paymentMethod === 'tarjeta' && !hasActiveCard ? 'Configurar tarjeta' : 'Cambiar pago'}
            </button>
          </div>

          <button
            type="button"
            disabled={!hasCompleteRoute}
            onClick={() => {
              onRequestTrip();
              onSelectPassengerTab('pasajero');
            }}
            className="w-full min-h-[50px] py-3 px-5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white font-display font-bold text-base transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            PEDIR VIAJE {hasCompleteRoute ? `· RD$${selectedFare.totalRD}` : ''}
          </button>
        </section>

        <FareValidationTest
          routeKm={estimatedKm}
          routeMin={estimatedMin}
          hasCompleteRoute={hasCompleteRoute}
        />
      </div>
    );
  }

  // TAB 1: INICIO (Exact Shared Layout Shell: 100% Logo Header + Map with Expand + Compact Bottom Card)
  return (
    <BrandMapShell
      isMapExpanded={isMapExpanded}
      onLogoTap={onLogoTap}
      onOpenSafetyShield={onOpenSafetyShield}
      hasActiveSafetyAlert={isSosActive}
      mapSlot={
        <>
          <SdeMap
            pickupCoords={activeTrip?.pickupCoords ?? pickupCoords}
            pickupName={activeTrip?.pickupName ?? (pickupText || '')}
            destinationCoords={activeTrip?.destinationCoords ?? destinationCoords}
            destinationName={activeTrip?.destinationName ?? (destinationText || 'Destino')}
            vehicleType={activeTrip?.vehicleType ?? vehicleType}
            drivers={drivers}
            assignedDriver={activeTrip?.driver}
            tripStatus={tripStatus}
            isExpanded={isMapExpanded}
            onToggleExpand={onToggleMapExpand}
            showDemandZones
            mapPickTarget={mapPickTarget}
            onChangeMapPickTarget={setMapPickTarget}
            onMapPickPoint={handleMapPickPoint}
            onRouteComputed={onRouteComputed}
          />
          {tripStatus === 'in_progress' && (
            <div className="absolute left-3 top-14 z-[500]">
              <SosButton
                variant="floating"
                isSosActive={isSosActive}
                onTrigger={onTriggerSos}
                onOpenOverlay={onOpenSosOverlay}
              />
            </div>
          )}
        </>
      }
      bottomSlot={
        tripStatus !== 'idle' && activeTrip ? (
          <div className="max-h-[34dvh] overflow-y-auto rounded-2xl">
            {renderActiveTripCard()}
          </div>
        ) : (
          <div
            data-tour-target="passenger-request-area"
            className="space-y-2.5 max-w-2xl w-full mx-auto"
          >
            {/* Compact Route & Filter Summary Card (Identical height rhythm to Driver bottom card) */}
            <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-3.5 shadow-sm dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectPassengerTab('opciones')}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {passengerName ? `Hola, ${extractFirstName(passengerName, 'Viajero')}` : 'Explora FOKE RD'} ·{' '}
                    {driverVehicleFilter === 'moto'
                      ? 'Solo Moto'
                      : driverVehicleFilter === 'carro'
                        ? 'Solo Carro'
                        : vehicleType === 'moto'
                          ? 'Moto'
                          : 'Carro'}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-base font-display font-bold text-slate-900 dark:text-white truncate">
                      {hasCompleteRoute
                        ? `${pickupText || 'Recogida'} → ${destinationText || 'Destino'}`
                        : '¿A dónde vamos hoy?'}
                    </p>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num truncate">
                    {hasCompleteRoute
                      ? `RD$${selectedFare.totalRD} · ${estimatedKm} km · ${estimatedMin} min · ${PAYMENT_LABEL[paymentMethod]}`
                      : isRegisteredAccount
                        ? `${drivers.length} conductor${drivers.length === 1 ? '' : 'es'} en línea · Toca el mapa o Opciones`
                        : 'Toca el mapa o Opciones para calcular tu ruta y tarifa'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={onOpenFilters}
                  aria-label="Filtrar Moto o Carro"
                  className="h-10 px-3 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                  <span>{vehicleType === 'moto' ? 'Moto' : 'Carro'}</span>
                </button>
              </div>

              {!isRegisteredAccount && onOpenRegistration && (
                <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    Necesitas cuenta FOKE Drivers para solicitar viajes
                  </span>
                  <button
                    type="button"
                    onClick={onOpenRegistration}
                    className="text-[11px] font-bold text-[#0891B2] dark:text-[#1ECBE1] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Registrarme
                  </button>
                </div>
              )}
            </div>

            {/* Big Rounded Primary CTA Button (matching Driver's Conectarse button size & prominence) */}
            {hasCompleteRoute ? (
              <button
                type="button"
                onClick={onRequestTrip}
                className="w-full min-h-[54px] px-5 py-3.5 rounded-full bg-[#1D63ED] hover:bg-[#1E50C5] active:scale-[0.99] text-white font-display font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                <Navigation className="w-5 h-5" />
                <span>
                  {isRegisteredAccount
                    ? `Pedir viaje · RD$${selectedFare.totalRD}`
                    : `Pedir viaje (Requiere cuenta) · RD$${selectedFare.totalRD}`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectPassengerTab('opciones')}
                className="w-full min-h-[54px] px-5 py-3.5 rounded-full bg-[#1D63ED] hover:bg-[#1E50C5] active:scale-[0.99] text-white font-display font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
              >
                <MapPin className="w-5 h-5" />
                <span>Elegir destino y calcular tarifa</span>
              </button>
            )}
          </div>
        )
      }
    />
  );
};
