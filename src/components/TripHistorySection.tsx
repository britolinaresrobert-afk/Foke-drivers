import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Calendar,
  Car,
  CreditCard,
  History,
  Map as MapIcon,
  MapPin,
  Navigation,
  Route,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { CompletedTripRecord } from '../types';
import { CarroIcon, MotoIcon } from './VehicleIcons';

interface TripHistorySectionProps {
  trips: CompletedTripRecord[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TripRoutePreviewModal: React.FC<{
  trip: CompletedTripRecord;
  onClose: () => void;
}> = ({ trip, onClose }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;

    const leaflet =
      (typeof window !== 'undefined' && (window as unknown as { L?: typeof L }).L) || L;

    const origin: [number, number] = [trip.pickupLat, trip.pickupLng];
    const dest: [number, number] = [trip.destinationLat, trip.destinationLng];

    const map = leaflet.map(el, {
      center: origin,
      zoom: 14,
      zoomControl: false,
      attributionControl: true,
      fadeAnimation: true,
      zoomAnimation: true,
      markerZoomAnimation: true,
    });

    leaflet
      .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        subdomains: ['a', 'b', 'c'],
        maxZoom: 19,
        detectRetina: true,
        attribution: '&copy; OpenStreetMap',
      })
      .addTo(map);

    const routeGroup = leaflet.layerGroup().addTo(map);

    const drawRoute = (latLngs: L.LatLngExpression[]) => {
      routeGroup.clearLayers();
      leaflet
        .polyline(latLngs, {
          color: '#083344',
          opacity: 0.72,
          weight: 8,
          lineCap: 'round',
          lineJoin: 'round',
        })
        .addTo(routeGroup);
      leaflet
        .polyline(latLngs, {
          color: '#1ECBE1',
          opacity: 0.98,
          weight: 4.5,
          lineCap: 'round',
          lineJoin: 'round',
        })
        .addTo(routeGroup);
      map.fitBounds(leaflet.latLngBounds(latLngs), {
        padding: [44, 44],
        maxZoom: 15,
        animate: false,
      });
    };

    drawRoute([origin, dest]);

    const pickupIcon = leaflet.divIcon({
      className: '',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:16px;height:16px;margin:2px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 0 0 4px rgba(30,203,225,0.28),0 2px 6px rgba(0,0,0,0.45);"></div>`,
    });

    const destBadge = escapeHtml(trip.destinationName);
    const destIcon = leaflet.divIcon({
      className: '',
      iconSize: [140, 54],
      iconAnchor: [70, 54],
      html: `<div style="width:140px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;"><span style="margin-bottom:2px;padding:2px 6px;border-radius:4px;background:rgba(15,23,42,0.92);color:#F8FAFC;font-size:10px;font-weight:600;white-space:nowrap;border:1px solid rgba(30,203,225,0.35);">${destBadge}</span><svg viewBox="0 0 28 36" width="26" height="34" fill="none"><path d="M14 1.5C7.65 1.5 2.5 6.65 2.5 13c0 8.2 11.5 21 11.5 21s11.5-12.8 11.5-21c0-6.35-5.15-11.5-11.5-11.5z" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.2"/><circle cx="14" cy="13" r="4" fill="#FFFFFF"/></svg></div>`,
    });

