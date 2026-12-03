import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Car,
  CheckCircle2,
  MapPin,
  Navigation,
  PhoneCall,
  Radio,
  ShieldAlert,
  User,
} from 'lucide-react';
import { DriverProfile, TripShareRecord, TripStatus } from '../types';
import { formatFirestoreDate, subscribeToPublicTripShare } from '../firebase';
import { SdeMap } from './SdeMap';
import { FokeBrandMark } from './VehicleIcons';

interface PublicTrackingScreenProps {
  shareToken: string;
  initialSosParam?: boolean;
  onExitTracking: () => void;
}

const STATUS_LABELS: Record<TripShareRecord['status'], string> = {
  idle: 'Preparando viaje...',
  searching: 'Buscando conductor disponible...',
  accepted: 'Conductor en camino al punto de recogida',
  arrived: 'El conductor llegó al punto de recogida',
  in_progress: 'Viaje en curso hacia el destino',
  completed: 'Viaje completado',
  cancelled: 'Viaje cancelado o finalizado',
};

export const PublicTrackingScreen: React.FC<PublicTrackingScreenProps> = ({
  shareToken,
  initialSosParam = false,
  onExitTracking,
}) => {
  const [share, setShare] = useState<TripShareRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    const unsub = subscribeToPublicTripShare(
      shareToken,
      (record) => {
        setShare(record);
        setLoading(false);
        setLoadError(null);
      },
      () => {
        setLoading(false);
        setLoadError('Este enlace de seguimiento ya expiró o no está disponible.');
      }
    );
    return () => unsub();
  }, [shareToken]);

  const mapDriver = useMemo<DriverProfile | undefined>(() => {
    if (!share || !share.driverUid) return undefined;
    return {
      id: share.driverUid,
      name: share.driverFirstName || 'Conductor',
      photoUrl: share.driverPhotoUrl || undefined,
      rating: 0,
      tripsCount: 0,
      vehicleType: share.vehicleType,
      plate: share.driverPlate || 'VERIFICADA',
      coords: {
        lat: share.driverLat,
        lng: share.driverLng,
      },
    };
  }, [share]);

  const mapStatus: TripStatus =
    share?.status === 'cancelled' || !share ? 'idle' : share.status;
  const isSos = Boolean(share?.isSos || initialSosParam);

  return (
    <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#060709] text-slate-900 dark:text-slate-50 flex flex-col">
      {/* Large centered brand header matching app rules */}
      <header className="mx-3 mt-2.5 h-[148px] sm:h-[172px] rounded-2xl bg-white border border-slate-200 dark:border-white/15 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
        <FokeBrandMark className="w-full h-full" />
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-4 space-y-4">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 text-xs font-bold text-[#0891B2] dark:text-[#1ECBE1]">
            <Radio className="w-4 h-4 animate-pulse" />
            Seguimiento en vivo · FOKE DRIVERS
          </div>

          <button
            type="button"
            onClick={onExitTracking}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Ir a FOKE DRIVERS
          </button>
        </div>

        {/* High-visibility SOS Alert Banner if emergency triggered */}
        {isSos && share && (
          <div
            role="alert"
            className="rounded-2xl bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#9F1239] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-[#E11D48]/30"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-display font-extrabold uppercase tracking-wide">
                  Alerta SOS de Emergencia Activa
                </p>
                <p className="text-xs text-rose-100 mt-0.5">
                  Ubicación GPS en vivo: {share.driverLat.toFixed(5)}, {share.driverLng.toFixed(5)}
                </p>
              </div>
            </div>
            <a
              href="tel:911"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-[#9F1239] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <PhoneCall className="w-4 h-4" />
              Llamar 9-1-1
            </a>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-600 dark:text-slate-300">
            Conectando con la ubicación en vivo del viaje...
          </div>
        ) : loadError || !share ? (
          <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-8 text-center space-y-3">
            <p className="text-base font-bold text-slate-900 dark:text-white">
              Seguimiento no disponible
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {loadError || 'Este viaje ya terminó o el enlace de seguimiento no existe.'}
            </p>
            <button
              type="button"
              onClick={onExitTracking}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold cursor-pointer"
            >
              Abrir FOKE DRIVERS
            </button>
          </div>
        ) : (
          <>
            {/* Live Route Map */}
            <section className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm h-[360px] sm:h-[420px]">
              <SdeMap
                pickupCoords={{ lat: share.pickupLat, lng: share.pickupLng }}
                pickupName={share.pickupName}
                destinationCoords={{ lat: share.destinationLat, lng: share.destinationLng }}
                destinationName={share.destinationName}
                vehicleType={share.vehicleType}
                drivers={mapDriver ? [mapDriver] : []}
                assignedDriver={mapDriver}
                tripStatus={mapStatus}
                showDemandZones={false}
              />
            </section>

            {/* Live Status & Route Details */}
            <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold ${
                    share.status === 'completed'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : share.status === 'cancelled'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-[#0891B2]/15 text-[#0891B2] dark:text-[#1ECBE1]'
                  }`}
                >
                  {share.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Navigation className="w-4 h-4" />
                  )}
                  {STATUS_LABELS[share.status]}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Actualizado: {formatFirestoreDate(share.updatedAt)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                    Origen
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white">{share.pickupName}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5 text-emerald-500" />
                    Destino
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white">{share.destinationName}</p>
                </div>
              </div>

              {/* Driver non-PII verification summary */}
              {share.driverUid ? (
                <div className="rounded-xl bg-cyan-50/60 dark:bg-[#0D161B] border border-[#0891B2]/30 dark:border-[#1ECBE1]/35 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-[#0891B2]/15 flex items-center justify-center shrink-0 border border-[#0891B2]/40">
                      {share.driverPhotoUrl ? (
                        <img
                          src={share.driverPhotoUrl}
                          alt={`Conductor ${share.driverFirstName}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {share.driverFirstName || 'Conductor asignado'}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                        {share.vehicleType === 'moto' ? 'Motoconcho' : 'Carro'}
                        {share.driverPlate ? ` · Placa ${share.driverPlate}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">GPS actual</p>
                    <p className="text-[11px] font-mono-num font-bold text-[#0891B2] dark:text-[#1ECBE1]">
                      {share.driverLat.toFixed(4)}, {share.driverLng.toFixed(4)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 text-xs text-slate-500 dark:text-slate-400">
                  Esperando asignación de conductor...
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
