import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, MapPin, Maximize2, Minimize2 } from 'lucide-react';
import { DriverGeofence, DriverProfile, LatLng, TripStatus, VehicleType } from '../types';
import { SDE_CENTER } from '../data/sdeData';

interface SdeMapProps {
  pickupCoords: LatLng | null;
  pickupName: string;
  destinationCoords: LatLng | null;
  destinationName: string;
  vehicleType: VehicleType;
  drivers: DriverProfile[];
  assignedDriver?: DriverProfile;
  tripStatus: TripStatus;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  showDemandZones?: boolean;
  mapPickTarget?: 'pickup' | 'destination';
  onChangeMapPickTarget?: (target: 'pickup' | 'destination') => void;
  onMapPickPoint?: (coords: LatLng) => void;
  onRouteComputed?: (distanceKm: number, durationMin: number) => void;
  geofence?: DriverGeofence | null;
  showGeofenceOverlay?: boolean;
  isPickingGeofenceCenter?: boolean;
  onPickGeofenceCenter?: (coords: LatLng) => void;
}

function useDocumentDarkMode(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLeaflet(): typeof L {
  if (typeof window !== 'undefined') {
    const cdnL = (window as unknown as { L?: typeof L }).L;
    if (cdnL) return cdnL;
  }
  return L;
}

function createPickupIcon(): L.DivIcon {
  return getLeaflet().divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;display:flex;align-items:center;justify-content:center;"><div style="width:16px;height:16px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 0 0 4px rgba(30,203,225,0.28),0 2px 6px rgba(0,0,0,0.45);"></div></div>`,
  });
}

function createUserHereIcon(): L.DivIcon {
  return getLeaflet().divIcon({
    className: '',
    iconSize: [120, 44],
    iconAnchor: [60, 34],
    html: `<div style="width:120px;height:44px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none;"><span style="margin-bottom:3px;padding:2px 7px;border-radius:9999px;background:#1D4ED8;color:#FFFFFF;font-size:10px;font-weight:700;white-space:nowrap;border:1.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.45);">Tú estás aquí</span><div style="width:18px;height:18px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 0 0 6px rgba(37,99,235,0.28),0 2px 6px rgba(0,0,0,0.45);"></div></div>`,
  });
}

function createTinyCarIcon(rotateDeg = -32): L.DivIcon {
  return getLeaflet().divIcon({
    className: '',
    iconSize: [24, 16],
    iconAnchor: [12, 8],
    html: `<div style="width:24px;height:16px;display:flex;align-items:center;justify-content:center;transform:rotate(${rotateDeg}deg);filter:drop-shadow(0 1px 2px rgba(0,0,0,0.65));"><svg viewBox="0 0 28 16" width="22" height="13" fill="none"><rect x="2" y="3" width="24" height="10" rx="3.5" fill="#F1F5F9" stroke="#334155" stroke-width="0.9"/><rect x="7" y="4.5" width="12" height="7" rx="2" fill="#0EA5E9" fill-opacity="0.88"/><rect x="10" y="5" width="6" height="6" rx="1.2" fill="#FFFFFF"/></svg></div>`,
  });
}

function createTinyMotoIcon(rotateDeg = -20): L.DivIcon {
  return getLeaflet().divIcon({
    className: '',
    iconSize: [22, 18],
    iconAnchor: [11, 9],
    html: `<div style="width:22px;height:18px;display:flex;align-items:center;justify-content:center;transform:rotate(${rotateDeg}deg);filter:drop-shadow(0 1px 2px rgba(0,0,0,0.65));"><svg viewBox="0 0 24 18" width="20" height="15" fill="none"><circle cx="5.5" cy="12.5" r="3.2" fill="#0F172A" stroke="#1ECBE1" stroke-width="1.4"/><circle cx="18.5" cy="12.5" r="3.2" fill="#0F172A" stroke="#1ECBE1" stroke-width="1.4"/><path d="M6 12L10.5 7.5H14.5L18.2 12" stroke="#F8FAFC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 5.5H16.5" stroke="#1ECBE1" stroke-width="1.8" stroke-linecap="round"/></svg></div>`,
  });
}

