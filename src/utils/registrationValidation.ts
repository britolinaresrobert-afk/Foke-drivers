import { AccountType, VehicleType } from '../types';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export type RegistrationPhotoKey =
  | 'profile'
  | 'identity'
  | 'identityBack'
  | 'license'
  | 'registration'
  | 'insurance'
  | 'vehicle';

export const PHOTO_LABELS: Record<RegistrationPhotoKey, string> = {
  profile: 'foto de perfil',
  identity: 'foto de cédula (frente)',
  identityBack: 'foto de cédula (reverso)',
  license: 'foto de licencia',
  registration: 'foto de matrícula',
  insurance: 'foto de seguro',
  vehicle: 'foto del vehículo',
};

const NAME_ALLOWED_PATTERN = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]+$/;
const EMAIL_STRICT_PATTERN = /^[^\s@]+@[^\s@]+\.(com|do|net)(\.do)?$/i;
const PHONE_DR_PATTERN = /^(809|829|849)[0-9]{7}$/;
const PLATE_STRICT_PATTERN = /^[A-Z0-9]{7,8}$/;
const LIVE_CAPTURE_PATTERN = /^cam\-[a-zA-Z0-9_\-]+\.jpg$/;

export function stripNonDigits(raw: string): string {
  return (raw ?? '').replace(/\D/g, '');
}

/**
 * Normalizes a full name: trims leading/trailing spaces, collapses extra spaces,
 * and converts each word to Title Case.
 */
export function normalizeFullName(raw: string): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word) => {
      const lower = word.toLocaleLowerCase('es-DO');
      return lower.charAt(0).toLocaleUpperCase('es-DO') + lower.slice(1);
    })
    .join(' ');
}

export function validateFullName(raw: string): string | null {
  const trimmed = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return 'El nombre completo es obligatorio';
  }
  if (!NAME_ALLOWED_PATTERN.test(trimmed)) {
    return 'Solo se permiten letras y espacios (sin números ni símbolos)';
  }
  const words = trimmed.split(' ').filter(Boolean);
  if (words.length < 2) {
    return 'Escribe tu nombre completo';
  }
  if (trimmed.length < 10) {
    return 'El nombre completo debe tener mínimo 10 caracteres';
  }
  if (trimmed.length > 80) {
    return 'El nombre no puede superar los 80 caracteres';
  }
  return null;
}

/**
 * Validates Dominican Republic 11-digit cédula using JCE modified Luhn algorithm.
 */
export function isValidDominicanCedulaLuhn(raw: string): boolean {
  const digits = (raw ?? '').trim();
  if (!/^[0-9]{11}$/.test(digits)) {
    return false;
  }
  if (/^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const num = Number(digits[i]);
    const weight = i % 2 === 0 ? 1 : 2;
    const prod = num * weight;
    sum += prod >= 10 ? Math.floor(prod / 10) + (prod % 10) : prod;
  }

  const expectedVerifier = (10 - (sum % 10)) % 10;
  return expectedVerifier === Number(digits[10]);
}

export function validateDominicanCedula(raw: string): string | null {
  const rawStr = raw ?? '';
  if (rawStr.includes('-')) {
    return 'La cédula no acepta guiones, escribe solo 11 números';
  }
  const clean = rawStr.trim();
  if (!clean) {
    return 'La cédula es obligatoria';
  }
  if (!/^[0-9]+$/.test(clean)) {
    return 'Solo se permiten números sin guiones ni espacios';
  }
  if (clean.length < 11) {
    return 'La cédula debe tener exactamente 11 dígitos sin guiones';
  }
  if (clean.length > 11) {
    return 'La cédula no puede tener más de 11 caracteres';
  }
  if (!isValidDominicanCedulaLuhn(clean)) {
    return 'Cédula no válida, verifica el número';
  }
  return null;
}

export function validateDominicanPhone(raw: string): string | null {
  const clean = (raw ?? '').trim();
  if (!clean) {
    return 'El teléfono es obligatorio';
  }
  if (!/^[0-9]{10}$/.test(clean)) {
    return 'Teléfono debe tener exactamente 10 dígitos y empezar con 809, 829 o 849';
  }
  if (!PHONE_DR_PATTERN.test(clean)) {
    return 'Teléfono debe empezar con 809, 829 o 849';
  }
  return null;
}