    leaflet.marker(origin, { icon: pickupIcon, interactive: false, zIndexOffset: 200 }).addTo(map);
    leaflet.marker(dest, { icon: destIcon, interactive: false, zIndexOffset: 220 }).addTo(map);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    const loadOsrmRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${trip.pickupLng},${trip.pickupLat};${trip.destinationLng},${trip.destinationLat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as {
          routes?: Array<{ geometry?: { coordinates?: [number, number][] } }>;
        };
        const coords = data.routes?.[0]?.geometry?.coordinates;
        if (!controller.signal.aborted && coords && coords.length > 1) {
          drawRoute(coords.map(([lng, lat]) => [lat, lng]));
        }
      } catch {
        // Keep straight-line fallback
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    void loadOsrmRoute();

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(resizeTimer);
      controller.abort();
      map.remove();
    };
  }, [trip]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mapa de ruta del viaje completado"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0891B2]/15 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
              <Route className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Ruta realizada
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {trip.completedAtLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar mapa de ruta"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#161A23] text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Leaflet Route Map */}
        <div className="relative isolate z-0 h-64 sm:h-72 w-full shrink-0">
          <div
            ref={mapContainerRef}
            className={`w-full h-full foke-leaflet-container ${
              isDark ? 'foke-leaflet-dark' : 'foke-leaflet-light'
            }`}
          />
          <div className="absolute right-3 bottom-3 z-[500] px-3 py-1.5 rounded-xl bg-[#060709]/90 border border-[#1ECBE1]/40 text-right shadow-lg pointer-events-none">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Pagado</p>
            <p className="text-base font-bold font-mono-num text-[#1ECBE1]">
              RD${trip.priceRD.toLocaleString('es-DO')}
            </p>
          </div>
        </div>

        {/* Detailed Trip Breakdown */}
        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] mt-1 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Recogida</p>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {trip.pickupName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {trip.pickupAddress}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
              <MapPin className="w-3.5 h-3.5 text-[#E11D48] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Destino</p>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {trip.destinationName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {trip.destinationAddress}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-2.5">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Distancia</p>
              <p className="text-xs font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                {trip.distanceKm} km
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-2.5">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Duración</p>
              <p className="text-xs font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                {trip.etaMinutes} min
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-2.5">
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Precio final</p>
              <p className="text-xs font-bold font-mono-num text-[#0891B2] dark:text-[#1ECBE1] mt-0.5">
                RD${trip.priceRD.toLocaleString('es-DO')}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              {trip.vehicleType === 'moto' ? (
                <MotoIcon className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1]" />
              ) : (
                <CarroIcon className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1]" />
              )}
              <span className="font-semibold">
                {trip.vehicleType === 'moto' ? 'Moto' : 'Carro'}
                {trip.driverName ? ` · ${trip.driverName}` : ''}
                {trip.driverPlate ? ` (${trip.driverPlate})` : ''}
              </span>
            </div>

            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
              {trip.paymentMethod === 'efectivo' ? (
                <Wallet className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
              ) : (
                <CreditCard className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
              )}
              {trip.paymentMethod === 'efectivo' ? 'Efectivo' : 'Tarjeta'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TripHistorySection: React.FC<TripHistorySectionProps> = ({ trips }) => {
  const [selectedTrip, setSelectedTrip] = useState<CompletedTripRecord | null>(null);

  const totalPaidRD = trips.reduce((acc, item) => acc + item.priceRD, 0);

  return (
    <>
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3.5 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Historial detallado de viajes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Consulta tus rutas realizadas y el precio final pagado
              </p>
            </div>
          </div>

          {trips.length > 0 && (
            <div className="text-right shrink-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Total pagado</p>
              <p className="text-sm font-bold font-mono-num text-[#0891B2] dark:text-[#1ECBE1]">
                RD${totalPaidRD.toLocaleString('es-DO')}
              </p>
            </div>
          )}
        </div>

        {trips.length === 0 ? (
          <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-5 text-center space-y-1.5">
            <Navigation className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Sin viajes pasados todavía
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              Cuando completes tu primer viaje en Moto o Carro, aparecerá aquí con el mapa de tu
              ruta y el monto final pagado.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {trips.map((trip) => (
              <article
                key={trip.id}
                className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 space-y-2.5 transition-colors hover:border-[#0891B2]/45 dark:hover:border-[#1ECBE1]/45"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                      {trip.vehicleType === 'moto' ? (
                        <MotoIcon className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1]" />
                      ) : (
                        <CarroIcon className="w-5 h-5 text-[#0891B2] dark:text-[#1ECBE1]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span className="truncate">{trip.completedAtLabel}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                        {trip.pickupName} → {trip.destinationName}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold font-mono-num text-[#0891B2] dark:text-[#1ECBE1]">
                      RD${trip.priceRD.toLocaleString('es-DO')}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                      {trip.paymentMethod === 'efectivo' ? 'Efectivo' : 'Tarjeta'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono-num">
                    <span>{trip.distanceKm} km</span>
                    <span>·</span>
                    <span>{trip.etaMinutes} min</span>
                    {trip.driverName && (
                      <>
                        <span>·</span>
                        <span className="font-sans inline-flex items-center gap-1">
                          <Car className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1]" />
                          {trip.driverName}
                        </span>
                      </>
                    )}
                    {typeof trip.rating === 'number' && trip.rating >= 1 && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                          <Star className="w-3 h-3 fill-amber-500" />
                          {trip.rating}.0
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTrip(trip)}
                    className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    Ver mapa de la ruta
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedTrip && (
        <TripRoutePreviewModal
          trip={selectedTrip}
          onClose={() => setSelectedTrip(null)}
        />
      )}
    </>
  );
};