function createDestinationPinIcon(label?: string): L.DivIcon {
  const safeLabel = label ? escapeHtml(label) : '';
  const badgeHtml = safeLabel
    ? `<span style="margin-bottom:2px;padding:2px 6px;border-radius:4px;background:rgba(15,23,42,0.92);color:#F8FAFC;font-size:10px;font-weight:600;white-space:nowrap;border:1px solid rgba(30,203,225,0.35);box-shadow:0 2px 4px rgba(0,0,0,0.35);">${safeLabel}</span>`
    : '';
  return getLeaflet().divIcon({
    className: '',
    iconSize: [140, 56],
    iconAnchor: [70, 56],
    html: `<div style="width:140px;height:56px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none;">${badgeHtml}<svg viewBox="0 0 28 36" width="28" height="36" fill="none" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));flex-shrink:0;"><path d="M14 1.5C7.65 1.5 2.5 6.65 2.5 13c0 8.2 11.5 21 11.5 21s11.5-12.8 11.5-21c0-6.35-5.15-11.5-11.5-11.5z" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.2"/><path d="M8.5 14.5l1.1-3.2c.25-.7.9-1.15 1.65-1.15h5.5c.75 0 1.4.45 1.65 1.15l1.1 3.2v2.4c0 .35-.28.6-.62.6h-.65a.6.6 0 01-.6-.6v-.5H10.35v.5a.6.6 0 01-.6.6H9.1a.6.6 0 01-.6-.6v-2.4z" fill="#FFFFFF"/><circle cx="10.4" cy="14.7" r="0.8" fill="#DC2626"/><circle cx="17.6" cy="14.7" r="0.8" fill="#DC2626"/></svg></div>`,
  });
}