export function validateStrictEmail(raw: string): string | null {
  const val = raw ?? '';
  if (!val.trim()) {
    return 'El correo electrónico es obligatorio';
  }
  if (/\s/.test(val)) {
    return 'El correo no puede contener espacios';
  }
  if (!EMAIL_STRICT_PATTERN.test(val.trim())) {
    return 'Ingresa un correo válido con @ y extensión .com, .do o .net';
  }
  if (val.trim().length > 120) {
    return 'El correo es demasiado largo';
  }
  return null;
}

export function validatePasswordStrength(raw: string): string | null {
  const val = raw ?? '';
  if (val.length < 8) {
    return 'La contraseña debe tener mínimo 8 caracteres';
  }
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(val) || !/[0-9]/.test(val)) {
    return 'La contraseña debe tener mínimo 1 letra y 1 número';
  }
  return null;
}

export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateAgeFromIsoDate(birthIso: string): number | null {
  const clean = (birthIso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [yStr, mStr, dStr] = clean.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }

  const today = new Date();
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age;
}

export function validateBirthDateForRole(birthIso: string, rol: AccountType): string | null {
  const clean = (birthIso ?? '').trim();
  if (!clean) {
    return 'La fecha de nacimiento es obligatoria';
  }
  const age = calculateAgeFromIsoDate(clean);
  if (age === null || age < 0 || age > 120) {
    return 'Ingresa una fecha de nacimiento válida';
  }
  const minAge = rol === 'conductor' ? 21 : 18;
  if (age < minAge) {
    return `Debes ser mayor de edad (mínimo ${minAge} años para ${rol})`;
  }
  return null;
}

export function validateLicenseNumber(raw: string): string | null {
  const clean = (raw ?? '').trim();
  if (!clean) {
    return 'El número de licencia es obligatorio';
  }
  if (!/^[0-9]+$/.test(clean) || clean.length < 8) {
    return 'Licencia no válida (solo números, mínimo 8 dígitos)';
  }
  if (clean.length > 24) {
    return 'El número de licencia es demasiado largo';
  }
  return null;
}

export function validateLicenseExpiryDate(isoDate: string): string | null {
  const clean = (isoDate ?? '').trim();
  if (!clean) {
    return 'La fecha de vencimiento de la licencia es obligatoria';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return 'Fecha de vencimiento no válida';
  }
  if (clean <= getTodayLocalIso()) {
    return 'Tu licencia está vencida';
  }
  return null;
}

export function normalizePlate(raw: string): string {
  return (raw ?? '').replace(/[\s\-]+/g, '').toUpperCase();
}

export function validatePlate(raw: string): string | null {
  const normalized = normalizePlate(raw);
  if (!normalized) {
    return 'La placa es obligatoria';
  }
  if (normalized.length < 7) {
    return 'La placa no puede tener menos de 7 caracteres';
  }
  if (normalized.length > 8) {
    return 'La placa no puede tener más de 8 caracteres';
  }
  if (!PLATE_STRICT_PATTERN.test(normalized)) {
    return 'Placa no válida (solo letras y números)';
  }
  return null;
}

export function validateInsuranceExpiryDate(isoDate: string): string | null {
  const clean = (isoDate ?? '').trim();
  if (!clean) {
    return 'La fecha de vencimiento del seguro es obligatoria';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return 'Fecha de vencimiento de seguro no válida';
  }
  if (clean <= getTodayLocalIso()) {
    return 'Tu seguro está vencido';
  }
  return null;
}

export function validatePhotoFileSize(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return 'Por favor sube una imagen válida (JPG, PNG o WebP)';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'La foto es muy pesada, toma otra';
  }
  return null;
}

export function hasImageSource(url?: string, dataUrl?: string): boolean {
  const cleanUrl = (url ?? '').trim();
  const cleanData = (dataUrl ?? '').trim();
  return (
    cleanUrl.startsWith('https://') ||
    cleanUrl.startsWith('data:image/') ||
    cleanData.startsWith('data:image/')
  );
}

export interface FullRegistrationCheckInput {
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
  liveProfileCaptureId?: string;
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
}

export interface RegistrationFieldErrors {
  nombre?: string;
  email?: string;
  telefono?: string;
  cedula?: string;
  fechaNacimiento?: string;
  sector?: string;
  modeloVehiculo?: string;
  colorVehiculo?: string;
  placa?: string;
  numeroLicencia?: string;
  vencimientoLicencia?: string;
  vencimientoSeguro?: string;
  photos: Partial<Record<RegistrationPhotoKey, string>>;
}

