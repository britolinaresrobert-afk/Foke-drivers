import React, { useEffect, useState } from 'react';
import { Check, Copy, Link2, MessageCircle, Share2 } from 'lucide-react';
import { TripRequest } from '../types';
import {
  createOrSyncTripShare,
  extractFirstName,
  generateSecureShareToken,
} from '../firebase';

interface ShareTripTrackingProps {
  trip: TripRequest;
  onCreateShareUrl?: (trip: TripRequest) => Promise<string>;
}

export const ShareTripTracking: React.FC<ShareTripTrackingProps> = ({
  trip,
  onCreateShareUrl,
}) => {
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedType, setCopiedType] = useState<'link' | 'text' | null>(null);

  useEffect(() => {
    setTrackingUrl(null);
    setCopiedType(null);
    setIsGenerating(false);
  }, [trip.id]);

  const buildShareText = (url: string) => {
    const vehicleLabel = trip.vehicleType === 'moto' ? 'Moto' : 'Carro';
    const driverInfo = trip.driver
      ? ` con ${extractFirstName(trip.driver.name, 'Conductor')} (Placa ${trip.driver.plate})`
      : '';
    return `Sigue mi viaje en vivo en FOKE DRIVERS (${vehicleLabel})${driverInfo}: ${trip.pickupName} → ${trip.destinationName}. Ubicación en tiempo real: ${url}`;
  };

  const copyToClipboard = async (content: string, type: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      // Clipboard may fail in restricted iframes
    }
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 2400);
  };

  const handleGenerateTracking = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      let url = '';
      if (onCreateShareUrl) {
        url = await onCreateShareUrl(trip);
      } else {
        const token = generateSecureShareToken();
        const ownerUid = trip.passengerUid || trip.driverUid || '';
        if (ownerUid) {
          await createOrSyncTripShare(token, trip, ownerUid, { isSos: false, active: true });
        }
        url = `${window.location.origin}/?seguir=${encodeURIComponent(token)}`;
      }
      setTrackingUrl(url);
      await copyToClipboard(url, 'link');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNativeOrCopyText = async () => {
    if (!trackingUrl) return;
    const text = buildShareText(trackingUrl);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Seguimiento de viaje · FOKE DRIVERS',
          text,
          url: trackingUrl,
        });
        return;
      } catch {
        // Fallback to copying share text if native share was cancelled or blocked in iframe
      }
    }
    await copyToClipboard(text, 'text');
  };

  const whatsappHref = trackingUrl
    ? `https://wa.me/?text=${encodeURIComponent(buildShareText(trackingUrl))}`
    : '#';

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={isGenerating}
        onClick={handleGenerateTracking}
        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] disabled:opacity-60 text-slate-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <Share2 className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
        {isGenerating ? 'Creando enlace en vivo...' : 'Compartir seguimiento de viaje'}
      </button>

      {trackingUrl && (
        <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D161B] border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#0891B2] dark:text-[#1ECBE1] inline-flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Enlace en tiempo real listo
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Contacto de confianza
            </span>
          </div>

          <div className="rounded-lg bg-white dark:bg-[#090B10] border border-slate-200 dark:border-white/10 px-2.5 py-2 text-xs font-mono-num text-slate-800 dark:text-slate-100 break-all select-all">
            {trackingUrl}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => copyToClipboard(trackingUrl, 'link')}
              className="min-h-[38px] px-2 py-1.5 rounded-lg bg-white dark:bg-[#161A23] border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-800 dark:text-white inline-flex items-center justify-center gap-1 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] transition-colors cursor-pointer"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                  Copiar
                </>
              )}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>

            <button
              type="button"
              onClick={handleNativeOrCopyText}
              className="min-h-[38px] px-2 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-[11px] font-bold inline-flex items-center justify-center gap-1 hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors cursor-pointer"
            >
              {copiedType === 'text' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Listo
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  Enviar
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
