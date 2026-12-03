import type { Unsubscribe, User } from 'firebase/auth';
import { SDE_CENTER, SDE_NEIGHBORHOODS } from './data/sdeData';
import {
  collectRegistrationFieldErrors,
  getFirstRegistrationError,
  normalizeFullName,
  normalizePlate,
  RegistrationPhotoKey,
  stripNonDigits,
  validateDominicanCedula,
  validateDominicanPhone,
  validateStrictEmail,
} from './utils/registrationValidation';
import {
  AccountType,
  AppInstallRecord,
  AvailableDriverRecord,
  CompletedTripRecord,
  DriverProfile,
  DriverRatingRecord,
  DriverReviewNotificationRecord,
  LatLng,
  PaymentCard,
  PaymentMethodType,
  RegisteredAccount,
  SavedPlace,
  SosAlertRecord,
  TripChatMessage,
  TripChatRole,
  TripRequest,
  TripShareRecord,
  TripStatus,
  UserApprovalStatus,
  VehicleType,
} from './types';

interface CdnFirebaseSdk {
  app: unknown;
  auth: { currentUser: User | null };
  db: unknown;
  storage: unknown;
  analytics?: unknown;
  logEvent?: (analytics: unknown, eventName: string, params?: Record<string, unknown>) => void;
  setUserId?: (analytics: unknown, userId: string | null) => void;
  GoogleAuthProvider: new () => { setCustomParameters: (p: Record<string, string>) => void };
  createUserWithEmailAndPassword: (
    auth: unknown,
    email: string,
    password: string
  ) => Promise<{ user: User }>;
  onAuthStateChanged: (auth: unknown, cb: (user: User | null) => void) => Unsubscribe;
  signInWithEmailAndPassword: (
    auth: unknown,
    email: string,
    password: string
  ) => Promise<{ user: User }>;
  signInWithPopup: (auth: unknown, provider: unknown) => Promise<{ user: User }>;
  signOut: (auth: unknown) => Promise<void>;
  updateProfile: (user: User, data: { displayName?: string; photoURL?: string }) => Promise<void>;
  collection: (db: unknown, ...paths: string[]) => unknown;
  deleteDoc: (docRef: unknown) => Promise<void>;
  doc: (db: unknown, ...paths: string[]) => unknown;
  getDoc: (docRef: unknown) => Promise<unknown>;
  getDocFromServer: (docRef: unknown) => Promise<unknown>;
  limit: (n: number) => unknown;
  onSnapshot: (
    target: unknown,
    onNext: (snap: unknown) => void,
    onErr?: (err: unknown) => void
  ) => Unsubscribe;
  query: (col: unknown, ...constraints: unknown[]) => unknown;
  serverTimestamp: () => unknown;
  setDoc: (docRef: unknown, data: Record<string, unknown>) => Promise<void>;
  updateDoc: (docRef: unknown, data: Record<string, unknown>) => Promise<void>;
  where: (field: string, op: string, value: unknown) => unknown;
  getDownloadURL: (ref: unknown) => Promise<string>;
  storageRef: (storage: unknown, path: string) => unknown;
  uploadString: (
    ref: unknown,
    value: string,
    format: 'data_url',
    metadata?: Record<string, unknown>
  ) => Promise<unknown>;
}

declare global {
  interface Window {
    __FOKE_FIREBASE_CDN__?: CdnFirebaseSdk;
    __FOKE_FIREBASE_READY_PROMISE__?: Promise<CdnFirebaseSdk>;
    __FOKE_FIREBASE_RESOLVE__?: (sdk: CdnFirebaseSdk) => void;
  }
}

export const ADMIN_ROOT_EMAIL = 'britolinaresrobert@gmail.com';

export function isAuthorizedAdminUser(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified === true &&
      user.email?.toLowerCase() === ADMIN_ROOT_EMAIL.toLowerCase()
  );
}

export function detectInstallPlatform(): 'android' | 'ios' | 'desktop' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const ua = window.navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/windows|macintosh|linux|cros/.test(ua)) return 'desktop';
  return 'web';
}

export async function trackAnalyticsEvent(
  eventName: string,
  params?: Record<string, unknown>
): Promise<void> {
  try {
    const sdk = await getCdnFirebase();
    if (sdk.analytics && sdk.logEvent) {
      sdk.logEvent(sdk.analytics, eventName, params);
    }
  } catch {
    // Analytics may be unavailable or blocked by browser privacy tools
  }
}

export async function syncAnalyticsUserId(uid: string | null): Promise<void> {
  try {
    const sdk = await getCdnFirebase();
    if (sdk.analytics && sdk.setUserId) {
      sdk.setUserId(sdk.analytics, uid);
    }
  } catch {
    // Ignore analytics errors
  }
}

export function extractFirstName(fullName?: string | null, fallback = 'Usuario'): string {
  const firstWord = (fullName ?? '').trim().split(/\s+/).filter(Boolean)[0] ?? '';
  return firstWord.slice(0, 40) || fallback;
}

async function getCdnFirebase(): Promise<CdnFirebaseSdk> {
  if (typeof window === 'undefined') {
    throw new Error('Firebase CDN solo está disponible en el navegador.');
  }
  if (window.__FOKE_FIREBASE_CDN__) {
    return window.__FOKE_FIREBASE_CDN__;
  }
  if (!window.__FOKE_FIREBASE_READY_PROMISE__) {
    window.__FOKE_FIREBASE_READY_PROMISE__ = new Promise<CdnFirebaseSdk>((resolve, reject) => {
      if (window.__FOKE_FIREBASE_CDN__) {
        resolve(window.__FOKE_FIREBASE_CDN__);
        return;
      }
      window.__FOKE_FIREBASE_RESOLVE__ = resolve;
      window.setTimeout(() => {
        if (window.__FOKE_FIREBASE_CDN__) {
          resolve(window.__FOKE_FIREBASE_CDN__);
        } else {
          reject(new Error('No se pudo inicializar Firebase SDK desde CDN.'));
        }
      }, 15000);
    });
  }
  return window.__FOKE_FIREBASE_READY_PROMISE__;
}

export const ACCOUNT_LIMITS = {
  uidPattern: /^[a-zA-Z0-9_\-]+$/,
  phonePattern: /^(809|829|849)[0-9]{7}$/,
  cedulaPattern: /^[0-9]{11}$/,
  platePattern: /^[A-Z0-9]{7,8}$/,
  fullNameMin: 10,
  fullNameMax: 80,
  emailMin: 5,
  emailMax: 120,
  phoneMin: 10,
  phoneMax: 10,
  cedulaMin: 11,
  cedulaMax: 11,
  sectorMin: 2,
  sectorMax: 60,
  mediaMaxChars: 155000,
  vehicleModelMin: 2,
  vehicleModelMax: 80,
  vehicleColorMin: 2,
  vehicleColorMax: 40,
  plateMin: 7,
  plateMax: 8,
  liveCapturePattern: /^cam\-[a-zA-Z0-9_\-]+\.jpg$/,
  liveCaptureMin: 8,
  liveCaptureMax: 80,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser =
    typeof window !== 'undefined' ? window.__FOKE_FIREBASE_CDN__?.auth.currentUser : null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractFirebaseErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // Not a JSON-encoded FirestoreErrorInfo
  }
  return raw || 'Error inesperado de Firebase.';
}

