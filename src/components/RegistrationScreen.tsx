import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  BadgeCheck,
  BellRing,
  Calendar,
  Camera,
  Car,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { SDE_NEIGHBORHOODS } from '../data/sdeData';
import {
  checkFieldUniquenessInFirestore,
  deleteUserAccount,
  DuplicateFieldErrors,
  extractFirebaseErrorMessage,
  isRegistrationComplete,
  registerWithEmailPassword,
  saveUserAccount,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutFirebase,
} from '../firebase';
import {
  AccountType,
  RegisteredAccount,
  TabId,
  VehicleType,
} from '../types';
import type { NotificationPermissionState } from '../utils/notifications';
import {
  calculateAgeFromIsoDate,
  collectRegistrationFieldErrors,
  getFirstRegistrationError,
  getTodayLocalIso,
  normalizeFullName,
  normalizePlate,
  PHOTO_LABELS,
  RegistrationPhotoKey,
  stripNonDigits,
  validateDominicanCedula,
  validateDominicanPhone,
  validateFullName,
  validatePasswordStrength,
  validatePhotoFileSize,
  validateStrictEmail,
} from '../utils/registrationValidation';
import { CarroIcon, MotoIcon } from './VehicleIcons';

interface RegistrationScreenProps {
  authUser: FirebaseUser | null;
  authReady: boolean;
  registeredAccount: RegisteredAccount | null;
  authFirestoreError?: string | null;
  isSyncingAuthDoc?: boolean;
  defaultVehicleType: VehicleType;
  driverUpgradeFlow?: boolean;
  initialRoleIntent?: AccountType | null;
  onClearDriverUpgradeFlow?: () => void;
  notificationPermission?: NotificationPermissionState;
  onEnablePush?: () => void;
  onRetryEnsureUserDoc?: () => void;
  onRegistrationSaved?: (account: RegisteredAccount) => void;
  onNavigateTab: (tab: TabId) => void;
  isAuthorizedAdmin?: boolean;
  onOpenAdmin?: () => void;
}

type DocKey = RegistrationPhotoKey;

const DRIVER_DOC_ITEMS: {
  key: Exclude<DocKey, 'profile'>;
  title: string;
  hint: string;
}[] = [
  {
    key: 'identity',
    title: 'Foto de cédula (frente)',
    hint: 'Lado frontal legible de tu cédula dominicana (máx. 5 MB)',
  },
  {
    key: 'identityBack',
    title: 'Foto de cédula (reverso)',
    hint: 'Lado posterior legible de tu cédula dominicana (máx. 5 MB)',
  },
  {
    key: 'license',
    title: 'Foto de licencia de conducir',
    hint: 'Licencia vigente con categoría y fecha visibles (máx. 5 MB)',
  },
  {
    key: 'registration',
    title: 'Foto de matrícula',
    hint: 'Matrícula o carta de ruta vigente del vehículo (máx. 5 MB)',
  },
  {
    key: 'insurance',
    title: 'Foto de seguro',
    hint: 'Póliza o marbete de seguro vigente (máx. 5 MB)',
  },
  {
    key: 'vehicle',
    title: 'Foto del vehículo',
    hint: 'Foto clara de tu moto o carro con la placa visible (máx. 5 MB)',
  },
];

async function compressImageToDataUrl(
  file: File,
  maxSide = 640,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.readAsDataURL(file);
  });
}

function mapAuthErrorToSpanish(rawMsg: string): string {
  if (rawMsg.includes('popup-closed-by-user')) {
    return 'Cerraste la ventana de Google antes de completar el inicio de sesión.';
  }
  if (rawMsg.includes('auth/operation-not-allowed')) {
    return 'El acceso con Email y Contraseña aún no está habilitado en Firebase Authentication (Sign-in method). Habilítalo en tu consola de Firebase o entra con Google.';
  }
  if (rawMsg.includes('auth/email-already-in-use')) {
    return 'Este correo ya está registrado con otra cuenta. Cambia a "Iniciar sesión" e ingresa tu contraseña.';
  }
  if (rawMsg.includes('auth/invalid-credential') || rawMsg.includes('auth/wrong-password')) {
    return 'Correo o contraseña incorrectos. Verifica tus datos e intenta de nuevo.';
  }
  if (rawMsg.includes('auth/user-not-found')) {
    return 'No existe una cuenta con ese correo. Cambia a "Crear cuenta" para registrarte.';
  }
  if (rawMsg.includes('auth/weak-password')) {
    return 'La contraseña debe tener mínimo 8 caracteres, al menos 1 letra y 1 número.';
  }
  if (rawMsg.includes('auth/invalid-email')) {
    return 'Ingresa un correo válido con @ y extensión .com, .do o .net.';
  }
  return rawMsg || 'No se pudo completar la autenticación.';
}

const EMPTY_URLS: Record<DocKey, string> = {
  profile: '',
  identity: '',
  identityBack: '',
  license: '',
  registration: '',
  insurance: '',
  vehicle: '',
};

