export type TabId =
  | 'pasajero'
  | 'actividades'
  | 'opciones'
  | 'conductor'
  | 'descubrir'
  | 'ganancias'
  | 'buzon'
  | 'pagos'
  | 'perfil'
  | 'configuracion'
  | 'registro'
  | 'admin';

export type AccountType = 'pasajero' | 'conductor';

export type UserApprovalStatus = 'pendiente' | 'aprobado' | 'rechazado';

export type VehicleType = 'moto' | 'carro';

export type DriverVehicleFilter = 'all' | VehicleType;

export type PaymentMethodType = 'efectivo' | 'tarjeta';

export interface RegisteredAccount {
  uid: string;
  nombre: string;
  email: string;
  telefono: string;
  cedula: string;
  foto: string;
  fotoCedula?: string;
  fotoCedulaReverso?: string;
  licencia: string;
  matricula: string;
  seguro: string;
  fotoVehiculo?: string;
  fechaNacimiento?: string;
  numeroLicencia?: string;
  vencimientoLicencia?: string;
  vencimientoSeguro?: string;
  tipoVehiculo: VehicleType;
  modeloVehiculo?: string;
  colorVehiculo?: string;
  placa: string;
  sector?: string;
  metodoPago?: PaymentMethodType;
  liveProfileCaptureId?: string;
  rol: AccountType;
  status: UserApprovalStatus;
  registroCompleto: boolean;
  validacion?: {
    cedulaValida: boolean;
    telefonoValido: boolean;
    documentosCompletos: boolean;
    fechaValidacion?: unknown;
  };
  fechaRegistro?: unknown;
  updatedAt?: unknown;
}

export interface AvailableDriverRecord {
  uid: string;
  firstName: string;
  photoUrl: string;
  role: 'conductor';
  status: 'aprobado';
  vehicleType: VehicleType;
  plate: string;
  rating: number;
  lat: number;
  lng: number;
  updatedAt?: unknown;
}

export interface AppInstallRecord {
  uid: string;
  nombre: string;
  email: string;
  platform: 'android' | 'ios' | 'desktop' | 'web';
  source: 'pwa_prompt' | 'appinstalled' | 'standalone';
  installedAt?: unknown;
  lastSeenAt?: unknown;
}

export type TripStatus =
  | 'idle'
  | 'searching'
  | 'accepted'
  | 'arrived'
  | 'in_progress'
  | 'completed';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Neighborhood {
  id: string;
  name: string;
  reference: string;
  coords: LatLng;
}

export interface VehicleOption {
  id: VehicleType;
  label: string;
  subtitle: string;
  baseFareRD: number;
  perKmRD: number;
  perMinRD: number;
  minFareRD: number;
  etaMinutes: number;
  capacity: string;
}

export interface FareBreakdown {
  vehicleType: VehicleType;
  baseFareRD: number;
  perKmRD: number;
  perMinRD: number;
  minFareRD: number;
  distanceKm: number;
  durationMin: number;
  distanceCostRD: number;
  timeCostRD: number;
  rawTotalRD: number;
  roundedTotalRD: number;
  totalRD: number;
  minimumApplied: boolean;
}

export interface DriverProfile {
  id: string;
  name: string;
  photoUrl?: string;
  rating: number;
  tripsCount: number;
  vehicleType: VehicleType;
  plate: string;
  coords: LatLng;
}

export type TripChatRole = 'passenger' | 'driver';

export interface TripChatMessage {
  id: string;
  sender: TripChatRole;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface TripRequest {
  id: string;
  passengerUid?: string;
  driverUid?: string;
  passengerName: string;
  passengerPhotoUrl?: string;
  pickupName: string;
  pickupAddress: string;
  pickupCoords: LatLng;
  destinationName: string;
  destinationAddress: string;
  destinationCoords: LatLng;
  vehicleType: VehicleType;
  priceRD: number;
  paymentMethod: PaymentMethodType;
  distanceKm: number;
  etaMinutes: number;
  status: TripStatus;
  createdAt: string;
  createdAtMs?: number;
  driver?: DriverProfile;
  rating?: number;
  isUserTrip?: boolean;
  messages?: TripChatMessage[];
}

export interface CompletedTripRecord {
  id: string;
  uid: string;
  pickupName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationName: string;
  destinationAddress: string;
  destinationLat: number;
  destinationLng: number;
  vehicleType: VehicleType;
  paymentMethod: PaymentMethodType;
  priceRD: number;
  distanceKm: number;
  etaMinutes: number;
  driverName?: string;
  driverPlate?: string;
  rating?: number;
  completedAtLabel: string;
  createdAt?: unknown;
}

export interface PaymentCard {
  id: string;
  brand: 'Visa' | 'Mastercard';
  last4: string;
  expiry: string;
  holder: string;
  isDefault: boolean;
  isSavedInAccount?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentTransaction {
  id: string;
  date: string;
  route: string;
  vehicleType: VehicleType;
  method: PaymentMethodType;
  amountRD: number;
  status: 'Pagado' | 'Pendiente';
}

export interface SavedPlace {
  id: string;
  label: string;
  address: string;
  neighborhoodId: string;
  coords: LatLng;
}

export interface FrequentDestination {
  id: string;
  name: string;
  address: string;
  coords: LatLng;
  neighborhoodId?: string;
  lastVisitedLabel: string;
}

export interface DailyTripUsage {
  day: string;
  trips: number;
  km: number;
  earningsRD: number;
}

export interface DriverPromotion {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  kind: 'bono' | 'dinamica' | 'promo';
}

export interface DriverGeofence {
  enabled: boolean;
  center: LatLng;
  radiusKm: number;
  label: string;
  updatedAt: number;
}

export interface PushNotificationPayload {
  id: string;
  title: string;
  body: string;
  driverName?: string;
  vehicleLabel?: string;
  plate?: string;
  pickupName?: string;
  timestamp: string;
  type: 'arrival' | 'accepted' | 'info' | 'driver_approved' | 'driver_rejected' | 'geofence_match';
  actionLabel?: string;
}

export interface DriverReviewNotificationRecord {
  id: string;
  uid: string;
  status: 'aprobado' | 'rechazado';
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  channel: 'SMS y WhatsApp' | 'Central 9-1-1';
}

export interface SosAlertState {
  id: string;
  tripId: string;
  role: TripChatRole;
  triggeredAt: string;
  triggeredTimestampMs: number;
  liveCoords: LatLng;
  trackingUrl: string;
  shareToken?: string;
  isModalOpen: boolean;
}

export interface DriverRatingRecord {
  id: string;
  tripId: string;
  driverUid: string;
  passengerUid: string;
  rating: number;
  createdAt?: unknown;
}

export interface TripShareRecord {
  id: string;
  tripId: string;
  ownerUid: string;
  driverUid: string;
  driverFirstName: string;
  driverPhotoUrl: string;
  driverPlate: string;
  vehicleType: VehicleType;
  pickupName: string;
  pickupLat: number;
  pickupLng: number;
  destinationName: string;
  destinationLat: number;
  destinationLng: number;
  driverLat: number;
  driverLng: number;
  status: TripStatus | 'cancelled';
  isSos: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SosAlertRecord {
  id: string;
  tripId: string;
  passengerUid: string;
  driverUid: string;
  triggeredByUid: string;
  role: TripChatRole;
  lat: number;
  lng: number;
  vehicleType: VehicleType;
  plate: string;
  pickupName: string;
  destinationName: string;
  shareToken: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