async function testConnection(): Promise<void> {
  try {
    const sdk = await getCdnFirebase();
    await sdk.getDocFromServer(sdk.doc(sdk.db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeAuthState(callback: (user: User | null) => void): Unsubscribe {
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase()
    .then((sdk) => {
      if (cancelled) return;
      innerUnsub = sdk.onAuthStateChanged(sdk.auth, callback);
    })
    .catch(() => {
      if (!cancelled) {
        callback(null);
      }
    });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

/**
 * Mandatory post-login Firestore creation:
 * Runs after BOTH Google Sign-In and Email/Password login.
 * Checks users/{user.uid}; if missing, creates it immediately with serverTimestamp().
 */
export async function ensureUserDocumentExists(
  user: User,
  overrideNombre?: string
): Promise<void> {
  if (!user || !ACCOUNT_LIMITS.uidPattern.test(user.uid) || user.uid.length > 128) {
    throw new Error('Identificador de usuario inválido para crear documento en Firestore.');
  }

  const sdk = await getCdnFirebase();
  const path = `users/${user.uid}`;
  const docRef = sdk.doc(sdk.db, 'users', user.uid);

  let existsOnServer = false;
  try {
    const snap = (await sdk.getDocFromServer(docRef)) as { exists: () => boolean };
    existsOnServer = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existsOnServer) {
    return;
  }

  const cleanNombre = (overrideNombre ?? user.displayName ?? '')
    .trim()
    .slice(0, ACCOUNT_LIMITS.fullNameMax);
  const cleanEmail = (user.email ?? '').trim().slice(0, ACCOUNT_LIMITS.emailMax);
  const cleanFoto =
    user.photoURL && user.photoURL.trim().startsWith('https://')
      ? user.photoURL.trim().slice(0, 1500)
      : '';

  const initialDoc: Record<string, unknown> = {
    uid: user.uid,
    nombre: cleanNombre,
    email: cleanEmail,
    telefono: '',
    cedula: '',
    foto: cleanFoto,
    licencia: '',
    matricula: '',
    seguro: '',
    tipoVehiculo: 'moto',
    placa: '',
    rol: 'conductor',
    status: 'pendiente',
    registroCompleto: false,
    fechaRegistro: sdk.serverTimestamp(),
    updatedAt: sdk.serverTimestamp(),
  };

  try {
    await sdk.setDoc(docRef, initialDoc);
    const verifySnap = (await sdk.getDocFromServer(docRef)) as { exists: () => boolean };
    if (!verifySnap.exists()) {
      throw new Error('Firestore no confirmó la creación del documento del usuario.');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const sdk = await getCdnFirebase();
  const provider = new sdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await sdk.signInWithPopup(sdk.auth, provider);
  await ensureUserDocumentExists(result.user);
  return result.user;
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  const sdk = await getCdnFirebase();
  const result = await sdk.signInWithEmailAndPassword(sdk.auth, email.trim(), password);
  await ensureUserDocumentExists(result.user);
  return result.user;
}

export async function registerWithEmailPassword(
  nombre: string,
  email: string,
  password: string
): Promise<User> {
  const sdk = await getCdnFirebase();
  const cleanNombre = nombre.trim().slice(0, ACCOUNT_LIMITS.fullNameMax);
  const result = await sdk.createUserWithEmailAndPassword(sdk.auth, email.trim(), password);
  if (cleanNombre) {
    try {
      await sdk.updateProfile(result.user, { displayName: cleanNombre });
    } catch {
      // Continue cleanly; nombre will be stored directly in Firestore
    }
  }
  await ensureUserDocumentExists(result.user, cleanNombre);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  const sdk = await getCdnFirebase();
  await sdk.signOut(sdk.auth);
}

export interface RegistrationPayloadInput {
  rol: AccountType;
  nombre: string;
  email: string;
  telefono: string;
  cedula: string;
  fechaNacimiento: string;
  sector: string;
  fotoUrl?: string;
  fotoDataUrl?: string;
  fotoCedulaUrl?: string;
  fotoCedulaDataUrl?: string;
  fotoCedulaReversoUrl?: string;
  fotoCedulaReversoDataUrl?: string;
  tipoVehiculo?: VehicleType;
  modeloVehiculo?: string;
  colorVehiculo?: string;
  placa?: string;
  numeroLicencia?: string;
  vencimientoLicencia?: string;
  vencimientoSeguro?: string;
  licenciaUrl?: string;
  licenciaDataUrl?: string;
  matriculaUrl?: string;
  matriculaDataUrl?: string;
  seguroUrl?: string;
  seguroDataUrl?: string;
  fotoVehiculoUrl?: string;
  fotoVehiculoDataUrl?: string;
  liveProfileCaptureId?: string;
}

export interface DuplicateFieldErrors {
  cedula?: string;
  telefono?: string;
  email?: string;
}

async function hashClaimId(
  field: 'cedula' | 'telefono' | 'email',
  normalizedValue: string
): Promise<string> {
  const inputBytes = new TextEncoder().encode(`foke_claim_v1:${field}:${normalizedValue}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', inputBytes);
    const hex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `${field}_${hex}`;
  }
  throw new Error('Tu navegador no soporta verificación criptográfica SHA-256.');
}

export async function checkFieldUniquenessInFirestore(
  uid: string,
  fields: { cedula?: string; telefono?: string; email?: string }
): Promise<DuplicateFieldErrors> {
  const duplicates: DuplicateFieldErrors = {};
  if (!uid || !ACCOUNT_LIMITS.uidPattern.test(uid)) {
    return duplicates;
  }
  const sdk = await getCdnFirebase();

  const checks: Array<{
    key: 'cedula' | 'telefono' | 'email';
    value: string;
    duplicateMsg: string;
  }> = [];

  const cleanCedula = stripNonDigits(fields.cedula ?? '');
  if (cleanCedula && validateDominicanCedula(cleanCedula) === null) {
    checks.push({
      key: 'cedula',
      value: cleanCedula,
      duplicateMsg: 'Esta cédula ya está registrada con otra cuenta',
    });
  }

  const cleanPhone = stripNonDigits(fields.telefono ?? '');
  if (cleanPhone && validateDominicanPhone(cleanPhone) === null) {
    checks.push({
      key: 'telefono',
      value: cleanPhone,
      duplicateMsg: 'Este teléfono ya está registrado con otra cuenta',
    });
  }

  const cleanEmail = (fields.email ?? '').trim().toLowerCase();
  if (cleanEmail && validateStrictEmail(cleanEmail) === null) {
    checks.push({
      key: 'email',
      value: cleanEmail,
      duplicateMsg: 'Este correo ya está registrado con otra cuenta',
    });
  }

  await Promise.all(
    checks.map(async (item) => {
      const claimId = await hashClaimId(item.key, item.value);
      const claimPath = `unique_claims/${claimId}`;
      try {
        const snap = (await sdk.getDocFromServer(
          sdk.doc(sdk.db, 'unique_claims', claimId)
        )) as { exists: () => boolean; data: () => Record<string, unknown> };
        if (snap.exists()) {
          const ownerUid = String(snap.data()?.uid ?? '');
          if (ownerUid && ownerUid !== uid) {
            duplicates[item.key] = item.duplicateMsg;
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, claimPath);
      }
    })
  );

  return duplicates;
}

export function validateRegistrationInput(
  input: RegistrationPayloadInput
): string | null {
  const fieldErrors = collectRegistrationFieldErrors(input);
  return getFirstRegistrationError(fieldErrors);
}

async function shrinkDataUrlForFirestore(
  dataUrl: string,
  maxChars = 65000
): Promise<string> {
  if (dataUrl.length <= maxChars) {
    return dataUrl;
  }
  if (typeof document === 'undefined') {
    return dataUrl.slice(0, maxChars);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('No se pudo optimizar la imagen para guardar.'));
    img.onload = () => {
      const steps: { maxSide: number; quality: number }[] = [
        { maxSide: 420, quality: 0.65 },
        { maxSide: 360, quality: 0.52 },
        { maxSide: 300, quality: 0.42 },
        { maxSide: 250, quality: 0.34 },
        { maxSide: 200, quality: 0.25 },
      ];

      for (const step of steps) {
        const scale = Math.min(1, step.maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, width, height);
        const encoded = canvas.toDataURL('image/jpeg', step.quality);
        if (encoded.length <= maxChars) {
          resolve(encoded);
          return;
        }
      }
      reject(new Error('La imagen excede el tamaño máximo permitido para guardar en Firestore.'));
    };
    img.src = dataUrl;
  });
}

async function uploadUserImageWithFallback(
  uid: string,
  fileKey: RegistrationPhotoKey,
  existingUrl?: string,
  newDataUrl?: string
): Promise<string> {
  const cleanData = (newDataUrl ?? '').trim();
  if (cleanData.startsWith('data:image/')) {
    const sdk = await getCdnFirebase();
    const objectRef = sdk.storageRef(sdk.storage, `users/${uid}/${fileKey}-${Date.now()}.jpg`);

    // Try Firebase Storage first with a bounded timeout; fallback to compressed JPEG in Firestore if Storage is unavailable/unauthorized
    try {
      const storagePromise = (async () => {
        await sdk.uploadString(objectRef, cleanData, 'data_url', {
          contentType: 'image/jpeg',
        });
        return sdk.getDownloadURL(objectRef);
      })();

      const timeoutPromise = new Promise<string>((_, reject) =>
        window.setTimeout(() => reject(new Error('storage-timeout')), 6500)
      );

      const downloadUrl = await Promise.race([storagePromise, timeoutPromise]);
      if (downloadUrl && downloadUrl.startsWith('https://')) {
        return downloadUrl.slice(0, ACCOUNT_LIMITS.mediaMaxChars);
      }
    } catch {
      // Fallback to compressed data URL stored inside the verified Firestore user document
    }

    const compactDataUrl = await shrinkDataUrlForFirestore(cleanData, 65000);
    return compactDataUrl;
  }

  const cleanUrl = (existingUrl ?? '').trim();
  if (
    cleanUrl.startsWith('https://') ||
    cleanUrl.startsWith('http://') ||
    cleanUrl.startsWith('data:image/')
  ) {
    if (cleanUrl.startsWith('data:image/') && cleanUrl.length > 70000) {
      return shrinkDataUrlForFirestore(cleanUrl, 65000);
    }
    return cleanUrl.slice(0, ACCOUNT_LIMITS.mediaMaxChars);
  }

  throw new Error(`Falta subir foto requerida (${fileKey}).`);
}

function normalizeUserDoc(raw: Record<string, unknown>, fallbackUid?: string): RegisteredAccount {
  const rawRol = raw.rol ?? raw.role ?? raw.accountType;
  const rol: AccountType = rawRol === 'pasajero' ? 'pasajero' : 'conductor';

  const rawStatus = raw.status ?? raw.reviewStatus;
  const status: UserApprovalStatus =
    rawStatus === 'aprobado'
      ? 'aprobado'
      : rawStatus === 'rechazado'
        ? 'rechazado'
        : 'pendiente';

  const nombre = String(raw.nombre ?? raw.fullName ?? '');
  const telefono = String(raw.telefono ?? raw.phone ?? '');
  const cedula = String(raw.cedula ?? '');
  const foto = String(raw.foto ?? raw.photoUrl ?? '');
  const fotoCedula =
    typeof raw.fotoCedula === 'string'
      ? raw.fotoCedula
      : typeof raw.docIdentityUrl === 'string'
        ? raw.docIdentityUrl
        : undefined;
  const fotoCedulaReverso =
    typeof raw.fotoCedulaReverso === 'string' ? raw.fotoCedulaReverso : undefined;
  const licencia = String(raw.licencia ?? raw.docLicenseUrl ?? '');
  const matricula = String(raw.matricula ?? raw.docRegistrationUrl ?? '');
  const seguro = String(raw.seguro ?? raw.docInsuranceUrl ?? '');
  const fotoVehiculo =
    typeof raw.fotoVehiculo === 'string' ? raw.fotoVehiculo : undefined;
  const placa = String(raw.placa ?? raw.plate ?? '');
  const tipoVehiculo: VehicleType =
    raw.tipoVehiculo === 'carro' || raw.vehicleType === 'carro' ? 'carro' : 'moto';

  const rawVal =
    raw.validacion && typeof raw.validacion === 'object'
      ? (raw.validacion as Record<string, unknown>)
      : undefined;

  const validacion = rawVal
    ? {
        cedulaValida: Boolean(rawVal.cedulaValida),
        telefonoValido: Boolean(rawVal.telefonoValido),
        documentosCompletos: Boolean(rawVal.documentosCompletos),
        fechaValidacion: rawVal.fechaValidacion,
      }
    : undefined;

  const inferredComplete =
    typeof raw.registroCompleto === 'boolean'
      ? raw.registroCompleto
      : Boolean(
          nombre.trim().length >= 2 &&
            telefono.trim().length >= 7 &&
            cedula.trim().length >= 11 &&
            foto.length >= 10 &&
            (rol === 'pasajero' ||
              (placa.trim().length >= 4 &&
                licencia.length >= 10 &&
                matricula.length >= 10 &&
                seguro.length >= 10))
        );

  return {
    uid: String(raw.uid ?? fallbackUid ?? ''),
    nombre,
    email: String(raw.email ?? ''),
    telefono,
    cedula,
    foto,
    fotoCedula,
    fotoCedulaReverso,
    licencia,
    matricula,
    seguro,
    fotoVehiculo,
    fechaNacimiento:
      typeof raw.fechaNacimiento === 'string' ? raw.fechaNacimiento : undefined,
    numeroLicencia:
      typeof raw.numeroLicencia === 'string' ? raw.numeroLicencia : undefined,
    vencimientoLicencia:
      typeof raw.vencimientoLicencia === 'string' ? raw.vencimientoLicencia : undefined,
    vencimientoSeguro:
      typeof raw.vencimientoSeguro === 'string' ? raw.vencimientoSeguro : undefined,
    tipoVehiculo,
    modeloVehiculo:
      typeof raw.modeloVehiculo === 'string'
        ? raw.modeloVehiculo
        : typeof raw.vehicleModel === 'string'
          ? raw.vehicleModel
          : undefined,
    colorVehiculo:
      typeof raw.colorVehiculo === 'string'
        ? raw.colorVehiculo
        : typeof raw.vehicleColor === 'string'
          ? raw.vehicleColor
          : undefined,
    placa,
    sector: typeof raw.sector === 'string' ? raw.sector : '',
    metodoPago:
      raw.metodoPago === 'tarjeta' || raw.preferredPayment === 'tarjeta'
        ? 'tarjeta'
        : raw.metodoPago === 'efectivo' || raw.preferredPayment === 'efectivo'
          ? 'efectivo'
          : undefined,
    liveProfileCaptureId:
      typeof raw.liveProfileCaptureId === 'string' ? raw.liveProfileCaptureId : undefined,
    rol,
    status,
    registroCompleto: inferredComplete,
    validacion,
    fechaRegistro: raw.fechaRegistro ?? raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function isRegistrationComplete(account: RegisteredAccount | null): boolean {
  if (!account || !account.registroCompleto) return false;
  if (
    account.nombre.trim().length < 2 ||
    account.telefono.trim().length < 7 ||
    account.cedula.trim().length < 11 ||
    account.foto.trim().length < 10
  ) {
    return false;
  }

  if (account.validacion) {
    if (
      !account.validacion.cedulaValida ||
      !account.validacion.telefonoValido ||
      !account.validacion.documentosCompletos ||
      !account.fechaNacimiento ||
      !(account.fotoCedula && account.fotoCedula.trim().length >= 10) ||
      !(account.fotoCedulaReverso && account.fotoCedulaReverso.trim().length >= 10)
    ) {
      return false;
    }
    if (
      account.rol === 'conductor' &&
      (!(account.fotoVehiculo && account.fotoVehiculo.trim().length >= 10) ||
        !account.numeroLicencia ||
        !account.vencimientoLicencia ||
        !account.vencimientoSeguro)
    ) {
      return false;
    }
  }

  if (account.rol === 'conductor') {
    return (
      account.placa.trim().length >= 4 &&
      account.licencia.trim().length >= 10 &&
      account.matricula.trim().length >= 10 &&
      account.seguro.trim().length >= 10
    );
  }

  return true;
}

export function subscribeToUserAccount(
  uid: string,
  onData: (account: RegisteredAccount | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const docRef = sdk.doc(sdk.db, 'users', uid);
    innerUnsub = sdk.onSnapshot(
      docRef,
      (snap) => {
        const snapshot = snap as { exists: () => boolean; data: () => Record<string, unknown> };
        if (!snapshot.exists()) {
          onData(null);
          return;
        }
        onData(normalizeUserDoc(snapshot.data(), uid));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function saveUserAccount(
  uid: string,
  input: RegistrationPayloadInput
): Promise<RegisteredAccount> {
  const normalizedName = normalizeFullName(input.nombre);
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanPhone = stripNonDigits(input.telefono);
  const cleanCedula = stripNonDigits(input.cedula);
  const cleanPlate = normalizePlate(input.placa ?? '');
  const cleanLicenseNumber = stripNonDigits(input.numeroLicencia ?? '');

  const normalizedInput: RegistrationPayloadInput = {
    ...input,
    nombre: normalizedName,
    email: cleanEmail,
    telefono: cleanPhone,
    cedula: cleanCedula,
    placa: cleanPlate,
    numeroLicencia: cleanLicenseNumber,
  };

  const validationError = validateRegistrationInput(normalizedInput);
  if (validationError) {
    throw new Error(validationError);
  }

  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) {
    throw new Error('Identificador de usuario inválido.');
  }

  // Enforce cross-account uniqueness via privacy-preserving SHA-256 claims before uploading/saving
  const duplicates = await checkFieldUniquenessInFirestore(uid, {
    cedula: cleanCedula,
    telefono: cleanPhone,
    email: cleanEmail,
  });
  const firstDuplicate = duplicates.cedula || duplicates.telefono || duplicates.email;
  if (firstDuplicate) {
    throw new Error(firstDuplicate);
  }

  const sdk = await getCdnFirebase();
  const currentAuthUid = sdk.auth.currentUser?.uid;
  if (!currentAuthUid || currentAuthUid !== uid) {
    throw new Error('Tu sesión expiró o no coincide con el usuario autenticado. Inicia sesión nuevamente.');
  }

  const path = `users/${currentAuthUid}`;
  const docRef = sdk.doc(sdk.db, 'users', currentAuthUid);

  let existingFechaRegistro: unknown = null;
  let existingMetodoPago: PaymentMethodType | undefined;
  let prevCedula = '';
  let prevPhone = '';
  let prevEmail = '';
  let wasExistent = false;

  const isFirestoreTimestampLike = (val: unknown): boolean => {
    if (!val || typeof val !== 'object') return false;
    const candidate = val as { toMillis?: unknown; seconds?: unknown };
    return typeof candidate.toMillis === 'function' || typeof candidate.seconds === 'number';
  };

  try {
    const existingSnap = (await sdk.getDocFromServer(docRef)) as {
      exists: () => boolean;
      data: () => Record<string, unknown>;
    };
    if (existingSnap.exists()) {
      wasExistent = true;
      const d = existingSnap.data();
      if (isFirestoreTimestampLike(d?.fechaRegistro)) {
        existingFechaRegistro = d.fechaRegistro;
      }
      if (d?.metodoPago === 'efectivo' || d?.metodoPago === 'tarjeta') {
        existingMetodoPago = d.metodoPago;
      }
      prevCedula = stripNonDigits(String(d?.cedula ?? ''));
      prevPhone = stripNonDigits(String(d?.telefono ?? ''));
      prevEmail = String(d?.email ?? '').trim().toLowerCase();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const [foto, fotoCedula, fotoCedulaReverso] = await Promise.all([
    uploadUserImageWithFallback(currentAuthUid, 'profile', input.fotoUrl, input.fotoDataUrl),
    uploadUserImageWithFallback(
      currentAuthUid,
      'identity',
      input.fotoCedulaUrl,
      input.fotoCedulaDataUrl
    ),
    uploadUserImageWithFallback(
      currentAuthUid,
      'identityBack',
      input.fotoCedulaReversoUrl,
      input.fotoCedulaReversoDataUrl
    ),
  ]);

  let licencia = '';
  let seguro = '';
  let matricula = '';
  let fotoVehiculo = '';
  let modeloVehiculo = '';
  let colorVehiculo = '';
  let placa = '';
  let numeroLicencia = '';
  let vencimientoLicencia = '';
  let vencimientoSeguro = '';
  const tipoVehiculo: VehicleType = input.tipoVehiculo === 'carro' ? 'carro' : 'moto';

  if (input.rol === 'conductor') {
    [licencia, seguro, matricula, fotoVehiculo] = await Promise.all([
      uploadUserImageWithFallback(
        currentAuthUid,
        'license',
        input.licenciaUrl,
        input.licenciaDataUrl
      ),
      uploadUserImageWithFallback(
        currentAuthUid,
        'insurance',
        input.seguroUrl,
        input.seguroDataUrl
      ),
      uploadUserImageWithFallback(
        currentAuthUid,
        'registration',
        input.matriculaUrl,
        input.matriculaDataUrl
      ),
      uploadUserImageWithFallback(
        currentAuthUid,
        'vehicle',
        input.fotoVehiculoUrl,
        input.fotoVehiculoDataUrl
      ),
    ]);
    modeloVehiculo = (input.modeloVehiculo ?? '')
      .trim()
      .slice(0, ACCOUNT_LIMITS.vehicleModelMax);
    colorVehiculo = (input.colorVehiculo ?? '')
      .trim()
      .slice(0, ACCOUNT_LIMITS.vehicleColorMax);
    placa = cleanPlate.slice(0, ACCOUNT_LIMITS.plateMax);
    numeroLicencia = cleanLicenseNumber.slice(0, 30);
    vencimientoLicencia = (input.vencimientoLicencia ?? '').trim().slice(0, 20);
    vencimientoSeguro = (input.vencimientoSeguro ?? '').trim().slice(0, 20);
  }

  const liveCaptureClean = (input.liveProfileCaptureId ?? '')
    .trim()
    .slice(0, ACCOUNT_LIMITS.liveCaptureMax);

  const fullUserDoc: Record<string, unknown> = {
    uid: currentAuthUid,
    nombre: normalizedName.slice(0, ACCOUNT_LIMITS.fullNameMax),
    email: cleanEmail.slice(0, ACCOUNT_LIMITS.emailMax),
    telefono: cleanPhone.slice(0, ACCOUNT_LIMITS.phoneMax),
    cedula: cleanCedula.slice(0, ACCOUNT_LIMITS.cedulaMax),
    fechaNacimiento: input.fechaNacimiento.trim().slice(0, 20),
    foto,
    fotoCedula,
    fotoCedulaReverso,
    licencia,
    matricula,
    seguro,
    fotoVehiculo,
    numeroLicencia,
    vencimientoLicencia,
    vencimientoSeguro,
    tipoVehiculo,
    modeloVehiculo,
    colorVehiculo,
    placa,
    sector: input.sector.trim().slice(0, ACCOUNT_LIMITS.sectorMax),
    rol: input.rol,
    status: input.rol === 'pasajero' ? 'aprobado' : 'pendiente',
    registroCompleto: true,
    validacion: {
      cedulaValida: true,
      telefonoValido: true,
      documentosCompletos: true,
      fechaValidacion: sdk.serverTimestamp(),
    },
    fechaRegistro: existingFechaRegistro ?? sdk.serverTimestamp(),
    updatedAt: sdk.serverTimestamp(),
  };

  if (existingMetodoPago) {
    fullUserDoc.metodoPago = existingMetodoPago;
  }

  if (ACCOUNT_LIMITS.liveCapturePattern.test(liveCaptureClean)) {
    fullUserDoc.liveProfileCaptureId = liveCaptureClean;
  }

  // Reserve SHA-256 unique claims BEFORE finalizing user doc so race conditions fail safely
  const claimPairs: Array<{ field: 'cedula' | 'telefono' | 'email'; value: string; prev: string }> = [
    { field: 'cedula', value: cleanCedula, prev: prevCedula },
    { field: 'telefono', value: cleanPhone, prev: prevPhone },
    { field: 'email', value: cleanEmail, prev: prevEmail },
  ];

  for (const item of claimPairs) {
    const newClaimId = await hashClaimId(item.field, item.value);
    const claimRef = sdk.doc(sdk.db, 'unique_claims', newClaimId);
    const claimSnap = (await sdk.getDocFromServer(claimRef)) as {
      exists: () => boolean;
      data: () => Record<string, unknown>;
    };
    if (claimSnap.exists()) {
      const existingOwner = String(claimSnap.data()?.uid ?? '');
      if (existingOwner !== currentAuthUid) {
        throw new Error(
          item.field === 'cedula'
            ? 'Esta cédula ya está registrada con otra cuenta'
            : item.field === 'telefono'
              ? 'Este teléfono ya está registrado con otra cuenta'
              : 'Este correo ya está registrado con otra cuenta'
        );
      }
    } else {
      await sdk.setDoc(claimRef, {
        id: newClaimId,
        uid: currentAuthUid,
        field: item.field,
        createdAt: sdk.serverTimestamp(),
      });
    }

    if (item.prev && item.prev !== item.value) {
      try {
        const oldClaimId = await hashClaimId(item.field, item.prev);
        await sdk.deleteDoc(sdk.doc(sdk.db, 'unique_claims', oldClaimId));
      } catch {
        // Ignore stale claim cleanup errors
      }
    }
  }

  let savedAccount: RegisteredAccount;
  try {
    await sdk.setDoc(docRef, fullUserDoc);

    const verifySnap = (await sdk.getDocFromServer(docRef)) as {
      exists: () => boolean;
      data: () => Record<string, unknown>;
    };
    if (!verifySnap.exists()) {
      throw new Error('Firestore no confirmó el guardado de tu registro.');
    }

    savedAccount = normalizeUserDoc(verifySnap.data(), currentAuthUid);
    if (!isRegistrationComplete(savedAccount)) {
      throw new Error('El registro guardado en Firestore quedó incompleto. Revisa los campos.');
    }
  } catch (error) {
    handleFirestoreError(
      error,
      wasExistent ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }

  // Remove from available_drivers if re-entering driver review (non-fatal cleanup)
  try {
    await sdk.deleteDoc(sdk.doc(sdk.db, 'available_drivers', currentAuthUid));
  } catch {
    // Ignore if driver wasn't listed in available_drivers
  }

  return savedAccount;
}

export async function deleteUserAccount(uid: string): Promise<void> {
  const sdk = await getCdnFirebase();
  const path = `users/${uid}`;
  try {
    const docRef = sdk.doc(sdk.db, 'users', uid);
    try {
      const snap = (await sdk.getDocFromServer(docRef)) as {
        exists: () => boolean;
        data: () => Record<string, unknown>;
      };
      if (snap.exists()) {
        const d = snap.data();
        const ced = stripNonDigits(String(d?.cedula ?? ''));
        const tel = stripNonDigits(String(d?.telefono ?? ''));
        const eml = String(d?.email ?? '').trim().toLowerCase();
        await Promise.all([
          ced
            ? hashClaimId('cedula', ced).then((id) =>
                sdk.deleteDoc(sdk.doc(sdk.db, 'unique_claims', id))
              )
            : Promise.resolve(),
          tel
            ? hashClaimId('telefono', tel).then((id) =>
                sdk.deleteDoc(sdk.doc(sdk.db, 'unique_claims', id))
              )
            : Promise.resolve(),
          eml
            ? hashClaimId('email', eml).then((id) =>
                sdk.deleteDoc(sdk.doc(sdk.db, 'unique_claims', id))
              )
            : Promise.resolve(),
        ]).catch(() => {});
      }
    } catch {
      // Ignore claim cleanup read errors
    }

    await sdk.deleteDoc(docRef);
    try {
      await sdk.deleteDoc(sdk.doc(sdk.db, 'available_drivers', uid));
    } catch {
      // Ignore if not present
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function extractTimestampMillis(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  const maybeTs = val as { toMillis?: () => number; seconds?: number };
  if (typeof maybeTs.toMillis === 'function') {
    return maybeTs.toMillis();
  }
  if (typeof maybeTs.seconds === 'number') {
    return maybeTs.seconds * 1000;
  }
  return 0;
}

export function formatFirestoreDate(val: unknown): string {
  const ms = extractTimestampMillis(val);
  if (!ms) return 'Recién registrado';
  return new Date(ms).toLocaleString('es-DO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Admin Panel: query Firestore "users" by status (default where("status", "==", "pendiente"))
export function subscribeToAdminUsersByStatus(
  statusFilter: 'all' | UserApprovalStatus,
  onData: (users: RegisteredAccount[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'users';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const statusConstraint =
      statusFilter === 'all'
        ? sdk.where('status', 'in', ['pendiente', 'aprobado', 'rechazado'])
        : sdk.where('status', '==', statusFilter);

    const q = sdk.query(sdk.collection(sdk.db, 'users'), statusConstraint, sdk.limit(200));
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items = snapshot.docs.map((d) => normalizeUserDoc(d.data(), d.id));
        items.sort(
          (a, b) => extractTimestampMillis(b.fechaRegistro) - extractTimestampMillis(a.fechaRegistro)
        );
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

// Admin action: approve or reject user in Firestore and sync non-PII available_drivers
export async function updateUserApprovalStatus(
  account: RegisteredAccount,
  nextStatus: 'aprobado' | 'rechazado'
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(account.uid)) {
    throw new Error('UID inválido.');
  }
  const sdk = await getCdnFirebase();
  const userPath = `users/${account.uid}`;

  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'users', account.uid), {
      status: nextStatus,
      updatedAt: sdk.serverTimestamp(),
    });

    const driverDocRef = sdk.doc(sdk.db, 'available_drivers', account.uid);
    if (account.rol === 'conductor' && nextStatus === 'aprobado') {
      const sectorName = (account.sector || 'República Dominicana').trim();
      const matchedSector = SDE_NEIGHBORHOODS.find(
        (n) => n.name.toLowerCase() === sectorName.toLowerCase()
      );
      const coords = matchedSector?.coords ?? SDE_CENTER;
      const rawPhoto = (account.foto || '').trim();
      const safePhotoUrl =
        rawPhoto.startsWith('https://') || rawPhoto.startsWith('data:image/')
          ? rawPhoto.slice(0, ACCOUNT_LIMITS.mediaMaxChars)
          : '';
      const availablePayload: Record<string, unknown> = {
        uid: account.uid,
        firstName: extractFirstName(account.nombre, 'Conductor').replace(/\s+/g, ''),
        photoUrl: safePhotoUrl,
        role: 'conductor',
        status: 'aprobado',
        vehicleType: account.tipoVehiculo === 'carro' ? 'carro' : 'moto',
        plate: (account.placa || 'VERIF10')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9\-]/g, '')
          .slice(0, ACCOUNT_LIMITS.plateMax),
        rating: 0,
        lat: coords.lat,
        lng: coords.lng,
        updatedAt: sdk.serverTimestamp(),
      };
      await sdk.setDoc(driverDocRef, availablePayload);
    } else if (account.rol === 'conductor' && nextStatus === 'rechazado') {
      try {
        await sdk.deleteDoc(driverDocRef);
      } catch {
        // Ignore if doc did not exist
      }
    }

    if (account.rol === 'conductor') {
      const notifId = `rev-${Date.now()}`;
      const notifRef = sdk.doc(sdk.db, 'users', account.uid, 'notifications', notifId);
      const isApproved = nextStatus === 'aprobado';
      const notifPayload: Record<string, unknown> = {
        id: notifId,
        uid: account.uid,
        status: nextStatus,
        title: isApproved
          ? '¡Licencia aprobada! Ya puedes conducir'
          : 'Licencia rechazada en revisión',
        body: isApproved
          ? 'El administrador aprobó tu licencia y documentos en FOKE Drivers. Ya puedes activar tu turno y recibir viajes.'
          : 'El administrador rechazó tu licencia o documentos. Abre tu registro y envía una nueva foto nítida de tu licencia.',
        read: false,
        createdAt: sdk.serverTimestamp(),
      };
      try {
        await sdk.setDoc(notifRef, notifPayload);
      } catch (notifErr) {
        console.error(
          'No se pudo registrar la notificación push del conductor en Firestore:',
          extractFirebaseErrorMessage(notifErr)
        );
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeToUnreadDriverNotifications(
  uid: string,
  onData: (notifications: DriverReviewNotificationRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const notifQuery = sdk.query(
      sdk.collection(sdk.db, 'users', uid, 'notifications'),
      sdk.where('uid', '==', uid),
      sdk.where('read', '==', false),
      sdk.limit(10)
    );

    innerUnsub = sdk.onSnapshot(
      notifQuery,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items: DriverReviewNotificationRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            uid: String(data.uid ?? uid),
            status: data.status === 'rechazado' ? 'rechazado' : 'aprobado',
            title: String(data.title ?? ''),
            body: String(data.body ?? ''),
            read: Boolean(data.read),
            createdAt: data.createdAt,
          };
        });
        items.sort(
          (a, b) => extractTimestampMillis(b.createdAt) - extractTimestampMillis(a.createdAt)
        );
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function markDriverNotificationRead(uid: string, notifId: string): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || !ACCOUNT_LIMITS.uidPattern.test(notifId)) return;
  const sdk = await getCdnFirebase();
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'users', uid, 'notifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Subscribe ONLY to admin-approved conductors (non-PII split collection)
export function subscribeToApprovedDrivers(
  onData: (drivers: DriverProfile[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'available_drivers';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const driversQuery = sdk.query(
      sdk.collection(sdk.db, 'available_drivers'),
      sdk.where('status', '==', 'aprobado'),
      sdk.where('role', '==', 'conductor'),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      driversQuery,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Partial<AvailableDriverRecord> & { fullName?: string } }>;
        };
        const items: DriverProfile[] = snapshot.docs.map((d) => {
          const rec = d.data();
          const cleanPhoto = typeof rec.photoUrl === 'string' ? rec.photoUrl.trim() : '';
          return {
            id: String(rec.uid ?? d.id ?? ''),
            name: extractFirstName(rec.firstName || rec.fullName, 'Conductor'),
            photoUrl: cleanPhoto || undefined,
            rating: Number(rec.rating) || 0,
            tripsCount: 0,
            vehicleType: rec.vehicleType === 'carro' ? 'carro' : 'moto',
            plate: String(rec.plate ?? ''),
            coords: {
              lat: Number(rec.lat) || SDE_CENTER.lat,
              lng: Number(rec.lng) || SDE_CENTER.lng,
            },
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function saveCompletedTrip(
  uid: string,
  trip: Omit<CompletedTripRecord, 'uid' | 'createdAt'>
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) return;
  const safeId = trip.id.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
  if (!safeId) return;

  const sdk = await getCdnFirebase();
  const path = `users/${uid}/trips/${safeId}`;
  const docRef = sdk.doc(sdk.db, 'users', uid, 'trips', safeId);

  const clampLat = (v: number) => Math.max(-90, Math.min(90, Number(v) || 0));
  const clampLng = (v: number) => Math.max(-180, Math.min(180, Number(v) || 0));

  const payload: Record<string, unknown> = {
    id: safeId,
    uid,
    pickupName: (trip.pickupName || 'Punto de recogida').trim().slice(0, 120),
    pickupAddress: (trip.pickupAddress || trip.pickupName || 'República Dominicana')
      .trim()
      .slice(0, 200),
    pickupLat: clampLat(trip.pickupLat),
    pickupLng: clampLng(trip.pickupLng),
    destinationName: (trip.destinationName || 'Destino').trim().slice(0, 120),
    destinationAddress: (trip.destinationAddress || trip.destinationName || 'República Dominicana')
      .trim()
      .slice(0, 200),
    destinationLat: clampLat(trip.destinationLat),
    destinationLng: clampLng(trip.destinationLng),
    vehicleType: trip.vehicleType === 'carro' ? 'carro' : 'moto',
    paymentMethod: trip.paymentMethod === 'tarjeta' ? 'tarjeta' : 'efectivo',
    priceRD: Math.max(70, Math.min(500000, Math.round(Number(trip.priceRD) || 70))),
    distanceKm: Math.max(0, Math.min(1000, Number((Number(trip.distanceKm) || 0).toFixed(1)))),
    etaMinutes: Math.max(1, Math.min(1440, Math.round(Number(trip.etaMinutes) || 1))),
    completedAtLabel: (trip.completedAtLabel || 'Completado').trim().slice(0, 60),
    createdAt: sdk.serverTimestamp(),
  };

  const cleanDriver = trip.driverName ? extractFirstName(trip.driverName, 'Conductor') : '';
  if (cleanDriver.length > 0) {
    payload.driverName = cleanDriver;
  }

  const cleanPlate = (trip.driverPlate ?? '').trim().slice(0, 20);
  if (cleanPlate.length > 0) {
    payload.driverPlate = cleanPlate;
  }

  if (typeof trip.rating === 'number' && trip.rating >= 1 && trip.rating <= 5) {
    payload.rating = Math.round(trip.rating);
  }

  try {
    await sdk.setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompletedTripRating(
  uid: string,
  tripId: string,
  rating: number
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || !ACCOUNT_LIMITS.uidPattern.test(tripId)) return;
  const sdk = await getCdnFirebase();
  const safeRating = Math.max(1, Math.min(5, Math.round(rating)));
  const path = `users/${uid}/trips/${tripId}`;
  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'users', uid, 'trips', tripId), { rating: safeRating });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToTripHistory(
  uid: string,
  onData: (trips: CompletedTripRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/trips`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const tripsQuery = sdk.query(
      sdk.collection(sdk.db, 'users', uid, 'trips'),
      sdk.where('uid', '==', uid),
      sdk.limit(50)
    );

    innerUnsub = sdk.onSnapshot(
      tripsQuery,
      (snap) => {
        const snapshot = snap as { docs: Array<{ data: () => CompletedTripRecord }> };
        const items = snapshot.docs.map((d) => d.data());
        items.sort(
          (a, b) => extractTimestampMillis(b.createdAt) - extractTimestampMillis(a.createdAt)
        );
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export function normalizePersonName(name?: string | null): string {
  return (name ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function doesHolderMatchAccount(
  holderInput: string,
  accountOwnerName?: string | null
): boolean {
  const normalizedOwner = normalizePersonName(accountOwnerName);
  const normalizedHolder = normalizePersonName(holderInput);
  if (normalizedOwner.length < ACCOUNT_LIMITS.fullNameMin || !normalizedHolder) {
    return false;
  }
  return normalizedHolder === normalizedOwner;
}

export function subscribeToPaymentMethods(
  uid: string,
  onData: (cards: PaymentCard[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}/payment_methods`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const cardsQuery = sdk.query(
      sdk.collection(sdk.db, 'users', uid, 'payment_methods'),
      sdk.where('uid', '==', uid),
      sdk.limit(20)
    );

    innerUnsub = sdk.onSnapshot(
      cardsQuery,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items: PaymentCard[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            brand: data.brand === 'Mastercard' ? 'Mastercard' : 'Visa',
            last4: String(data.last4 ?? ''),
            expiry: String(data.expiry ?? ''),
            holder: String(data.holder ?? ''),
            isDefault: Boolean(data.isDefault),
            isSavedInAccount: true,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        items.sort((a, b) => {
          if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
          return extractTimestampMillis(b.updatedAt) - extractTimestampMillis(a.updatedAt);
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function savePaymentMethodToFirestore(
  uid: string,
  accountOwnerName: string,
  cardInput: {
    id?: string;
    brand: 'Visa' | 'Mastercard';
    last4: string;
    expiry: string;
    holder: string;
    isDefault: boolean;
  },
  existingSavedCards: PaymentCard[]
): Promise<PaymentCard> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) {
    throw new Error('Identificador de usuario inválido.');
  }

  const cleanAccountOwner = accountOwnerName.trim().slice(0, ACCOUNT_LIMITS.fullNameMax);
  if (cleanAccountOwner.length < ACCOUNT_LIMITS.fullNameMin) {
    throw new Error('Completa tu nombre de titular en tu cuenta FOKE Drivers antes de guardar una tarjeta.');
  }

  if (!doesHolderMatchAccount(cardInput.holder, cleanAccountOwner)) {
    throw new Error(
      `El titular de la forma de pago debe ser el titular de la cuenta FOKE Drivers (${cleanAccountOwner}).`
    );
  }

  const cleanLast4 = cardInput.last4.replace(/\D/g, '').slice(-4);
  if (!/^[0-9]{4}$/.test(cleanLast4)) {
    throw new Error('Los últimos 4 dígitos de la tarjeta no son válidos.');
  }

  const cleanExpiry = cardInput.expiry.trim();
  if (!/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(cleanExpiry)) {
    throw new Error('Ingresa el vencimiento en formato MM/AA válido (ej. 08/29).');
  }

  const sdk = await getCdnFirebase();
  const isUpdatingExisting = Boolean(
    cardInput.id && existingSavedCards.some((c) => c.id === cardInput.id && c.isSavedInAccount)
  );
  const safeId = isUpdatingExisting
    ? (cardInput.id as string).replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128)
    : `card-${Date.now()}`;
  const path = `users/${uid}/payment_methods/${safeId}`;
  const docRef = sdk.doc(sdk.db, 'users', uid, 'payment_methods', safeId);

  try {
    if (cardInput.isDefault) {
      await Promise.all(
        existingSavedCards
          .filter((c) => c.isSavedInAccount && c.id !== safeId && c.isDefault)
          .map((c) =>
            sdk.updateDoc(sdk.doc(sdk.db, 'users', uid, 'payment_methods', c.id), {
              isDefault: false,
              updatedAt: sdk.serverTimestamp(),
            })
          )
      );
    }

    if (isUpdatingExisting) {
      await sdk.updateDoc(docRef, {
        brand: cardInput.brand,
        last4: cleanLast4,
        expiry: cleanExpiry,
        holder: cleanAccountOwner,
        isDefault: cardInput.isDefault,
        updatedAt: sdk.serverTimestamp(),
      });
    } else {
      await sdk.setDoc(docRef, {
        id: safeId,
        uid,
        brand: cardInput.brand,
        last4: cleanLast4,
        expiry: cleanExpiry,
        holder: cleanAccountOwner,
        isDefault: cardInput.isDefault,
        createdAt: sdk.serverTimestamp(),
        updatedAt: sdk.serverTimestamp(),
      });
    }

    return {
      id: safeId,
      brand: cardInput.brand,
      last4: cleanLast4,
      expiry: cleanExpiry,
      holder: cleanAccountOwner,
      isDefault: cardInput.isDefault,
      isSavedInAccount: true,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdatingExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function setDefaultPaymentMethodInFirestore(
  uid: string,
  cardId: string,
  savedCards: PaymentCard[]
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || !ACCOUNT_LIMITS.uidPattern.test(cardId)) return;
  const sdk = await getCdnFirebase();
  const path = `users/${uid}/payment_methods/${cardId}`;
  try {
    await Promise.all(
      savedCards
        .filter((c) => c.isSavedInAccount)
        .map((c) =>
          sdk.updateDoc(sdk.doc(sdk.db, 'users', uid, 'payment_methods', c.id), {
            isDefault: c.id === cardId,
            updatedAt: sdk.serverTimestamp(),
          })
        )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePaymentMethodFromFirestore(
  uid: string,
  cardId: string
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || !ACCOUNT_LIMITS.uidPattern.test(cardId)) return;
  const sdk = await getCdnFirebase();
  const path = `users/${uid}/payment_methods/${cardId}`;
  try {
    await sdk.deleteDoc(sdk.doc(sdk.db, 'users', uid, 'payment_methods', cardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateUserPaymentPreference(
  uid: string,
  method: PaymentMethodType
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) return;
  const sdk = await getCdnFirebase();
  const path = `users/${uid}`;
  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'users', uid), {
      metodoPago: method,
      updatedAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordUserAppInstall(
  user: User,
  source: 'pwa_prompt' | 'appinstalled' | 'standalone',
  displayNameOverride?: string
): Promise<void> {
  if (!user?.uid || !ACCOUNT_LIMITS.uidPattern.test(user.uid) || user.uid.length > 128) {
    return;
  }
  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== user.uid) return;

  const docRef = sdk.doc(sdk.db, 'app_installs', user.uid);
  const path = `app_installs/${user.uid}`;
  const platform = detectInstallPlatform();
  const safeName = (displayNameOverride || user.displayName || '')
    .trim()
    .slice(0, ACCOUNT_LIMITS.fullNameMax);
  const safeEmail = (user.email || '').trim().toLowerCase().slice(0, ACCOUNT_LIMITS.emailMax);

  try {
    let existingInstalledAt: unknown = null;
    try {
      const snap = (await sdk.getDocFromServer(docRef)) as {
        exists: () => boolean;
        data: () => Record<string, unknown>;
      };
      if (snap.exists()) {
        const d = snap.data();
        if (d?.installedAt) {
          existingInstalledAt = d.installedAt;
        }
      }
    } catch {
      // Proceed cleanly as create
    }

    await sdk.setDoc(docRef, {
      uid: user.uid,
      nombre: safeName,
      email: safeEmail,
      platform,
      source,
      installedAt: existingInstalledAt ?? sdk.serverTimestamp(),
      lastSeenAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    console.warn('No se pudo registrar descarga de app:', extractFirebaseErrorMessage(error), path);
  }
}

export function subscribeToAdminAppInstalls(
  onData: (installs: AppInstallRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'app_installs';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'app_installs'),
      sdk.where('platform', 'in', ['android', 'ios', 'desktop', 'web']),
      sdk.limit(200)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items: AppInstallRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          const platformRaw = data.platform;
          const sourceRaw = data.source;
          return {
            uid: String(data.uid ?? d.id),
            nombre: String(data.nombre ?? ''),
            email: String(data.email ?? ''),
            platform:
              platformRaw === 'android' ||
              platformRaw === 'ios' ||
              platformRaw === 'desktop'
                ? platformRaw
                : 'web',
            source:
              sourceRaw === 'pwa_prompt' || sourceRaw === 'appinstalled'
                ? sourceRaw
                : 'standalone',
            installedAt: data.installedAt,
            lastSeenAt: data.lastSeenAt,
          };
        });
        items.sort(
          (a, b) => extractTimestampMillis(b.installedAt) - extractTimestampMillis(a.installedAt)
        );
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

function clampLatValue(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return SDE_CENTER.lat;
  return Math.max(-90, Math.min(90, num));
}

function clampLngValue(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return SDE_CENTER.lng;
  return Math.max(-180, Math.min(180, num));
}

function sanitizeOptionalMediaUrl(raw?: string | null): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '';
  if (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:image/')
  ) {
    return clean.slice(0, ACCOUNT_LIMITS.mediaMaxChars);
  }
  return '';
}

function normalizeSafePlate(raw?: string | null, fallback = 'VERIF10'): string {
  const cleaned = (raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, 15);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export async function publishOnlineDriverPresence(
  account: RegisteredAccount,
  coords: LatLng
): Promise<void> {
  if (
    !account?.uid ||
    !ACCOUNT_LIMITS.uidPattern.test(account.uid) ||
    account.rol !== 'conductor' ||
    account.status !== 'aprobado' ||
    !account.registroCompleto
  ) {
    return;
  }

  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== account.uid) return;

  const docRef = sdk.doc(sdk.db, 'available_drivers', account.uid);
  const path = `available_drivers/${account.uid}`;
  const lat = clampLatValue(coords.lat);
  const lng = clampLngValue(coords.lng);

  let exists = false;
  try {
    const snap = (await sdk.getDocFromServer(docRef)) as { exists: () => boolean };
    exists = snap.exists();
  } catch {
    exists = false;
  }

  try {
    if (exists) {
      await sdk.updateDoc(docRef, {
        lat,
        lng,
        updatedAt: sdk.serverTimestamp(),
      });
    } else {
      await sdk.setDoc(docRef, {
        uid: account.uid,
        firstName: extractFirstName(account.nombre, 'Conductor').replace(/\s+/g, ''),
        photoUrl: sanitizeOptionalMediaUrl(account.foto),
        role: 'conductor',
        status: 'aprobado',
        vehicleType: account.tipoVehiculo === 'carro' ? 'carro' : 'moto',
        plate: normalizeSafePlate(account.placa),
        rating: 0,
        lat,
        lng,
        updatedAt: sdk.serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn(
      'No se pudo actualizar disponibilidad del conductor:',
      extractFirebaseErrorMessage(error),
      path
    );
  }
}

export async function removeOnlineDriverPresence(uid: string): Promise<void> {
  if (!uid || !ACCOUNT_LIMITS.uidPattern.test(uid)) return;
  try {
    const sdk = await getCdnFirebase();
    if (sdk.auth.currentUser?.uid !== uid) return;
    await sdk.deleteDoc(sdk.doc(sdk.db, 'available_drivers', uid));
  } catch {
    // Non-fatal if doc already absent
  }
}

function formatClockFromMillis(ms: number): string {
  if (!ms) return 'Ahora mismo';
  return new Date(ms).toLocaleTimeString('es-DO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapLiveTripDoc(
  docId: string,
  data: Record<string, unknown>,
  currentUid?: string | null
): TripRequest | null {
  const statusRaw = String(data.status ?? '');
  if (
    statusRaw !== 'searching' &&
    statusRaw !== 'accepted' &&
    statusRaw !== 'arrived' &&
    statusRaw !== 'in_progress' &&
    statusRaw !== 'completed'
  ) {
    return null;
  }

  const passengerUid = String(data.passengerUid ?? '');
  const driverUid = String(data.driverUid ?? '');
  const vehicleType: VehicleType = data.vehicleType === 'carro' ? 'carro' : 'moto';
  const paymentMethod: PaymentMethodType = data.paymentMethod === 'tarjeta' ? 'tarjeta' : 'efectivo';
  const pickupCoords: LatLng = {
    lat: clampLatValue(Number(data.pickupLat)),
    lng: clampLngValue(Number(data.pickupLng)),
  };
  const destinationCoords: LatLng = {
    lat: clampLatValue(Number(data.destinationLat)),
    lng: clampLngValue(Number(data.destinationLng)),
  };
  const driverLat = clampLatValue(
    typeof data.driverLat === 'number' ? data.driverLat : pickupCoords.lat
  );
  const driverLng = clampLngValue(
    typeof data.driverLng === 'number' ? data.driverLng : pickupCoords.lng
  );
  const createdAtMs = extractTimestampMillis(data.createdAt);
  const ratingVal = Number(data.rating);

  const driver: DriverProfile | undefined = driverUid
    ? {
        id: driverUid,
        name: extractFirstName(String(data.driverName ?? ''), 'Conductor'),
        photoUrl: sanitizeOptionalMediaUrl(
          typeof data.driverPhotoUrl === 'string' ? data.driverPhotoUrl : ''
        ) || undefined,
        rating: Number(data.driverRating) || 0,
        tripsCount: 0,
        vehicleType,
        plate: String(data.driverPlate ?? ''),
        coords: { lat: driverLat, lng: driverLng },
      }
    : undefined;

  return {
    id: String(data.id ?? docId),
    passengerUid,
    driverUid: driverUid || undefined,
    passengerName: extractFirstName(String(data.passengerName ?? ''), 'Pasajero'),
    passengerPhotoUrl:
      sanitizeOptionalMediaUrl(
        typeof data.passengerPhotoUrl === 'string' ? data.passengerPhotoUrl : ''
      ) || undefined,
    pickupName: String(data.pickupName ?? 'Punto de recogida'),
    pickupAddress: String(data.pickupAddress ?? 'República Dominicana'),
    pickupCoords,
    destinationName: String(data.destinationName ?? 'Destino'),
    destinationAddress: String(data.destinationAddress ?? 'República Dominicana'),
    destinationCoords,
    vehicleType,
    paymentMethod,
    priceRD: Math.max(70, Math.round(Number(data.priceRD) || 70)),
    distanceKm: Math.max(0, Number(data.distanceKm) || 0),
    etaMinutes: Math.max(1, Math.round(Number(data.etaMinutes) || 1)),
    status: statusRaw as TripStatus,
    driver,
    rating: Number.isFinite(ratingVal) && ratingVal >= 1 && ratingVal <= 5 ? ratingVal : undefined,
    createdAt: formatClockFromMillis(createdAtMs),
    createdAtMs,
    isUserTrip: Boolean(currentUid && passengerUid === currentUid),
  };
}

export async function createLiveTripRequest(input: {
  passengerUid: string;
  passengerName: string;
  passengerPhotoUrl?: string;
  pickupName: string;
  pickupAddress: string;
  pickupCoords: LatLng;
  destinationName: string;
  destinationAddress: string;
  destinationCoords: LatLng;
  vehicleType: VehicleType;
  paymentMethod: PaymentMethodType;
  priceRD: number;
  distanceKm: number;
  etaMinutes: number;
}): Promise<TripRequest> {
  if (!ACCOUNT_LIMITS.uidPattern.test(input.passengerUid)) {
    throw new Error('Debes iniciar sesión para solicitar un viaje.');
  }
  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== input.passengerUid) {
    throw new Error('Tu sesión cambió. Inicia sesión nuevamente para pedir tu viaje.');
  }

  const tripId = `trip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `live_trips/${tripId}`;
  const docRef = sdk.doc(sdk.db, 'live_trips', tripId);

  const safePassengerName = extractFirstName(input.passengerName, 'Pasajero');
  const safePassengerPhoto = sanitizeOptionalMediaUrl(input.passengerPhotoUrl);
  const pickupLat = clampLatValue(input.pickupCoords.lat);
  const pickupLng = clampLngValue(input.pickupCoords.lng);
  const destinationLat = clampLatValue(input.destinationCoords.lat);
  const destinationLng = clampLngValue(input.destinationCoords.lng);
  const safePickupName = (input.pickupName || 'Punto de recogida').trim().slice(0, 120) || 'Punto de recogida';
  const safePickupAddress =
    (input.pickupAddress || safePickupName || 'República Dominicana').trim().slice(0, 200) ||
    'República Dominicana';
  const safeDestinationName =
    (input.destinationName || 'Destino').trim().slice(0, 120) || 'Destino';
  const safeDestinationAddress =
    (input.destinationAddress || safeDestinationName || 'República Dominicana')
      .trim()
      .slice(0, 200) || 'República Dominicana';
  const safeVehicle: VehicleType = input.vehicleType === 'carro' ? 'carro' : 'moto';
  const safePayment: PaymentMethodType = input.paymentMethod === 'tarjeta' ? 'tarjeta' : 'efectivo';
  const safePrice = Math.max(70, Math.min(500000, Math.round(Number(input.priceRD) || 70)));
  const safeKm = Math.max(0, Math.min(1000, Number((Number(input.distanceKm) || 0).toFixed(1))));
  const safeEta = Math.max(1, Math.min(1440, Math.round(Number(input.etaMinutes) || 1)));

  const payload: Record<string, unknown> = {
    id: tripId,
    passengerUid: input.passengerUid,
    passengerName: safePassengerName,
    passengerPhotoUrl: safePassengerPhoto,
    driverUid: '',
    driverName: '',
    driverPhotoUrl: '',
    driverPlate: '',
    driverRating: 0,
    driverLat: pickupLat,
    driverLng: pickupLng,
    pickupName: safePickupName,
    pickupAddress: safePickupAddress,
    pickupLat,
    pickupLng,
    destinationName: safeDestinationName,
    destinationAddress: safeDestinationAddress,
    destinationLat,
    destinationLng,
    vehicleType: safeVehicle,
    paymentMethod: safePayment,
    priceRD: safePrice,
    distanceKm: safeKm,
    etaMinutes: safeEta,
    status: 'searching',
    rating: 0,
    createdAt: sdk.serverTimestamp(),
    updatedAt: sdk.serverTimestamp(),
  };

  try {
    await sdk.setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: tripId,
    passengerUid: input.passengerUid,
    passengerName: safePassengerName,
    passengerPhotoUrl: safePassengerPhoto || undefined,
    pickupName: safePickupName,
    pickupAddress: safePickupAddress,
    pickupCoords: { lat: pickupLat, lng: pickupLng },
    destinationName: safeDestinationName,
    destinationAddress: safeDestinationAddress,
    destinationCoords: { lat: destinationLat, lng: destinationLng },
    vehicleType: safeVehicle,
    paymentMethod: safePayment,
    priceRD: safePrice,
    distanceKm: safeKm,
    etaMinutes: safeEta,
    status: 'searching',
    createdAt: 'Ahora mismo',
    createdAtMs: Date.now(),
    isUserTrip: true,
  };
}

export function subscribeToPassengerLiveTrips(
  passengerUid: string,
  onData: (trips: TripRequest[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'live_trips';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'live_trips'),
      sdk.where('passengerUid', '==', passengerUid),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const list = snapshot.docs
          .map((d) => mapLiveTripDoc(d.id, d.data(), passengerUid))
          .filter((item): item is TripRequest => Boolean(item));
        list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export function subscribeToSearchingLiveTrips(
  currentUid: string,
  onData: (trips: TripRequest[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'live_trips';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'live_trips'),
      sdk.where('status', '==', 'searching'),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const list = snapshot.docs
          .map((d) => mapLiveTripDoc(d.id, d.data(), currentUid))
          .filter((item): item is TripRequest => Boolean(item));
        list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export function subscribeToDriverLiveTrips(
  driverUid: string,
  onData: (trips: TripRequest[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'live_trips';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'live_trips'),
      sdk.where('driverUid', '==', driverUid),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const list = snapshot.docs
          .map((d) => mapLiveTripDoc(d.id, d.data(), driverUid))
          .filter((item): item is TripRequest => Boolean(item));
        list.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function acceptLiveTrip(
  tripId: string,
  driverAccount: RegisteredAccount,
  driverCoords: LatLng,
  driverRating = 0
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(tripId) || !ACCOUNT_LIMITS.uidPattern.test(driverAccount.uid)) {
    throw new Error('Identificador de viaje o conductor inválido.');
  }
  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== driverAccount.uid) {
    throw new Error('Debes iniciar sesión como conductor aprobado.');
  }

  const safeRating =
    Number.isFinite(driverRating) && driverRating > 0
      ? Number(Math.max(0, Math.min(5, driverRating)).toFixed(2))
      : 0;
  const path = `live_trips/${tripId}`;
  const docRef = sdk.doc(sdk.db, 'live_trips', tripId);

  try {
    await sdk.updateDoc(docRef, {
      driverUid: driverAccount.uid,
      driverName: extractFirstName(driverAccount.nombre, 'Conductor'),
      driverPhotoUrl: sanitizeOptionalMediaUrl(driverAccount.foto),
      driverPlate: (driverAccount.placa ?? '').trim().slice(0, 15),
      driverRating: safeRating,
      driverLat: clampLatValue(driverCoords.lat),
      driverLng: clampLngValue(driverCoords.lng),
      status: 'accepted',
      updatedAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLiveTripDriverProgress(
  tripId: string,
  driverCoords: LatLng,
  nextStatus?: 'arrived' | 'in_progress' | 'completed'
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(tripId)) return;
  const sdk = await getCdnFirebase();
  const path = `live_trips/${tripId}`;
  const docRef = sdk.doc(sdk.db, 'live_trips', tripId);
  const updatePayload: Record<string, unknown> = {
    driverLat: clampLatValue(driverCoords.lat),
    driverLng: clampLngValue(driverCoords.lng),
    updatedAt: sdk.serverTimestamp(),
  };
  if (nextStatus) {
    updatePayload.status = nextStatus;
  }

  try {
    await sdk.updateDoc(docRef, updatePayload);
  } catch (error) {
    if (!nextStatus) {
      // Non-fatal for background GPS ping updates
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelLiveTrip(tripId: string): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(tripId)) return;
  const sdk = await getCdnFirebase();
  const path = `live_trips/${tripId}`;
  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'live_trips', tripId), {
      status: 'cancelled',
      updatedAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rateLiveTrip(tripId: string, rating: number): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(tripId)) return;
  const sdk = await getCdnFirebase();
  const safeRating = Math.max(1, Math.min(5, Math.round(rating)));
  const path = `live_trips/${tripId}`;
  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'live_trips', tripId), {
      rating: safeRating,
      updatedAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLiveTrip(tripId: string): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(tripId)) return;
  try {
    const sdk = await getCdnFirebase();
    await sdk.deleteDoc(sdk.doc(sdk.db, 'live_trips', tripId));
  } catch {
    // Non-fatal cleanup
  }
}

export async function sendLiveTripMessage(params: {
  tripId: string;
  passengerUid: string;
  driverUid: string;
  senderUid: string;
  senderRole: TripChatRole;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 400);
  if (!cleanText) return;
  if (
    !ACCOUNT_LIMITS.uidPattern.test(params.tripId) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.passengerUid) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.driverUid) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.senderUid)
  ) {
    return;
  }

  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== params.senderUid) return;

  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `live_trips/${params.tripId}/messages/${msgId}`;
  const docRef = sdk.doc(sdk.db, 'live_trips', params.tripId, 'messages', msgId);

  try {
    await sdk.setDoc(docRef, {
      id: msgId,
      tripId: params.tripId,
      passengerUid: params.passengerUid,
      driverUid: params.driverUid,
      senderUid: params.senderUid,
      senderRole: params.senderRole,
      senderName: extractFirstName(
        params.senderName,
        params.senderRole === 'passenger' ? 'Pasajero' : 'Conductor'
      ),
      text: cleanText,
      createdAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToLiveTripMessages(
  tripId: string,
  currentUid: string,
  role: TripChatRole,
  onData: (messages: TripChatMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `live_trips/${tripId}/messages`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  if (!ACCOUNT_LIMITS.uidPattern.test(tripId) || !ACCOUNT_LIMITS.uidPattern.test(currentUid)) {
    return () => {};
  }

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const ownerField = role === 'passenger' ? 'passengerUid' : 'driverUid';
    const q = sdk.query(
      sdk.collection(sdk.db, 'live_trips', tripId, 'messages'),
      sdk.where(ownerField, '==', currentUid),
      sdk.limit(60)
    );

    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const rawList = snapshot.docs.map((d) => {
          const data = d.data();
          const createdMs = extractTimestampMillis(data.createdAt);
          const sender: TripChatRole = data.senderRole === 'driver' ? 'driver' : 'passenger';
          return {
            createdMs,
            msg: {
              id: String(data.id ?? d.id),
              sender,
              senderName: extractFirstName(
                String(data.senderName ?? ''),
                sender === 'passenger' ? 'Pasajero' : 'Conductor'
              ),
              text: String(data.text ?? ''),
              timestamp: formatClockFromMillis(createdMs),
            } satisfies TripChatMessage,
          };
        });
        rawList.sort((a, b) => a.createdMs - b.createdMs);
        onData(rawList.map((item) => item.msg));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

// ---------- Saved Places (/users/{uid}/saved_places) ----------

export function subscribeToSavedPlaces(
  uid: string,
  onData: (places: SavedPlace[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) {
    return () => {};
  }
  const path = `users/${uid}/saved_places`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'users', uid, 'saved_places'),
      sdk.where('uid', '==', uid),
      sdk.limit(20)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            createdMs: extractTimestampMillis(data.createdAt),
            place: {
              id: String(data.id ?? d.id),
              label: String(data.label ?? 'Lugar guardado'),
              address: String(data.address ?? 'República Dominicana'),
              neighborhoodId:
                typeof data.neighborhoodId === 'string' ? data.neighborhoodId.trim() : '',
              coords: {
                lat: clampLatValue(Number(data.lat)),
                lng: clampLngValue(Number(data.lng)),
              },
            } satisfies SavedPlace,
          };
        });
        items.sort((a, b) => b.createdMs - a.createdMs);
        onData(items.map((item) => item.place));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export async function saveUserPlace(
  uid: string,
  place: Omit<SavedPlace, 'id'>
): Promise<SavedPlace> {
  if (!ACCOUNT_LIMITS.uidPattern.test(uid) || uid.length > 128) {
    throw new Error('Inicia sesión para guardar lugares favoritos.');
  }
  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== uid) {
    throw new Error('Tu sesión cambió. Inicia sesión nuevamente.');
  }

  const placeId = `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanLabel = (place.label || 'Lugar favorito').trim().slice(0, 60) || 'Lugar favorito';
  const cleanAddress = (place.address || cleanLabel).trim().slice(0, 200) || 'República Dominicana';
  const cleanNeighborhoodId = (place.neighborhoodId ?? '').trim().slice(0, 60);
  const lat = clampLatValue(place.coords.lat);
  const lng = clampLngValue(place.coords.lng);

  const path = `users/${uid}/saved_places/${placeId}`;
  const docRef = sdk.doc(sdk.db, 'users', uid, 'saved_places', placeId);

  try {
    await sdk.setDoc(docRef, {
      id: placeId,
      uid,
      label: cleanLabel,
      address: cleanAddress,
      neighborhoodId: cleanNeighborhoodId,
      lat,
      lng,
      createdAt: sdk.serverTimestamp(),
    });
    return {
      id: placeId,
      label: cleanLabel,
      address: cleanAddress,
      neighborhoodId: cleanNeighborhoodId,
      coords: { lat, lng },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserPlace(uid: string, placeId: string): Promise<void> {
  if (
    !ACCOUNT_LIMITS.uidPattern.test(uid) ||
    !ACCOUNT_LIMITS.uidPattern.test(placeId) ||
    uid.length > 128 ||
    placeId.length > 128
  ) {
    return;
  }
  const sdk = await getCdnFirebase();
  const path = `users/${uid}/saved_places/${placeId}`;
  try {
    await sdk.deleteDoc(sdk.doc(sdk.db, 'users', uid, 'saved_places', placeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Verified Driver Ratings (/driver_ratings) ----------

export async function submitDriverTripRating(params: {
  tripId: string;
  passengerUid: string;
  driverUid: string;
  rating: number;
}): Promise<void> {
  if (
    !ACCOUNT_LIMITS.uidPattern.test(params.tripId) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.passengerUid) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.driverUid)
  ) {
    return;
  }
  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== params.passengerUid) return;

  const safeRating = Math.max(1, Math.min(5, Math.round(params.rating)));
  const path = `driver_ratings/${params.tripId}`;
  const docRef = sdk.doc(sdk.db, 'driver_ratings', params.tripId);

  try {
    const existingSnap = (await sdk.getDocFromServer(docRef)) as { exists: () => boolean };
    if (existingSnap.exists()) {
      await sdk.updateDoc(docRef, { rating: safeRating });
    } else {
      await sdk.setDoc(docRef, {
        id: params.tripId,
        tripId: params.tripId,
        driverUid: params.driverUid,
        passengerUid: params.passengerUid,
        rating: safeRating,
        createdAt: sdk.serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn(
      'No se pudo guardar calificación verificada del conductor:',
      extractFirebaseErrorMessage(error),
      path
    );
  }
}

export function subscribeToDriverAverageRating(
  driverUid: string,
  onData: (summary: { average: number | null; count: number; records: DriverRatingRecord[] }) => void
): Unsubscribe {
  if (!ACCOUNT_LIMITS.uidPattern.test(driverUid) || driverUid.length > 128) {
    return () => {};
  }
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'driver_ratings'),
      sdk.where('driverUid', '==', driverUid),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const records: DriverRatingRecord[] = [];
        let sum = 0;
        for (const d of snapshot.docs) {
          const data = d.data();
          const val = Number(data.rating);
          if (!Number.isFinite(val) || val < 1 || val > 5) continue;
          sum += val;
          records.push({
            id: String(data.id ?? d.id),
            tripId: String(data.tripId ?? d.id),
            driverUid: String(data.driverUid ?? driverUid),
            passengerUid: String(data.passengerUid ?? ''),
            rating: val,
            createdAt: data.createdAt,
          });
        }
        const count = records.length;
        const average = count > 0 ? Number((sum / count).toFixed(2)) : null;
        onData({ average, count, records });
      },
      () => {
        // Non-fatal if ratings query is unavailable
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

// ---------- Public Live Trip Tracking Links (/trip_shares/{shareToken}) ----------

export function generateSecureShareToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    while (suffix.length < 20) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `foke_${suffix}`;
}

export async function createOrSyncTripShare(
  shareToken: string,
  trip: TripRequest,
  ownerUid: string,
  options?: { isSos?: boolean; active?: boolean }
): Promise<string> {
  if (
    !/^[a-zA-Z0-9_\-]{20,64}$/.test(shareToken) ||
    !ACCOUNT_LIMITS.uidPattern.test(trip.id) ||
    !ACCOUNT_LIMITS.uidPattern.test(ownerUid)
  ) {
    throw new Error('Identificador de seguimiento inválido.');
  }

  const sdk = await getCdnFirebase();
  if (!sdk.auth.currentUser) {
    throw new Error('Debes iniciar sesión para compartir tu viaje en vivo.');
  }

  const path = `trip_shares/${shareToken}`;
  const docRef = sdk.doc(sdk.db, 'trip_shares', shareToken);

  const driverCoords = trip.driver?.coords ?? trip.pickupCoords;
  const isCompletedOrIdle = trip.status === 'completed' || trip.status === 'idle';
  const activeFlag = typeof options?.active === 'boolean' ? options.active : !isCompletedOrIdle;
  const normalizedStatus =
    trip.status === 'accepted' ||
    trip.status === 'arrived' ||
    trip.status === 'in_progress' ||
    trip.status === 'completed'
      ? trip.status
      : trip.status === 'idle'
        ? 'cancelled'
        : 'searching';

  const driverUid = (trip.driverUid || trip.driver?.id || '').slice(0, 128);
  const driverFirstName = trip.driver
    ? extractFirstName(trip.driver.name, 'Conductor')
    : '';
  const driverPhotoUrl = sanitizeOptionalMediaUrl(trip.driver?.photoUrl);
  const driverPlate = trip.driver?.plate
    ? normalizeSafePlate(trip.driver.plate, '')
    : '';
  const driverLat = clampLatValue(driverCoords.lat);
  const driverLng = clampLngValue(driverCoords.lng);
  const isSos = Boolean(options?.isSos);

  try {
    let exists = false;
    try {
      const snap = (await sdk.getDocFromServer(docRef)) as { exists: () => boolean };
      exists = snap.exists();
    } catch {
      exists = false;
    }

    if (exists) {
      await sdk.updateDoc(docRef, {
        driverUid,
        driverFirstName,
        driverPhotoUrl,
        driverPlate,
        driverLat,
        driverLng,
        status: normalizedStatus,
        isSos,
        active: activeFlag,
        updatedAt: sdk.serverTimestamp(),
      });
    } else {
      await sdk.setDoc(docRef, {
        id: shareToken,
        tripId: trip.id,
        ownerUid,
        driverUid,
        driverFirstName,
        driverPhotoUrl,
        driverPlate,
        vehicleType: trip.vehicleType === 'carro' ? 'carro' : 'moto',
        pickupName: (trip.pickupName || 'Punto de recogida').trim().slice(0, 120),
        pickupLat: clampLatValue(trip.pickupCoords.lat),
        pickupLng: clampLngValue(trip.pickupCoords.lng),
        destinationName: (trip.destinationName || 'Destino').trim().slice(0, 120),
        destinationLat: clampLatValue(trip.destinationCoords.lat),
        destinationLng: clampLngValue(trip.destinationCoords.lng),
        driverLat,
        driverLng,
        status: normalizedStatus,
        isSos,
        active: activeFlag,
        createdAt: sdk.serverTimestamp(),
        updatedAt: sdk.serverTimestamp(),
      });
    }
    return shareToken;
  } catch (error) {
    console.warn(
      'No se pudo sincronizar enlace de seguimiento:',
      extractFirebaseErrorMessage(error),
      path
    );
    return shareToken;
  }
}

export function subscribeToPublicTripShare(
  shareToken: string,
  onData: (share: TripShareRecord | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!/^[a-zA-Z0-9_\-]{20,64}$/.test(shareToken)) {
    onData(null);
    return () => {};
  }
  const path = `trip_shares/${shareToken}`;
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const docRef = sdk.doc(sdk.db, 'trip_shares', shareToken);
    innerUnsub = sdk.onSnapshot(
      docRef,
      (snap) => {
        const snapshot = snap as { exists: () => boolean; data: () => Record<string, unknown> };
        if (!snapshot.exists()) {
          onData(null);
          return;
        }
        const d = snapshot.data();
        const statusRaw = String(d.status ?? 'searching');
        const safeStatus: TripShareRecord['status'] =
          statusRaw === 'accepted' ||
          statusRaw === 'arrived' ||
          statusRaw === 'in_progress' ||
          statusRaw === 'completed' ||
          statusRaw === 'cancelled'
            ? statusRaw
            : 'searching';
        onData({
          id: String(d.id ?? shareToken),
          tripId: String(d.tripId ?? ''),
          ownerUid: String(d.ownerUid ?? ''),
          driverUid: String(d.driverUid ?? ''),
          driverFirstName: String(d.driverFirstName ?? ''),
          driverPhotoUrl: String(d.driverPhotoUrl ?? ''),
          driverPlate: String(d.driverPlate ?? ''),
          vehicleType: d.vehicleType === 'carro' ? 'carro' : 'moto',
          pickupName: String(d.pickupName ?? 'Punto de recogida'),
          pickupLat: clampLatValue(Number(d.pickupLat)),
          pickupLng: clampLngValue(Number(d.pickupLng)),
          destinationName: String(d.destinationName ?? 'Destino'),
          destinationLat: clampLatValue(Number(d.destinationLat)),
          destinationLng: clampLngValue(Number(d.destinationLng)),
          driverLat: clampLatValue(Number(d.driverLat)),
          driverLng: clampLngValue(Number(d.driverLng)),
          status: safeStatus,
          isSos: Boolean(d.isSos),
          active: Boolean(d.active),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      },
      (error) => {
        if (onError) {
          onError(new Error(extractFirebaseErrorMessage(error) || `Error en ${path}`));
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

// ---------- Real-time SOS Emergency Alerts (/sos_alerts/{alertId}) ----------

export async function createSosAlertInFirestore(params: {
  alertId: string;
  trip: TripRequest;
  triggeredByUid: string;
  role: TripChatRole;
  liveCoords: LatLng;
  shareToken: string;
}): Promise<void> {
  if (
    !ACCOUNT_LIMITS.uidPattern.test(params.alertId) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.trip.id) ||
    !ACCOUNT_LIMITS.uidPattern.test(params.triggeredByUid)
  ) {
    return;
  }

  const sdk = await getCdnFirebase();
  if (sdk.auth.currentUser?.uid !== params.triggeredByUid) return;

  const path = `sos_alerts/${params.alertId}`;
  const docRef = sdk.doc(sdk.db, 'sos_alerts', params.alertId);

  try {
    await sdk.setDoc(docRef, {
      id: params.alertId,
      tripId: params.trip.id,
      passengerUid: (params.trip.passengerUid ?? '').slice(0, 128),
      driverUid: (params.trip.driverUid || params.trip.driver?.id || '').slice(0, 128),
      triggeredByUid: params.triggeredByUid,
      role: params.role === 'driver' ? 'driver' : 'passenger',
      lat: clampLatValue(params.liveCoords.lat),
      lng: clampLngValue(params.liveCoords.lng),
      vehicleType: (params.trip.driver?.vehicleType ?? params.trip.vehicleType) === 'carro' ? 'carro' : 'moto',
      plate: normalizeSafePlate(params.trip.driver?.plate, ''),
      pickupName: (params.trip.pickupName || 'Punto de recogida').trim().slice(0, 120),
      destinationName: (params.trip.destinationName || 'Destino').trim().slice(0, 120),
      shareToken: params.shareToken.slice(0, 64),
      active: true,
      createdAt: sdk.serverTimestamp(),
      updatedAt: sdk.serverTimestamp(),
    });
  } catch (error) {
    console.warn('No se pudo persistir alerta SOS en Firestore:', extractFirebaseErrorMessage(error), path);
  }
}

export async function updateSosAlertInFirestore(
  alertId: string,
  updates: { lat?: number; lng?: number; active?: boolean }
): Promise<void> {
  if (!ACCOUNT_LIMITS.uidPattern.test(alertId)) return;
  const sdk = await getCdnFirebase();
  if (!sdk.auth.currentUser) return;

  const payload: Record<string, unknown> = {
    updatedAt: sdk.serverTimestamp(),
  };
  if (typeof updates.lat === 'number' && Number.isFinite(updates.lat)) {
    payload.lat = clampLatValue(updates.lat);
  }
  if (typeof updates.lng === 'number' && Number.isFinite(updates.lng)) {
    payload.lng = clampLngValue(updates.lng);
  }
  if (typeof updates.active === 'boolean') {
    payload.active = updates.active;
  }

  try {
    await sdk.updateDoc(sdk.doc(sdk.db, 'sos_alerts', alertId), payload);
  } catch {
    // Non-fatal if doc already cleaned up
  }
}

export function subscribeToAdminActiveSosAlerts(
  onData: (alerts: SosAlertRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'sos_alerts';
  let cancelled = false;
  let innerUnsub: Unsubscribe | null = null;

  void getCdnFirebase().then((sdk) => {
    if (cancelled) return;
    const q = sdk.query(
      sdk.collection(sdk.db, 'sos_alerts'),
      sdk.where('active', '==', true),
      sdk.limit(50)
    );
    innerUnsub = sdk.onSnapshot(
      q,
      (snap) => {
        const snapshot = snap as {
          docs: Array<{ id: string; data: () => Record<string, unknown> }>;
        };
        const items = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            createdMs: extractTimestampMillis(data.createdAt),
            alert: {
              id: String(data.id ?? d.id),
              tripId: String(data.tripId ?? ''),
              passengerUid: String(data.passengerUid ?? ''),
              driverUid: String(data.driverUid ?? ''),
              triggeredByUid: String(data.triggeredByUid ?? ''),
              role: data.role === 'driver' ? 'driver' : 'passenger',
              lat: clampLatValue(Number(data.lat)),
              lng: clampLngValue(Number(data.lng)),
              vehicleType: data.vehicleType === 'carro' ? 'carro' : 'moto',
              plate: String(data.plate ?? ''),
              pickupName: String(data.pickupName ?? 'Punto de recogida'),
              destinationName: String(data.destinationName ?? 'Destino'),
              shareToken: String(data.shareToken ?? ''),
              active: Boolean(data.active),
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            } satisfies SosAlertRecord,
          };
        });
        items.sort((a, b) => b.createdMs - a.createdMs);
        onData(items.map((item) => item.alert));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );
  });

  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}