export const RegistrationScreen: React.FC<RegistrationScreenProps> = ({
  authUser,
  authReady,
  registeredAccount,
  authFirestoreError,
  isSyncingAuthDoc,
  defaultVehicleType,
  driverUpgradeFlow = false,
  initialRoleIntent = null,
  onClearDriverUpgradeFlow,
  notificationPermission,
  onEnablePush,
  onRetryEnsureUserDoc,
  onRegistrationSaved,
  onNavigateTab,
  isAuthorizedAdmin = false,
  onOpenAdmin,
}) => {
  // Email / Password auth form state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authNombre, setAuthNombre] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authAttempted, setAuthAttempted] = useState(false);

  // Registration form state: keep role unselected until user chooses Pasajero or Conductor
  // unless they already completed registration or entered through an explicit role intent.
  const [rol, setRol] = useState<AccountType | null>(() => {
    if (driverUpgradeFlow) return 'conductor';
    if (registeredAccount?.registroCompleto) return registeredAccount.rol;
    return initialRoleIntent ?? null;
  });
  const [nombre, setNombre] = useState<string>(
    registeredAccount?.nombre || authUser?.displayName || ''
  );
  const [email, setEmail] = useState<string>(
    registeredAccount?.email || authUser?.email || ''
  );
  const [telefono, setTelefono] = useState<string>(
    stripNonDigits(registeredAccount?.telefono ?? '').slice(0, 10)
  );
  const [cedula, setCedula] = useState<string>(
    stripNonDigits(registeredAccount?.cedula ?? '').slice(0, 11)
  );
  const [fechaNacimiento, setFechaNacimiento] = useState<string>(
    registeredAccount?.fechaNacimiento ?? ''
  );
  const [sector, setSector] = useState<string>(registeredAccount?.sector ?? '');
  const [tipoVehiculo, setTipoVehiculo] = useState<VehicleType>(
    registeredAccount?.tipoVehiculo ?? defaultVehicleType
  );
  const [modeloVehiculo, setModeloVehiculo] = useState<string>(
    registeredAccount?.modeloVehiculo ?? ''
  );
  const [colorVehiculo, setColorVehiculo] = useState<string>(
    registeredAccount?.colorVehiculo ?? ''
  );
  const [placa, setPlaca] = useState<string>(
    normalizePlate(registeredAccount?.placa ?? '').slice(0, 8)
  );
  const [numeroLicencia, setNumeroLicencia] = useState<string>(
    stripNonDigits(registeredAccount?.numeroLicencia ?? '')
  );
  const [vencimientoLicencia, setVencimientoLicencia] = useState<string>(
    registeredAccount?.vencimientoLicencia ?? ''
  );
  const [vencimientoSeguro, setVencimientoSeguro] = useState<string>(
    registeredAccount?.vencimientoSeguro ?? ''
  );

  // Persisted image URLs from Firestore
  const [storedUrls, setStoredUrls] = useState<Record<DocKey, string>>({
    profile: registeredAccount?.foto ?? '',
    identity: registeredAccount?.fotoCedula ?? '',
    identityBack: registeredAccount?.fotoCedulaReverso ?? '',
    license: registeredAccount?.licencia ?? '',
    registration: registeredAccount?.matricula ?? '',
    insurance: registeredAccount?.seguro ?? '',
    vehicle: registeredAccount?.fotoVehiculo ?? '',
  });

  // Newly captured/uploaded images waiting to be persisted
  const [pendingDataUrls, setPendingDataUrls] = useState<Partial<Record<DocKey, string>>>({});
  const [photoSizeErrors, setPhotoSizeErrors] = useState<Partial<Record<DocKey, string>>>({});
  const [duplicateErrors, setDuplicateErrors] = useState<DuplicateFieldErrors>({});
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);

  const [liveProfileCaptureId, setLiveProfileCaptureId] = useState<string>(
    registeredAccount?.liveProfileCaptureId ?? ''
  );
  const [isEditingCompleted, setIsEditingCompleted] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraTarget, setCameraTarget] = useState<'profile' | 'identity' | 'license' | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraErrorTarget, setCameraErrorTarget] = useState<
    'profile' | 'identity' | 'license' | null
  >(null);

  const dobRequestSeqRef = useRef(0);
  const [isExtractingDob, setIsExtractingDob] = useState(false);
  const [dobExtractNote, setDobExtractNote] = useState<{
    kind: 'info' | 'success' | 'warn';
    text: string;
  } | null>(null);

  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const todayIso = getTodayLocalIso();

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraTarget(null);
    setIsStartingCamera(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraTarget && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Ignore autoplay promise rejection
      });
    }
  }, [cameraTarget]);

  useEffect(() => {
    stopCamera();
  }, [rol, stopCamera]);

  // Sync role intent when navigating into Registro from Passenger, Driver, or Menu
  useEffect(() => {
    if (driverUpgradeFlow) {
      setRol('conductor');
      return;
    }
    if (registeredAccount?.registroCompleto) {
      setRol(registeredAccount.rol);
      return;
    }
    if (initialRoleIntent) {
      setRol(initialRoleIntent);
    }
  }, [driverUpgradeFlow, initialRoleIntent, registeredAccount?.registroCompleto, registeredAccount?.rol]);

  // Sync form fields from Firestore document (only lock role once registration is complete)
  useEffect(() => {
    if (registeredAccount) {
      if (driverUpgradeFlow) {
        setRol('conductor');
        setIsEditingCompleted(true);
      } else if (registeredAccount.registroCompleto) {
        setRol(registeredAccount.rol);
      }
      setNombre((prev) => registeredAccount.nombre || prev || authUser?.displayName || '');
      setEmail(registeredAccount.email || authUser?.email || '');
      setTelefono((prev) => {
        const cleanSaved = stripNonDigits(registeredAccount.telefono ?? '');
        if (cleanSaved) return cleanSaved.slice(-10);
        return prev;
      });
      setCedula(stripNonDigits(registeredAccount.cedula ?? '').slice(0, 11));
      setFechaNacimiento(registeredAccount.fechaNacimiento ?? '');
      setSector(registeredAccount.sector ?? '');
      setStoredUrls({
        profile: registeredAccount.foto ?? '',
        identity: registeredAccount.fotoCedula ?? '',
        identityBack: registeredAccount.fotoCedulaReverso ?? '',
        license: registeredAccount.licencia ?? '',
        registration: registeredAccount.matricula ?? '',
        insurance: registeredAccount.seguro ?? '',
        vehicle: registeredAccount.fotoVehiculo ?? '',
      });
      setLiveProfileCaptureId(registeredAccount.liveProfileCaptureId ?? '');
      if (registeredAccount.rol === 'conductor') {
        setTipoVehiculo(registeredAccount.tipoVehiculo ?? 'moto');
        setModeloVehiculo(registeredAccount.modeloVehiculo ?? '');
        setColorVehiculo(registeredAccount.colorVehiculo ?? '');
        setPlaca(normalizePlate(registeredAccount.placa ?? '').slice(0, 8));
        setNumeroLicencia(stripNonDigits(registeredAccount.numeroLicencia ?? ''));
        setVencimientoLicencia(registeredAccount.vencimientoLicencia ?? '');
        setVencimientoSeguro(registeredAccount.vencimientoSeguro ?? '');
      }
      return;
    }

    if (authUser) {
      setNombre((prev) => prev || authUser.displayName || '');
      setEmail((prev) => prev || authUser.email || '');
    }
  }, [registeredAccount, authUser, driverUpgradeFlow]);

  // Real-time debounced Firestore uniqueness check for cédula, teléfono, and correo
  useEffect(() => {
    if (!authUser) {
      setDuplicateErrors({});
      setIsCheckingDuplicates(false);
      return;
    }

    const cedulaToCheck = validateDominicanCedula(cedula) === null ? cedula : '';
    const phoneToCheck = validateDominicanPhone(telefono) === null ? telefono : '';
    const emailToCheck = validateStrictEmail(email) === null ? email.trim().toLowerCase() : '';

    if (!cedulaToCheck && !phoneToCheck && !emailToCheck) {
      setDuplicateErrors({});
      setIsCheckingDuplicates(false);
      return;
    }

    let cancelled = false;
    setIsCheckingDuplicates(true);
    const timer = window.setTimeout(() => {
      void checkFieldUniquenessInFirestore(authUser.uid, {
        cedula: cedulaToCheck || undefined,
        telefono: phoneToCheck || undefined,
        email: emailToCheck || undefined,
      })
        .then((res) => {
          if (!cancelled) {
            setDuplicateErrors(res);
          }
        })
        .catch(() => {
          // Non-fatal preview error; saveUserAccount will enforce strictly
        })
        .finally(() => {
          if (!cancelled) {
            setIsCheckingDuplicates(false);
          }
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authUser, cedula, telefono, email]);

  // Step 1 Auth Inline Validation
  const authNombreErr = authMode === 'signup' ? validateFullName(authNombre) : null;
  const authEmailErr = validateStrictEmail(authEmail);
  const authPasswordErr =
    authMode === 'signup'
      ? validatePasswordStrength(authPassword)
      : authPassword.length === 0
        ? 'Ingresa tu contraseña'
        : null;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsAuthenticating(true);
    try {
      await signInWithGooglePopup();
    } catch (error) {
      const msg = extractFirebaseErrorMessage(error);
      setErrorMessage(mapAuthErrorToSpanish(msg));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthAttempted(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (authEmailErr || authPasswordErr || (authMode === 'signup' && authNombreErr)) {
      setErrorMessage('Corrige los errores marcados en rojo antes de continuar.');
      return;
    }

    const cleanEmail = authEmail.trim().toLowerCase();
    const cleanAuthNombre = normalizeFullName(authNombre);

    setIsAuthenticating(true);
    try {
      if (authMode === 'signup') {
        await registerWithEmailPassword(cleanAuthNombre, cleanEmail, authPassword);
      } else {
        await signInWithEmailPassword(cleanEmail, authPassword);
      }
      setAuthPassword('');
      setAuthAttempted(false);
    } catch (error) {
      const msg = extractFirebaseErrorMessage(error);
      setErrorMessage(mapAuthErrorToSpanish(msg));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    stopCamera();
    dobRequestSeqRef.current += 1;
    setIsExtractingDob(false);
    setDobExtractNote(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsEditingCompleted(false);
    setStoredUrls({ ...EMPTY_URLS });
    setPendingDataUrls({});
    setPhotoSizeErrors({});
    setDuplicateErrors({});
    setLiveProfileCaptureId('');
    await signOutFirebase();
    setConfirmDelete(false);
  };

  const autoFillBirthDateFromCedula = useCallback(
    async (ocrImageDataUrl: string, options: { overwrite: boolean }) => {
      const requestId = ++dobRequestSeqRef.current;
      setIsExtractingDob(true);
      setDobExtractNote({
        kind: 'info',
        text: 'Leyendo fecha de nacimiento de tu cédula...',
      });

      try {
        const res = await fetch('/api/extract-cedula-dob', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl: ocrImageDataUrl }),
        });

        if (requestId !== dobRequestSeqRef.current) return;

        if (!res.ok) {
          setDobExtractNote({
            kind: 'warn',
            text: 'No pudimos leer la fecha automáticamente; puedes ingresarla manualmente.',
          });
          return;
        }

        const payload = (await res.json()) as {
          found?: boolean;
          fechaNacimiento?: string;
        };

        if (requestId !== dobRequestSeqRef.current) return;

        const detectedDate =
          typeof payload.fechaNacimiento === 'string' ? payload.fechaNacimiento.trim() : '';

        if (payload.found && /^\d{4}-\d{2}-\d{2}$/.test(detectedDate)) {
          setFechaNacimiento((prev) =>
            options.overwrite || !prev.trim() ? detectedDate : prev
          );
          setDobExtractNote({
            kind: 'success',
            text: 'Fecha de nacimiento completada automáticamente desde tu cédula.',
          });
        } else {
          setDobExtractNote({
            kind: 'warn',
            text: 'No se distingue la fecha de nacimiento en la foto; ingrésala manualmente.',
          });
        }
      } catch {
        if (requestId !== dobRequestSeqRef.current) return;
        setDobExtractNote({
          kind: 'warn',
          text: 'No pudimos leer la fecha automáticamente; puedes ingresarla manualmente.',
        });
      } finally {
        if (requestId === dobRequestSeqRef.current) {
          setIsExtractingDob(false);
        }
      }
    },
    []
  );

  const handleStartLiveCamera = async (
    target: 'profile' | 'identity' | 'license' = 'profile',
    overrideFacing?: 'user' | 'environment'
  ) => {
    const chosenFacing = overrideFacing ?? (target === 'profile' ? 'user' : 'environment');
    setCameraError(null);
    setCameraErrorTarget(null);
    setErrorMessage(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        target === 'license'
          ? 'Este navegador no permite acceso directo a la cámara. Usa "Archivo" para adjuntar tu licencia.'
          : target === 'identity'
            ? 'Este navegador no permite acceso directo a la cámara. Usa "Galería" para subir tu cédula.'
            : 'Este navegador no permite acceso directo a la cámara. Usa "Galería" para subir tu foto de perfil.'
      );
      setCameraErrorTarget(target);
      return;
    }

    stopCamera();
    setCameraFacingMode(chosenFacing);
    setIsStartingCamera(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: chosenFacing },
            width: { ideal: target === 'profile' ? 640 : 1280 },
            height: { ideal: target === 'profile' ? 640 : 720 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraTarget(target);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          target === 'license'
            ? 'Permiso de cámara denegado. Habilita la cámara para fotografiar tu licencia de conducir o usa "Archivo".'
            : target === 'identity'
              ? 'Permiso de cámara denegado. Habilita la cámara o sube tu cédula desde la galería.'
              : 'Permiso de cámara denegado. Puedes subir tu foto de perfil desde la galería.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No se detectó una cámara disponible en este dispositivo.');
      } else {
        setCameraError('No se pudo iniciar la cámara del dispositivo. Intenta nuevamente.');
      }
      setCameraErrorTarget(target);
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleCaptureCameraPhoto = () => {
    const activeTarget = cameraTarget;
    if (!activeTarget) return;
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('La cámara aún está iniciando. Espera un segundo e intenta de nuevo.');
      setCameraErrorTarget(activeTarget);
      return;
    }

    const renderScaledDataUrl = (maxSide: number, quality: number): string | null => {
      const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
      const width = Math.max(1, Math.round(video.videoWidth * scale));
      const height = Math.max(1, Math.round(video.videoHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', quality);
    };

    const storageDataUrl =
      activeTarget === 'license'
        ? renderScaledDataUrl(960, 0.82)
        : renderScaledDataUrl(640, 0.75);

    if (!storageDataUrl) {
      setCameraError('No se pudo capturar la imagen de la cámara.');
      setCameraErrorTarget(activeTarget);
      return;
    }

    if (activeTarget === 'profile') {
      const uidSlug =
        (authUser?.uid ?? 'foke').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 12) || 'user';
      const captureId = `cam-${uidSlug}-${Date.now()}.jpg`;
      setLiveProfileCaptureId(captureId);
      setPendingDataUrls((prev) => ({ ...prev, profile: storageDataUrl }));
      setPhotoSizeErrors((prev) => {
        const next = { ...prev };
        delete next.profile;
        return next;
      });
      setAvatarFailed(false);
    } else if (activeTarget === 'identity') {
      const ocrDataUrl = renderScaledDataUrl(1280, 0.88) ?? storageDataUrl;
      setPendingDataUrls((prev) => ({ ...prev, identity: storageDataUrl }));
      setPhotoSizeErrors((prev) => {
        const next = { ...prev };
        delete next.identity;
        return next;
      });
      void autoFillBirthDateFromCedula(ocrDataUrl, { overwrite: true });
    } else {
      setPendingDataUrls((prev) => ({ ...prev, license: storageDataUrl }));
      setPhotoSizeErrors((prev) => {
        const next = { ...prev };
        delete next.license;
        return next;
      });
    }

    setCameraError(null);
    setCameraErrorTarget(null);
    setErrorMessage(null);
    stopCamera();
  };

  const handleImageFileChange = async (
    key: DocKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const sizeOrTypeErr = validatePhotoFileSize(file);
    if (sizeOrTypeErr) {
      setPhotoSizeErrors((prev) => ({ ...prev, [key]: sizeOrTypeErr }));
      return;
    }

    setErrorMessage(null);
    setPhotoSizeErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.72);
      setPendingDataUrls((prev) => ({ ...prev, [key]: dataUrl }));
      if (key === 'profile') {
        setLiveProfileCaptureId('');
        setAvatarFailed(false);
      }
      if (key === 'identity' || (key === 'identityBack' && !fechaNacimiento.trim())) {
        const ocrDataUrl = await compressImageToDataUrl(file, 1280, 0.88);
        void autoFillBirthDateFromCedula(ocrDataUrl, {
          overwrite: key === 'identity',
        });
      }
    } catch {
      setPhotoSizeErrors((prev) => ({
        ...prev,
        [key]: 'No pudimos procesar esta foto. Intenta con otra imagen.',
      }));
    }
  };

  // Compute full deterministic validation state live for inline errors & green submit button
  const validationPayload = useMemo(() => {
    if (!rol) return null;
    return {
      rol,
      nombre,
      email,
      telefono,
      cedula,
      fechaNacimiento,
      sector,
      fotoUrl: storedUrls.profile || undefined,
      fotoDataUrl: pendingDataUrls.profile || undefined,
      fotoCedulaUrl: storedUrls.identity || undefined,
      fotoCedulaDataUrl: pendingDataUrls.identity || undefined,
      fotoCedulaReversoUrl: storedUrls.identityBack || undefined,
      fotoCedulaReversoDataUrl: pendingDataUrls.identityBack || undefined,
      ...(liveProfileCaptureId ? { liveProfileCaptureId } : {}),
      ...(rol === 'conductor'
        ? {
            tipoVehiculo,
            modeloVehiculo,
            colorVehiculo,
            placa: normalizePlate(placa),
            numeroLicencia,
            vencimientoLicencia,
            vencimientoSeguro,
            licenciaUrl: storedUrls.license || undefined,
            licenciaDataUrl: pendingDataUrls.license || undefined,
            matriculaUrl: storedUrls.registration || undefined,
            matriculaDataUrl: pendingDataUrls.registration || undefined,
            seguroUrl: storedUrls.insurance || undefined,
            seguroDataUrl: pendingDataUrls.insurance || undefined,
            fotoVehiculoUrl: storedUrls.vehicle || undefined,
            fotoVehiculoDataUrl: pendingDataUrls.vehicle || undefined,
          }
        : {}),
    };
  }, [
    rol,
    nombre,
    email,
    telefono,
    cedula,
    fechaNacimiento,
    sector,
    storedUrls,
    pendingDataUrls,
    liveProfileCaptureId,
    tipoVehiculo,
    modeloVehiculo,
    colorVehiculo,
    placa,
    numeroLicencia,
    vencimientoLicencia,
    vencimientoSeguro,
  ]);

  const fieldErrors = useMemo(
    () =>
      validationPayload
        ? collectRegistrationFieldErrors(validationPayload)
        : { photos: {} },
    [validationPayload]
  );

  const hasPhotoSizeErrors = Object.values(photoSizeErrors).some(Boolean);
  const hasDuplicateErrors = Boolean(
    duplicateErrors.cedula || duplicateErrors.telefono || duplicateErrors.email
  );
  const firstRuleError = validationPayload ? getFirstRegistrationError(fieldErrors) : null;

  const isFormCompletelyValid =
    Boolean(rol) &&
    Boolean(authUser) &&
    !authFirestoreError &&
    !isCheckingDuplicates &&
    !firstRuleError &&
    !hasDuplicateErrors &&
    !hasPhotoSizeErrors;

  const calculatedAge = calculateAgeFromIsoDate(fechaNacimiento);

  const registrationCompleteSnapshot = isRegistrationComplete(registeredAccount);
  const isAlreadyApprovedComplete =
    Boolean(authUser) &&
    !authFirestoreError &&
    registrationCompleteSnapshot &&
    registeredAccount?.status === 'aprobado';

  const hasPendingRegistrationChanges = useMemo(() => {
    if (!rol) return false;
    if (!registeredAccount || !registrationCompleteSnapshot) return true;
    if (Object.keys(pendingDataUrls).length > 0) return true;
    if (rol !== registeredAccount.rol) return true;
    if (normalizeFullName(nombre) !== normalizeFullName(registeredAccount.nombre ?? '')) return true;
    if (email.trim().toLowerCase() !== (registeredAccount.email ?? '').trim().toLowerCase()) return true;
    if (stripNonDigits(telefono) !== stripNonDigits(registeredAccount.telefono ?? '')) return true;
    if (stripNonDigits(cedula) !== stripNonDigits(registeredAccount.cedula ?? '')) return true;
    if (fechaNacimiento.trim() !== (registeredAccount.fechaNacimiento ?? '').trim()) return true;
    if (sector.trim() !== (registeredAccount.sector ?? '').trim()) return true;
    if (rol === 'conductor') {
      if (tipoVehiculo !== (registeredAccount.tipoVehiculo ?? 'moto')) return true;
      if (modeloVehiculo.trim() !== (registeredAccount.modeloVehiculo ?? '').trim()) return true;
      if (colorVehiculo.trim() !== (registeredAccount.colorVehiculo ?? '').trim()) return true;
      if (normalizePlate(placa) !== normalizePlate(registeredAccount.placa ?? '')) return true;
      if (stripNonDigits(numeroLicencia) !== stripNonDigits(registeredAccount.numeroLicencia ?? '')) {
        return true;
      }
      if (vencimientoLicencia.trim() !== (registeredAccount.vencimientoLicencia ?? '').trim()) {
        return true;
      }
      if (vencimientoSeguro.trim() !== (registeredAccount.vencimientoSeguro ?? '').trim()) {
        return true;
      }
    }
    return false;
  }, [
    registeredAccount,
    registrationCompleteSnapshot,
    pendingDataUrls,
    rol,
    nombre,
    email,
    telefono,
    cedula,
    fechaNacimiento,
    sector,
    tipoVehiculo,
    modeloVehiculo,
    colorVehiculo,
    placa,
    numeroLicencia,
    vencimientoLicencia,
    vencimientoSeguro,
  ]);

  // Clear stale red error banner if Firestore account is already complete & approved
  useEffect(() => {
    if (isAlreadyApprovedComplete && !hasPendingRegistrationChanges) {
      setErrorMessage(null);
    }
  }, [isAlreadyApprovedComplete, hasPendingRegistrationChanges]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!authUser) {
      setErrorMessage('Primero inicia sesión con Google o Email/Contraseña para guardar tu registro.');
      return;
    }

    if (authFirestoreError) {
      setErrorMessage(
        `No se pudo crear tu documento inicial en Firestore: ${authFirestoreError}. Reintenta la conexión antes de continuar.`
      );
      return;
    }

    // If user account is already APROBADO with no changes, do NOT re-save to Firestore
    if (isAlreadyApprovedComplete && !hasPendingRegistrationChanges && !driverUpgradeFlow) {
      setErrorMessage(null);
      setIsEditingCompleted(false);
      setSuccessMessage('Tu cuenta ya está aprobada y guardada en Firestore.');
      return;
    }

    if (!rol || !validationPayload) {
      setErrorMessage('Selecciona si deseas registrarte como Pasajero o como Conductor.');
      return;
    }

    const normalizedName = normalizeFullName(nombre);
    const normalizedPlateVal = normalizePlate(placa);
    setNombre(normalizedName);
    if (rol === 'conductor') {
      setPlaca(normalizedPlateVal);
    }

    if (!isFormCompletelyValid) {
      setErrorMessage(
        duplicateErrors.cedula ||
          duplicateErrors.telefono ||
          duplicateErrors.email ||
          Object.values(photoSizeErrors).find(Boolean) ||
          firstRuleError ||
          'Revisa todos los campos marcados en rojo antes de guardar.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const savedAccount = await saveUserAccount(authUser.uid, {
        ...validationPayload,
        rol,
        nombre: normalizedName,
        email: email.trim().toLowerCase(),
        telefono: stripNonDigits(telefono),
        cedula: stripNonDigits(cedula),
        placa: normalizedPlateVal,
      });
      setErrorMessage(null);
      setPendingDataUrls({});
      setPhotoSizeErrors({});
      setIsEditingCompleted(false);
      onRegistrationSaved?.(savedAccount);
      setSuccessMessage(
        savedAccount.rol === 'pasajero' && savedAccount.status === 'aprobado'
          ? '¡Registro aprobado! Ya puedes pedir viajes en el mapa.'
          : '¡Todo guardado correctamente en Firestore! Tu cuenta de conductor está "En revisión".'
      );
    } catch (error) {
      const msg = extractFirebaseErrorMessage(error);
      if (msg.includes('Missing or insufficient permissions')) {
        setErrorMessage(
          'Error de permisos en Firestore al guardar. Verifica tu sesión e intenta nuevamente.'
        );
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRegistration = async () => {
    if (!authUser) return;
    stopCamera();
    setIsDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteUserAccount(authUser.uid);
      setConfirmDelete(false);
      setIsEditingCompleted(false);
      setCedula('');
      setTelefono('');
      setFechaNacimiento('');
      setModeloVehiculo('');
      setColorVehiculo('');
      setPlaca('');
      setNumeroLicencia('');
      setVencimientoLicencia('');
      setVencimientoSeguro('');
      setStoredUrls({ ...EMPTY_URLS });
      setPendingDataUrls({});
      setPhotoSizeErrors({});
      setDuplicateErrors({});
      setLiveProfileCaptureId('');
      setSuccessMessage('Tu registro fue eliminado de Firestore.');
    } catch (error) {
      setErrorMessage(
        `No se pudo eliminar el registro en Firestore: ${extractFirebaseErrorMessage(error)}`
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const getPreview = (key: DocKey): string =>
    pendingDataUrls[key] || storedUrls[key] || '';

  const registrationComplete = isRegistrationComplete(registeredAccount);
  const uploadedDriverDocsCount = DRIVER_DOC_ITEMS.filter((d) => Boolean(getPreview(d.key))).length;
  const hasProfilePhoto = Boolean(getPreview('profile'));
  const hasPassengerIdentityFront = Boolean(getPreview('identity'));
  const hasPassengerIdentityBack = Boolean(getPreview('identityBack'));
  const passengerChecklistCount =
    (hasPassengerIdentityFront ? 1 : 0) +
    (hasPassengerIdentityBack ? 1 : 0) +
    (hasProfilePhoto ? 1 : 0);

  const statusLabel =
    registeredAccount?.status === 'aprobado'
      ? 'Aprobado'
      : registeredAccount?.status === 'rechazado'
        ? 'Rechazado'
        : 'En revisión';

  const credentialPhoto = getPreview('profile') || authUser?.photoURL || undefined;

  const showPendingApprovalScreen =
    Boolean(authUser) &&
    !authFirestoreError &&
    registrationComplete &&
    registeredAccount?.rol === 'conductor' &&
    registeredAccount?.status !== 'aprobado' &&
    !isEditingCompleted;

  const renderFieldError = (msg?: string | null) =>
    msg ? (
      <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1">
        {msg}
      </p>
    ) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-none">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                {!authUser
                  ? 'Acceso obligatorio FOKE DRIVERS'
                  : rol === 'conductor'
                    ? 'Completa tu registro de conductor'
                    : rol === 'pasajero'
                      ? 'Completa tu registro de pasajero'
                      : 'Elige tu tipo de cuenta FOKE DRIVERS'}
              </h1>
              {registrationComplete && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase ${
                    registeredAccount?.status === 'aprobado'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : registeredAccount?.status === 'rechazado'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {statusLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {!authUser
                ? 'Inicia sesión con Google o con Email y Contraseña. Luego elige si eres Pasajero o Conductor para ver solo tus requisitos.'
                : !rol
                  ? 'Selecciona Pasajero o Conductor en el paso 2 para mostrar únicamente los requisitos que te corresponden.'
                  : !registrationComplete
                    ? rol === 'conductor'
                      ? 'Completa tus datos, vehículo, licencia, seguro y 7 fotos obligatorias. El botón Guardar se activará en verde cuando todo esté correcto.'
                      : 'Completa tus datos personales y tus 3 fotos obligatorias. El botón Guardar se activará en verde cuando todo esté correcto.'
                    : 'Tus datos y documentos verificados están guardados en Firestore.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAuthorizedAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-95"
            >
              <ShieldCheck className="w-4 h-4" />
              Panel Admin
            </button>
          )}
          {authUser && (
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 hover:border-rose-400/60 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar sesión
            </button>
          )}
        </div>
      </section>

      {/* Critical Firestore Error Banner */}
      {authFirestoreError && (
        <section
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-[#1D0B11] border border-rose-300 dark:border-rose-500/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-bold text-rose-800 dark:text-rose-200">
                Error guardando usuario en Firestore
              </p>
              <p className="text-rose-700 dark:text-rose-300">{authFirestoreError}</p>
            </div>
          </div>
          {onRetryEnsureUserDoc && (
            <button
              type="button"
              disabled={isSyncingAuthDoc}
              onClick={onRetryEnsureUserDoc}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAuthDoc ? 'animate-spin' : ''}`} />
              {isSyncingAuthDoc ? 'Reintentando...' : 'Reintentar en Firestore'}
            </button>
          )}
        </section>
      )}

      {/* "En revisión" Dedicated State for Conductors */}
      {showPendingApprovalScreen ? (
        <section
          className={`rounded-2xl bg-white dark:bg-[#101218] p-6 sm:p-8 space-y-5 shadow-sm dark:shadow-none border ${
            registeredAccount?.status === 'rechazado'
              ? 'border-rose-400/55 dark:border-rose-500/40'
              : 'border-amber-400/45 dark:border-amber-500/35'
          }`}
        >
          <div className="flex flex-col items-center text-center max-w-xl mx-auto space-y-3">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                registeredAccount?.status === 'rechazado'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              {registeredAccount?.status === 'rechazado' ? (
                <AlertTriangle className="w-8 h-8" />
              ) : (
                <Clock className="w-8 h-8" />
              )}
            </div>
            <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
              {registeredAccount?.status === 'rechazado' ? 'Registro rechazado' : 'En revisión'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {registeredAccount?.status === 'rechazado'
                ? 'Tu solicitud de conductor fue rechazada. Puedes actualizar tus datos y tomar una nueva foto de tu licencia abajo para volver a enviarla.'
                : 'Tu registro de Conductor y tus 7 documentos ya fueron validados y guardados en Firebase. Mientras tu cuenta esté en revisión, no podrás recibir solicitudes de viaje.'}
            </p>
          </div>

          <div className="max-w-xl mx-auto rounded-2xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Tu nombre (solo visible para ti)</p>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {registeredAccount?.nombre}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Vehículo y Placa</p>
              <p className="font-bold text-[#0891B2] dark:text-[#1ECBE1]">
                {registeredAccount?.tipoVehiculo === 'carro' ? 'Carro' : 'Moto'} ·{' '}
                {registeredAccount?.placa}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Estado actual</p>
              <p
                className={`font-bold uppercase ${
                  registeredAccount?.status === 'rechazado'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-300'
                }`}
              >
                {registeredAccount?.status === 'rechazado' ? 'Rechazado' : 'En revisión'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Validación de documentos</p>
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                Verificada y protegida
              </p>
            </div>
          </div>

          {/* Automatic Push Notification Status */}
          <div className="max-w-xl mx-auto rounded-2xl bg-[#0891B2]/8 dark:bg-[#1ECBE1]/10 border border-[#0891B2]/30 dark:border-[#1ECBE1]/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <BellRing className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  {notificationPermission === 'granted'
                    ? 'Notificaciones push automáticas activadas'
                    : 'Aviso automático al aprobar o rechazar tu licencia'}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {notificationPermission === 'granted'
                    ? 'Recibirás una notificación push al instante en tu dispositivo en cuanto el administrador revise tu licencia.'
                    : notificationPermission === 'denied'
                      ? 'Las notificaciones del navegador están bloqueadas; aún verás la alerta automática dentro de la app.'
                      : 'Activa las notificaciones push para enterarte al instante cuando tu licencia sea aprobada o rechazada.'}
                </p>
              </div>
            </div>
            {onEnablePush &&
              notificationPermission !== 'granted' &&
              notificationPermission !== 'denied' &&
              notificationPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={onEnablePush}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Activar push
                </button>
              )}
          </div>

          {successMessage && (
            <div className="max-w-xl mx-auto rounded-xl bg-emerald-50 dark:bg-[#091A14] border border-emerald-200 dark:border-emerald-500/35 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 text-center">
              {successMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsEditingCompleted(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
              {registeredAccount?.status === 'rechazado'
                ? 'Actualizar licencia y documentos'
                : 'Editar datos o documentos'}
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Auth + Mandatory Validated Registration Form */}
          <div className="lg:col-span-7 space-y-4">
            {/* Step 1: Google OR Email/Password Login */}
            <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                  1. Inicia sesión o crea tu cuenta
                </h2>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {!authReady
                    ? 'Comprobando...'
                    : authUser
                      ? isSyncingAuthDoc
                        ? 'Creando en Firestore...'
                        : 'Conectado'
                      : 'Obligatorio'}
                </span>
              </div>

              {!authUser ? (
                <div className="space-y-4">
                  {/* Google Sign-In */}
                  <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Entrar rápido con Google
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Crea automáticamente tu registro inicial en Firestore al iniciar sesión.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!authReady || isAuthenticating}
                      onClick={handleGoogleSignIn}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] disabled:opacity-60 text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      {isAuthenticating ? 'Conectando...' : 'Continuar con Google'}
                    </button>
                  </div>

                  {/* Email & Password Auth */}
                  <form
                    onSubmit={handleEmailAuthSubmit}
                    noValidate
                    className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                        O usa tu Email y Contraseña
                      </p>
                      <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-[#161A23] p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('signup');
                            setAuthAttempted(false);
                            setErrorMessage(null);
                          }}
                          className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                            authMode === 'signup'
                              ? 'bg-white dark:bg-[#1ECBE1] text-slate-900 dark:text-[#041317] shadow-sm'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Crear cuenta
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('login');
                            setAuthAttempted(false);
                            setErrorMessage(null);
                          }}
                          className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                            authMode === 'login'
                              ? 'bg-white dark:bg-[#1ECBE1] text-slate-900 dark:text-[#041317] shadow-sm'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Iniciar sesión
                        </button>
                      </div>
                    </div>

                    {authMode === 'signup' && (
                      <div>
                        <input
                          type="text"
                          value={authNombre}
                          onChange={(e) => setAuthNombre(e.target.value)}
                          onBlur={() => setAuthNombre((v) => normalizeFullName(v))}
                          placeholder="Nombre y apellido (mín. 10 letras)"
                          className={`w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#101218] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                            authNombreErr && (authAttempted || authNombre.length > 0)
                              ? 'border-rose-500'
                              : 'border-slate-200 dark:border-white/10 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                          }`}
                        />
                        {(authAttempted || authNombre.length > 0) && renderFieldError(authNombreErr)}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <input
                          type="email"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="correo@ejemplo.com (.do / .net)"
                          className={`w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#101218] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                            authEmailErr && (authAttempted || authEmail.length > 0)
                              ? 'border-rose-500'
                              : 'border-slate-200 dark:border-white/10 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                          }`}
                        />
                        {(authAttempted || authEmail.length > 0) && renderFieldError(authEmailErr)}
                      </div>
                      <div>
                        <input
                          type="password"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Contraseña (mín. 8, letra y número)"
                          className={`w-full min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#101218] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                            authPasswordErr && (authAttempted || authPassword.length > 0)
                              ? 'border-rose-500'
                              : 'border-slate-200 dark:border-white/10 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                          }`}
                        />
                        {(authAttempted || authPassword.length > 0) &&
                          renderFieldError(authPasswordErr)}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!authReady || isAuthenticating}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 text-white dark:text-slate-900 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <UserPlus className="w-4 h-4" />
                      {isAuthenticating
                        ? 'Creando sesión y guardando en Firestore...'
                        : authMode === 'signup'
                          ? 'Registrarme con Email y Contraseña'
                          : 'Entrar con Email y Contraseña'}
                    </button>
                  </form>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-50 dark:bg-[#1A0B10] border border-rose-200 dark:border-rose-500/35 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                    >
                      {errorMessage}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-cyan-50/70 dark:bg-[#111920] border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full overflow-hidden bg-[#0891B2]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0 border border-[#0891B2]/40 dark:border-[#1ECBE1]/40">
                      {authUser.photoURL && !avatarFailed ? (
                        <img
                          src={authUser.photoURL}
                          alt={authUser.displayName || 'Avatar'}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {authUser.displayName || nombre || 'Usuario autenticado'}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {authUser.email}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                      authFirestoreError
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {authFirestoreError ? 'Error Firestore' : 'En Firestore'}
                  </span>
                </div>
              )}

              {authUser && isAuthorizedAdmin && onOpenAdmin && (
                <div className="rounded-xl bg-[#0891B2]/10 dark:bg-[#1ECBE1]/10 border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Sesión de Administrador verificada
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Accede directamente a tus usuarios registrados, cédulas, placas y descargas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Abrir Panel Admin
                  </button>
                </div>
              )}
            </section>

            {/* Step 2: Mandatory Registration Form with Full Deterministic Validation */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  2.{' '}
                  {rol === 'conductor'
                    ? 'Completa tu registro de conductor'
                    : rol === 'pasajero'
                      ? 'Completa tu registro de pasajero'
                      : '¿Cómo te vas a registrar?'}
                </h2>
                {isEditingCompleted && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingCompleted(false);
                      onClearDriverUpgradeFlow?.();
                      if (registeredAccount?.registroCompleto && registeredAccount?.rol) {
                        setRol(registeredAccount.rol);
                      }
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              {/* Role Toggle: Visible ONLY before registration is completed (locked for already-registered passengers unless inside "Quiero ser conductor" upgrade flow, and locked for completed conductors) */}
              {!registeredAccount?.registroCompleto ? (
                <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Tipo de cuenta">
                  {(
                    [
                      {
                        id: 'pasajero',
                        label: 'Pasajero',
                        desc: 'Pedir Moto o Carro',
                        icon: <User className="w-5 h-5" />,
                      },
                      {
                        id: 'conductor',
                        label: 'Conductor',
                        desc: 'Recibir viajes con tu vehículo',
                        icon: <Car className="w-5 h-5" />,
                      },
                    ] as const
                  ).map((roleOption) => {
                    const selected = rol === roleOption.id;
                    return (
                      <button
                        key={roleOption.id}
                        type="button"
                        onClick={() => {
                          setRol(roleOption.id);
                          setErrorMessage(null);
                        }}
                        aria-pressed={selected}
                        className={`min-h-[72px] p-3 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 cursor-pointer ${
                          selected
                            ? 'bg-cyan-50/90 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                            : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={
                              selected
                                ? 'text-[#0891B2] dark:text-[#1ECBE1]'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {roleOption.icon}
                          </span>
                          {selected && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0891B2] dark:text-[#1ECBE1]">
                              Activo
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {roleOption.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                            {roleOption.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl bg-cyan-50/80 dark:bg-[#111920] border border-[#0891B2]/40 dark:border-[#1ECBE1]/40 px-3.5 py-2.5 flex items-center gap-2.5">
                  {rol === 'conductor' ? (
                    <Car className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                  ) : (
                    <User className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                  )}
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {driverUpgradeFlow
                      ? 'Solicitud para activar Modo Conductor · Requiere aprobación del administrador'
                      : rol === 'conductor'
                        ? 'Cuenta registrada como Conductor'
                        : 'Cuenta registrada como Pasajero'}
                  </p>
                </div>
              )}

              {!rol ? (
                <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-dashed border-slate-300 dark:border-white/15 p-4 text-center space-y-1.5">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Selecciona Pasajero o Conductor arriba
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Solo te mostraremos los requisitos y documentos que corresponden al tipo de cuenta que elijas.
                  </p>
                </div>
              ) : (
                <>
                  {/* Role-specific Requirements Summary Banner */}
                  <div className="rounded-xl bg-cyan-50/70 dark:bg-[#111920] border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 p-3 space-y-1.5">
                    <p className="text-xs font-bold text-[#0891B2] dark:text-[#1ECBE1] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      {rol === 'conductor'
                        ? 'Requisitos obligatorios para Conductor'
                        : 'Requisitos obligatorios para Pasajero'}
                    </p>
                    {rol === 'conductor' ? (
                      <ul className="text-[11px] text-slate-700 dark:text-slate-200 space-y-0.5 list-disc list-inside">
                        <li>Ser mayor de edad (mínimo 21 años) con cédula dominicana de 11 dígitos.</li>
                        <li>Datos de tu vehículo (Moto o Carro, marca/modelo, placa de 7–8 caracteres y color).</li>
                        <li>Licencia de conducir y seguro vigentes (números y fechas de vencimiento).</li>
                        <li>7 fotos: perfil, cédula frente y reverso, licencia, matrícula, seguro y vehículo.</li>
                      </ul>
                    ) : (
                      <ul className="text-[11px] text-slate-700 dark:text-slate-200 space-y-0.5 list-disc list-inside">
                        <li>Ser mayor de edad (mínimo 18 años) con cédula dominicana de 11 dígitos.</li>
                        <li>Datos personales: nombre completo, teléfono RD, correo y sector.</li>
                        <li>3 fotos: foto de perfil, cédula (frente) y cédula (reverso).</li>
                      </ul>
                    )}
                  </div>

              {/* 1. Nombre completo + 3. Teléfono */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nombre completo *
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    onBlur={() => setNombre((v) => normalizeFullName(v))}
                    placeholder="Juan Carlos Pérez"
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                      fieldErrors.nombre
                        ? 'border-rose-500'
                        : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                    }`}
                  />
                  {renderFieldError(fieldErrors.nombre)}
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Teléfono RD (10 dígitos: 809/829/849) *
                  </span>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={telefono}
                      onChange={(e) => setTelefono(stripNonDigits(e.target.value).slice(0, 10))}
                      placeholder="8095550194"
                      className={`w-full min-h-[44px] pl-9 pr-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                        duplicateErrors.telefono || fieldErrors.telefono
                          ? 'border-rose-500'
                          : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                      }`}
                    />
                  </div>
                  {renderFieldError(duplicateErrors.telefono || fieldErrors.telefono)}
                </label>
              </div>

              {/* 2. Cédula dominicana + 4. Correo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cédula Dominicana (11 dígitos sin guiones) *
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    minLength={11}
                    maxLength={11}
                    value={cedula}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pasted = e.clipboardData.getData('text');
                      setCedula(stripNonDigits(pasted).slice(0, 11));
                    }}
                    onChange={(e) => setCedula(stripNonDigits(e.target.value).slice(0, 11))}
                    placeholder="00112345673"
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                      duplicateErrors.cedula || fieldErrors.cedula
                        ? 'border-rose-500'
                        : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                    }`}
                  />
                  {renderFieldError(duplicateErrors.cedula || fieldErrors.cedula)}
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Correo electrónico (.com / .do / .net) *
                  </span>
                  <input
                    type="email"
                    maxLength={120}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@ejemplo.com"
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                      duplicateErrors.email || fieldErrors.email
                        ? 'border-rose-500'
                        : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                    }`}
                  />
                  {renderFieldError(duplicateErrors.email || fieldErrors.email)}
                </label>
              </div>

              {/* 6. Fecha de nacimiento / Edad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                    Fecha de nacimiento ({rol === 'conductor' ? 'mín. 21 años' : 'mín. 18 años'}) *
                  </span>
                  <input
                    type="date"
                    max={todayIso}
                    value={fechaNacimiento}
                    onChange={(e) => {
                      setFechaNacimiento(e.target.value);
                      setDobExtractNote(null);
                    }}
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                      fieldErrors.fechaNacimiento
                        ? 'border-rose-500'
                        : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                    }`}
                  />
                  {dobExtractNote && (
                    <p
                      className={`text-[11px] font-medium mt-1 ${
                        dobExtractNote.kind === 'success'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : dobExtractNote.kind === 'warn'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#0891B2] dark:text-[#1ECBE1]'
                      }`}
                    >
                      {dobExtractNote.text}
                    </p>
                  )}
                  {!dobExtractNote && !fechaNacimiento && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Se llenará automáticamente cuando tomes o subas la foto de tu cédula.
                    </p>
                  )}
                  {fieldErrors.fechaNacimiento ? (
                    renderFieldError(fieldErrors.fechaNacimiento)
                  ) : calculatedAge !== null ? (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mt-1">
                      Edad verificada: {calculatedAge} años
                    </p>
                  ) : null}
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                    Ciudad, provincia o sector en RD *
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    placeholder="Ej. Los Alcarrizos, Santo Domingo..."
                    className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                      fieldErrors.sector
                        ? 'border-rose-500'
                        : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                    }`}
                  />
                  {renderFieldError(fieldErrors.sector)}
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SDE_NEIGHBORHOODS.map((n) => {
                  const active = sector.trim().toLowerCase() === n.name.toLowerCase();
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSector(n.name)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                          : 'bg-slate-50 dark:bg-[#090B10] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50'
                      }`}
                    >
                      {n.name}
                    </button>
                  );
                })}
              </div>

              {/* Passenger Mandatory Verification Section (3 photos: profile + cédula frente + cédula reverso) */}
              {rol === 'pasajero' && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#0891B2] dark:text-[#1ECBE1] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Fotos obligatorias del Pasajero
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Sube cédula frente/reverso (máx. 5 MB) y tu foto de perfil desde galería o cámara.
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono-num shrink-0 ${
                        passengerChecklistCount === 3
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {passengerChecklistCount}/3
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Passenger Cédula Frente */}
                    <div
                      className={`rounded-xl border p-3 space-y-2 transition-colors ${
                        cameraTarget === 'identity' ? 'sm:col-span-2 ' : ''
                      }${
                        hasPassengerIdentityFront && !photoSizeErrors.identity
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-500/40'
                          : 'bg-slate-50 dark:bg-[#090B10] border-rose-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            Foto de cédula (frente) *
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            Lado frontal legible; detecta tu fecha de nacimiento automáticamente.
                          </p>
                        </div>
                        {hasPassengerIdentityFront && !photoSizeErrors.identity && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                      </div>

                      {cameraTarget === 'identity' ? (
                        <div className="space-y-2.5">
                          <div className="relative rounded-xl overflow-hidden border-2 border-[#0891B2] dark:border-[#1ECBE1] bg-black aspect-video max-h-60 mx-auto">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-cover"
                            />
                            <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-[#1ECBE1]/80 flex items-end justify-center pb-2">
                              <span className="px-2.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white">
                                Encuadra el frente de tu cédula con buena luz
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              type="button"
                              onClick={handleCaptureCameraPhoto}
                              className="col-span-2 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              Capturar cédula
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleStartLiveCamera(
                                  'identity',
                                  cameraFacingMode === 'environment' ? 'user' : 'environment'
                                )
                              }
                              aria-label="Cambiar entre cámara trasera y frontal"
                              className="min-h-[40px] px-2 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              Girar
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={stopCamera}
                            className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-[#161A23] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancelar cámara
                          </button>
                        </div>
                      ) : (
                        <>
                          {getPreview('identity') && (
                            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 h-24 bg-black/10">
                              <img
                                src={getPreview('identity')}
                                alt="Cédula frente"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}

                          {cameraError && cameraErrorTarget === 'identity' && (
                            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                              {cameraError}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              disabled={isStartingCamera}
                              onClick={() => void handleStartLiveCamera('identity', 'environment')}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              {isStartingCamera ? 'Abriendo...' : 'Tomar foto'}
                            </button>
                            <label className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                              <Upload className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              {hasPassengerIdentityFront ? 'Cambiar' : 'Galería'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleImageFileChange('identity', e)}
                                className="sr-only"
                              />
                            </label>
                          </div>

                          {(isExtractingDob || dobExtractNote) && (
                            <p
                              className={`text-[11px] font-medium leading-snug ${
                                dobExtractNote?.kind === 'success'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : dobExtractNote?.kind === 'warn'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-[#0891B2] dark:text-[#1ECBE1]'
                              }`}
                            >
                              {dobExtractNote?.text ?? 'Leyendo fecha de nacimiento...'}
                            </p>
                          )}

                          {renderFieldError(photoSizeErrors.identity || fieldErrors.photos.identity)}
                        </>
                      )}
                    </div>

                    {/* 2. Passenger Cédula Reverso */}
                    <div
                      className={`rounded-xl border p-3 space-y-2 transition-colors ${
                        hasPassengerIdentityBack && !photoSizeErrors.identityBack
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-500/40'
                          : 'bg-slate-50 dark:bg-[#090B10] border-rose-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            Foto de cédula (reverso) *
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            Lado posterior legible (máx. 5 MB).
                          </p>
                        </div>
                        {hasPassengerIdentityBack && !photoSizeErrors.identityBack && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                      </div>

                      {getPreview('identityBack') && (
                        <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 h-24 bg-black/10">
                          <img
                            src={getPreview('identityBack')}
                            alt="Cédula reverso"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <label className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                        {hasPassengerIdentityBack ? 'Cambiar reverso' : 'Subir reverso'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleImageFileChange('identityBack', e)}
                          className="sr-only"
                        />
                      </label>
                      {renderFieldError(
                        photoSizeErrors.identityBack || fieldErrors.photos.identityBack
                      )}
                    </div>

                    {/* 3. Profile Photo (Gallery upload or optional camera) */}
                    <div
                      className={`sm:col-span-2 rounded-xl border p-3 space-y-2.5 transition-colors ${
                        hasProfilePhoto && !photoSizeErrors.profile
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-500/40'
                          : 'bg-slate-50 dark:bg-[#090B10] border-rose-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            Foto de perfil *
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            Sube una foto desde tu galería o tómala con la cámara (máx. 5 MB).
                          </p>
                        </div>
                        {hasProfilePhoto && !photoSizeErrors.profile && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                      </div>

                      {cameraTarget === 'profile' ? (
                        <div className="space-y-2">
                          <div className="relative rounded-xl overflow-hidden border border-[#0891B2]/50 dark:border-[#1ECBE1]/50 bg-black aspect-square max-h-48 mx-auto">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-cover scale-x-[-1]"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleCaptureCameraPhoto}
                              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              Capturar foto
                            </button>
                            <button
                              type="button"
                              onClick={stopCamera}
                              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-[#161A23] text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {getPreview('profile') && (
                            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 h-28 max-w-xs bg-black/10">
                              <img
                                src={getPreview('profile')}
                                alt="Foto de perfil"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}

                          {cameraError && cameraErrorTarget === 'profile' && (
                            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                              {cameraError}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <label className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                              <Upload className="w-3.5 h-3.5" />
                              {hasProfilePhoto ? 'Cambiar foto' : 'Subir de galería'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleImageFileChange('profile', e)}
                                className="sr-only"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={isStartingCamera}
                              onClick={() => void handleStartLiveCamera('profile')}
                              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                            >
                              <Video className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              {isStartingCamera ? 'Abriendo...' : 'Tomar foto'}
                            </button>
                          </div>
                          {renderFieldError(
                            photoSizeErrors.profile || fieldErrors.photos.profile
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Conductor Vehicle, License/Insurance Dates & 7 Mandatory Photos */}
              {rol === 'conductor' && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0891B2] dark:text-[#1ECBE1]">
                    Datos del vehículo y documentos (Conductor)
                  </h3>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTipoVehiculo('moto')}
                      aria-pressed={tipoVehiculo === 'moto'}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        tipoVehiculo === 'moto'
                          ? 'bg-cyan-50/90 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                          : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <MotoIcon className="w-7 h-7 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">MOTO</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">2 ruedas</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTipoVehiculo('carro')}
                      aria-pressed={tipoVehiculo === 'carro'}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        tipoVehiculo === 'carro'
                          ? 'bg-cyan-50/90 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                          : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <CarroIcon className="w-7 h-7 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">CARRO</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Sedán A/C</p>
                      </div>
                    </button>
                  </div>

                  {/* Modelo, Placa (6-7 alphanumeric), Color */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Marca y modelo *
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        value={modeloVehiculo}
                        onChange={(e) => setModeloVehiculo(e.target.value)}
                        placeholder={
                          tipoVehiculo === 'moto' ? 'Ej. Motor CG 150' : 'Ej. Hyundai Sonata Y20'
                        }
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                          fieldErrors.modeloVehiculo
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.modeloVehiculo)}
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Placa (7–8 caracteres) *
                      </span>
                      <input
                        type="text"
                        minLength={7}
                        maxLength={8}
                        value={placa}
                        onChange={(e) => setPlaca(normalizePlate(e.target.value).slice(0, 8))}
                        placeholder={tipoVehiculo === 'moto' ? 'K194820' : 'A849210'}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num uppercase text-slate-900 dark:text-white ${
                          fieldErrors.placa
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.placa)}
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Color del vehículo *
                      </span>
                      <input
                        type="text"
                        maxLength={40}
                        value={colorVehiculo}
                        onChange={(e) => setColorVehiculo(e.target.value)}
                        placeholder="Ej. Negro / Rojo"
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm text-slate-900 dark:text-white ${
                          fieldErrors.colorVehiculo
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.colorVehiculo)}
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Número de licencia (solo números, mín. 8) *
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={24}
                        value={numeroLicencia}
                        onChange={(e) =>
                          setNumeroLicencia(stripNonDigits(e.target.value).slice(0, 24))
                        }
                        placeholder="0011234567"
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                          fieldErrors.numeroLicencia
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.numeroLicencia)}
                    </label>
                  </div>

                  {/* Expiration dates: License & Insurance */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Vencimiento de licencia *
                      </span>
                      <input
                        type="date"
                        value={vencimientoLicencia}
                        onChange={(e) => setVencimientoLicencia(e.target.value)}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                          fieldErrors.vencimientoLicencia
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.vencimientoLicencia)}
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Vencimiento del seguro *
                      </span>
                      <input
                        type="date"
                        value={vencimientoSeguro}
                        onChange={(e) => setVencimientoSeguro(e.target.value)}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B10] border focus:outline-none text-sm font-mono-num text-slate-900 dark:text-white ${
                          fieldErrors.vencimientoSeguro
                            ? 'border-rose-500'
                            : 'border-emerald-500/60 focus:border-[#0891B2] dark:focus:border-[#1ECBE1]'
                        }`}
                      />
                      {renderFieldError(fieldErrors.vencimientoSeguro)}
                    </label>
                  </div>

                  {/* 7 Mandatory Conductor Photos */}
                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0891B2] dark:text-[#1ECBE1] flex items-center gap-1.5">
                          <FileCheck2 className="w-4 h-4" />
                          7 fotos obligatorias (máx. 5 MB c/u)
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Perfil, cédula frente y reverso, licencia, matrícula, seguro y vehículo.
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono-num shrink-0 ${
                          uploadedDriverDocsCount === 6 && hasProfilePhoto
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {(hasProfilePhoto ? 1 : 0) + uploadedDriverDocsCount}/7
                      </span>
                    </div>

                    {/* 1. Driver Profile Photo Box */}
                    <div
                      className={`rounded-xl border p-3 space-y-2 transition-colors ${
                        hasProfilePhoto && !photoSizeErrors.profile
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-500/40'
                          : 'bg-slate-50 dark:bg-[#090B10] border-rose-400/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Foto de perfil del conductor *
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Rostro visible y claro para identificar al conductor (máx. 5 MB).
                          </p>
                        </div>
                        {hasProfilePhoto && !photoSizeErrors.profile && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>

                      {cameraTarget === 'profile' ? (
                        <div className="space-y-2">
                          <div className="relative rounded-xl overflow-hidden border border-[#0891B2]/50 bg-black aspect-square max-h-44 mx-auto">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-cover scale-x-[-1]"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={handleCaptureCameraPhoto}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              Capturar
                            </button>
                            <button
                              type="button"
                              onClick={stopCamera}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-[#161A23] text-xs font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {getPreview('profile') && (
                            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 h-28 bg-black/10">
                              <img
                                src={getPreview('profile')}
                                alt="Foto de perfil del conductor"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          {cameraError && cameraErrorTarget === 'profile' && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400">
                              {cameraError}
                            </p>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={isStartingCamera}
                              onClick={() => void handleStartLiveCamera('profile')}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <Camera className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              Tomar foto
                            </button>
                            <label className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              Subir foto
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => void handleImageFileChange('profile', e)}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          {renderFieldError(
                            photoSizeErrors.profile || fieldErrors.photos.profile
                          )}
                        </>
                      )}
                    </div>

                    {/* Remaining 6 Required Documents / Photos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DRIVER_DOC_ITEMS.map((docItem) => {
                        const previewUrl = getPreview(docItem.key);
                        const sizeErr = photoSizeErrors[docItem.key];
                        const missingErr = fieldErrors.photos[docItem.key];
                        const hasUploaded = Boolean(previewUrl) && !sizeErr;
                        const isLiveCameraTarget =
                          (docItem.key === 'license' && cameraTarget === 'license') ||
                          (docItem.key === 'identity' && cameraTarget === 'identity');
                        const supportsDirectCamera =
                          docItem.key === 'license' || docItem.key === 'identity';

                        return (
                          <div
                            key={docItem.key}
                            className={`rounded-xl border p-3 space-y-2 transition-colors ${
                              isLiveCameraTarget ? 'sm:col-span-2 ' : ''
                            }${
                              hasUploaded
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-500/40'
                                : 'bg-slate-50 dark:bg-[#090B10] border-rose-400/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                                  {docItem.title} *
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                  {docItem.key === 'identity'
                                    ? 'Lado frontal legible; detecta tu fecha de nacimiento automáticamente.'
                                    : docItem.hint}
                                </p>
                              </div>
                              {hasUploaded && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              )}
                            </div>

                            {isLiveCameraTarget ? (
                              <div className="space-y-2.5">
                                <div className="relative rounded-xl overflow-hidden border-2 border-[#0891B2] dark:border-[#1ECBE1] bg-black aspect-video max-h-60 mx-auto">
                                  <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                  />
                                  <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-[#1ECBE1]/80 flex items-end justify-center pb-2">
                                    <span className="px-2.5 py-0.5 rounded bg-black/70 text-[10px] font-semibold text-white">
                                      {docItem.key === 'identity'
                                        ? 'Encuadra el frente de tu cédula con buena luz'
                                        : 'Encuadra el frente de tu licencia con buena luz'}
                                    </span>
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <button
                                    type="button"
                                    onClick={handleCaptureCameraPhoto}
                                    className="col-span-2 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                  >
                                    <Camera className="w-4 h-4" />
                                    {docItem.key === 'identity'
                                      ? 'Capturar cédula'
                                      : 'Capturar licencia'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleStartLiveCamera(
                                        docItem.key === 'identity' ? 'identity' : 'license',
                                        cameraFacingMode === 'environment' ? 'user' : 'environment'
                                      )
                                    }
                                    aria-label="Cambiar entre cámara trasera y frontal"
                                    className="min-h-[40px] px-2 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                                    Girar
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={stopCamera}
                                  className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-[#161A23] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  Cancelar cámara
                                </button>
                              </div>
                            ) : (
                              <>
                                {previewUrl && (
                                  <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 h-24 bg-black/10">
                                    <img
                                      src={previewUrl}
                                      alt={`Vista previa de ${docItem.title}`}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}

                                {supportsDirectCamera &&
                                  cameraError &&
                                  cameraErrorTarget === docItem.key && (
                                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug">
                                      {cameraError}
                                    </p>
                                  )}

                                {supportsDirectCamera ? (
                                  <div className="space-y-1.5">
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isStartingCamera}
                                        onClick={() =>
                                          void handleStartLiveCamera(
                                            docItem.key === 'identity' ? 'identity' : 'license',
                                            'environment'
                                          )
                                        }
                                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                                      >
                                        <Camera className="w-3.5 h-3.5" />
                                        {isStartingCamera
                                          ? 'Abriendo...'
                                          : hasUploaded
                                            ? 'Retomar foto'
                                            : 'Usar cámara'}
                                      </button>
                                      <label className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                                        <Upload className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                                        Galería
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={(e) => void handleImageFileChange(docItem.key, e)}
                                          className="sr-only"
                                        />
                                      </label>
                                    </div>
                                    {docItem.key === 'identity' &&
                                      (isExtractingDob || dobExtractNote) && (
                                        <p
                                          className={`text-[11px] font-medium leading-snug ${
                                            dobExtractNote?.kind === 'success'
                                              ? 'text-emerald-700 dark:text-emerald-300'
                                              : dobExtractNote?.kind === 'warn'
                                                ? 'text-amber-700 dark:text-amber-300'
                                                : 'text-[#0891B2] dark:text-[#1ECBE1]'
                                          }`}
                                        >
                                          {dobExtractNote?.text ?? 'Leyendo fecha de nacimiento...'}
                                        </p>
                                      )}
                                    {docItem.key === 'license' &&
                                      pendingDataUrls.license &&
                                      !sizeErr && (
                                        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                          Foto capturada lista para enviar a revisión al guardar.
                                        </p>
                                      )}
                                  </div>
                                ) : (
                                  <label className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#101218] border border-slate-300 dark:border-white/15 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                                    {hasUploaded ? (
                                      <>
                                        <Camera className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                                        Cambiar foto
                                      </>
                                    ) : (
                                      <>
                                        <Upload className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                                        Subir / tomar foto
                                      </>
                                    )}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => void handleImageFileChange(docItem.key, e)}
                                      className="sr-only"
                                    />
                                  </label>
                                )}

                                {renderFieldError(sizeErr || missingErr)}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Status Feedback */}
              {errorMessage && authUser && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 dark:bg-[#1A0B10] border border-rose-200 dark:border-rose-500/35 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {errorMessage}
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="rounded-xl bg-emerald-50 dark:bg-[#091A14] border border-emerald-200 dark:border-emerald-500/35 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 space-y-2"
                >
                  <p>{successMessage}</p>
                  {registeredAccount?.status === 'aprobado' && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigateTab(rol === 'conductor' ? 'conductor' : 'pasajero')
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      {rol === 'conductor' ? 'Ir a Viajes (Conductor)' : 'Ir al Mapa'}
                    </button>
                  )}
                </div>
              )}

              {/* Submit Button: Disabled until everything valid, or direct map CTA when already approved */}
              {isAlreadyApprovedComplete && !hasPendingRegistrationChanges && !driverUpgradeFlow ? (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateTab(
                      registeredAccount?.rol === 'conductor' ? 'conductor' : 'pasajero'
                    )
                  }
                  className="w-full min-h-[50px] px-4 py-3 rounded-xl text-sm font-extrabold tracking-wide transition-colors flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {registeredAccount?.rol === 'conductor'
                    ? 'Cuenta aprobada · Ir a Viajes'
                    : 'Cuenta aprobada · Ir al Mapa'}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!isFormCompletelyValid || isSaving}
                  className={`w-full min-h-[50px] px-4 py-3 rounded-xl text-sm font-extrabold tracking-wide transition-colors flex items-center justify-center gap-2 ${
                    isFormCompletelyValid && !isSaving
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 cursor-pointer'
                      : 'bg-slate-200 dark:bg-[#161A23] text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-white/10 cursor-not-allowed'
                  }`}
                >
                  {isFormCompletelyValid && !isSaving && <CheckCircle2 className="w-4 h-4" />}
                  {!rol
                    ? 'Selecciona Pasajero o Conductor para ver tus requisitos'
                    : !authUser
                      ? 'Inicia sesión arriba para guardar'
                      : isSaving
                        ? 'Validando y guardando en Firestore...'
                        : isCheckingDuplicates
                          ? 'Verificando datos únicos en Firestore...'
                          : isFormCompletelyValid
                            ? 'Todo correcto - Guardar registro'
                            : 'Corrige los campos obligatorios para guardar'}
                </button>
              )}
                </>
              )}
            </form>
          </div>

          {/* Right Column: Live Digital Credential Preview + Role Requirements + Account Actions */}
          <div className="lg:col-span-5 space-y-4">
            {rol ? (
              <>
                <section className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#082F49] text-white p-5 space-y-4 shadow-md border border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#1ECBE1]">
                      Credencial FOKE RD
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] font-semibold uppercase">
                      {rol === 'conductor' ? 'Conductor' : 'Pasajero'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-full overflow-hidden bg-white/10 border border-[#1ECBE1]/50 flex items-center justify-center shrink-0">
                      {credentialPhoto && !avatarFailed ? (
                        <img
                          src={credentialPhoto}
                          alt={nombre || 'Foto de cuenta'}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-[#1ECBE1]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold truncate">
                        {nombre.trim() || 'Tu nombre aquí'}
                      </p>
                      <p className="text-xs text-slate-300 truncate">
                        {sector.trim() ? `${sector.trim()}, RD` : 'República Dominicana'}
                      </p>
                      <p className="text-[11px] font-mono-num text-[#1ECBE1] mt-0.5 truncate">
                        {telefono.trim() || '8090000000'} · {cedula.trim() || '00100000000'}
                      </p>
                    </div>
                  </div>

                  {rol === 'conductor' ? (
                    <div className="rounded-xl bg-white/8 border border-white/10 p-3 space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-slate-400 text-[11px]">Vehículo</p>
                          <p className="font-semibold truncate">
                            {modeloVehiculo.trim() || (tipoVehiculo === 'moto' ? 'Moto CG' : 'Carro Sedán')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-[11px]">Placa</p>
                          <p className="font-mono-num font-bold text-[#1ECBE1] uppercase">
                            {placa.trim() || 'PENDIENTE'}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                        <span className="text-slate-300">Fotos obligatorias</span>
                        <span className="font-mono-num font-bold text-[#1ECBE1]">
                          {(hasProfilePhoto ? 1 : 0) + uploadedDriverDocsCount}/7
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white/8 border border-white/10 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-300">Fotos verificadas</span>
                        <span className="font-mono-num font-bold text-[#1ECBE1]">
                          {passengerChecklistCount}/3 requisitos
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-white/8 border border-white/10 px-3 py-2 flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#1ECBE1]" />
                      Estado en Firestore
                    </span>
                    <span
                      className={`font-bold uppercase ${
                        registeredAccount?.status === 'aprobado'
                          ? 'text-emerald-300'
                          : registeredAccount?.status === 'rechazado'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {registrationComplete ? statusLabel : 'Incompleto'}
                    </span>
                  </div>
                </section>

                {/* Role-specific Validation Checklist */}
                <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-2.5 shadow-sm dark:shadow-none">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                    {rol === 'conductor'
                      ? 'Requisitos y validación (Conductor)'
                      : 'Requisitos y validación (Pasajero)'}
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {[
                      {
                        label:
                          rol === 'conductor'
                            ? 'Nombre completo y mayor de 21 años'
                            : 'Nombre completo y mayor de 18 años',
                        ok: !fieldErrors.nombre && !fieldErrors.fechaNacimiento,
                      },
                      {
                        label: 'Cédula dominicana (Luhn) y única',
                        ok: !fieldErrors.cedula && !duplicateErrors.cedula,
                      },
                      {
                        label: 'Teléfono RD (809/829/849) y correo único',
                        ok:
                          !fieldErrors.telefono &&
                          !duplicateErrors.telefono &&
                          !fieldErrors.email &&
                          !duplicateErrors.email,
                      },
                      ...(rol === 'conductor'
                        ? [
                            {
                              label: 'Vehículo, placa, licencia y seguro vigentes',
                              ok:
                                !fieldErrors.modeloVehiculo &&
                                !fieldErrors.colorVehiculo &&
                                !fieldErrors.placa &&
                                !fieldErrors.numeroLicencia &&
                                !fieldErrors.vencimientoLicencia &&
                                !fieldErrors.vencimientoSeguro,
                            },
                          ]
                        : []),
                      {
                        label:
                          rol === 'conductor'
                            ? '7 fotos obligatorias (perfil, cédula, licencia, matrícula, seguro y vehículo)'
                            : '3 fotos obligatorias (perfil, cédula frente y cédula reverso)',
                        ok:
                          Object.keys(fieldErrors.photos).length === 0 && !hasPhotoSizeErrors,
                      },
                    ].map((item) => (
                      <li key={item.label} className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.ok ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        <span
                          className={
                            item.ok
                              ? 'text-slate-700 dark:text-slate-200 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {item.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    {rol === 'conductor'
                      ? `Solo puedes usar tu ${PHOTO_LABELS.profile} y documentos propios y vigentes (cédula, licencia, matrícula y seguro).`
                      : `Solo puedes usar tu ${PHOTO_LABELS.profile} y cédula original vigente.`}
                  </p>
                </section>
              </>
            ) : (
              <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 space-y-2 shadow-sm dark:shadow-none">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                  Requisitos según tu tipo de cuenta
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Al elegir <strong>Pasajero</strong> o <strong>Conductor</strong> en el paso 2, verás únicamente los requisitos, formularios y fotografías que corresponden a tu cuenta.
                </p>
              </section>
            )}

            <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-2.5 shadow-sm dark:shadow-none">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
                Protección estricta en Firebase
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tus datos personales, cédula y fotografías se almacenan de forma privada y estrictamente protegida en Firebase. Ningún otro usuario puede ver tu información sensible.
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 px-3 py-2 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <ShieldAlert className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
                <span>Tus datos persisten de forma segura aunque cierres la aplicación.</span>
              </div>
            </section>

            {registeredAccount && authUser && (
              <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-500/35 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar mi registro
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      ¿Confirmas que deseas eliminar tus datos guardados?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[40px] rounded-xl bg-slate-100 dark:bg-[#161A23] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={handleDeleteRegistration}
                        className="min-h-[40px] rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {isDeleting ? 'Eliminando...' : 'Sí, eliminar'}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