export const SdeMap: React.FC<SdeMapProps> = ({
  pickupCoords,
  pickupName,
  destinationCoords,
  destinationName,
  drivers,
  assignedDriver,
  tripStatus,
  isExpanded = false,
  onToggleExpand,
  showDemandZones = true,
  mapPickTarget,
  onChangeMapPickTarget,
  onMapPickPoint,
  onRouteComputed,
  geofence = null,
  showGeofenceOverlay = false,
  isPickingGeofenceCenter = false,
  onPickGeofenceCenter,
}) => {
  const isDark = useDocumentDarkMode();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const zonesLayerRef = useRef<L.LayerGroup | null>(null);
  const geofenceLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const driverRouteLayerRef = useRef<L.LayerGroup | null>(null);
  const lastReportedRouteKeyRef = useRef<string | null>(null);
  const lastCenteredPickupKeyRef = useRef<string | null>(null);
  const hasUserMovedOrPickedRef = useRef(false);
  const [userGpsCoords, setUserGpsCoords] = useState<LatLng | null>(null);

  const tripStatusRef = useRef(tripStatus);
  tripStatusRef.current = tripStatus;
  const onMapPickPointRef = useRef(onMapPickPoint);
  onMapPickPointRef.current = onMapPickPoint;
  const onRouteComputedRef = useRef(onRouteComputed);
  onRouteComputedRef.current = onRouteComputed;
  const isPickingGeofenceRef = useRef(isPickingGeofenceCenter);
  isPickingGeofenceRef.current = isPickingGeofenceCenter;
  const onPickGeofenceCenterRef = useRef(onPickGeofenceCenter);
  onPickGeofenceCenterRef.current = onPickGeofenceCenter;

  // Initialize Leaflet (CDN / bundled) + OpenStreetMap (0 API Key)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const leaflet = getLeaflet();
    const initialCenter = pickupCoords ?? SDE_CENTER;
    const map = leaflet.map(el, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
      fadeAnimation: true,
      zoomAnimation: true,
      markerZoomAnimation: true,
    });

    const zonesGroup = leaflet.layerGroup().addTo(map);
    const geofenceGroup = leaflet.layerGroup().addTo(map);
    const routeGroup = leaflet.layerGroup().addTo(map);
    const driverRouteGroup = leaflet.layerGroup().addTo(map);
    const markersGroup = leaflet.layerGroup().addTo(map);

    const osmLayer = leaflet
      .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        subdomains: ['a', 'b', 'c'],
        maxZoom: 19,
        detectRetina: true,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
      })
      .addTo(map);
    tileLayerRef.current = osmLayer;

    map.on('dragstart', () => {
      hasUserMovedOrPickedRef.current = true;
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      hasUserMovedOrPickedRef.current = true;
      if (isPickingGeofenceRef.current && onPickGeofenceCenterRef.current) {
        onPickGeofenceCenterRef.current({
          lat: ev.latlng.lat,
          lng: ev.latlng.lng,
        });
        return;
      }
      if (tripStatusRef.current === 'idle' && onMapPickPointRef.current) {
        onMapPickPointRef.current({
          lat: ev.latlng.lat,
          lng: ev.latlng.lng,
        });
      }
    });

    mapRef.current = map;
    zonesLayerRef.current = zonesGroup;
    geofenceLayerRef.current = geofenceGroup;
    routeLayerRef.current = routeGroup;
    driverRouteLayerRef.current = driverRouteGroup;
    markersLayerRef.current = markersGroup;

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    const sizeTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);

    // Center automatically on GPS location on startup with zoom 16 and blue "Tú estás aquí" pin
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
          setUserGpsCoords({ lat: latitude, lng: longitude });
          if (!hasUserMovedOrPickedRef.current && !pickupCoords && !destinationCoords && mapRef.current) {
            mapRef.current.setView([latitude, longitude], 16, { animate: true });
          }
        },
        () => {
          // Keep default center in Los Alcarrizos, Santo Domingo
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(sizeTimer);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      zonesLayerRef.current = null;
      geofenceLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      driverRouteLayerRef.current = null;
    };
  }, []);

  // Recompute Leaflet dimensions smoothly when map expands/collapses
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t1 = window.setTimeout(() => map.invalidateSize({ animate: false }), 40);
    const t2 = window.setTimeout(() => map.invalidateSize({ animate: false }), 220);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isExpanded]);

  // Render colored demand zones & floating badges (+DOP 62, 1-6 min, 1 min, 360)
  useEffect(() => {
    const group = zonesLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showDemandZones) return;

    const leaflet = getLeaflet();
    const baseLat = userGpsCoords?.lat ?? pickupCoords?.lat ?? SDE_CENTER.lat;
    const baseLng = userGpsCoords?.lng ?? pickupCoords?.lng ?? SDE_CENTER.lng;

    const coloredZones: Array<{
      lat: number;
      lng: number;
      radius: number;
      color: string;
      badgeHtml: string;
      size: [number, number];
    }> = [
      {
        lat: baseLat + 0.0085,
        lng: baseLng - 0.0115,
        radius: 620,
        color: '#86198F',
        badgeHtml: `<div style="padding:4px 12px;border-radius:9999px;background:#86198F;color:#FFFFFF;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.32);">+DOP 62</div>`,
        size: [92, 28],
      },
      {
        lat: baseLat - 0.0025,
        lng: baseLng + 0.0095,
        radius: 560,
        color: '#F97316',
        badgeHtml: `<div style="padding:3px 10px;border-radius:9999px;background:#F97316;color:#FFFFFF;font-size:11px;font-weight:800;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;box-shadow:0 3px 10px rgba(0,0,0,0.28);"><span>^</span><span>1-6 min</span></div>`,
        size: [84, 26],
      },
      {
        lat: baseLat - 0.0078,
        lng: baseLng - 0.0105,
        radius: 520,
        color: '#E11D48',
        badgeHtml: `<div style="padding:3px 10px;border-radius:9999px;background:#E11D48;color:#FFFFFF;font-size:11px;font-weight:800;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;box-shadow:0 3px 10px rgba(0,0,0,0.28);"><span>&raquo;</span><span>1 min</span></div>`,
        size: [72, 26],
      },
      {
        lat: baseLat - 0.0145,
        lng: baseLng - 0.014,
        radius: 440,
        color: '#7E1075',
        badgeHtml: `<div style="padding:3px 10px;border-radius:9999px;background:#7E1075;color:#FFFFFF;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);">360</div>`,
        size: [52, 26],
      },
    ];

    coloredZones.forEach((zone) => {
      leaflet
        .circle([zone.lat, zone.lng], {
          radius: zone.radius,
          color: zone.color,
          weight: 0,
          fillColor: zone.color,
          fillOpacity: 0.2,
          interactive: false,
        })
        .addTo(group);

      leaflet
        .marker([zone.lat, zone.lng], {
          icon: leaflet.divIcon({
            className: '',
            iconSize: zone.size,
            iconAnchor: [zone.size[0] / 2, zone.size[1] / 2],
            html: `<div style="display:flex;align-items:center;justify-content:center;pointer-events:none;">${zone.badgeHtml}</div>`,
          }),
          interactive: false,
          zIndexOffset: 120,
        })
        .addTo(group);
    });
  }, [showDemandZones, userGpsCoords?.lat, userGpsCoords?.lng, pickupCoords?.lat, pickupCoords?.lng]);

  // Render driver custom Geofencing circle + center marker
  useEffect(() => {
    const map = mapRef.current;
    const group = geofenceLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    if (!geofence) return;
    const shouldRender = geofence.enabled || showGeofenceOverlay || isPickingGeofenceCenter;
    if (!shouldRender) return;

    const leaflet = getLeaflet();
    const accent = geofence.enabled ? '#10B981' : '#1ECBE1';
    const circle = leaflet
      .circle([geofence.center.lat, geofence.center.lng], {
        radius: Math.max(300, geofence.radiusKm * 1000),
        color: accent,
        weight: 2.2,
        dashArray: '8 6',
        fillColor: accent,
        fillOpacity: geofence.enabled ? 0.16 : 0.12,
        interactive: false,
      })
      .addTo(group);

    const labelText = escapeHtml(
      `${geofence.enabled ? 'Zona activa' : 'Vista previa'} · ${geofence.radiusKm} km`
    );
    leaflet
      .marker([geofence.center.lat, geofence.center.lng], {
        icon: leaflet.divIcon({
          className: '',
          iconSize: [144, 42],
          iconAnchor: [72, 34],
          html: `<div style="width:144px;height:42px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none;"><span style="margin-bottom:3px;padding:2px 8px;border-radius:9999px;background:${geofence.enabled ? '#065F46' : '#083344'};color:#FFFFFF;font-size:10px;font-weight:700;white-space:nowrap;border:1.5px solid ${accent};box-shadow:0 2px 6px rgba(0,0,0,0.45);">${labelText}</span><div style="width:14px;height:14px;border-radius:9999px;background:${accent};border:2.5px solid #FFFFFF;box-shadow:0 0 0 5px ${geofence.enabled ? 'rgba(16,185,129,0.28)' : 'rgba(30,203,225,0.28)'};"></div></div>`,
        }),
        interactive: false,
        zIndexOffset: 240,
      })
      .addTo(group);

    if (showGeofenceOverlay || isPickingGeofenceCenter) {
      try {
        map.fitBounds(circle.getBounds(), {
          padding: [34, 34],
          maxZoom: 15,
          animate: true,
        });
      } catch {
        // Ignore bounds error before layout completes
      }
    }
  }, [
    geofence?.enabled,
    geofence?.center.lat,
    geofence?.center.lng,
    geofence?.radiusKm,
    showGeofenceOverlay,
    isPickingGeofenceCenter,
  ]);

  // Pan cleanly when pickupCoords updates (e.g. "Mi GPS" or selecting a zone)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickupCoords) return;
    hasUserMovedOrPickedRef.current = true;
    if (pickupName === 'Mi ubicación GPS') {
      setUserGpsCoords(pickupCoords);
    }

    const key = `${pickupCoords.lat.toFixed(5)},${pickupCoords.lng.toFixed(5)}`;
    if (lastCenteredPickupKeyRef.current === key) return;
    lastCenteredPickupKeyRef.current = key;

    if (!destinationCoords) {
      map.flyTo([pickupCoords.lat, pickupCoords.lng], 16, { duration: 0.55 });
    }
  }, [pickupCoords?.lat, pickupCoords?.lng, pickupName, destinationCoords]);

  // Render markers (drivers, assigned driver, pickup dot, destination pin)
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();
    const leaflet = getLeaflet();

    const carAngles = [-34, 42, -22, 55];

    if (tripStatus === 'idle' || tripStatus === 'searching') {
      drivers.forEach((drv, idx) => {
        const angle = carAngles[idx % carAngles.length];
        leaflet
          .marker([drv.coords.lat, drv.coords.lng], {
            icon:
              drv.vehicleType === 'moto'
                ? createTinyMotoIcon(angle)
                : createTinyCarIcon(angle),
            interactive: false,
            zIndexOffset: 150,
          })
          .addTo(group);
      });
    }

    if (assignedDriver && tripStatus !== 'idle') {
      leaflet
        .marker([assignedDriver.coords.lat, assignedDriver.coords.lng], {
          icon:
            assignedDriver.vehicleType === 'moto'
              ? createTinyMotoIcon(-28)
              : createTinyCarIcon(-28),
          interactive: false,
          zIndexOffset: 260,
        })
        .addTo(group);
    }

    if (userGpsCoords) {
      leaflet
        .marker([userGpsCoords.lat, userGpsCoords.lng], {
          icon: createUserHereIcon(),
          interactive: false,
          zIndexOffset: 290,
        })
        .addTo(group);
    }

    if (pickupCoords) {
      leaflet
        .marker([pickupCoords.lat, pickupCoords.lng], {
          icon: createPickupIcon(),
          interactive: false,
          zIndexOffset: 300,
        })
        .addTo(group);
    }

    if (destinationCoords) {
      leaflet
        .marker([destinationCoords.lat, destinationCoords.lng], {
          icon: createDestinationPinIcon(destinationName),
          interactive: false,
          zIndexOffset: 280,
        })
        .addTo(group);
    }
  }, [
    drivers,
    assignedDriver,
    userGpsCoords?.lat,
    userGpsCoords?.lng,
    pickupCoords?.lat,
    pickupCoords?.lng,
    destinationCoords?.lat,
    destinationCoords?.lng,
    destinationName,
    tripStatus,
  ]);

  // Render route polyline (instant direct line + free OSRM road routing)
  useEffect(() => {
    const map = mapRef.current;
    const routeGroup = routeLayerRef.current;
    if (!map || !routeGroup) return;
    const leaflet = getLeaflet();

    routeGroup.clearLayers();

    if (!pickupCoords || !destinationCoords) {
      lastReportedRouteKeyRef.current = null;
      return;
    }

    const origin = pickupCoords;
    const destination = destinationCoords;
    const routeKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}->${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;

    const drawPolylines = (latLngs: L.LatLngExpression[], fit = true) => {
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

      if (fit) {
        const bounds = leaflet.latLngBounds(latLngs);
        map.fitBounds(bounds, {
          padding: [52, 52],
          maxZoom: 15,
          animate: true,
        });
      }
    };

    // Draw instant fallback line while OSRM road route loads
    drawPolylines(
      [
        [origin.lat, origin.lng],
        [destination.lat, destination.lng],
      ],
      true
    );

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    const fetchOsrmRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as {
          routes?: Array<{
            distance?: number;
            duration?: number;
            geometry?: { coordinates?: [number, number][] };
          }>;
        };
        if (controller.signal.aborted) return;

        const route = data.routes?.[0];
        const coords = route?.geometry?.coordinates;
        if (coords && coords.length > 1) {
          const latLngs: L.LatLngExpression[] = coords.map(([lng, lat]) => [lat, lng]);
          drawPolylines(latLngs, true);
        }

        if (
          onRouteComputedRef.current &&
          typeof route?.distance === 'number' &&
          typeof route?.duration === 'number' &&
          lastReportedRouteKeyRef.current !== routeKey
        ) {
          lastReportedRouteKeyRef.current = routeKey;
          const km = Math.max(0.5, Number((route.distance / 1000).toFixed(1)));
          const mins = Math.max(2, Math.round(route.duration / 60));
          onRouteComputedRef.current(km, mins);
        }
      } catch {
        // Keep instant fallback polyline gracefully if OSRM is unavailable
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    void fetchOsrmRoute();

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    pickupCoords?.lat,
    pickupCoords?.lng,
    destinationCoords?.lat,
    destinationCoords?.lng,
  ]);

  // Subtle line from assigned driver to pickup while en route
  useEffect(() => {
    const group = driverRouteLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!pickupCoords || !assignedDriver?.coords || tripStatus !== 'accepted') return;

    getLeaflet()
      .polyline(
        [
          [assignedDriver.coords.lat, assignedDriver.coords.lng],
          [pickupCoords.lat, pickupCoords.lng],
        ],
        {
          color: '#4FD1C5',
          opacity: 0.78,
          weight: 3,
          dashArray: '6 6',
        }
      )
      .addTo(group);
  }, [assignedDriver?.coords?.lat, assignedDriver?.coords?.lng, pickupCoords?.lat, pickupCoords?.lng, tripStatus]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const gps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserGpsCoords(gps);
          mapRef.current?.flyTo([gps.lat, gps.lng], 16, { duration: 0.55 });
        },
        () => {
          const fallback = userGpsCoords ?? pickupCoords ?? SDE_CENTER;
          mapRef.current?.flyTo([fallback.lat, fallback.lng], 16, { duration: 0.55 });
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 }
      );
      return;
    }

    const target = userGpsCoords ?? pickupCoords ?? SDE_CENTER;
    map.flyTo([target.lat, target.lng], 16, { duration: 0.55 });
  };

  return (
    <div className="relative isolate z-0 w-full h-full overflow-hidden">
      <div
        ref={containerRef}
        className={`w-full h-full foke-leaflet-container ${
          isDark ? 'foke-leaflet-dark' : 'foke-leaflet-light'
        } ${isPickingGeofenceCenter ? '!cursor-crosshair' : ''}`}
      />

      {isPickingGeofenceCenter && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[520] px-3.5 py-1.5 rounded-full bg-[#060709]/92 border border-[#1ECBE1]/70 text-white text-[11px] font-bold shadow-xl backdrop-blur-md whitespace-nowrap pointer-events-none">
          Toca cualquier punto del mapa para fijar tu zona
        </div>
      )}

      {/* Top-Right of Map: Expand / Collapse Diagonal Arrow Button [↗] */}
      <div className="absolute right-3 top-3 z-[500] flex flex-col items-end gap-2">
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Contraer mapa' : 'Ampliar mapa a pantalla completa'}
            aria-pressed={isExpanded}
            className="w-11 h-11 rounded-full bg-white dark:bg-[#151A20]/95 border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white inline-flex items-center justify-center hover:border-[#0891B2] dark:hover:border-[#1ECBE1] transition-colors cursor-pointer shadow-lg"
          >
            {isExpanded ? (
              <Minimize2 className="w-5 h-5" />
            ) : (
              <Maximize2 className="w-5 h-5" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Mi GPS — centrar en mi ubicación"
          className="h-9 px-3 rounded-full bg-[#151A20]/90 border border-white/15 text-[#4FD1C5] inline-flex items-center gap-1.5 hover:border-[#4FD1C5]/50 transition-colors cursor-pointer shadow-lg text-[11px] font-bold"
        >
          <LocateFixed className="w-3.5 h-3.5 shrink-0" />
          <span>Mi GPS</span>
        </button>
      </div>

      {/* Bottom-left Pickup / Map-Pick Mode Control */}
      <div className="absolute left-3 bottom-3 z-[500] flex flex-wrap items-center gap-1.5">
        {tripStatus === 'idle' && onChangeMapPickTarget ? (
          <div
            role="group"
            aria-label="Modo de marcado en el mapa"
            className="inline-flex items-center p-0.5 rounded-full bg-[#0D2426]/90 border border-[#2DD4BF]/30 text-[11px] shadow-lg"
          >
            <button
              type="button"
              onClick={() => onChangeMapPickTarget('pickup')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                mapPickTarget === 'pickup'
                  ? 'bg-[#2893A8] text-white'
                  : 'text-[#67E8F9] hover:text-white'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span>
                {pickupCoords && pickupName ? `Recogida: ${pickupName}` : 'Marcar recogida'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangeMapPickTarget('destination')}
              className={`px-2.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                mapPickTarget === 'destination'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {destinationCoords ? `Destino: ${destinationName}` : 'Marcar destino'}
            </button>
          </div>
        ) : (
          pickupName && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D2426]/85 border border-[#2DD4BF]/30 text-[#67E8F9] text-[11px] font-medium pointer-events-none">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>Recogida: {pickupName}</span>
            </div>
          )
        )}
      </div>
    </div>
  );
};
