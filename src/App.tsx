import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  Clock,
  Compass,
  Disc,
  Home,
  Menu,
  PhoneCall,
  Power,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AccountType,
  CompletedTripRecord,
  DailyTripUsage,
  DriverGeofence,
  DriverProfile,
  DriverPromotion,
  DriverReviewNotificationRecord,
  DriverVehicleFilter,
  FrequentDestination,
  LatLng,
  PaymentCard,
  PaymentMethodType,
  PaymentTransaction,
  PushNotificationPayload,
  RegisteredAccount,
  SavedPlace,
  SosAlertState,
  TabId,
  TripChatMessage,
  TripChatRole,
  TripRequest,
  VehicleType,
} from './types';
import {
  INITIAL_CARDS,
  INITIAL_MONTHLY_SAVINGS_RD,
  INITIAL_MONTHLY_USAGE,
  DRIVER_EMERGENCY_CONTACTS,
  PASSENGER_EMERGENCY_CONTACTS,
  SDE_CENTER,
  SDE_NEIGHBORHOODS,
  calculateHaversineKm,
  calculateStraightDistanceKm,
  calculateTripFare,
} from './data/sdeData';
import {
  dispatchPushNotification,
  getNotificationPermission,
  NotificationPermissionState,
  playSosAlertTone,
  registerNotificationSW,
  requestNotificationPermission,
  triggerDeviceVibration,
  unlockAudioContext,
} from './utils/notifications';
import { ThemePreference, useSystemTimeTheme } from './utils/theme';
import { FokeBrandMark } from './components/VehicleIcons';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PushBanner } from './components/PushBanner';
import { SosActiveBanner, SosEmergencyOverlay } from './components/SosEmergencyModal';
import {
  WELCOME_TUTORIAL_STORAGE_KEY,
  WelcomeTutorial,
} from './components/WelcomeTutorial';
import {
  AccountPaymentCardInput,
} from './components/AccountPaymentManager';
import { AppMenuDrawer } from './components/AppMenuDrawer';
import { PassengerScreen } from './components/PassengerScreen';
import { DriverScreen } from './components/DriverScreen';
import { PaymentsScreen } from './components/PaymentsScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { RegistrationScreen } from './components/RegistrationScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AdminScreen } from './components/AdminScreen';
import { PublicTrackingScreen } from './components/PublicTrackingScreen';
import {
  acceptLiveTrip,
  cancelLiveTrip,
  createLiveTripRequest,
  createOrSyncTripShare,
  createSosAlertInFirestore,
  deleteLiveTrip,
  deletePaymentMethodFromFirestore,
  deleteUserPlace,
  detectInstallPlatform,
  doesHolderMatchAccount,
  ensureUserDocumentExists,
  extractFirebaseErrorMessage,
  extractFirstName,
  generateSecureShareToken,
  isAuthorizedAdminUser,
  isRegistrationComplete,
  markDriverNotificationRead,
  publishOnlineDriverPresence,
  rateLiveTrip,
  recordUserAppInstall,
  removeOnlineDriverPresence,
  saveCompletedTrip,
  savePaymentMethodToFirestore,
  saveUserPlace,
  sendLiveTripMessage,
  setDefaultPaymentMethodInFirestore,
  signOutFirebase,
  submitDriverTripRating,
  subscribeAuthState,
  subscribeToApprovedDrivers,
  subscribeToDriverAverageRating,
  subscribeToDriverLiveTrips,
  subscribeToLiveTripMessages,
  subscribeToPassengerLiveTrips,
  subscribeToPaymentMethods,
  subscribeToSavedPlaces,
  subscribeToSearchingLiveTrips,
  subscribeToTripHistory,
  subscribeToUnreadDriverNotifications,
  subscribeToUserAccount,
  syncAnalyticsUserId,
  trackAnalyticsEvent,
  updateCompletedTripRating,
  updateLiveTripDriverProgress,
  updateSosAlertInFirestore,
  updateUserPaymentPreference,
} from './firebase';
import { usePWAInstall } from './hooks/usePWAInstall';

const APP_SETTINGS_STORAGE_KEY = 'foke_drivers_settings_v1';

interface StoredAppSettings {
  soundEnabled: boolean;
  driverBirdSoundEnabled: boolean;
  passengerTamboraEnabled: boolean;
  vibrationEnabled: boolean;
  themePreference: ThemePreference;
}

