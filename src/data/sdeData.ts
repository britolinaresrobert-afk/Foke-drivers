import {
  DailyTripUsage,
  DriverProfile,
  EmergencyContact,
  FareBreakdown,
  FrequentDestination,
  LatLng,
  Neighborhood,
  PaymentCard,
  PaymentTransaction,
  SavedPlace,
  TripRequest,
  VehicleOption,
  VehicleType,
} from '../types';

export const SDE_CENTER: LatLng = {
  lat: 18.5142,
  lng: -70.0085,
};

export const SDE_NEIGHBORHOODS: Neighborhood[] = [
  {
    id: 'los-alcarrizos',
    name: 'Los Alcarrizos',
    reference: 'Calle Duarte · Teleférico · Santo Domingo',
    coords: { lat: 18.5142, lng: -70.0085 },
  },
  {
    id: 'santo-domingo-este',
    name: 'Santo Domingo Este',
    reference: 'Av. Sabana Larga · Alma Rosa · San Vicente',
    coords: { lat: 18.4892, lng: -69.8568 },
  },
  {
    id: 'distrito-nacional',
    name: 'Santo Domingo (DN)',
    reference: 'Av. 27 de Febrero · Zona Colonial · Piantini',
    coords: { lat: 18.4719, lng: -69.9296 },
  },
  {
    id: 'santiago',
    name: 'Santiago',
    reference: 'Monumento · Av. Juan Pablo Duarte',
    coords: { lat: 19.4517, lng: -70.6970 },
  },
  {
    id: 'punta-cana',
    name: 'Punta Cana / Bávaro',
    reference: 'Boulevard Turístico del Este · Friusa',
    coords: { lat: 18.5820, lng: -68.4055 },
  },
  {
    id: 'la-romana',
    name: 'La Romana',
    reference: 'Centro Urbano · Av. Santa Rosa',
    coords: { lat: 18.4273, lng: -68.9728 },
  },
  {
    id: 'puerto-plata',
    name: 'Puerto Plata',
    reference: 'Malecón · Centro Histórico',
    coords: { lat: 19.7934, lng: -70.6884 },
  },
  {
    id: 'san-cristobal',
    name: 'San Cristóbal',
    reference: 'Av. Constitución · Parque Central',
    coords: { lat: 18.4167, lng: -70.1000 },
  },
  {
    id: 'san-pedro',
    name: 'San Pedro de Macorís',
    reference: 'Malecón · Av. Independencia',
    coords: { lat: 18.4539, lng: -69.3086 },
  },
];

export const VEHICLE_OPTIONS: VehicleOption[] = [
  {
    id: 'moto',
    label: 'MOTO',
    subtitle: 'Motor CG de 2 ruedas · 1 pasajero',
    baseFareRD: 30,
    perKmRD: 12,
    perMinRD: 1,
    minFareRD: 70,
    etaMinutes: 3,
    capacity: '1 pasajero',
  },
  {
    id: 'carro',
    label: 'CARRO',
    subtitle: 'Carro sedán con A/C · 4 pasajeros',
    baseFareRD: 50,
    perKmRD: 20,
    perMinRD: 2,
    minFareRD: 150,
    etaMinutes: 6,
    capacity: '4 pasajeros',
  },
];

export function calculateTripFare(
  vehicleType: VehicleType,
  distanceKm: number,
  durationMin: number
): FareBreakdown {
  const option = VEHICLE_OPTIONS.find((v) => v.id === vehicleType) ?? VEHICLE_OPTIONS[0];
  const safeKm = Math.max(0, Number(distanceKm) || 0);
  const safeMin = Math.max(0, Math.round(Number(durationMin) || 0));

  const distanceCostExact = safeKm * option.perKmRD;
  const distanceCostRD = Number.isInteger(distanceCostExact)
    ? distanceCostExact
    : Math.round(distanceCostExact);
  const timeCostRD = safeMin * option.perMinRD;

  const rawTotalRD = option.baseFareRD + distanceCostExact + timeCostRD;
  const roundedTotalRD = Math.round(rawTotalRD / 5) * 5;
  const totalRD = Math.max(option.minFareRD, roundedTotalRD);
  const minimumApplied = roundedTotalRD < option.minFareRD || rawTotalRD < option.minFareRD;

  return {
    vehicleType,
    baseFareRD: option.baseFareRD,
    perKmRD: option.perKmRD,
    perMinRD: option.perMinRD,
    minFareRD: option.minFareRD,
    distanceKm: safeKm,
    durationMin: safeMin,
    distanceCostRD,
    timeCostRD,
    rawTotalRD: Math.round(rawTotalRD),
    roundedTotalRD,
    totalRD,
    minimumApplied,
  };
}

export const INITIAL_DRIVERS: DriverProfile[] = [];

export const INITIAL_DRIVER_QUEUE: TripRequest[] = [];

export const INITIAL_CARDS: PaymentCard[] = [];

export const INITIAL_TRANSACTIONS: PaymentTransaction[] = [];

export const INITIAL_SAVED_PLACES: SavedPlace[] = [];

export const INITIAL_FREQUENT_DESTINATIONS: FrequentDestination[] = [];

export const INITIAL_MONTHLY_USAGE: DailyTripUsage[] = [
  { day: 'Lun', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Mar', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Mié', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Jue', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Vie', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Sáb', trips: 0, km: 0, earningsRD: 0 },
  { day: 'Dom', trips: 0, km: 0, earningsRD: 0 },
];

export const INITIAL_MONTHLY_SAVINGS_RD = 0;

export const PASSENGER_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: 'emg-p3',
    name: 'Sistema Nacional 9-1-1',
    relation: 'Emergencias República Dominicana',
    phone: '9-1-1',
    channel: 'Central 9-1-1',
  },
];

export const DRIVER_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: 'emg-d3',
    name: 'Sistema Nacional 9-1-1',
    relation: 'Asistencia policial y médica',
    phone: '9-1-1',
    channel: 'Central 9-1-1',
  },
];

export function calculateStraightDistanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const val =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinDLng *
      sinDLng;
  return R * 2 * Math.atan2(Math.sqrt(val), Math.sqrt(1 - val));
}

export function calculateHaversineKm(a: LatLng, b: LatLng): number {
  const straightKm = calculateStraightDistanceKm(a, b);
  return Math.max(0.8, Number((straightKm * 1.28).toFixed(1)));
}