export function collectRegistrationFieldErrors(
  input: FullRegistrationCheckInput
): RegistrationFieldErrors {
  const errors: RegistrationFieldErrors = {
    photos: {},
  };

  const nameErr = validateFullName(input.nombre);
  if (nameErr) errors.nombre = nameErr;

  const emailErr = validateStrictEmail(input.email);
  if (emailErr) errors.email = emailErr;

  const phoneErr = validateDominicanPhone(input.telefono);
  if (phoneErr) errors.telefono = phoneErr;

  const cedulaErr = validateDominicanCedula(input.cedula);
  if (cedulaErr) errors.cedula = cedulaErr;

  const birthErr = validateBirthDateForRole(input.fechaNacimiento, input.rol);
  if (birthErr) errors.fechaNacimiento = birthErr;

  const sectorTrim = (input.sector ?? '').trim();
  if (sectorTrim.length < 2 || sectorTrim.length > 60) {
    errors.sector = 'Selecciona o escribe tu ciudad, provincia o sector';
  }

  // Required photos for both roles (gallery upload or camera capture accepted)
  if (!hasImageSource(input.fotoUrl, input.fotoDataUrl)) {
    errors.photos.profile = `Falta subir ${PHOTO_LABELS.profile}`;
  }

  if (!hasImageSource(input.fotoCedulaUrl, input.fotoCedulaDataUrl)) {
    errors.photos.identity = `Falta subir ${PHOTO_LABELS.identity}`;
  }

  if (!hasImageSource(input.fotoCedulaReversoUrl, input.fotoCedulaReversoDataUrl)) {
    errors.photos.identityBack = `Falta subir ${PHOTO_LABELS.identityBack}`;
  }

  if (input.rol === 'conductor') {
    const modelTrim = (input.modeloVehiculo ?? '').trim();
    if (modelTrim.length < 2 || modelTrim.length > 80) {
      errors.modeloVehiculo = 'Ingresa la marca y modelo del vehículo';
    }

    const colorTrim = (input.colorVehiculo ?? '').trim();
    if (colorTrim.length < 2 || colorTrim.length > 40) {
      errors.colorVehiculo = 'Ingresa el color del vehículo';
    }

    const plateErr = validatePlate(input.placa ?? '');
    if (plateErr) errors.placa = plateErr;

    const licNumErr = validateLicenseNumber(input.numeroLicencia ?? '');
    if (licNumErr) errors.numeroLicencia = licNumErr;

    const licExpErr = validateLicenseExpiryDate(input.vencimientoLicencia ?? '');
    if (licExpErr) errors.vencimientoLicencia = licExpErr;

    const insExpErr = validateInsuranceExpiryDate(input.vencimientoSeguro ?? '');
    if (insExpErr) errors.vencimientoSeguro = insExpErr;

    if (!hasImageSource(input.licenciaUrl, input.licenciaDataUrl)) {
      errors.photos.license = `Falta subir ${PHOTO_LABELS.license}`;
    }
    if (!hasImageSource(input.matriculaUrl, input.matriculaDataUrl)) {
      errors.photos.registration = `Falta subir ${PHOTO_LABELS.registration}`;
    }
    if (!hasImageSource(input.seguroUrl, input.seguroDataUrl)) {
      errors.photos.insurance = `Falta subir ${PHOTO_LABELS.insurance}`;
    }
    if (!hasImageSource(input.fotoVehiculoUrl, input.fotoVehiculoDataUrl)) {
      errors.photos.vehicle = `Falta subir ${PHOTO_LABELS.vehicle}`;
    }
  }

  return errors;
}

export function getFirstRegistrationError(errors: RegistrationFieldErrors): string | null {
  const ordered: (string | undefined)[] = [
    errors.nombre,
    errors.email,
    errors.telefono,
    errors.cedula,
    errors.fechaNacimiento,
    errors.sector,
    errors.modeloVehiculo,
    errors.colorVehiculo,
    errors.placa,
    errors.numeroLicencia,
    errors.vencimientoLicencia,
    errors.vencimientoSeguro,
    errors.photos.profile,
    errors.photos.identity,
    errors.photos.identityBack,
    errors.photos.license,
    errors.photos.registration,
    errors.photos.insurance,
    errors.photos.vehicle,
  ];
  return ordered.find(Boolean) ?? null;
}
