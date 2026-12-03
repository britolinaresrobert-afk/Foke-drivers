import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  MapPin,
  MessageCircle,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import { EmergencyContact, LatLng, SosAlertState, TripRequest } from '../types';
import { extractFirstName } from '../firebase';

interface SosButtonProps {
  isSosActive: boolean;
  onTrigger: () => void;
  onOpenOverlay?: () => void;
  variant?: 'inline' | 'floating';
}

export const SosButton: React.FC<SosButtonProps> = ({
  isSosActive,
  onTrigger,
  onOpenOverlay,
  variant = 'inline',
}) => {
  const handleClick = () => {
    if (isSosActive && onOpenOverlay) {
      onOpenOverlay();
      return;
    }
    onTrigger();
  };

  if (variant === 'floating') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={isSosActive ? 'Ver alerta SOS activa' : 'Botón de pánico SOS'}
        className={`min-h-[44px] px-3.5 py-2 rounded-full font-display font-extrabold text-xs tracking-wider inline-flex items-center gap-1.5 shadow-xl transition-all cursor-pointer border ${
          isSosActive
            ? 'bg-[#E11D48] text-white border-rose-200 animate-pulse shadow-[#E11D48]/50'
            : 'bg-[#E11D48] hover:bg-[#BE123C] text-white border-rose-300/60 shadow-[#E11D48]/40 active:scale-95'
        }`}
      >
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>{isSosActive ? 'SOS ACTIVO' : 'SOS'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isSosActive ? 'Ver alerta SOS activa' : 'Activar botón de pánico SOS'}
      className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl font-display font-extrabold text-sm tracking-wide inline-flex items-center justify-center gap-2 transition-all cursor-pointer border ${
        isSosActive
          ? 'bg-[#E11D48] text-white border-rose-300 shadow-lg shadow-[#E11D48]/40 animate-pulse'
          : 'bg-rose-50 dark:bg-[#1E0A10] hover:bg-[#E11D48] text-[#E11D48] dark:text-[#FB7185] hover:text-white border-[#E11D48]/60 shadow-sm active:scale-[0.99]'
      }`}
    >
      <ShieldAlert className="w-4 h-4 shrink-0" />
      <span>{isSosActive ? 'ALERTA SOS ACTIVA · VER PANEL' : 'BOTÓN DE PÁNICO SOS'}</span>
    </button>
  );
};

interface SosActiveBannerProps {
  sosAlert: SosAlertState;
  onOpenModal: () => void;
  onDeactivate: () => void;
}

export const SosActiveBanner: React.FC<SosActiveBannerProps> = ({
  sosAlert,
  onOpenModal,
  onDeactivate,
}) => {
  if (sosAlert.isModalOpen) return null;

  return (
    <div
      role="alert"
      className="sticky top-12 lg:top-14 z-30 bg-[#B91C1C] text-white px-4 py-2.5 border-b border-rose-300/40 shadow-lg flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wide truncate">
            ALERTA SOS ACTIVA · Ubicación en vivo compartida
          </p>
          <p className="text-[11px] text-rose-100 font-mono-num truncate">
            GPS {sosAlert.liveCoords.lat.toFixed(5)}, {sosAlert.liveCoords.lng.toFixed(5)} · Enviada{' '}
            {sosAlert.triggeredAt}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenModal}
          className="px-3 py-1.5 rounded-lg bg-white text-[#991B1B] text-xs font-extrabold hover:bg-rose-50 transition-colors cursor-pointer"
        >
          Ver alerta
        </button>
        <button
          type="button"
          onClick={onDeactivate}
          aria-label="Desactivar alerta SOS"
          className="px-2.5 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Desactivar
        </button>
      </div>
    </div>
  );
};

interface SosEmergencyOverlayProps {
  sosAlert: SosAlertState;
  trip: TripRequest;
  contacts: EmergencyContact[];
  onMinimize: () => void;
  onDeactivate: () => void;
}

export const SosEmergencyOverlay: React.FC<SosEmergencyOverlayProps> = ({
  sosAlert,
  trip,
  contacts,
  onMinimize,
  onDeactivate,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedReport, setCopiedReport] = useState(false);

  // Track elapsed time while SOS is active
  useEffect(() => {
    const updateTick = () => {
      const diff = Math.max(0, Math.floor((Date.now() - sosAlert.triggeredTimestampMs) / 1000));
      setElapsedSec(diff);
    };
    updateTick();
    const timer = window.setInterval(updateTick, 500);
    return () => window.clearInterval(timer);
  }, [sosAlert.triggeredTimestampMs]);

  if (!sosAlert.isModalOpen) return null;

  const liveCoords = sosAlert.liveCoords;
  const isPassenger = sosAlert.role === 'passenger';
  const senderLabel = isPassenger
    ? extractFirstName(trip.passengerName, 'Pasajero')
    : extractFirstName(trip.driver?.name, 'Conductor');
  const vehicleLabel = (trip.driver?.vehicleType ?? trip.vehicleType) === 'moto' ? 'Moto' : 'Carro';
  const vehicleSummary = trip.driver
    ? `${vehicleLabel} · Placa ${trip.driver.plate}`
    : vehicleLabel;

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  const smsPreview = `ALERTA SOS FOKE DRIVERS: ${senderLabel} (${
    isPassenger ? 'Pasajero' : 'Conductor'
  }) activó emergencia en viaje ${trip.pickupName} → ${trip.destinationName} (${vehicleSummary}). GPS en vivo: ${liveCoords.lat.toFixed(
    5
  )}, ${liveCoords.lng.toFixed(5)} · Seguimiento: ${sosAlert.trackingUrl}`;

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(smsPreview);
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedReport(true);
    window.setTimeout(() => setCopiedReport(false), 2400);
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sos-alert-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#0D0A0C] border-2 border-[#E11D48] shadow-[0_0_50px_rgba(225,29,72,0.45)] text-white">
        {/* Immediate Pulsing Emergency Header */}
        <div className="bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#9F1239] px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0 animate-pulse">
              <Siren className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id="sos-alert-title"
                  className="text-sm sm:text-base font-display font-extrabold tracking-wide uppercase"
                >
                  Alerta SOS Activada
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-black/30 text-[11px] font-mono-num font-bold">
                  {mins}:{secs}
                </span>
              </div>
              <p className="text-xs text-rose-100 truncate">
                {isPassenger ? 'Modo Pasajero' : 'Modo Conductor'} · Emergencia en curso
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onMinimize}
            aria-label="Minimizar ventana SOS"
            className="w-8 h-8 rounded-lg bg-black/25 hover:bg-black/40 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Live Real-Time GPS Broadcast Card */}
          <div className="rounded-xl bg-[#160D11] border border-[#E11D48]/50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FB7185]">
                <Radio className="w-4 h-4 animate-pulse" />
                Ubicación en tiempo real transmitiéndose
              </span>
              <span className="text-[11px] font-mono-num text-rose-200/80">
                {sosAlert.triggeredAt}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-black/40 border border-white/10 px-3 py-2">
                <p className="text-[10px] text-slate-400">Coordenadas GPS en vivo</p>
                <p className="font-mono-num font-bold text-[#4FD1C5] mt-0.5">
                  {liveCoords.lat.toFixed(5)}, {liveCoords.lng.toFixed(5)}
                </p>
              </div>
              <div className="rounded-lg bg-black/40 border border-white/10 px-3 py-2">
                <p className="text-[10px] text-slate-400">Trayecto del viaje</p>
                <p className="font-semibold text-white truncate mt-0.5">
                  {trip.pickupName} → {trip.destinationName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
              <span className="truncate">
                {vehicleSummary} ·{' '}
                {isPassenger
                  ? `Conductor: ${extractFirstName(trip.driver?.name, 'Asignado')}`
                  : `Pasajero: ${extractFirstName(trip.passengerName, 'Pasajero')}`}
              </span>
            </div>
          </div>

          {/* Predefined Emergency Contacts Dispatch Simulation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Envío a contactos de emergencia
              </h3>
              <span className="text-[11px] text-[#4FD1C5] font-semibold">
                {contacts.length} destinatarios
              </span>
            </div>

            <div className="space-y-2">
              {contacts.map((contact, idx) => {
                const sentThreshold = idx * 1;
                const isSent = elapsedSec >= sentThreshold;
                return (
                  <div
                    key={contact.id}
                    className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      isSent
                        ? 'bg-[#0F1B1D] border-[#2893A8]/55'
                        : 'bg-[#171215] border-[#E11D48]/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{contact.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {contact.relation} · <span className="font-mono-num">{contact.phone}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {isSent ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2893A8]/20 border border-[#2893A8]/50 text-[#4FD1C5] text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Enviado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E11D48]/20 border border-[#E11D48]/50 text-[#FB7185] text-[11px] font-bold animate-pulse">
                          Enviando GPS…
                        </span>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">{contact.channel}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Simulated Payload Preview & Copy */}
          <div className="rounded-xl bg-[#14171E] border border-white/10 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">
                Mensaje de alerta transmitido
              </span>
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4FD1C5] hover:text-white transition-colors cursor-pointer"
              >
                {copiedReport ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar reporte
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed break-words select-all">
              {smsPreview}
            </p>
          </div>

          {/* Action Footer */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="tel:911"
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#E11D48]/30"
              >
                <PhoneCall className="w-4 h-4" />
                Llamar 9-1-1
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(smsPreview)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar WhatsApp
              </a>
            </div>
            <button
              type="button"
              onClick={onDeactivate}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Estoy a salvo · Desactivar alerta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