function loadStoredSettings(): Partial<StoredAppSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<StoredAppSettings>;
  } catch {
    return {};
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('pasajero');
  const [themePreference, setThemePreference] = useState<ThemePreference>(
    () => loadStoredSettings().themePreference ?? 'auto'
  );
  const { resolvedTheme, systemTheme, systemTimeLabel } =
    useSystemTimeTheme(themePreference);

  // Notification & Dominican sound preferences
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(
    () => getNotificationPermission()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    () => loadStoredSettings().soundEnabled ?? true
  );
  const [driverBirdSoundEnabled, setDriverBirdSoundEnabled] = useState<boolean>(
    () => loadStoredSettings().driverBirdSoundEnabled ?? true
  );
  const [passengerTamboraEnabled, setPassengerTamboraEnabled] = useState<boolean>(
    () => loadStoredSettings().passengerTamboraEnabled ?? true
  );
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(
    () => loadStoredSettings().vibrationEnabled ?? true
  );
  const [bannerNotification, setBannerNotification] =
    useState<PushNotificationPayload | null>(null);
  const [isArrivalVibrating, setIsArrivalVibrating] = useState(false);
  const [sosAlert, setSosAlert] = useState<SosAlertState | null>(null);
  const [appMode, setAppMode] = useState<AccountType>('pasajero');
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [driverFilterVehicle, setDriverFilterVehicle] = useState<'all' | 'moto' | 'carro'>('all');
  const [driverUpgradeFlow, setDriverUpgradeFlow] = useState(false);
  const [registrationRoleIntent, setRegistrationRoleIntent] = useState<AccountType | null>(null);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [driverReviewInbox, setDriverReviewInbox] = useState<DriverReviewNotificationRecord[]>([]);
  const [isAppMenuOpen, setIsAppMenuOpen] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [registeredAccount, setRegisteredAccount] = useState<RegisteredAccount | null>(null);
  const [authFirestoreError, setAuthFirestoreError] = useState<string | null>(null);
  const [isSyncingAuthDoc, setIsSyncingAuthDoc] = useState(false);
  const { isInstalled: isPwaInstalled, installSource: pwaInstallSource } = usePWAInstall();
  const [showWelcomeTutorial, setShowWelcomeTutorial] = useState<boolean>(false);
  const [accountGatePrompt, setAccountGatePrompt] = useState<
    'request_trip' | 'accept_trip' | 'go_online' | 'save_place' | 'save_card' | null
  >(null);
  const vibrationTimerRef = useRef<number | null>(null);
  const heardChatKeysRef = useRef<Set<string>>(new Set());
  const hasAutoRoutedInitialRef = useRef(false);
  const hasCheckedInitialTourRef = useRef(false);
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef<number | null>(null);
  const handledDriverNotifIdsRef = useRef<Set<string>>(new Set());
  const registeredPlateRef = useRef<string | undefined>(undefined);
  const lastDriverDecisionRef = useRef<{
    uid: string;
    status: 'aprobado' | 'rechazado';
    atMs: number;
  } | null>(null);

  // Passenger booking state (no predetermined pickup)
  const [pickupText, setPickupText] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupCoords, setPickupCoords] = useState<LatLng | null>(null);
  const [selectedPickupNeighborhoodId, setSelectedPickupNeighborhoodId] = useState<string | null>(null);

  const [destinationText, setDestinationText] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<LatLng | null>(null);
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState<string | null>(null);

  const [vehicleType, setVehicleType] = useState<VehicleType>('moto');
  const [driverVehicleFilter, setDriverVehicleFilter] = useState<DriverVehicleFilter>('all');
  const [estimatedKm, setEstimatedKm] = useState(3.2);
  const [estimatedMin, setEstimatedMin] = useState(8);

  // Drivers & Trips state (live Firestore sync)
  const [approvedDrivers, setApprovedDrivers] = useState<DriverProfile[]>([]);
  const [activeTrip, setActiveTrip] = useState<TripRequest | null>(null);
  const [searchingTrips, setSearchingTrips] = useState<TripRequest[]>([]);
  const [rejectedTripIds, setRejectedTripIds] = useState<string[]>([]);
  const [isDriverOnline, setIsDriverOnline] = useState(true);
  const [activeDriverTripStore, setActiveDriverTripStore] = useState<TripRequest | null>(null);
  const [passengerTripMessages, setPassengerTripMessages] = useState<TripChatMessage[]>([]);
  const [driverTripMessages, setDriverTripMessages] = useState<TripChatMessage[]>([]);
  const [liveDriverCoords, setLiveDriverCoords] = useState<LatLng | null>(null);
  const liveDriverCoordsRef = useRef<LatLng>(SDE_CENTER);
  const currentDriverTripRef = useRef<TripRequest | null>(null);
  const prevPassengerTripStatusRef = useRef<{ id: string; status: string } | null>(null);
  const savedCompletedTripIdsRef = useRef<Set<string>>(new Set());
  const dismissedTripIdsRef = useRef<Set<string>>(
    (() => {
      if (typeof window === 'undefined') return new Set<string>();
      try {
        const raw = window.localStorage.getItem('foke_dismissed_live_trips_v1');
        if (!raw) return new Set<string>();
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? new Set<string>(parsed.map(String)) : new Set<string>();
      } catch {
        return new Set<string>();
      }
    })()
  );

  const [publicShareToken, setPublicShareToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('seguir')?.trim() ?? '';
    return /^[a-zA-Z0-9_\-]{20,64}$/.test(raw) ? raw : null;
  });
  const [publicShareSosParam] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('sos') === '1';
  });
  const activeTripShareTokenRef = useRef<{ tripId: string; token: string } | null>(null);
  const [driverOwnRating, setDriverOwnRating] = useState<number | null>(null);
  const [driverRatingsMap, setDriverRatingsMap] = useState<Record<string, number>>({});
  const [showDriverConnectNotice, setShowDriverConnectNotice] = useState(false);
  const [isGeofenceModalOpen, setIsGeofenceModalOpen] = useState(false);
  const [isPickingGeofenceCenter, setIsPickingGeofenceCenter] = useState(false);
  const [driverGeofence, setDriverGeofence] = useState<DriverGeofence>(() => ({
    enabled: false,
    center: SDE_CENTER,
    radiusKm: 3,
    label: 'Los Alcarrizos',
    updatedAt: Date.now(),
  }));
  const notifiedGeofenceTripIdsRef = useRef<Set<string>>(new Set());

  // Payments & Profile state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('efectivo');
  const [savedCards, setSavedCards] = useState<PaymentCard[]>(INITIAL_CARDS);
  const [sessionCards, setSessionCards] = useState<PaymentCard[]>([]);
  const [paymentRequiredForTrip, setPaymentRequiredForTrip] = useState(false);
  const cards = useMemo<PaymentCard[]>(
    () => [...savedCards, ...sessionCards],
    [savedCards, sessionCards]
  );
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [monthlySavedRD, setMonthlySavedRD] = useState<number>(INITIAL_MONTHLY_SAVINGS_RD);
  const [userTripsCount, setUserTripsCount] = useState(0);
  const [tripHistory, setTripHistory] = useState<CompletedTripRecord[]>([]);

  const transactions = useMemo<PaymentTransaction[]>(
    () =>
      tripHistory.map((item) => ({
        id: `tx-${item.id}`,
        date: item.completedAtLabel || 'Completado',
        route: `${item.pickupName} → ${item.destinationName}`,
        vehicleType: item.vehicleType,
        method: item.paymentMethod,
        amountRD: item.priceRD,
        status: 'Pagado',
      })),
    [tripHistory]
  );

  const frequentDestinations = useMemo<FrequentDestination[]>(() => {
    const result: FrequentDestination[] = [];
    const seen = new Set<string>();
    for (const item of tripHistory) {
      const key = item.destinationName.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const matchedNeighborhood = SDE_NEIGHBORHOODS.find(
        (n) => n.name.toLowerCase() === key
      );
      result.push({
        id: `freq-${item.id}`,
        name: item.destinationName,
        address: item.destinationAddress || item.destinationName,
        coords: {
          lat: item.destinationLat,
          lng: item.destinationLng,
        },
        neighborhoodId: matchedNeighborhood?.id,
        lastVisitedLabel: item.completedAtLabel || 'Reciente',
      });
      if (result.length >= 3) break;
    }
    return result;
  }, [tripHistory]);

  // Persist app settings locally
  useEffect(() => {
    try {
      const payload: StoredAppSettings = {
        soundEnabled,
        driverBirdSoundEnabled,
        passengerTamboraEnabled,
        vibrationEnabled,
        themePreference,
      };
      window.localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [
    soundEnabled,
    driverBirdSoundEnabled,
    passengerTamboraEnabled,
    vibrationEnabled,
    themePreference,
  ]);

  const syncAuthUserDocument = useCallback(async (user: FirebaseUser) => {
    setIsSyncingAuthDoc(true);
    setAuthFirestoreError(null);
    try {
      await ensureUserDocumentExists(user);
    } catch (err) {
      const msg = extractFirebaseErrorMessage(err);
      setAuthFirestoreError(msg);
    } finally {
      setIsSyncingAuthDoc(false);
    }
  }, []);

  // Track initial app_open event in Firebase Analytics
  useEffect(() => {
    void trackAnalyticsEvent('app_open', {
      platform: detectInstallPlatform(),
    });
  }, []);

  // Subscribe to Firebase Auth & Firestore Registration Profile
  useEffect(() => {
    const unsubAuth = subscribeAuthState((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setRegisteredAccount(null);
        setAuthFirestoreError(null);
        setIsSyncingAuthDoc(false);
        hasAutoRoutedInitialRef.current = false;
        void syncAnalyticsUserId(null);
      } else {
        void syncAnalyticsUserId(user.uid);
        void trackAnalyticsEvent('login', {
          method: user.providerData?.[0]?.providerId ?? 'firebase',
        });
        void syncAuthUserDocument(user);
      }
    });
    return () => unsubAuth();
  }, [syncAuthUserDocument]);

  // Persist PWA install / download record to Firestore once authenticated
  useEffect(() => {
    if (!authReady || !authUser || (!isPwaInstalled && !pwaInstallSource)) return;
    const source = pwaInstallSource ?? 'standalone';
    void recordUserAppInstall(authUser, source, registeredAccount?.nombre);
  }, [authReady, authUser, isPwaInstalled, pwaInstallSource, registeredAccount?.nombre]);

  useEffect(() => {
    if (!authReady || !authUser) return;
    const unsubDoc = subscribeToUserAccount(
      authUser.uid,
      (account) => {
        setRegisteredAccount(account);
        if (account) {
          setAuthFirestoreError(null);
        }
        registeredPlateRef.current = account?.placa || undefined;
        if (account?.metodoPago) {
          setPaymentMethod(account.metodoPago === 'tarjeta' ? 'tarjeta' : 'efectivo');
        }
        if (account?.rol === 'conductor' && account.tipoVehiculo) {
          setVehicleType(account.tipoVehiculo);
        }
      },
      (err) => {
        const msg = extractFirebaseErrorMessage(err);
        setAuthFirestoreError(msg);
        console.error('Error sincronizando registro:', msg);
      }
    );
    return () => unsubDoc();
  }, [authReady, authUser]);

  // Subscribe only to admin-approved drivers from Firestore once authenticated
  useEffect(() => {
    if (!authReady || !authUser) {
      setApprovedDrivers([]);
      return;
    }
    const unsubDrivers = subscribeToApprovedDrivers(
      (list) => setApprovedDrivers(list),
      (err) => {
        console.error('Error sincronizando conductores aprobados:', err.message);
      }
    );
    return () => unsubDrivers();
  }, [authReady, authUser]);

  useEffect(() => {
    if (!authReady || !authUser) {
      setTripHistory([]);
      return;
    }
    const unsubHistory = subscribeToTripHistory(
      authUser.uid,
      (items) => {
        setTripHistory(items);
      },
      (err) => {
        console.error('Error sincronizando historial de viajes:', err.message);
      }
    );
    return () => unsubHistory();
  }, [authReady, authUser]);

  useEffect(() => {
    if (!authReady || !authUser) {
      setSavedCards([]);
      setSessionCards([]);
      setPaymentRequiredForTrip(false);
      return;
    }
    const unsubPaymentCards = subscribeToPaymentMethods(
      authUser.uid,
      (items) => {
        setSavedCards(items);
      },
      (err) => {
        console.error('Error sincronizando métodos de pago:', err.message);
      }
    );
    return () => unsubPaymentCards();
  }, [authReady, authUser]);

  // Subscribe to user's saved favorite places in Firestore
  useEffect(() => {
    if (!authReady || !authUser) {
      setSavedPlaces([]);
      return;
    }
    const unsubPlaces = subscribeToSavedPlaces(
      authUser.uid,
      (items) => setSavedPlaces(items),
      (err) => {
        console.error('Error sincronizando lugares guardados:', err.message);
      }
    );
    return () => unsubPlaces();
  }, [authReady, authUser]);

  // Subscribe to verified average rating for the signed-in conductor
  useEffect(() => {
    if (!authReady || !authUser || registeredAccount?.rol !== 'conductor') {
      setDriverOwnRating(null);
      return;
    }
    const unsubOwnRating = subscribeToDriverAverageRating(
      authUser.uid,
      ({ average }) => setDriverOwnRating(average)
    );
    return () => unsubOwnRating();
  }, [authReady, authUser, registeredAccount?.rol]);

  // Subscribe to verified average ratings for currently approved drivers shown to passengers
  const approvedDriverIdsKey = useMemo(
    () =>
      approvedDrivers
        .slice(0, 15)
        .map((d) => d.id)
        .sort()
        .join(','),
    [approvedDrivers]
  );

  useEffect(() => {
    if (!authReady || !authUser || !approvedDriverIdsKey) {
      setDriverRatingsMap({});
      return;
    }
    const ids = approvedDriverIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((driverUid) =>
      subscribeToDriverAverageRating(driverUid, ({ average }) => {
        setDriverRatingsMap((prev) => {
          const nextVal = average ?? 0;
          if (prev[driverUid] === nextVal) return prev;
          return { ...prev, [driverUid]: nextVal };
        });
      })
    );
    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady, authUser, approvedDriverIdsKey]);

  // Register Service Worker & unlock Web Audio on first user interaction
  useEffect(() => {
    void registerNotificationSW();
    const handleUnlock = () => {
      unlockAudioContext();
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Auto-dismiss push notification banner after 9 seconds
  useEffect(() => {
    if (!bannerNotification) return;
    const timer = setTimeout(() => setBannerNotification(null), 9000);
    return () => clearTimeout(timer);
  }, [bannerNotification]);

  const formatTimeNow = () =>
    new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });

  const dispatchDriverLicenseDecisionPush = useCallback(
    async (params: {
      uid: string;
      status: 'aprobado' | 'rechazado';
      id: string;
      title?: string;
      body?: string;
      plate?: string;
    }) => {
      const nowMs = Date.now();
      const recent = lastDriverDecisionRef.current;
      if (
        recent &&
        recent.uid === params.uid &&
        recent.status === params.status &&
        nowMs - recent.atMs < 15000
      ) {
        return;
      }

      lastDriverDecisionRef.current = {
        uid: params.uid,
        status: params.status,
        atMs: nowMs,
      };

      try {
        window.localStorage.setItem(
          `foke_driver_review_status_${params.uid}`,
          params.status
        );
      } catch {
        // Ignore storage failures
      }

      const isApproved = params.status === 'aprobado';
      await dispatchPushNotification(
        {
          id: params.id,
          title:
            params.title?.trim() ||
            (isApproved
              ? '¡Licencia aprobada! Ya puedes conducir'
              : 'Licencia rechazada en revisión'),
          body:
            params.body?.trim() ||
            (isApproved
              ? 'El administrador aprobó tu licencia y documentos en FOKE Drivers. Ya puedes activar tu turno y recibir viajes.'
              : 'El administrador rechazó tu licencia o documentos. Abre tu registro y envía una nueva foto nítida de tu licencia.'),
          plate: params.plate || undefined,
          timestamp: formatTimeNow(),
          type: isApproved ? 'driver_approved' : 'driver_rejected',
          actionLabel: isApproved ? 'Ir a Viajes (Conductor)' : 'Actualizar licencia',
        },
        {
          soundEnabled,
          passengerTamboraEnabled,
          driverBirdSoundEnabled,
          vibrationEnabled,
          onInAppNotify: setBannerNotification,
        }
      );
    },
    [soundEnabled, passengerTamboraEnabled, driverBirdSoundEnabled, vibrationEnabled]
  );

  // Detect live driver license status transition ('pendiente' -> 'aprobado' | 'rechazado')
  useEffect(() => {
    if (!authReady || !authUser || !registeredAccount) return;
    if (registeredAccount.rol !== 'conductor' || !registeredAccount.registroCompleto) return;

    const storageKey = `foke_driver_review_status_${registeredAccount.uid}`;
    let prevStoredStatus: string | null = null;
    try {
      prevStoredStatus = window.localStorage.getItem(storageKey);
    } catch {
      prevStoredStatus = null;
    }

    if (registeredAccount.status === 'pendiente') {
      try {
        window.localStorage.setItem(storageKey, 'pendiente');
      } catch {
        // Ignore storage failures
      }
      return;
    }

    if (
      prevStoredStatus === 'pendiente' &&
      (registeredAccount.status === 'aprobado' || registeredAccount.status === 'rechazado')
    ) {
      void dispatchDriverLicenseDecisionPush({
        uid: registeredAccount.uid,
        status: registeredAccount.status,
        id: `status-${registeredAccount.uid}-${registeredAccount.status}-${Date.now()}`,
        plate: registeredAccount.placa,
      });
    } else {
      try {
        window.localStorage.setItem(storageKey, registeredAccount.status);
      } catch {
        // Ignore storage failures
      }
    }
  }, [authReady, authUser, registeredAccount, dispatchDriverLicenseDecisionPush]);

  // Listen to unread Admin license decision notifications in Firestore (works across sessions/devices)
  useEffect(() => {
    if (!authReady || !authUser) {
      handledDriverNotifIdsRef.current.clear();
      return;
    }

    const unsubNotifs = subscribeToUnreadDriverNotifications(
      authUser.uid,
      (items) => {
        if (items.length > 0) {
          setDriverReviewInbox((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const merged = [...items.filter((x) => !seen.has(x.id)), ...prev];
            return merged.slice(0, 20);
          });
        }
        for (const item of items) {
          if (handledDriverNotifIdsRef.current.has(item.id)) continue;
          handledDriverNotifIdsRef.current.add(item.id);

          void dispatchDriverLicenseDecisionPush({
            uid: authUser.uid,
            status: item.status,
            id: item.id,
            title: item.title,
            body: item.body,
            plate: registeredPlateRef.current,
          });

          void markDriverNotificationRead(authUser.uid, item.id).catch(() => {});
        }
      },
      (err) => {
        console.error('Error sincronizando notificaciones del conductor:', err.message);
      }
    );

    return () => unsubNotifs();
  }, [authReady, authUser, dispatchDriverLicenseDecisionPush]);

  const handleEnablePush = useCallback(async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      const isWaitingDriver =
        registeredAccount?.rol === 'conductor' && registeredAccount?.status !== 'aprobado';
      await dispatchPushNotification(
        {
          id: `perm-${Date.now()}`,
          title: 'Notificaciones push activadas',
          body: isWaitingDriver
            ? 'Te avisaremos automáticamente en cuanto el administrador apruebe o rechace tu licencia.'
            : 'Te avisaremos al instante cuando tu conductor llegue al punto de recogida.',
          timestamp: formatTimeNow(),
          type: 'info',
        },
        {
          soundEnabled,
          passengerTamboraEnabled,
          driverBirdSoundEnabled,
          vibrationEnabled,
          onInAppNotify: setBannerNotification,
        }
      );
    }
  }, [
    registeredAccount?.rol,
    registeredAccount?.status,
    soundEnabled,
    passengerTamboraEnabled,
    driverBirdSoundEnabled,
    vibrationEnabled,
  ]);

  const triggerArrivalVibrationAnimation = useCallback(() => {
    if (vibrationTimerRef.current !== null) {
      window.clearTimeout(vibrationTimerRef.current);
    }
    setIsArrivalVibrating(false);
    requestAnimationFrame(() => {
      setIsArrivalVibrating(true);
      vibrationTimerRef.current = window.setTimeout(() => {
        setIsArrivalVibrating(false);
        vibrationTimerRef.current = null;
      }, 780);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (vibrationTimerRef.current !== null) {
        window.clearTimeout(vibrationTimerRef.current);
      }
      if (logoTapTimerRef.current !== null) {
        window.clearTimeout(logoTapTimerRef.current);
      }
    };
  }, []);

  const triggerArrivalPush = useCallback(
    async (trip: TripRequest) => {
      triggerArrivalVibrationAnimation();
      const driverName = extractFirstName(trip.driver?.name, 'Tu conductor');
      const vehicleLabel = trip.vehicleType === 'moto' ? 'Moto' : 'Carro';
      await dispatchPushNotification(
        {
          id: `arr-${trip.id}-${Date.now()}`,
          title: '¡Tu conductor ha llegado al punto!',
          body: `${driverName} (${vehicleLabel}${trip.driver?.plate ? ` · ${trip.driver.plate}` : ''}) ya está esperando en ${trip.pickupName}.`,
          driverName,
          vehicleLabel,
          plate: trip.driver?.plate,
          pickupName: trip.pickupName,
          timestamp: formatTimeNow(),
          type: 'arrival',
        },
        {
          soundEnabled,
          passengerTamboraEnabled,
          vibrationEnabled,
          onInAppNotify: setBannerNotification,
        }
      );
    },
    [soundEnabled, passengerTamboraEnabled, vibrationEnabled, triggerArrivalVibrationAnimation]
  );

  const dismissCompletedLiveTrip = useCallback((tripId: string) => {
    dismissedTripIdsRef.current.add(tripId);
    try {
      const recent = Array.from(dismissedTripIdsRef.current).slice(-40);
      window.localStorage.setItem('foke_dismissed_live_trips_v1', JSON.stringify(recent));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistCompletedTripRecord = useCallback(
    (trip: TripRequest, targetUid: string) => {
      if (!targetUid || savedCompletedTripIdsRef.current.has(`${targetUid}:${trip.id}`)) {
        return;
      }
      savedCompletedTripIdsRef.current.add(`${targetUid}:${trip.id}`);

      const traditionalSavings = trip.vehicleType === 'moto' ? 90 : 130;
      setMonthlySavedRD((prev) => prev + traditionalSavings);

      const completedAtLabel =
        new Date().toLocaleDateString('es-DO', {
          day: 'numeric',
          month: 'short',
        }) +
        ' · ' +
        formatTimeNow();

      const completedRecord: CompletedTripRecord = {
        id: trip.id,
        uid: targetUid,
        pickupName: trip.pickupName,
        pickupAddress: trip.pickupAddress,
        pickupLat: trip.pickupCoords.lat,
        pickupLng: trip.pickupCoords.lng,
        destinationName: trip.destinationName,
        destinationAddress: trip.destinationAddress,
        destinationLat: trip.destinationCoords.lat,
        destinationLng: trip.destinationCoords.lng,
        vehicleType: trip.vehicleType,
        paymentMethod: trip.paymentMethod,
        priceRD: trip.priceRD,
        distanceKm: trip.distanceKm,
        etaMinutes: trip.etaMinutes,
        ...(trip.driver?.name
          ? { driverName: extractFirstName(trip.driver.name, 'Conductor') }
          : {}),
        ...(trip.driver?.plate ? { driverPlate: trip.driver.plate } : {}),
        ...(typeof trip.rating === 'number' && trip.rating >= 1 && trip.rating <= 5
          ? { rating: trip.rating }
          : {}),
        completedAtLabel,
        createdAt: { seconds: Math.floor(Date.now() / 1000) },
      };

      setTripHistory((prev) => [
        completedRecord,
        ...prev.filter((item) => item.id !== completedRecord.id),
      ]);

      void saveCompletedTrip(targetUid, completedRecord).catch((err) => {
        console.error('Error guardando viaje en historial:', err);
      });
    },
    []
  );

  // Passenger handlers
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPickupText('Mi ubicación GPS');
        setPickupAddress(
          `GPS real (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        );
        setPickupCoords(coords);
        setSelectedPickupNeighborhoodId(null);
        if (destinationCoords) {
          const km = calculateHaversineKm(coords, destinationCoords);
          setEstimatedKm(km);
          setEstimatedMin(Math.max(3, Math.round(km * 2.5)));
        }
      },
      () => {
        // Ignore if GPS permission denied
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );
  };

  const handleSelectPickup = (
    name: string,
    address: string,
    coords: LatLng,
    neighborhoodId?: string
  ) => {
    setPickupText(name);
    setPickupAddress(address);
    setPickupCoords(coords);
    setSelectedPickupNeighborhoodId(neighborhoodId ?? null);

    if (destinationCoords) {
      const km = calculateHaversineKm(coords, destinationCoords);
      setEstimatedKm(km);
      setEstimatedMin(Math.max(3, Math.round(km * 2.5)));
    }
  };

  const handleClearPickup = () => {
    setPickupText('');
    setPickupAddress('');
    setPickupCoords(null);
    setSelectedPickupNeighborhoodId(null);
  };

  const handleSelectDestination = (
    name: string,
    address: string,
    coords: LatLng,
    neighborhoodId?: string
  ) => {
    setDestinationText(name);
    setDestinationAddress(address);
    setDestinationCoords(coords);
    setSelectedNeighborhoodId(neighborhoodId ?? null);

    if (pickupCoords) {
      const km = calculateHaversineKm(pickupCoords, coords);
      setEstimatedKm(km);
      setEstimatedMin(Math.max(3, Math.round(km * 2.5)));
    }
  };

  const handleClearDestination = () => {
    setDestinationText('');
    setDestinationAddress('');
    setDestinationCoords(null);
    setSelectedNeighborhoodId(null);
  };

  const isRegistrationDone = isRegistrationComplete(registeredAccount);
  const canRequestTrips = Boolean(
    authReady && authUser && !authFirestoreError && isRegistrationDone
  );
  const isApprovedDriver = Boolean(
    authReady &&
      authUser &&
      !authFirestoreError &&
      isRegistrationDone &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status === 'aprobado'
  );
  const isPendingOrRejectedDriver = Boolean(
    authUser &&
      isRegistrationDone &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status !== 'aprobado'
  );
  // Rule #7: a registered passenger NEVER sees Driver Mode until they register as conductor in Configuración
  const isRegisteredPassengerOnly =
    canRequestTrips && registeredAccount?.rol === 'pasajero';
  const canViewDriverMode = !isRegisteredPassengerOnly;
  const effectiveAppMode: AccountType =
    canViewDriverMode && appMode === 'conductor' ? 'conductor' : 'pasajero';

  const handleRouteComputed = useCallback((km: number, mins: number) => {
    setEstimatedKm(km);
    setEstimatedMin(mins);
  }, []);

  const handleRequestTrip = async () => {
    if (!pickupCoords || !destinationCoords) return;

    if (!canRequestTrips || !authUser) {
      setAccountGatePrompt('request_trip');
      return;
    }

    // Only require payment card configuration when user chooses Tarjeta and has no card configured
    if (paymentMethod === 'tarjeta' && cards.length === 0) {
      setPaymentRequiredForTrip(true);
      setActiveTab('pagos');
      return;
    }

    // Request browser notification permission gently on first trip request if default
    if (notifPermission === 'default') {
      const perm = await requestNotificationPermission();
      setNotifPermission(perm);
    }

    const requestedVehicleType: VehicleType =
      driverVehicleFilter === 'all' ? vehicleType : driverVehicleFilter;
    const fare = calculateTripFare(requestedVehicleType, estimatedKm, estimatedMin);

    try {
      const created = await createLiveTripRequest({
        passengerUid: authUser.uid,
        passengerName: extractFirstName(
          registeredAccount?.nombre || authUser.displayName,
          'Pasajero'
        ),
        passengerPhotoUrl: registeredAccount?.foto || authUser.photoURL || undefined,
        pickupName: pickupText || 'Punto de recogida',
        pickupAddress: pickupAddress || pickupText || 'República Dominicana',
        pickupCoords,
        destinationName: destinationText || 'República Dominicana',
        destinationAddress: destinationAddress || destinationText || 'República Dominicana',
        destinationCoords,
        vehicleType: requestedVehicleType,
        paymentMethod,
        priceRD: fare.totalRD,
        distanceKm: estimatedKm,
        etaMinutes: estimatedMin,
      });
      setActiveTrip(created);
    } catch (err) {
      void dispatchPushNotification(
        {
          id: `req-err-${Date.now()}`,
          title: 'No se pudo enviar la solicitud',
          body: extractFirebaseErrorMessage(err),
          timestamp: formatTimeNow(),
          type: 'info',
        },
        {
          soundEnabled,
          passengerTamboraEnabled,
          vibrationEnabled,
          onInAppNotify: setBannerNotification,
        }
      );
    }
  };

  const driverWeeklySummary = useMemo(() => {
    const dayLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weeklyMetrics: DailyTripUsage[] = INITIAL_MONTHLY_USAGE.map((item) => ({ ...item }));
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStartMs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + diffToMonday,
      0,
      0,
      0,
      0
    ).getTime();
    const weekEndMs = weekStartMs + 7 * 24 * 60 * 60 * 1000;
    const todayStartMs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    const todayEndMs = todayStartMs + 24 * 60 * 60 * 1000;

    let todayEarningsRD = 0;
    let todayCompletedCount = 0;
    let totalEarningsRD = 0;
    let totalSavedRD = 0;

    const getCreatedMillis = (raw: unknown): number => {
      if (!raw) return 0;
      if (typeof raw === 'number') return raw;
      if (typeof raw === 'string') {
        const parsed = Date.parse(raw);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      if (typeof raw === 'object') {
        const candidate = raw as { toMillis?: () => number; seconds?: number };
        if (typeof candidate.toMillis === 'function') {
          return candidate.toMillis();
        }
        if (typeof candidate.seconds === 'number') {
          return candidate.seconds * 1000;
        }
      }
      return 0;
    };

    for (const trip of tripHistory) {
      const tripPriceRD = Math.round(Number(trip.priceRD) || 0);
      totalEarningsRD += tripPriceRD;
      totalSavedRD += trip.vehicleType === 'moto' ? 90 : 130;
      const ms = getCreatedMillis(trip.createdAt);
      if (ms <= 0) continue;

      if (ms >= weekStartMs && ms < weekEndMs) {
        const label = dayLabels[new Date(ms).getDay()];
        const bucket = weeklyMetrics.find((b) => b.day === label);
        if (bucket) {
          bucket.trips += 1;
          bucket.km = Number((bucket.km + (Number(trip.distanceKm) || 0)).toFixed(1));
          bucket.earningsRD += tripPriceRD;
        }
      }

      if (ms >= todayStartMs && ms < todayEndMs) {
        todayEarningsRD += tripPriceRD;
        todayCompletedCount += 1;
      }
    }

    return {
      weeklyMetrics,
      todayEarningsRD,
      todayCompletedCount,
      totalEarningsRD,
      totalCompletedTrips: tripHistory.length,
      totalSavedRD,
    };
  }, [tripHistory]);

  const driverPrimaryProfile = useMemo<DriverProfile | null>(() => {
    if (registeredAccount?.rol !== 'conductor') {
      return null;
    }
    const sectorName = registeredAccount.sector || '';
    const matchedSector = SDE_NEIGHBORHOODS.find(
      (n) => n.name.toLowerCase() === sectorName.toLowerCase()
    );
    const chosenType = registeredAccount.tipoVehiculo ?? 'moto';
    const resolvedCoords = liveDriverCoords ?? matchedSector?.coords ?? SDE_CENTER;
    return {
      id: registeredAccount.uid,
      name: extractFirstName(registeredAccount.nombre, 'Conductor'),
      photoUrl: registeredAccount.foto || undefined,
      rating: driverOwnRating ?? 0,
      tripsCount: driverWeeklySummary.totalCompletedTrips,
      vehicleType: chosenType,
      plate: registeredAccount.placa || 'EN VERIFICACIÓN',
      coords: resolvedCoords,
    };
  }, [registeredAccount, driverOwnRating, driverWeeklySummary.totalCompletedTrips, liveDriverCoords]);

  useEffect(() => {
    const fallbackSector = SDE_NEIGHBORHOODS.find(
      (n) => n.name.toLowerCase() === (registeredAccount?.sector || '').toLowerCase()
    );
    const next = liveDriverCoords ?? fallbackSector?.coords ?? SDE_CENTER;
    liveDriverCoordsRef.current = next;
  }, [liveDriverCoords, registeredAccount?.sector]);

  // Only approved conductors appear as available for trips, enriched with real average ratings
  const drivers = useMemo<DriverProfile[]>(
    () =>
      approvedDrivers.map((d) => ({
        ...d,
        rating:
          typeof driverRatingsMap[d.id] === 'number'
            ? driverRatingsMap[d.id]
            : d.rating,
      })),
    [approvedDrivers, driverRatingsMap]
  );

  const driverAvailabilityCounts = useMemo(
    () => ({
      all: drivers.length,
      moto: drivers.filter((d) => d.vehicleType === 'moto').length,
      carro: drivers.filter((d) => d.vehicleType === 'carro').length,
    }),
    [drivers]
  );

  const filteredDriversForPassenger = useMemo<DriverProfile[]>(() => {
    const effectiveFilter: DriverVehicleFilter =
      activeTrip && activeTrip.status !== 'idle'
        ? activeTrip.vehicleType
        : driverVehicleFilter;
    if (effectiveFilter === 'all') return drivers;
    return drivers.filter((d) => d.vehicleType === effectiveFilter);
  }, [drivers, driverVehicleFilter, activeTrip]);

  const handleChangeDriverVehicleFilter = useCallback((filter: DriverVehicleFilter) => {
    setDriverVehicleFilter(filter);
    if (filter === 'moto' || filter === 'carro') {
      setVehicleType(filter);
    }
  }, []);

  const handleSelectPassengerVehicle = useCallback(
    (type: VehicleType) => {
      setVehicleType(type);
      if (driverVehicleFilter !== 'all') {
        setDriverVehicleFilter(type);
      }
    },
    [driverVehicleFilter]
  );

  const driverQueue = useMemo<TripRequest[]>(
    () => searchingTrips.filter((item) => !rejectedTripIds.includes(item.id)),
    [searchingTrips, rejectedTripIds]
  );

  const activeTripWithMessages = useMemo<TripRequest | null>(() => {
    if (!activeTrip) return null;
    if (passengerTripMessages.length === 0) return activeTrip;
    return { ...activeTrip, messages: passengerTripMessages };
  }, [activeTrip, passengerTripMessages]);

  const currentDriverTrip = useMemo<TripRequest | null>(() => {
    if (!activeDriverTripStore) return null;
    if (driverTripMessages.length === 0) return activeDriverTripStore;
    return { ...activeDriverTripStore, messages: driverTripMessages };
  }, [activeDriverTripStore, driverTripMessages]);

  useEffect(() => {
    currentDriverTripRef.current = currentDriverTrip;
  }, [currentDriverTrip]);

  // Real-time Firestore listener for Passenger's live trips
  useEffect(() => {
    if (!authReady || !authUser || !registeredAccount?.registroCompleto) {
      setActiveTrip(null);
      prevPassengerTripStatusRef.current = null;
      return;
    }

    const unsubPassengerTrips = subscribeToPassengerLiveTrips(
      authUser.uid,
      (trips) => {
        const nowMs = Date.now();
        const candidate =
          trips.find(
            (t) =>
              t.status === 'searching' ||
              t.status === 'accepted' ||
              t.status === 'arrived' ||
              t.status === 'in_progress'
          ) ??
          trips.find(
            (t) =>
              t.status === 'completed' &&
              !dismissedTripIdsRef.current.has(t.id) &&
              (t.createdAtMs ? nowMs - t.createdAtMs < 15 * 60 * 1000 : true)
          ) ??
          null;

        if (!candidate) {
          setActiveTrip(null);
          prevPassengerTripStatusRef.current = null;
          return;
        }

        const prevSnap = prevPassengerTripStatusRef.current;
        if (!prevSnap || prevSnap.id !== candidate.id || prevSnap.status !== candidate.status) {
          if (
            prevSnap &&
            prevSnap.id === candidate.id &&
            prevSnap.status === 'searching' &&
            candidate.status === 'accepted' &&
            candidate.driver
          ) {
            const assignedFirstName = extractFirstName(candidate.driver.name, 'Conductor');
            const assignedVehicleLabel = candidate.vehicleType === 'moto' ? 'Moto' : 'Carro';
            void dispatchPushNotification(
              {
                id: `acc-${candidate.id}`,
                title: 'Conductor asignado en camino',
                body: `${assignedFirstName} (${assignedVehicleLabel} · ${candidate.driver.plate}) aceptó tu viaje hacia ${candidate.destinationName}.`,
                driverName: assignedFirstName,
                plate: candidate.driver.plate,
                pickupName: candidate.pickupName,
                timestamp: formatTimeNow(),
                type: 'accepted',
              },
              {
                soundEnabled,
                passengerTamboraEnabled,
                vibrationEnabled,
                onInAppNotify: setBannerNotification,
              }
            );
          } else if (
            candidate.status === 'arrived' &&
            (!prevSnap || prevSnap.id !== candidate.id || prevSnap.status !== 'arrived')
          ) {
            void triggerArrivalPush(candidate);
          } else if (
            candidate.status === 'completed' &&
            prevSnap?.id === candidate.id &&
            prevSnap.status !== 'completed'
          ) {
            persistCompletedTripRecord(candidate, authUser.uid);
            setUserTripsCount((prev) => prev + 1);
          }
          prevPassengerTripStatusRef.current = { id: candidate.id, status: candidate.status };
        }

        setActiveTrip(candidate);
      },
      (err) => {
        console.error('Error sincronizando viaje en vivo:', err.message);
      }
    );

    return () => unsubPassengerTrips();
  }, [
    authReady,
    authUser,
    registeredAccount?.registroCompleto,
    soundEnabled,
    passengerTamboraEnabled,
    vibrationEnabled,
    triggerArrivalPush,
    persistCompletedTripRecord,
  ]);

  // Real-time Firestore listener for Approved Driver's assigned active trip
  useEffect(() => {
    const canDrive =
      authReady &&
      Boolean(authUser) &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status === 'aprobado';

    if (!canDrive || !authUser) {
      setActiveDriverTripStore(null);
      return;
    }

    const unsubDriverTrips = subscribeToDriverLiveTrips(
      authUser.uid,
      (trips) => {
        const active =
          trips.find(
            (t) =>
              t.status === 'accepted' || t.status === 'arrived' || t.status === 'in_progress'
          ) ?? null;
        setActiveDriverTripStore(active);
      },
      (err) => console.error('Error sincronizando viaje del conductor:', err.message)
    );

    return () => unsubDriverTrips();
  }, [authReady, authUser, registeredAccount?.rol, registeredAccount?.status]);

  // Real-time Firestore listener for incoming searching trip requests (only when driver is online)
  useEffect(() => {
    const canReceiveRequests =
      authReady &&
      Boolean(authUser) &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status === 'aprobado' &&
      isDriverOnline;

    if (!canReceiveRequests || !authUser) {
      setSearchingTrips([]);
      return;
    }

    const unsubSearching = subscribeToSearchingLiveTrips(
      authUser.uid,
      (items) => setSearchingTrips(items),
      (err) => console.error('Error sincronizando solicitudes:', err.message)
    );

    return () => unsubSearching();
  }, [
    authReady,
    authUser,
    registeredAccount?.rol,
    registeredAccount?.status,
    isDriverOnline,
  ]);

  // Load & persist custom driver Geofencing zone per user
  useEffect(() => {
    const key = `foke_driver_geofence_v1_${authUser?.uid ?? 'guest'}`;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DriverGeofence>;
        if (
          parsed.center &&
          typeof parsed.center.lat === 'number' &&
          typeof parsed.center.lng === 'number'
        ) {
          setDriverGeofence({
            enabled: Boolean(parsed.enabled),
            center: parsed.center,
            radiusKm: Math.min(15, Math.max(1, Number(parsed.radiusKm) || 3)),
            label: parsed.label || 'Mi zona personalizada',
            updatedAt: Number(parsed.updatedAt) || Date.now(),
          });
          return;
        }
      }
    } catch {
      // Ignore malformed storage values
    }
    setDriverGeofence({
      enabled: false,
      center: liveDriverCoordsRef.current ?? SDE_CENTER,
      radiusKm: 3,
      label: registeredAccount?.sector || 'Los Alcarrizos',
      updatedAt: Date.now(),
    });
  }, [authUser?.uid, registeredAccount?.sector]);

  const handleUpdateDriverGeofence = useCallback(
    (next: DriverGeofence) => {
      setDriverGeofence(next);
      const key = `foke_driver_geofence_v1_${authUser?.uid ?? 'guest'}`;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      if (next.enabled && notifPermission === 'default') {
        void requestNotificationPermission().then((perm) => setNotifPermission(perm));
      }
    },
    [authUser?.uid, notifPermission]
  );

  const handleUseGpsForGeofence = useCallback(() => {
    const applyCoords = (coords: LatLng, label: string) => {
      handleUpdateDriverGeofence({
        ...driverGeofence,
        center: coords,
        label,
        updatedAt: Date.now(),
      });
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          applyCoords(
            { lat: pos.coords.latitude, lng: pos.coords.longitude },
            'Mi ubicación GPS'
          );
        },
        () => {
          applyCoords(
            liveDriverCoordsRef.current ?? SDE_CENTER,
            registeredAccount?.sector || 'Mi ubicación'
          );
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 15000 }
      );
      return;
    }

    applyCoords(
      liveDriverCoordsRef.current ?? SDE_CENTER,
      registeredAccount?.sector || 'Mi ubicación'
    );
  }, [driverGeofence, handleUpdateDriverGeofence, registeredAccount?.sector]);

  // Real-time Geofencing Watcher: sends Push Notification when a live request enters driver's custom radius
  useEffect(() => {
    const isDriverMonitoring =
      authReady &&
      Boolean(authUser) &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status === 'aprobado' &&
      isDriverOnline &&
      driverGeofence.enabled &&
      (!currentDriverTrip || currentDriverTrip.status === 'completed');

    if (!isDriverMonitoring) return;

    const matchingRequests = driverQueue.filter((req) =>
      driverFilterVehicle === 'all' ? true : req.vehicleType === driverFilterVehicle
    );

    for (const req of matchingRequests) {
      if (notifiedGeofenceTripIdsRef.current.has(req.id)) continue;
      const distKm = calculateStraightDistanceKm(driverGeofence.center, req.pickupCoords);
      if (distKm <= driverGeofence.radiusKm) {
        notifiedGeofenceTripIdsRef.current.add(req.id);
        const vehicleLabel = req.vehicleType === 'moto' ? 'Moto' : 'Carro';
        const firstName = extractFirstName(req.passengerName, 'Pasajero');
        void dispatchPushNotification(
          {
            id: `geo-${req.id}`,
            title: `Solicitud en tu zona (${distKm.toFixed(1)} km)`,
            body: `${firstName} pide ${vehicleLabel} desde ${req.pickupName} hacia ${req.destinationName} · RD$${req.priceRD}`,
            pickupName: req.pickupName,
            timestamp: formatTimeNow(),
            type: 'geofence_match',
            actionLabel: 'Ver solicitud',
          },
          {
            soundEnabled,
            driverBirdSoundEnabled,
            passengerTamboraEnabled,
            vibrationEnabled,
            onInAppNotify: setBannerNotification,
          }
        );
      }
    }
  }, [
    authReady,
    authUser,
    registeredAccount?.rol,
    registeredAccount?.status,
    isDriverOnline,
    driverGeofence.enabled,
    driverGeofence.center.lat,
    driverGeofence.center.lng,
    driverGeofence.radiusKm,
    currentDriverTrip,
    driverQueue,
    driverFilterVehicle,
    soundEnabled,
    driverBirdSoundEnabled,
    passengerTamboraEnabled,
    vibrationEnabled,
  ]);

  // Real-time Driver Online Presence & Live GPS Broadcasting
  useEffect(() => {
    const isDriverApprovedReady =
      authReady &&
      Boolean(authUser) &&
      registeredAccount?.rol === 'conductor' &&
      registeredAccount?.status === 'aprobado' &&
      Boolean(registeredAccount?.registroCompleto);

    if (!isDriverApprovedReady || !authUser || !registeredAccount) return;

    if (!isDriverOnline) {
      void removeOnlineDriverPresence(authUser.uid);
      return;
    }

    void publishOnlineDriverPresence(registeredAccount, liveDriverCoordsRef.current);

    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let lastSentMs = 0;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextCoords: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setLiveDriverCoords(nextCoords);
        liveDriverCoordsRef.current = nextCoords;

        const nowMs = Date.now();
        if (nowMs - lastSentMs < 4000) return;
        lastSentMs = nowMs;

        void publishOnlineDriverPresence(registeredAccount, nextCoords);
        const ongoingTrip = currentDriverTripRef.current;
        if (
          ongoingTrip &&
          (ongoingTrip.status === 'accepted' ||
            ongoingTrip.status === 'arrived' ||
            ongoingTrip.status === 'in_progress')
        ) {
          void updateLiveTripDriverProgress(ongoingTrip.id, nextCoords);
        }
      },
      () => {
        // Ignore geolocation denial; keep sector fallback
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [
    authReady,
    authUser,
    registeredAccount,
    isDriverOnline,
  ]);

  // Real-time Quick Chat listener for Passenger's active trip
  useEffect(() => {
    if (!authReady || !authUser || !activeTrip || !activeTrip.driverUid) {
      setPassengerTripMessages([]);
      return;
    }
    const unsubChat = subscribeToLiveTripMessages(
      activeTrip.id,
      authUser.uid,
      'passenger',
      (msgs) => setPassengerTripMessages(msgs),
      (err) => console.error('Error sincronizando chat de pasajero:', err.message)
    );
    return () => unsubChat();
  }, [authReady, authUser, activeTrip?.id, activeTrip?.driverUid]);

  // Real-time Quick Chat listener for Driver's active trip
  useEffect(() => {
    if (!authReady || !authUser || !activeDriverTripStore || !activeDriverTripStore.driverUid) {
      setDriverTripMessages([]);
      return;
    }
    const unsubChat = subscribeToLiveTripMessages(
      activeDriverTripStore.id,
      authUser.uid,
      'driver',
      (msgs) => setDriverTripMessages(msgs),
      (err) => console.error('Error sincronizando chat de conductor:', err.message)
    );
    return () => unsubChat();
  }, [authReady, authUser, activeDriverTripStore?.id, activeDriverTripStore?.driverUid]);

  const handleAcceptTripAsDriver = useCallback(
    async (trip: TripRequest) => {
      if (
        !authUser ||
        !isRegistrationDone ||
        !isApprovedDriver ||
        !registeredAccount
      ) {
        setAccountGatePrompt('accept_trip');
        return;
      }

      try {
        await acceptLiveTrip(
          trip.id,
          registeredAccount,
          liveDriverCoordsRef.current,
          driverOwnRating ?? 0
        );
        const assignedFirstName = extractFirstName(registeredAccount.nombre, 'Conductor');
        const assignedVehicleLabel =
          registeredAccount.tipoVehiculo === 'carro' ? 'Carro' : 'Moto';
        void dispatchPushNotification(
          {
            id: `acc-drv-${trip.id}`,
            title: 'Viaje aceptado',
            body: `${assignedFirstName} (${assignedVehicleLabel} · ${registeredAccount.placa}) aceptó el viaje hacia ${trip.destinationName}.`,
            driverName: assignedFirstName,
            plate: registeredAccount.placa,
            pickupName: trip.pickupName,
            timestamp: formatTimeNow(),
            type: 'accepted',
          },
          {
            soundEnabled,
            passengerTamboraEnabled,
            vibrationEnabled,
            onInAppNotify: setBannerNotification,
          }
        );
      } catch (err) {
        void dispatchPushNotification(
          {
            id: `acc-err-${Date.now()}`,
            title: 'No se pudo aceptar el viaje',
            body: 'Otro conductor ya aceptó esta solicitud o cambió de estado.',
            timestamp: formatTimeNow(),
            type: 'info',
          },
          {
            soundEnabled,
            passengerTamboraEnabled,
            vibrationEnabled,
            onInAppNotify: setBannerNotification,
          }
        );
        console.warn('Error al aceptar viaje:', extractFirebaseErrorMessage(err));
      }
    },
    [
      authUser,
      isRegistrationDone,
      isApprovedDriver,
      registeredAccount,
      driverOwnRating,
      soundEnabled,
      passengerTamboraEnabled,
      vibrationEnabled,
    ]
  );

  const handleConfirmArrival = useCallback(async () => {
    const target = currentDriverTripRef.current;
    if (!target) return;
    try {
      await updateLiveTripDriverProgress(target.id, target.pickupCoords, 'arrived');
      void triggerArrivalPush({
        ...target,
        status: 'arrived',
      });
    } catch (err) {
      console.error('Error confirmando llegada:', extractFirebaseErrorMessage(err));
    }
  }, [triggerArrivalPush]);

  const handleStartTrip = useCallback(async () => {
    const target = currentDriverTripRef.current;
    if (!target) return;
    try {
      await updateLiveTripDriverProgress(target.id, liveDriverCoordsRef.current, 'in_progress');
    } catch (err) {
      console.error('Error iniciando viaje:', extractFirebaseErrorMessage(err));
    }
  }, []);

  const handleCompleteTrip = useCallback(async () => {
    const target = currentDriverTripRef.current;
    if (!target || !authUser) return;
    try {
      await updateLiveTripDriverProgress(target.id, liveDriverCoordsRef.current, 'completed');
      persistCompletedTripRecord(target, authUser.uid);
      if (activeTripShareTokenRef.current?.tripId === target.id) {
        void createOrSyncTripShare(
          activeTripShareTokenRef.current.token,
          { ...target, status: 'completed' },
          authUser.uid,
          { isSos: false, active: false }
        );
      }
      setActiveDriverTripStore(null);
      setSosAlert((prev) => {
        if (prev && prev.tripId === target.id) {
          void updateSosAlertInFirestore(prev.id, { active: false });
          return null;
        }
        return prev;
      });
    } catch (err) {
      console.error('Error completando viaje:', extractFirebaseErrorMessage(err));
    }
  }, [authUser, persistCompletedTripRecord]);

  const handleCancelTrip = useCallback(async () => {
    if (!activeTrip) return;
    const cancelledTrip = activeTrip;
    const tripId = cancelledTrip.id;
    try {
      await cancelLiveTrip(tripId);
      if (authUser && activeTripShareTokenRef.current?.tripId === tripId) {
        void createOrSyncTripShare(
          activeTripShareTokenRef.current.token,
          { ...cancelledTrip, status: 'idle' },
          authUser.uid,
          { isSos: false, active: false }
        );
      }
      setSosAlert((prev) => {
        if (prev && prev.tripId === tripId) {
          void updateSosAlertInFirestore(prev.id, { active: false });
          return null;
        }
        return prev;
      });
      setActiveTrip(null);
    } catch (err) {
      console.error('Error cancelando viaje:', extractFirebaseErrorMessage(err));
    }
  }, [activeTrip, authUser]);

  const handleSendTripMessage = useCallback(
    (tripId: string, sender: TripChatRole, text: string) => {
      const trimmed = text.trim();
      if (!trimmed || !authUser) return;

      const trip =
        activeTrip?.id === tripId
          ? activeTrip
          : currentDriverTrip?.id === tripId
            ? currentDriverTrip
            : null;
      if (!trip || !trip.passengerUid || !trip.driverUid) return;

      const senderName =
        sender === 'passenger'
          ? extractFirstName(trip.passengerName, 'Pasajero')
          : extractFirstName(trip.driver?.name, 'Conductor');

      void sendLiveTripMessage({
        tripId,
        passengerUid: trip.passengerUid,
        driverUid: trip.driverUid,
        senderUid: authUser.uid,
        senderRole: sender,
        senderName,
        text: trimmed,
      }).catch((err) => {
        console.error('Error enviando mensaje:', extractFirebaseErrorMessage(err));
      });
    },
    [authUser, activeTrip, currentDriverTrip]
  );

  const handleAcknowledgeChatMessages = useCallback((keys: string[]): boolean => {
    let hasNew = false;
    for (const key of keys) {
      if (!heardChatKeysRef.current.has(key)) {
        heardChatKeysRef.current.add(key);
        hasNew = true;
      }
    }
    return hasNew;
  }, []);

  const handleSelectPaymentMethod = useCallback(
    (method: PaymentMethodType) => {
      setPaymentMethod(method);
      if (method === 'efectivo') {
        setPaymentRequiredForTrip(false);
      }
      if (authUser && registeredAccount) {
        void updateUserPaymentPreference(authUser.uid, method).catch(() => {});
      }
    },
    [authUser, registeredAccount]
  );

  const handleSavePaymentCard = useCallback(
    async (cardInput: AccountPaymentCardInput) => {
      const accountOwnerName = (registeredAccount?.nombre || authUser?.displayName || '').trim();
      if (!doesHolderMatchAccount(cardInput.holder, accountOwnerName)) {
        throw new Error(
          `El titular de la forma de pago debe ser el titular de tu cuenta FOKE Drivers (${accountOwnerName || 'cuenta sin nombre'}).`
        );
      }

      if (cardInput.saveToAccount) {
        if (!canRequestTrips || !authUser) {
          setAccountGatePrompt('save_card');
          throw new Error('Necesitas una cuenta FOKE Drivers registrada para guardar esta tarjeta.');
        }
        await savePaymentMethodToFirestore(
          authUser.uid,
          accountOwnerName,
          {
            id: cardInput.id,
            brand: cardInput.brand,
            last4: cardInput.last4,
            expiry: cardInput.expiry,
            holder: accountOwnerName,
            isDefault: true,
          },
          savedCards
        );
        if (cardInput.id) {
          setSessionCards((prev) => prev.filter((c) => c.id !== cardInput.id));
        }
        setSessionCards((prev) => prev.map((c) => ({ ...c, isDefault: false })));
      } else {
        const wasSavedInFirestore = Boolean(
          cardInput.id && savedCards.some((c) => c.id === cardInput.id && c.isSavedInAccount)
        );
        if (wasSavedInFirestore && authUser && cardInput.id) {
          await deletePaymentMethodFromFirestore(authUser.uid, cardInput.id);
        }

        const localId =
          cardInput.id && !wasSavedInFirestore ? cardInput.id : `session-card-${Date.now()}`;
        const localCard: PaymentCard = {
          id: localId,
          brand: cardInput.brand,
          last4: cardInput.last4,
          expiry: cardInput.expiry,
          holder: accountOwnerName,
          isDefault: true,
          isSavedInAccount: false,
        };
        setSessionCards((prev) => [
          localCard,
          ...prev.filter((c) => c.id !== localId).map((c) => ({ ...c, isDefault: false })),
        ]);
      }

      setPaymentRequiredForTrip(false);
    },
    [authUser, canRequestTrips, registeredAccount?.nombre, savedCards]
  );

  const handleDeletePaymentCard = useCallback(
    async (cardId: string) => {
      const isSaved = savedCards.some((c) => c.id === cardId);
      if (isSaved && authUser) {
        await deletePaymentMethodFromFirestore(authUser.uid, cardId);
      }
      setSessionCards((prev) => prev.filter((c) => c.id !== cardId));
    },
    [authUser, savedCards]
  );

  const handleSelectDefaultCard = useCallback(
    async (cardId: string) => {
      const isSaved = savedCards.some((c) => c.id === cardId);
      if (isSaved && authUser) {
        await setDefaultPaymentMethodInFirestore(authUser.uid, cardId, savedCards);
        setSessionCards((prev) => prev.map((c) => ({ ...c, isDefault: false })));
        return;
      }

      setSessionCards((prev) => prev.map((c) => ({ ...c, isDefault: c.id === cardId })));
      if (authUser && savedCards.some((c) => c.isDefault)) {
        await setDefaultPaymentMethodInFirestore(authUser.uid, '__none__', savedCards).catch(
          () => {}
        );
      }
    },
    [authUser, savedCards]
  );

  const handleTestArrivalPush = () => {
    triggerArrivalVibrationAnimation();
    const resolvedPickup = pickupText || 'República Dominicana';
    const driverName = extractFirstName(driverPrimaryProfile?.name, 'Conductor');
    const vehicleLabel = vehicleType === 'moto' ? 'Moto' : 'Carro';
    void dispatchPushNotification(
      {
        id: `test-${Date.now()}`,
        title: '¡Tu conductor ha llegado al punto!',
        body: `${driverName} (${vehicleLabel}) te espera en ${resolvedPickup}.`,
        driverName,
        vehicleLabel,
        plate: driverPrimaryProfile?.plate,
        pickupName: resolvedPickup,
        timestamp: formatTimeNow(),
        type: 'arrival',
      },
      {
        soundEnabled,
        passengerTamboraEnabled,
        vibrationEnabled,
        onInAppNotify: setBannerNotification,
      }
    );
  };

  // Auto-open the guided spotlight tour the very first time a new user visits the home map
  useEffect(() => {
    if (!authReady || hasCheckedInitialTourRef.current || publicShareToken) return;
    if (authUser && registeredAccount === null && !authFirestoreError) return;
    hasCheckedInitialTourRef.current = true;
    try {
      const seen = window.localStorage.getItem(WELCOME_TUTORIAL_STORAGE_KEY);
      if (!seen && (!authUser || !isRegistrationDone)) {
        setShowWelcomeTutorial(true);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [
    authReady,
    authUser,
    registeredAccount,
    authFirestoreError,
    isRegistrationDone,
    publicShareToken,
  ]);

  // Auto-route approved drivers into conductor mode once on startup; guests & passengers stay on Mapa ('pasajero')
  useEffect(() => {
    if (!authReady || hasAutoRoutedInitialRef.current) return;
    if (authUser && isRegistrationDone) {
      hasAutoRoutedInitialRef.current = true;
      const initialMode: AccountType = isApprovedDriver ? 'conductor' : 'pasajero';
      setAppMode(initialMode);
      if (isApprovedDriver && (activeTab === 'pasajero' || activeTab === 'registro')) {
        setActiveTab('conductor');
      }
    }
  }, [authReady, authUser, isRegistrationDone, isApprovedDriver, activeTab]);

  // Strict guard: never allow registered passenger accounts onto driver tabs or driver mode
  useEffect(() => {
    if (!canViewDriverMode) {
      if (appMode !== 'pasajero') {
        setAppMode('pasajero');
      }
      if (
        activeTab === 'conductor' ||
        activeTab === 'descubrir' ||
        activeTab === 'ganancias' ||
        activeTab === 'buzon'
      ) {
        setActiveTab('pasajero');
      }
    }
  }, [canViewDriverMode, appMode, activeTab]);

  // Collapse expanded map automatically when navigating off Inicio views
  useEffect(() => {
    if (activeTab !== 'pasajero' && activeTab !== 'conductor' && isMapExpanded) {
      setIsMapExpanded(false);
    }
  }, [activeTab, isMapExpanded]);

  const isAuthorizedAdmin = authReady && isAuthorizedAdminUser(authUser);

  // Strict admin isolation: nobody except the verified owner account can stay on the Admin tab
  useEffect(() => {
    if (authReady && activeTab === 'admin' && !isAuthorizedAdmin) {
      setActiveTab(effectiveAppMode === 'conductor' ? 'conductor' : 'pasajero');
    }
  }, [authReady, activeTab, isAuthorizedAdmin, effectiveAppMode]);

  const handleLogoTap = useCallback(() => {
    if (!isAuthorizedAdmin) return;
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current !== null) {
      window.clearTimeout(logoTapTimerRef.current);
    }
    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
      setIsMapExpanded(false);
      setActiveTab('admin');
      return;
    }
    logoTapTimerRef.current = window.setTimeout(() => {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
    }, 2500);
  }, [isAuthorizedAdmin]);

  const handleSwitchAppMode = useCallback(
    (nextMode: AccountType) => {
      if (nextMode === 'conductor' && !canViewDriverMode) return;
      setAppMode(nextMode);
      setIsMapExpanded(false);
      setShowDriverConnectNotice(false);
      setActiveTab(nextMode === 'conductor' ? 'conductor' : 'pasajero');
    },
    [canViewDriverMode]
  );

  const handleToggleDriverOnline = useCallback(() => {
    if (!isApprovedDriver) {
      setShowDriverConnectNotice(true);
      return;
    }
    setShowDriverConnectNotice(false);
    setIsDriverOnline((prev) => !prev);
  }, [isApprovedDriver]);

  const handleSignOutUser = useCallback(async () => {
    if (authUser && isApprovedDriver) {
      await removeOnlineDriverPresence(authUser.uid);
    }
    setDriverUpgradeFlow(false);
    setIsMapExpanded(false);
    setAppMode('pasajero');
    setDriverReviewInbox([]);
    setActiveTrip(null);
    setActiveDriverTripStore(null);
    setSearchingTrips([]);
    await signOutFirebase();
    setActiveTab('pasajero');
  }, [authUser, isApprovedDriver]);

  const isRegistered = isRegistrationDone;
  const activeUserName = registeredAccount?.nombre || null;
  const activeUserPhone = registeredAccount?.telefono || null;
  const activeUserEmail = registeredAccount?.email || null;
  const activeUserPhotoUrl = registeredAccount
    ? registeredAccount.foto || authUser?.photoURL || undefined
    : undefined;
  const activeUserRating: number | null =
    registeredAccount?.rol === 'conductor' ? driverOwnRating : null;

  // Keep screen awake during online driver shifts or active rides
  const shouldKeepWakeLock =
    (isApprovedDriver && isDriverOnline) ||
    Boolean(
      activeTrip &&
        activeTrip.status !== 'idle' &&
        activeTrip.status !== 'completed'
    ) ||
    Boolean(currentDriverTrip && currentDriverTrip.status !== 'completed');

  useEffect(() => {
    if (!shouldKeepWakeLock || typeof navigator === 'undefined') return;
    const wakeLockApi = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }
    ).wakeLock;
    if (!wakeLockApi) return;

    let released = false;
    let sentinel: { release: () => Promise<void> } | null = null;

    const acquire = async () => {
      try {
        if (released || document.visibilityState !== 'visible') return;
        sentinel = await wakeLockApi.request('screen');
      } catch {
        // Wake lock permission or battery saver fallback ignored
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      released = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [shouldKeepWakeLock]);

  const handleAddSavedPlace = useCallback(
    async (place: Omit<SavedPlace, 'id'>) => {
      if (!canRequestTrips || !authUser) {
        setAccountGatePrompt('save_place');
        throw new Error('Necesitas una cuenta FOKE Drivers registrada para guardar lugares.');
      }
      await saveUserPlace(authUser.uid, place);
    },
    [authUser, canRequestTrips]
  );

  const handleDeleteSavedPlace = useCallback(
    async (placeId: string) => {
      if (!authUser) return;
      await deleteUserPlace(authUser.uid, placeId);
    },
    [authUser]
  );

  const handleCreateOrGetShareUrl = useCallback(
    async (trip: TripRequest): Promise<string> => {
      const existing = activeTripShareTokenRef.current;
      const shareToken =
        existing && existing.tripId === trip.id
          ? existing.token
          : generateSecureShareToken();
      activeTripShareTokenRef.current = { tripId: trip.id, token: shareToken };

      const ownerUid = authUser?.uid || trip.passengerUid || trip.driverUid || '';
      if (ownerUid) {
        await createOrSyncTripShare(shareToken, trip, ownerUid, {
          isSos: Boolean(sosAlert && sosAlert.tripId === trip.id),
          active: trip.status !== 'completed' && trip.status !== 'idle',
        });
      }
      return `${window.location.origin}/?seguir=${encodeURIComponent(shareToken)}`;
    },
    [authUser?.uid, sosAlert]
  );

  const handleDeactivateSos = useCallback(() => {
    setSosAlert((prev) => {
      if (!prev) return null;
      void updateSosAlertInFirestore(prev.id, { active: false });
      const tracked =
        activeTrip?.id === prev.tripId
          ? activeTrip
          : currentDriverTrip?.id === prev.tripId
            ? currentDriverTrip
            : null;
      if (prev.shareToken && tracked && authUser) {
        void createOrSyncTripShare(prev.shareToken, tracked, authUser.uid, {
          isSos: false,
          active: tracked.status !== 'completed' && tracked.status !== 'idle',
        });
      }
      return null;
    });
  }, [activeTrip, currentDriverTrip, authUser]);

  const handleTriggerSos = useCallback(
    (role: TripChatRole, trip: TripRequest) => {
      if (vibrationEnabled) {
        triggerDeviceVibration([280, 90, 280, 90, 340]);
      }
      if (soundEnabled) {
        playSosAlertTone();
      }
      const existingShare = activeTripShareTokenRef.current;
      const shareToken =
        existingShare && existingShare.tripId === trip.id
          ? existingShare.token
          : generateSecureShareToken();
      activeTripShareTokenRef.current = { tripId: trip.id, token: shareToken };

      const liveCoords = trip.driver?.coords ?? trip.pickupCoords;
      const alertId = `sos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const trackingUrl = `${window.location.origin}/?seguir=${encodeURIComponent(shareToken)}&sos=1`;

      if (authUser) {
        void createOrSyncTripShare(shareToken, trip, authUser.uid, {
          isSos: true,
          active: true,
        });
        void createSosAlertInFirestore({
          alertId,
          trip,
          triggeredByUid: authUser.uid,
          role,
          liveCoords,
          shareToken,
        });
      }

      setSosAlert({
        id: alertId,
        tripId: trip.id,
        role,
        triggeredAt: formatTimeNow(),
        triggeredTimestampMs: Date.now(),
        liveCoords,
        trackingUrl,
        shareToken,
        isModalOpen: true,
      });
    },
    [authUser, soundEnabled, vibrationEnabled]
  );

  // Sync ongoing live trip GPS/status to any shared tracking link & active SOS alert
  useEffect(() => {
    if (!authUser) return;
    const shareEntry = activeTripShareTokenRef.current;
    const activeSos = sosAlert;

    const candidateTrips = [activeTrip, currentDriverTrip].filter(
      (t): t is TripRequest => Boolean(t)
    );

    if (shareEntry) {
      const tracked = candidateTrips.find((t) => t.id === shareEntry.tripId);
      if (tracked) {
        void createOrSyncTripShare(shareEntry.token, tracked, authUser.uid, {
          isSos: Boolean(activeSos && activeSos.tripId === tracked.id),
          active: tracked.status !== 'completed' && tracked.status !== 'idle',
        });
      }
    }

    if (activeSos) {
      const trackedSosTrip = candidateTrips.find((t) => t.id === activeSos.tripId);
      if (trackedSosTrip) {
        const nextCoords = trackedSosTrip.driver?.coords ?? trackedSosTrip.pickupCoords;
        if (
          Math.abs(nextCoords.lat - activeSos.liveCoords.lat) > 0.00005 ||
          Math.abs(nextCoords.lng - activeSos.liveCoords.lng) > 0.00005
        ) {
          setSosAlert((prev) =>
            prev && prev.id === activeSos.id ? { ...prev, liveCoords: nextCoords } : prev
          );
          void updateSosAlertInFirestore(activeSos.id, {
            lat: nextCoords.lat,
            lng: nextCoords.lng,
          });
        }
      }
    }
  }, [authUser, activeTrip, currentDriverTrip, sosAlert]);

  const sosTrip = useMemo(() => {
    if (!sosAlert) return null;
    if (activeTrip && activeTrip.id === sosAlert.tripId) return activeTrip;
    if (currentDriverTrip && currentDriverTrip.id === sosAlert.tripId) return currentDriverTrip;
    return null;
  }, [sosAlert, activeTrip, currentDriverTrip]);

  const handleCloseWelcomeTutorial = useCallback(() => {
    setShowWelcomeTutorial(false);
    try {
      window.localStorage.setItem(WELCOME_TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, []);

  const isInicioScreen =
    activeTab === 'pasajero' || (canViewDriverMode && activeTab === 'conductor');

  const activeDriverPromotions = useMemo<DriverPromotion[]>(() => {
    if (driverQueue.length >= 2) {
      return [
        {
          id: 'dynamic-demand-surge',
          title: 'Tarifa dinámica por alta demanda',
          subtitle: `${driverQueue.length} solicitudes activas disponibles cerca de ti`,
          badge: '1.2x',
          kind: 'dinamica',
        },
      ];
    }
    return [];
  }, [driverQueue.length]);

  const hasActiveDriverPromotion = activeDriverPromotions.length > 0;

  useEffect(() => {
    if (activeTab === 'descubrir' && !hasActiveDriverPromotion) {
      setActiveTab('conductor');
    }
  }, [activeTab, hasActiveDriverPromotion]);

  useEffect(() => {
    if (isApprovedDriver) {
      setShowDriverConnectNotice(false);
    }
  }, [isApprovedDriver]);

  const buzonUnreadCount =
    driverReviewInbox.length +
    driverQueue.filter((r) => driverFilterVehicle === 'all' || r.vehicleType === driverFilterVehicle)
      .length;

  if (publicShareToken) {
    return (
      <PublicTrackingScreen
        shareToken={publicShareToken}
        initialSosParam={publicShareSosParam}
        onExitTracking={() => {
          setPublicShareToken(null);
          try {
            window.history.replaceState({}, '', window.location.pathname);
          } catch {
            // Ignore history replacement failures
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#060709] text-slate-900 dark:text-slate-50 flex flex-col transition-colors duration-200">

        {/* Arrival & Driver Review Push Notification Overlay Banner */}
        <PushBanner
          notification={bannerNotification}
          onDismiss={() => setBannerNotification(null)}
          onAction={
            bannerNotification?.type === 'geofence_match'
              ? () => {
                  setAppMode('conductor');
                  setActiveTab('conductor');
                }
              : bannerNotification?.type === 'driver_approved'
                ? isApprovedDriver
                  ? () => {
                      setAppMode('conductor');
                      setActiveTab('conductor');
                    }
                  : undefined
                : bannerNotification?.type === 'driver_rejected'
                  ? activeTab !== 'registro'
                    ? () => {
                        setDriverUpgradeFlow(false);
                        setRegistrationRoleIntent('conductor');
                        setActiveTab('registro');
                      }
                    : undefined
                  : activeTab !== 'pasajero'
                    ? () => {
                        setAppMode('pasajero');
                        setActiveTab('pasajero');
                      }
                    : undefined
          }
        />

        {/* Top Logo Header for non-Inicio screens: 100% large edge-to-edge FOKE logo */}
        {!isInicioScreen && (
          <header className="mx-3 mt-2.5 h-[184px] sm:h-[208px] rounded-2xl bg-white border border-slate-200 dark:border-white/15 shadow-sm overflow-hidden flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={handleLogoTap}
              aria-label="Logo FOKE Drivers"
              className="w-full h-full flex items-center justify-center p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1ECBE1] cursor-pointer"
            >
              <FokeBrandMark className="w-full h-full" />
            </button>
          </header>
        )}

        {/* Persistent Active SOS Emergency Strip when minimized */}
        {sosAlert && sosTrip && (
          <SosActiveBanner
            sosAlert={sosAlert}
            onOpenModal={() =>
              setSosAlert((prev) => (prev ? { ...prev, isModalOpen: true } : null))
            }
            onDeactivate={handleDeactivateSos}
          />
        )}

        {/* Active Screen */}
        <main
          className={`flex-1 ${
            isArrivalVibrating ? 'animate-[deviceVibrate_760ms_ease-out]' : ''
          }`}
        >
          {(activeTab === 'pasajero' || activeTab === 'actividades' || activeTab === 'opciones') && (
              <PassengerScreen
                activeView={activeTab}
                isMapExpanded={isMapExpanded}
                onToggleMapExpand={() => setIsMapExpanded((prev) => !prev)}
                onLogoTap={handleLogoTap}
                onOpenSafetyShield={() => setIsSafetyModalOpen(true)}
                onOpenFilters={() => setIsFilterModalOpen(true)}
                onSelectPassengerTab={(tab) => setActiveTab(tab)}
                canUseDriverMode={isApprovedDriver}
                isRegisteredAccount={canRequestTrips}
                onOpenRegistration={() => {
                  setDriverUpgradeFlow(false);
                  setRegistrationRoleIntent('pasajero');
                  setActiveTab('registro');
                }}
                passengerName={activeUserName}
                pickupText={pickupText}
                pickupCoords={pickupCoords}
                selectedPickupNeighborhoodId={selectedPickupNeighborhoodId}
                destinationText={destinationText}
                destinationCoords={destinationCoords}
                selectedNeighborhoodId={selectedNeighborhoodId}
                frequentDestinations={frequentDestinations}
                vehicleType={vehicleType}
                driverVehicleFilter={driverVehicleFilter}
                driverAvailabilityCounts={driverAvailabilityCounts}
                paymentMethod={paymentMethod}
                hasActiveCard={cards.length > 0}
                estimatedKm={estimatedKm}
                estimatedMin={estimatedMin}
                drivers={filteredDriversForPassenger}
                activeTrip={activeTripWithMessages}
                tripHistory={tripHistory}
                notificationPermission={notifPermission}
                onEnablePush={handleEnablePush}
                onChangeDriverVehicleFilter={handleChangeDriverVehicleFilter}
                onChangePickupText={(text) => {
                  setPickupText(text);
                  if (!text.trim()) {
                    setPickupAddress('');
                    setPickupCoords(null);
                    setSelectedPickupNeighborhoodId(null);
                  }
                }}
                onSelectPickup={handleSelectPickup}
                onClearPickup={handleClearPickup}
                onUseCurrentLocation={handleUseCurrentLocation}
                onChangeDestinationText={setDestinationText}
                onSelectDestination={handleSelectDestination}
                onClearDestination={handleClearDestination}
                onSelectVehicle={handleSelectPassengerVehicle}
                onOpenPayments={() => {
                  setPaymentRequiredForTrip(false);
                  setActiveTab('pagos');
                }}
                onRequestTrip={handleRequestTrip}
                onCancelTrip={handleCancelTrip}
                onRateTrip={(stars) => {
                  setActiveTrip((prev) => (prev ? { ...prev, rating: stars } : prev));
                  if (activeTrip) {
                    setTripHistory((prev) =>
                      prev.map((item) =>
                        item.id === activeTrip.id ? { ...item, rating: stars } : item
                      )
                    );
                    if (authUser && registeredAccount) {
                      void rateLiveTrip(activeTrip.id, stars).catch(() => {});
                      void updateCompletedTripRating(authUser.uid, activeTrip.id, stars).catch(
                        () => {}
                      );
                      if (activeTrip.driverUid) {
                        void submitDriverTripRating({
                          tripId: activeTrip.id,
                          passengerUid: authUser.uid,
                          driverUid: activeTrip.driverUid,
                          rating: stars,
                        });
                      }
                    }
                  }
                }}
                onResetCompletedTrip={() => {
                  if (activeTrip) {
                    dismissCompletedLiveTrip(activeTrip.id);
                    if (activeTrip.status === 'completed') {
                      void deleteLiveTrip(activeTrip.id);
                    }
                  }
                  setActiveTrip(null);
                  handleClearDestination();
                }}
                onGoToDriverTab={() => {
                  if (isApprovedDriver) {
                    setAppMode('conductor');
                    setActiveTab('conductor');
                  }
                }}
                onRouteComputed={handleRouteComputed}
                soundEnabled={soundEnabled}
                onAcknowledgeIncoming={handleAcknowledgeChatMessages}
                onSendMessage={(text) => {
                  if (activeTrip) {
                    handleSendTripMessage(activeTrip.id, 'passenger', text);
                  }
                }}
                isSosActive={Boolean(sosAlert && activeTrip && sosAlert.tripId === activeTrip.id)}
                onTriggerSos={() => {
                  if (activeTrip) {
                    handleTriggerSos('passenger', activeTrip);
                  }
                }}
                onOpenSosOverlay={() =>
                  setSosAlert((prev) => (prev ? { ...prev, isModalOpen: true } : null))
                }
                onCreateShareUrl={handleCreateOrGetShareUrl}
              />
            )}

          {(activeTab === 'conductor' ||
            activeTab === 'descubrir' ||
            activeTab === 'ganancias' ||
            activeTab === 'buzon') &&
            canViewDriverMode && (
              <DriverScreen
                activeView={activeTab}
                isMapExpanded={isMapExpanded}
                onToggleMapExpand={() => setIsMapExpanded((prev) => !prev)}
                onLogoTap={handleLogoTap}
                onOpenSafetyShield={() => setIsSafetyModalOpen(true)}
                onOpenFilters={() => setIsFilterModalOpen(true)}
                onSelectDriverTab={(tab) => setActiveTab(tab)}
                filterVehicle={driverFilterVehicle}
                onChangeFilterVehicle={setDriverFilterVehicle}
                isOnline={isApprovedDriver && isDriverOnline}
                driverApprovalStatus={
                  registeredAccount?.rol === 'conductor' ? registeredAccount.status : null
                }
                isRegisteredDriverAccount={Boolean(
                  canRequestTrips && registeredAccount?.rol === 'conductor'
                )}
                showConnectNotice={showDriverConnectNotice}
                onDismissConnectNotice={() => setShowDriverConnectNotice(false)}
                onOpenDriverRegistration={() => {
                  setShowDriverConnectNotice(false);
                  setDriverUpgradeFlow(true);
                  setRegistrationRoleIntent('conductor');
                  setActiveTab('registro');
                }}
                onSwitchToPassenger={() => handleSwitchAppMode('pasajero')}
                promotions={activeDriverPromotions}
                geofence={driverGeofence}
                isGeofenceModalOpen={isGeofenceModalOpen}
                onOpenGeofenceModal={() => {
                  setIsPickingGeofenceCenter(false);
                  setIsGeofenceModalOpen(true);
                }}
                onCloseGeofenceModal={() => setIsGeofenceModalOpen(false)}
                onUpdateGeofence={handleUpdateDriverGeofence}
                isPickingGeofenceCenter={isPickingGeofenceCenter}
                onTogglePickGeofenceCenter={(picking) => setIsPickingGeofenceCenter(picking)}
                onUseGpsForGeofence={handleUseGpsForGeofence}
                todayEarningsRD={driverWeeklySummary.todayEarningsRD}
                accumulatedEarningsRD={driverWeeklySummary.totalEarningsRD}
                completedTripsCount={driverWeeklySummary.todayCompletedCount}
                totalCompletedTripsCount={driverWeeklySummary.totalCompletedTrips}
                driverProfile={driverPrimaryProfile}
                pendingRequests={driverQueue}
                activeDriverTrip={currentDriverTrip}
                allDrivers={drivers}
                monthlyUsage={driverWeeklySummary.weeklyMetrics}
                monthlySavedRD={Math.max(monthlySavedRD, driverWeeklySummary.totalSavedRD)}
                reviewNotifications={driverReviewInbox}
                onToggleOnline={handleToggleDriverOnline}
                onAcceptTrip={handleAcceptTripAsDriver}
                onRejectTrip={(id) =>
                  setRejectedTripIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
                }
                onConfirmArrival={handleConfirmArrival}
                onStartTrip={handleStartTrip}
                onCompleteTrip={handleCompleteTrip}
                soundEnabled={soundEnabled}
                driverBirdSoundEnabled={driverBirdSoundEnabled}
                onAcknowledgeIncoming={handleAcknowledgeChatMessages}
                onSendMessage={(text) => {
                  if (currentDriverTrip) {
                    handleSendTripMessage(currentDriverTrip.id, 'driver', text);
                  }
                }}
                isSosActive={Boolean(
                  sosAlert && currentDriverTrip && sosAlert.tripId === currentDriverTrip.id
                )}
                onTriggerSos={() => {
                  if (currentDriverTrip) {
                    handleTriggerSos('driver', currentDriverTrip);
                  }
                }}
                onOpenSosOverlay={() =>
                  setSosAlert((prev) => (prev ? { ...prev, isModalOpen: true } : null))
                }
              />
            )}

          {activeTab === 'pagos' && (
            <PaymentsScreen
              selectedMethod={paymentMethod}
              cards={cards}
              transactions={transactions}
              accountHolderName={activeUserName}
              isAuthenticatedAccount={Boolean(authUser)}
              requireCardNotice={paymentRequiredForTrip}
              onSelectMethod={handleSelectPaymentMethod}
              onSelectDefaultCard={handleSelectDefaultCard}
              onSaveCard={handleSavePaymentCard}
              onDeleteCard={handleDeletePaymentCard}
              onBackToMap={() => {
                setPaymentRequiredForTrip(false);
                setActiveTab(effectiveAppMode === 'conductor' ? 'conductor' : 'pasajero');
              }}
            />
          )}

          {activeTab === 'perfil' && (
            <ProfileScreen
              passengerName={activeUserName}
              passengerPhone={activeUserPhone}
              passengerEmail={activeUserEmail}
              passengerPhotoUrl={activeUserPhotoUrl}
              passengerSector={registeredAccount?.sector}
              isRegistered={isRegistered}
              registeredAccountType={registeredAccount?.rol}
              reviewStatus={registeredAccount?.status}
              registeredVehicleType={registeredAccount?.tipoVehiculo}
              registeredVehicleModel={registeredAccount?.modeloVehiculo}
              registeredVehicleColor={registeredAccount?.colorVehiculo}
              registeredPlate={registeredAccount?.placa}
              tripsCount={Math.max(userTripsCount, tripHistory.length)}
              rating={activeUserRating}
              tripHistory={tripHistory}
              savedPlaces={savedPlaces}
              notificationPermission={notifPermission}
              soundEnabled={soundEnabled}
              themePreference={themePreference}
              resolvedTheme={resolvedTheme}
              systemTheme={systemTheme}
              systemTimeLabel={systemTimeLabel}
              onChangeThemePreference={setThemePreference}
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              onEnablePush={handleEnablePush}
              onTestArrivalPush={handleTestArrivalPush}
              onSelectSavedPlace={(place) => {
                handleSelectDestination(
                  place.label,
                  place.address,
                  place.coords,
                  place.neighborhoodId
                );
                setAppMode('pasajero');
                setActiveTab('pasajero');
              }}
              onAddSavedPlace={handleAddSavedPlace}
              onDeleteSavedPlace={handleDeleteSavedPlace}
              onOpenTutorial={() => setShowWelcomeTutorial(true)}
              onOpenRegistration={() => {
                setDriverUpgradeFlow(false);
                setRegistrationRoleIntent('pasajero');
                setActiveTab('registro');
              }}
            />
          )}

          {activeTab === 'registro' && (
            <RegistrationScreen
              authUser={authUser}
              authReady={authReady}
              registeredAccount={registeredAccount}
              authFirestoreError={authFirestoreError}
              isSyncingAuthDoc={isSyncingAuthDoc}
              defaultVehicleType={vehicleType}
              driverUpgradeFlow={driverUpgradeFlow}
              initialRoleIntent={registrationRoleIntent}
              onClearDriverUpgradeFlow={() => {
                setDriverUpgradeFlow(false);
                setRegistrationRoleIntent(null);
              }}
              notificationPermission={notifPermission}
              onEnablePush={() => void handleEnablePush()}
              onRetryEnsureUserDoc={
                authUser ? () => void syncAuthUserDocument(authUser) : undefined
              }
              onRegistrationSaved={(savedAcc) => {
                setRegisteredAccount(savedAcc);
                setAuthFirestoreError(null);
                setDriverUpgradeFlow(false);
                setRegistrationRoleIntent(null);
                void trackAnalyticsEvent('registration_completed', {
                  rol: savedAcc.rol,
                  status: savedAcc.status,
                });
                if (savedAcc.rol === 'conductor') {
                  try {
                    window.localStorage.setItem(
                      `foke_driver_review_status_${savedAcc.uid}`,
                      savedAcc.status
                    );
                  } catch {
                    // Ignore storage failures
                  }
                  if (notifPermission === 'default') {
                    void requestNotificationPermission().then(setNotifPermission);
                  }
                }
                if (savedAcc.rol === 'pasajero' && savedAcc.status === 'aprobado') {
                  setAppMode('pasajero');
                  setActiveTab('pasajero');
                }
              }}
              onNavigateTab={setActiveTab}
              isAuthorizedAdmin={isAuthorizedAdmin}
              onOpenAdmin={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'configuracion' && (
            <SettingsScreen
              soundEnabled={soundEnabled}
              driverBirdSoundEnabled={driverBirdSoundEnabled}
              passengerTamboraEnabled={passengerTamboraEnabled}
              vibrationEnabled={vibrationEnabled}
              notificationPermission={notifPermission}
              themePreference={themePreference}
              resolvedTheme={resolvedTheme}
              systemTheme={systemTheme}
              systemTimeLabel={systemTimeLabel}
              defaultVehicleType={vehicleType}
              defaultPaymentMethod={paymentMethod}
              cards={cards}
              accountHolderName={activeUserName}
              isAuthenticatedAccount={canRequestTrips}
              accountRole={registeredAccount?.rol}
              driverApprovalStatus={registeredAccount?.status}
              onStartDriverUpgrade={() => {
                setDriverUpgradeFlow(true);
                setRegistrationRoleIntent('conductor');
                setActiveTab('registro');
              }}
              onPreviewDriverMode={
                canViewDriverMode ? () => handleSwitchAppMode('conductor') : undefined
              }
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              onToggleDriverBirdSound={() => setDriverBirdSoundEnabled((prev) => !prev)}
              onTogglePassengerTambora={() => setPassengerTamboraEnabled((prev) => !prev)}
              onToggleVibration={() => setVibrationEnabled((prev) => !prev)}
              onEnablePush={handleEnablePush}
              onTestArrivalPush={handleTestArrivalPush}
              onChangeThemePreference={setThemePreference}
              onChangeDefaultVehicle={setVehicleType}
              onChangeDefaultPayment={handleSelectPaymentMethod}
              onSelectDefaultCard={handleSelectDefaultCard}
              onSaveCard={handleSavePaymentCard}
              onDeleteCard={handleDeletePaymentCard}
              onOpenTutorial={() => setShowWelcomeTutorial(true)}
              onResetDefaults={() => {
                setSoundEnabled(true);
                setDriverBirdSoundEnabled(true);
                setPassengerTamboraEnabled(true);
                setVibrationEnabled(true);
                setThemePreference('auto');
                setVehicleType('moto');
                handleSelectPaymentMethod('efectivo');
              }}
            />
          )}

          {activeTab === 'admin' && (
            <AdminScreen
              authUser={authUser}
              authReady={authReady}
              onExitAdmin={() =>
                setActiveTab(
                  effectiveAppMode === 'conductor' ? 'conductor' : 'pasajero'
                )
              }
            />
          )}
        </main>

        {/* ALWAYS-VISIBLE FIXED BOTTOM BAR (even when map is expanded):
            PASAJERO:  [ Inicio ] [ Actividades ] [ Opciones ] [ Menú ]
            CONDUCTOR: [ Inicio ] [ Descubrir ] ( Conectarse ) [ Menú ] (Ganancias & Buzón en Menú) */}
        {activeTab !== 'admin' && (
          <nav
            aria-label="Barra de navegación principal"
            className={`fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#080A0E]/95 backdrop-blur-lg border-t border-slate-200 dark:border-white/10 transition-colors ${
              effectiveAppMode === 'conductor' ? 'block' : 'grid grid-cols-4 items-center'
            }`}
          >
            {effectiveAppMode === 'conductor' ? (
              <div className="h-full flex items-center justify-between px-1.5 gap-1">
                <div
                  className={`flex-1 h-full min-w-0 ${
                    hasActiveDriverPromotion ? 'grid grid-cols-2' : 'flex items-center justify-start pl-1'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('conductor')}
                    className={`h-full min-h-[44px] min-w-[68px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                      activeTab === 'conductor'
                        ? 'text-slate-900 dark:text-[#1ECBE1]'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Home className={`w-5 h-5 ${activeTab === 'conductor' ? 'fill-current/15' : ''}`} />
                    <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                      Inicio
                    </span>
                  </button>

                  {hasActiveDriverPromotion && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('descubrir')}
                      className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                        activeTab === 'descubrir'
                          ? 'text-slate-900 dark:text-[#1ECBE1]'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <div className="relative">
                        <Compass className="w-5 h-5" />
                        <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-amber-400" />
                      </div>
                      <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                        Descubrir
                      </span>
                    </button>
                  )}
                </div>

                {/* Centered Conectarse / Desconectarse CTA Button */}
                <button
                  type="button"
                  onClick={handleToggleDriverOnline}
                  aria-pressed={isApprovedDriver && isDriverOnline}
                  className={`shrink-0 h-11 px-4 rounded-full text-white font-display font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg transition-all cursor-pointer ${
                    isApprovedDriver && isDriverOnline
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] shadow-rose-600/30'
                      : 'bg-[#1D63ED] hover:bg-[#1E50C5] shadow-blue-600/30'
                  }`}
                >
                  {isApprovedDriver && isDriverOnline ? (
                    <Power className="w-4 h-4 shrink-0" />
                  ) : (
                    <Disc className="w-4 h-4 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">
                    {isApprovedDriver && isDriverOnline ? 'Desconectarse' : 'Conectarse'}
                  </span>
                </button>

                <div className="flex-1 flex items-center justify-end pr-1 h-full min-w-0">
                  <button
                    type="button"
                    data-tour-target="nav-menu"
                    onClick={() => setIsAppMenuOpen(true)}
                    aria-expanded={isAppMenuOpen}
                    className={`relative min-w-[68px] h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                      isAppMenuOpen || activeTab === 'ganancias' || activeTab === 'buzon'
                        ? 'text-[#0891B2] dark:text-[#1ECBE1]'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <div className="relative">
                      <Menu className="w-5 h-5" />
                      {buzonUnreadCount > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1D63ED] text-white text-[10px] font-bold font-mono-num flex items-center justify-center">
                          {buzonUnreadCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                      Menú
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('pasajero')}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    activeTab === 'pasajero'
                      ? 'text-slate-900 dark:text-[#1ECBE1]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Home className={`w-5 h-5 ${activeTab === 'pasajero' ? 'fill-current/15' : ''}`} />
                  <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                    Inicio
                  </span>
                </button>

                <button
                  type="button"
                  data-tour-target="nav-actividades"
                  onClick={() => setActiveTab('actividades')}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    activeTab === 'actividades'
                      ? 'text-slate-900 dark:text-[#1ECBE1]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Clock className="w-5 h-5" />
                  <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                    Actividades
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('opciones')}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    activeTab === 'opciones'
                      ? 'text-slate-900 dark:text-[#1ECBE1]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-5 h-5" />
                  <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                    Opciones
                  </span>
                </button>

                <button
                  type="button"
                  data-tour-target="nav-menu"
                  onClick={() => setIsAppMenuOpen(true)}
                  aria-expanded={isAppMenuOpen}
                  className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    isAppMenuOpen
                      ? 'text-[#0891B2] dark:text-[#1ECBE1]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Menu className="w-5 h-5" />
                  <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
                    Menú
                  </span>
                </button>
              </>
            )}
          </nav>
        )}
        <OfflineIndicator />

        {/* Bottom Sheet Menu (Cortina que sube de abajo para arriba y baja deslizando) */}
        <AppMenuDrawer
          isOpen={isAppMenuOpen}
          activeTab={activeTab}
          appMode={effectiveAppMode}
          isApprovedDriver={isApprovedDriver}
          canPreviewDriverMode={canViewDriverMode}
          isDriverOnline={isApprovedDriver && isDriverOnline}
          passengerName={activeUserName}
          passengerPhotoUrl={activeUserPhotoUrl}
          isRegistered={isRegistered}
          isMapBlocked={false}
          isAuthorizedAdmin={isAuthorizedAdmin}
          registeredAccountType={registeredAccount?.rol}
          rating={activeUserRating}
          paymentMethod={paymentMethod}
          activeVehicleFilterLabel={
            (effectiveAppMode === 'conductor' ? driverFilterVehicle : driverVehicleFilter) ===
            'moto'
              ? 'Solo Moto'
              : (effectiveAppMode === 'conductor' ? driverFilterVehicle : driverVehicleFilter) ===
                  'carro'
                ? 'Solo Carro'
                : 'Todos'
          }
          driverTodayEarningsRD={driverWeeklySummary.todayEarningsRD}
          buzonUnreadCount={buzonUnreadCount}
          geofenceEnabled={driverGeofence.enabled}
          geofenceRadiusKm={driverGeofence.radiusKm}
          themePreference={themePreference}
          resolvedTheme={resolvedTheme}
          systemTimeLabel={systemTimeLabel}
          onClose={() => setIsAppMenuOpen(false)}
          onSelectTab={(tab) => {
            if (tab === 'registro') {
              setDriverUpgradeFlow(false);
              setRegistrationRoleIntent(null);
            }
            setActiveTab(tab);
          }}
          onSwitchAppMode={handleSwitchAppMode}
          onToggleDriverOnline={handleToggleDriverOnline}
          onOpenGeofence={() => {
            setAppMode('conductor');
            setActiveTab('conductor');
            setIsPickingGeofenceCenter(false);
            setIsGeofenceModalOpen(true);
          }}
          onOpenFilters={() => setIsFilterModalOpen(true)}
          onChangeThemePreference={setThemePreference}
          onOpenTutorial={() => setShowWelcomeTutorial(true)}
          onOpenSupport={() => setIsSupportModalOpen(true)}
          onOpenTerms={() => setIsTermsModalOpen(true)}
          onSignOut={handleSignOutUser}
        />

        {/* Quick Safety Shield Modal (Triggered from top-right Shield icon) */}
        {isSafetyModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Centro de seguridad FOKE"
            onClick={() => setIsSafetyModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                      Escudo de seguridad FOKE
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Protección activa en cada viaje en RD
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSafetyModalOpen(false)}
                  aria-label="Cerrar seguridad"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] p-3 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <p>
                    Todos los conductores son verificados manualmente con cédula, licencia, matrícula y seguro vigente.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] p-3 flex items-start gap-2.5">
                  <PhoneCall className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
                  <p>
                    Ante cualquier emergencia puedes contactar al Sistema Nacional 9-1-1 o activar SOS durante tu viaje.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {((effectiveAppMode === 'pasajero' && activeTrip && activeTrip.status !== 'idle') ||
                  (effectiveAppMode === 'conductor' && currentDriverTrip)) && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetTrip =
                        effectiveAppMode === 'conductor' ? currentDriverTrip : activeTrip;
                      if (targetTrip) {
                        handleTriggerSos(
                          effectiveAppMode === 'conductor' ? 'driver' : 'passenger',
                          targetTrip
                        );
                      }
                      setIsSafetyModalOpen(false);
                    }}
                    className="w-full min-h-[46px] rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-bold cursor-pointer"
                  >
                    Activar alerta SOS ahora
                  </button>
                )}
                <a
                  href="tel:911"
                  className="w-full min-h-[44px] rounded-full bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <PhoneCall className="w-4 h-4 text-[#E11D48]" />
                  Llamar al 9-1-1
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Quick Filters Modal (Triggered from top-right SlidersHorizontal icon) */}
        {isFilterModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filtros de vehículos"
            onClick={() => setIsFilterModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center">
                    <SlidersHorizontal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                      {effectiveAppMode === 'conductor'
                        ? 'Filtrar solicitudes'
                        : 'Filtrar vehículos en el mapa'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Elige ver Todos, Solo Moto o Solo Carro
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterModalOpen(false)}
                  aria-label="Cerrar filtros"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'all',
                      label: 'Todos',
                      count:
                        effectiveAppMode === 'conductor'
                          ? driverQueue.length
                          : driverAvailabilityCounts.all,
                    },
                    {
                      id: 'moto',
                      label: 'Solo Moto',
                      count:
                        effectiveAppMode === 'conductor'
                          ? driverQueue.filter((r) => r.vehicleType === 'moto').length
                          : driverAvailabilityCounts.moto,
                    },
                    {
                      id: 'carro',
                      label: 'Solo Carro',
                      count:
                        effectiveAppMode === 'conductor'
                          ? driverQueue.filter((r) => r.vehicleType === 'carro').length
                          : driverAvailabilityCounts.carro,
                    },
                  ] as const
                ).map((opt) => {
                  const selected =
                    effectiveAppMode === 'conductor'
                      ? driverFilterVehicle === opt.id
                      : driverVehicleFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (effectiveAppMode === 'conductor') {
                          setDriverFilterVehicle(opt.id);
                        } else {
                          handleChangeDriverVehicleFilter(opt.id);
                        }
                        setIsFilterModalOpen(false);
                      }}
                      className={`min-h-[60px] p-2.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1D63ED] text-white border-[#1D63ED]'
                          : 'bg-slate-50 dark:bg-[#090B10] text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <span className="text-xs font-bold">{opt.label}</span>
                      <span className="text-[11px] font-mono-num opacity-85">{opt.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Support Modal */}
        {isSupportModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Soporte FOKE"
            onClick={() => setIsSupportModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                  Soporte FOKE Drivers RD
                </h3>
                <button
                  type="button"
                  onClick={() => setIsSupportModalOpen(false)}
                  aria-label="Cerrar soporte"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  • Para soporte sobre un viaje completado, revisa tu ruta y monto en{' '}
                  <strong>Actividades</strong>.
                </p>
                <p>
                  • Si deseas actualizar tu cédula, licencia o vehículo, ve a{' '}
                  <strong>Menú → Mi registro y documentos</strong>.
                </p>
                <p>
                  • Atención directa en Santo Domingo: soporte@fokedrivers.do
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSupportModalOpen(false)}
                className="w-full min-h-[44px] rounded-full bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}

        {/* Terms & Privacy Modal */}
        {isTermsModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Términos y privacidad FOKE"
            onClick={() => setIsTermsModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                  Términos y Privacidad
                </h3>
                <button
                  type="button"
                  onClick={() => setIsTermsModalOpen(false)}
                  aria-label="Cerrar términos"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  • FOKE DRIVERS protege tus datos personales: tu cédula, teléfono y documentos nunca se muestran a otros usuarios.
                </p>
                <p>
                  • Durante un viaje solo se comparte primer nombre, foto de perfil, tipo de vehículo, placa y calificación.
                </p>
                <p>
                  • Los pagos con tarjeta son opcionales y solo pueden registrarse a nombre del titular de la cuenta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTermsModalOpen(false)}
                className="w-full min-h-[44px] rounded-full bg-[#1D63ED] text-white text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {/* Interactive First-Visit Spotlight Tour (also reopenable from Menú/Perfil/Configuración) */}
        <WelcomeTutorial
          isOpen={showWelcomeTutorial && activeTab !== 'registro' && activeTab !== 'admin'}
          allowDriverMode={canViewDriverMode}
          isApprovedDriver={isApprovedDriver}
          isRegisteredPassenger={Boolean(isRegisteredPassengerOnly)}
          onClose={handleCloseWelcomeTutorial}
          onPreviewTab={(tab) => {
            if (!canViewDriverMode && tab === 'conductor') {
              setAppMode('pasajero');
              setActiveTab('pasajero');
              return;
            }
            if (tab === 'pasajero' && effectiveAppMode !== 'pasajero') {
              setAppMode('pasajero');
            }
            setActiveTab(tab);
          }}
        />

        {/* Essential Action Gate Modal: requires a FOKE Drivers account to request, go online, or accept rides */}
        {accountGatePrompt && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cuenta FOKE Drivers requerida"
            onClick={() => setAccountGatePrompt(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs p-4 flex items-end sm:items-center justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#1D63ED]/12 text-[#1D63ED] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                      {isPendingOrRejectedDriver &&
                      (accountGatePrompt === 'accept_trip' || accountGatePrompt === 'go_online')
                        ? 'Verificación de conductor pendiente'
                        : 'Cuenta FOKE Drivers requerida'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {accountGatePrompt === 'accept_trip'
                        ? 'Aceptar solicitudes de viajes'
                        : accountGatePrompt === 'go_online'
                          ? 'Conectarse en modo Conductor'
                          : accountGatePrompt === 'save_place'
                            ? 'Guardar lugares favoritos'
                            : accountGatePrompt === 'save_card'
                              ? 'Guardar métodos de pago'
                              : 'Solicitar viajes en Moto o Carro'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAccountGatePrompt(null)}
                  aria-label="Cerrar aviso de registro"
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#161A23] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                {!authUser ? (
                  <>
                    <p>
                      Puedes explorar el mapa, zonas y funciones libremente, pero para{' '}
                      <strong>
                        {accountGatePrompt === 'accept_trip'
                          ? 'aceptar solicitudes de viajes'
                          : accountGatePrompt === 'go_online'
                            ? 'conectarte como conductor y recibir solicitudes'
                            : accountGatePrompt === 'save_place'
                              ? 'guardar lugares en tu perfil'
                              : accountGatePrompt === 'save_card'
                                ? 'guardar tu tarjeta en la cuenta'
                                : 'solicitar un viaje'}
                      </strong>{' '}
                      necesitas iniciar sesión y completar tu cuenta FOKE Drivers.
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {accountGatePrompt === 'go_online' || accountGatePrompt === 'accept_trip'
                        ? 'Al completar tu registro de conductor con cédula, licencia y placa, podrás conectarte tras la aprobación.'
                        : 'Tu origen y destino seleccionados en el mapa se mantendrán guardados al regresar.'}
                    </p>
                  </>
                ) : !isRegistrationDone ? (
                  <p>
                    Ya iniciaste sesión, pero te falta completar tu registro FOKE Drivers (nombre, cédula dominicana y verificación) para poder{' '}
                    <strong>
                      {accountGatePrompt === 'accept_trip' || accountGatePrompt === 'go_online'
                        ? 'conectarte y aceptar viajes como conductor'
                        : 'solicitar viajes o guardar datos'}
                    </strong>
                    .
                  </p>
                ) : (
                  <p>
                    Tu registro como conductor está en{' '}
                    <strong>
                      {registeredAccount?.status === 'rechazado'
                        ? 'revisión rechazada (actualiza tu licencia)'
                        : 'revisión por el administrador'}
                    </strong>
                    . Solo conductores verificados y aprobados pueden conectarse y aceptar solicitudes de viajes.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAccountGatePrompt(null)}
                  className="w-full min-h-[46px] rounded-full bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Seguir viendo el mapa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wantsDriverRegistration =
                      accountGatePrompt === 'accept_trip' || accountGatePrompt === 'go_online';
                    setAccountGatePrompt(null);
                    setDriverUpgradeFlow(wantsDriverRegistration);
                    setRegistrationRoleIntent(wantsDriverRegistration ? 'conductor' : 'pasajero');
                    setActiveTab('registro');
                  }}
                  className="w-full min-h-[46px] rounded-full bg-[#1D63ED] hover:bg-[#1552CA] text-white text-xs font-bold cursor-pointer shadow-md"
                >
                  {!authUser
                    ? accountGatePrompt === 'accept_trip' || accountGatePrompt === 'go_online'
                      ? 'Registrarme como conductor'
                      : 'Registrarme / Iniciar sesión'
                    : !isRegistrationDone
                      ? 'Completar registro'
                      : 'Ver estado de registro'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Immediate SOS Emergency Visual Alert & Live Contact Dispatch Overlay */}
        {sosAlert && sosTrip && (
          <SosEmergencyOverlay
            sosAlert={sosAlert}
            trip={sosTrip}
            contacts={
              sosAlert.role === 'passenger'
                ? PASSENGER_EMERGENCY_CONTACTS
                : DRIVER_EMERGENCY_CONTACTS
            }
            onMinimize={() =>
              setSosAlert((prev) => (prev ? { ...prev, isModalOpen: false } : null))
            }
            onDeactivate={handleDeactivateSos}
          />
        )}
      </div>
  );
}
