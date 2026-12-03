import React, { useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  BadgeCheck,
  Calendar,
  Car,
  Check,
  Clock,
  CreditCard,
  Download,
  Eye,
  Lock,
  MapPin,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Smartphone,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  extractFirebaseErrorMessage,
  formatFirestoreDate,
  isAuthorizedAdminUser,
  subscribeToAdminActiveSosAlerts,
  subscribeToAdminAppInstalls,
  subscribeToAdminUsersByStatus,
  trackAnalyticsEvent,
  updateSosAlertInFirestore,
  updateUserApprovalStatus,
} from '../firebase';
import {
  AppInstallRecord,
  RegisteredAccount,
  SosAlertRecord,
  UserApprovalStatus,
} from '../types';

interface AdminScreenProps {
  authUser: FirebaseUser | null;
  authReady: boolean;
  onExitAdmin?: () => void;
}

type StatusFilter = 'all' | UserApprovalStatus;

const STATUS_BADGE: Record<
  UserApprovalStatus,
  { label: string; className: string }
> = {
  pendiente: {
    label: 'Pendiente',
    className:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
  },
  aprobado: {
    label: 'Aprobado',
    className:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  },
  rechazado: {
    label: 'Rechazado',
    className:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
  },
};

const PLATFORM_LABEL: Record<AppInstallRecord['platform'], string> = {
  android: 'Android',
  ios: 'iPhone / iPad',
  desktop: 'PC / Escritorio',
  web: 'Navegador Web',
};

const SOURCE_LABEL: Record<AppInstallRecord['source'], string> = {
  pwa_prompt: 'Botón Instalar App',
  appinstalled: 'Instalación PWA',
  standalone: 'App abierta instalada',
};

export const AdminScreen: React.FC<AdminScreenProps> = ({
  authUser,
  authReady,
  onExitAdmin,
}) => {
  const [allUsers, setAllUsers] = useState<RegisteredAccount[]>([]);
  const [appInstalls, setAppInstalls] = useState<AppInstallRecord[]>([]);
  const [activeSosAlerts, setActiveSosAlerts] = useState<SosAlertRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingInstalls, setLoadingInstalls] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ title: string; url: string } | null>(null);

  const isAuthorizedAdmin = authReady && isAuthorizedAdminUser(authUser);

  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setAllUsers([]);
      setAppInstalls([]);
      setActiveSosAlerts([]);
      setLoadingUsers(false);
      setLoadingInstalls(false);
      return;
    }

    void trackAnalyticsEvent('admin_panel_viewed');
    setLoadingUsers(true);
    setLoadingInstalls(true);
    setFirestoreError(null);

    const unsubUsers = subscribeToAdminUsersByStatus(
      'all',
      (list) => {
        setAllUsers(list);
        setLoadingUsers(false);
        setFirestoreError(null);
      },
      (err) => {
        setLoadingUsers(false);
        const msg = extractFirebaseErrorMessage(err);
        if (msg.includes('Missing or insufficient permissions')) {
          setFirestoreError(
            'Tu sesión no tiene permisos de administrador en Firestore.'
          );
        } else {
          setFirestoreError(`Error leyendo usuarios en Firestore: ${msg}`);
        }
      }
    );

    const unsubInstalls = subscribeToAdminAppInstalls(
      (list) => {
        setAppInstalls(list);
        setLoadingInstalls(false);
      },
      () => {
        setLoadingInstalls(false);
      }
    );

    const unsubSosAlerts = subscribeToAdminActiveSosAlerts(
      (alerts) => {
        setActiveSosAlerts(alerts);
      },
      () => {
        // Non-fatal if SOS index/rules aren't active yet
      }
    );

    return () => {
      unsubUsers();
      unsubInstalls();
      unsubSosAlerts();
    };
  }, [isAuthorizedAdmin]);

  const counts = useMemo(() => {
    const completed = allUsers.filter((u) => u.registroCompleto);
    const pending = allUsers.filter((u) => u.status === 'pendiente').length;
    const approved = allUsers.filter((u) => u.status === 'aprobado').length;
    const rejected = allUsers.filter((u) => u.status === 'rechazado').length;
    const drivers = completed.filter((u) => u.rol === 'conductor').length;
    const passengers = completed.filter((u) => u.rol === 'pasajero').length;
    return {
      totalAccounts: allUsers.length,
      registeredComplete: completed.length,
      pending,
      approved,
      rejected,
      drivers,
      passengers,
    };
  }, [allUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (u.nombre || '').toLowerCase().includes(q) ||
        (u.cedula || '').toLowerCase().includes(q) ||
        (u.placa || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [allUsers, statusFilter, searchTerm]);

  const handleDecision = async (
    account: RegisteredAccount,
    nextStatus: 'aprobado' | 'rechazado'
  ) => {
    if (!isAuthorizedAdmin) return;
    setUpdatingUid(account.uid);
    setActionMessage(null);
    setFirestoreError(null);
    try {
      await updateUserApprovalStatus(account, nextStatus);
      setActionMessage(
        account.rol === 'conductor'
          ? `${account.nombre || account.email} marcado como "${nextStatus}" y notificación enviada al conductor.`
          : `${account.nombre || account.email} marcado como "${nextStatus}" en Firestore.`
      );
    } catch (err) {
      const msg = extractFirebaseErrorMessage(err);
      setFirestoreError(`No se pudo actualizar el estado en Firestore: ${msg}`);
    } finally {
      setUpdatingUid(null);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 pb-24">
        <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Verificando credenciales de Firebase Authentication...
        </div>
      </div>
    );
  }

  // Strict exclusive guard: nobody except the verified owner account can see this screen
  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-10 pb-24">
        <section className="rounded-2xl bg-white dark:bg-[#101218] border border-rose-200 dark:border-rose-500/30 p-6 text-center space-y-4 shadow-sm dark:shadow-none">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Acceso exclusivo del administrador
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Esta pantalla está protegida por Firebase Authentication y solo puede ser vista por la cuenta administradora principal de FOKE Drivers.
            </p>
          </div>
          {onExitAdmin && (
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold cursor-pointer"
            >
              Volver a la aplicación
            </button>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-5">
      {/* Admin Top Header */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-none">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                Panel Admin Privado · FOKE Drivers
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                <Activity className="w-3 h-3" />
                Firebase Analytics + Auth activos
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sesión verificada: <strong className="text-slate-700 dark:text-slate-200">{authUser?.email}</strong> · Solo visible para ti.
            </p>
          </div>
        </div>

        {onExitAdmin && (
          <button
            type="button"
            onClick={onExitAdmin}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0891B2] shrink-0 cursor-pointer"
          >
            Salir del Admin
          </button>
        )}
      </section>

      {/* Executive Summary Cards: Registered Users, Roles, App Downloads */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-1 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Usuarios registrados</span>
            <Users className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
          </div>
          <p className="text-2xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
            {counts.registeredComplete}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {counts.totalAccounts} cuentas totales en Firebase Auth ({counts.pending} pendientes)
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-1 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Conductores y Pasajeros</span>
            <Car className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
          </div>
          <p className="text-2xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
            {counts.drivers} / {counts.passengers}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {counts.drivers} conductores · {counts.passengers} pasajeros con registro completo
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-1 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span>Descargas de la app</span>
            <Download className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-display font-extrabold font-mono-num text-slate-900 dark:text-white">
            {appInstalls.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Instalaciones PWA registradas + eventos en Firebase Analytics
          </p>
        </div>
      </section>

      {/* Active Real-Time SOS Emergency Alerts */}
      {activeSosAlerts.length > 0 && (
        <section
          role="region"
          aria-label="Alertas SOS Activas"
          className="rounded-2xl bg-rose-50 dark:bg-[#1A0B10] border-2 border-[#E11D48] p-4 space-y-3 shadow-lg shadow-[#E11D48]/15"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#E11D48] text-white flex items-center justify-center animate-pulse">
                <Siren className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-display font-extrabold text-rose-900 dark:text-rose-100 uppercase tracking-wide">
                  Alertas SOS Activas ({activeSosAlerts.length})
                </h2>
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  Emergencias reportadas en vivo desde viajes en curso
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {activeSosAlerts.map((alert) => {
              const liveUrl = alert.shareToken
                ? `${window.location.origin}/?seguir=${encodeURIComponent(alert.shareToken)}&sos=1`
                : null;
              return (
                <div
                  key={alert.id}
                  className="rounded-xl bg-white dark:bg-[#10070A] border border-rose-200 dark:border-rose-500/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#E11D48] text-white text-[10px] font-bold uppercase">
                        {alert.role === 'driver' ? 'Conductor' : 'Pasajero'}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {alert.vehicleType === 'moto' ? 'Moto' : 'Carro'}
                        {alert.plate ? ` · Placa ${alert.plate}` : ''}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFirestoreDate(alert.createdAt)}
                      </span>
                    </div>
                    <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {alert.pickupName} → {alert.destinationName}
                    </p>
                    <p className="font-mono-num text-[11px] text-[#0891B2] dark:text-[#1ECBE1]">
                      GPS: {alert.lat.toFixed(5)}, {alert.lng.toFixed(5)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {liveUrl && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver mapa en vivo
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void updateSosAlertInFirestore(alert.id, { active: false }).then(() => {
                          setActionMessage('Alerta SOS marcada como resuelta.');
                        })
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      Marcar resuelta
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {firestoreError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 dark:bg-[#1A0B10] border border-rose-200 dark:border-rose-500/35 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{firestoreError}</span>
        </div>
      )}

      {actionMessage && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50 dark:bg-[#091A14] border border-emerald-200 dark:border-emerald-500/35 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {actionMessage}
        </div>
      )}

      {/* Search + Status Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Todos (${counts.totalAccounts})` },
              { id: 'pendiente', label: `Pendientes (${counts.pending})` },
              { id: 'aprobado', label: `Aprobados (${counts.approved})` },
              { id: 'rechazado', label: `Rechazados (${counts.rejected})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                    : 'bg-white dark:bg-[#101218] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar nombre, cédula o placa..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 focus:border-[#0891B2] dark:focus:border-[#1ECBE1] focus:outline-none text-xs text-slate-900 dark:text-white"
          />
        </label>
      </div>

      {/* Quick Summary Table: Nombre, Cédula, Placa */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm dark:shadow-none">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
          <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
            Listado de usuarios registrados (Nombre · Cédula · Placa)
          </h2>
          <span className="text-xs font-mono-num font-bold text-[#0891B2] dark:text-[#1ECBE1]">
            {filteredUsers.length} mostrados
          </span>
        </div>

        {loadingUsers ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Consultando usuarios registrados en Firestore...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No hay usuarios registrados que coincidan con este filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#090B10] border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-bold">Nombre</th>
                  <th className="py-2.5 px-4 font-bold">Cédula</th>
                  <th className="py-2.5 px-4 font-bold">Placa</th>
                  <th className="py-2.5 px-4 font-bold">Rol</th>
                  <th className="py-2.5 px-4 font-bold">Estado</th>
                  <th className="py-2.5 px-4 font-bold">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredUsers.map((u) => {
                  const badge = STATUS_BADGE[u.status] ?? STATUS_BADGE.pendiente;
                  return (
                    <tr
                      key={`row-${u.uid}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {u.nombre || u.email || 'Sin nombre'}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {u.cedula || 'Sin cédula'}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num font-bold text-[#0891B2] dark:text-[#1ECBE1] whitespace-nowrap">
                        {u.rol === 'conductor' ? u.placa || 'Pendiente' : 'N/A (Pasajero)'}
                      </td>
                      <td className="py-2.5 px-4 uppercase font-bold text-[10px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {u.rol}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatFirestoreDate(u.fechaRegistro)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Who Downloaded / Installed the App */}
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm dark:shadow-none">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
            <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
              Quién descargó / instaló la app FOKE Drivers
            </h2>
          </div>
          <span className="text-xs font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
            {appInstalls.length} descargas registradas
          </span>
        </div>

        {loadingInstalls ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Cargando descargas e instalaciones...
          </div>
        ) : appInstalls.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Aún no hay instalaciones PWA registradas con cuenta iniciada
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Cada usuario que instale la app en Android, iPhone o PC e inicie sesión aparecerá aquí con su dispositivo y fecha, además del conteo global en Firebase Analytics.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#090B10] border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-bold">Usuario</th>
                  <th className="py-2.5 px-4 font-bold">Correo</th>
                  <th className="py-2.5 px-4 font-bold">Dispositivo</th>
                  <th className="py-2.5 px-4 font-bold">Origen</th>
                  <th className="py-2.5 px-4 font-bold">Fecha de descarga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {appInstalls.map((inst) => (
                  <tr key={inst.uid} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {inst.nombre || 'Usuario autenticado'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inst.email || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#0891B2] dark:text-[#1ECBE1] whitespace-nowrap">
                      {PLATFORM_LABEL[inst.platform]}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {SOURCE_LABEL[inst.source]}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatFirestoreDate(inst.installedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Full Verification Cards with Approve / Reject & Document Gallery */}
      {!loadingUsers && filteredUsers.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white px-1">
            Detalle completo y aprobación de documentos
          </h2>
          <div className="grid grid-cols-1 gap-4">
            {filteredUsers.map((account) => {
              const badge = STATUS_BADGE[account.status] ?? STATUS_BADGE.pendiente;
              const isBusy = updatingUid === account.uid;
              const displayName = account.nombre || account.email || 'Usuario sin nombre';

              const photoCards: { title: string; url?: string }[] = [
                { title: 'Foto de perfil', url: account.foto },
                { title: 'Cédula (frente)', url: account.fotoCedula },
                { title: 'Cédula (reverso)', url: account.fotoCedulaReverso },
                ...(account.rol === 'conductor'
                  ? [
                      { title: 'Licencia de conducir', url: account.licencia },
                      { title: 'Matrícula / Carta ruta', url: account.matricula },
                      { title: 'Seguro', url: account.seguro },
                      { title: 'Foto del vehículo', url: account.fotoVehiculo },
                    ]
                  : []),
              ];

              return (
                <article
                  key={account.uid}
                  className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none"
                >
                  {/* User Identity & Status Row */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/35 dark:border-[#1ECBE1]/35 flex items-center justify-center shrink-0">
                        {account.foto ? (
                          <img
                            src={account.foto}
                            alt={`Foto de ${displayName}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-6 h-6 text-[#0891B2] dark:text-[#1ECBE1]" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {displayName}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-[#0891B2] dark:text-[#1ECBE1] text-[10px] font-bold uppercase">
                            {account.rol}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {account.validacion?.documentosCompletos && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                              Validado
                            </span>
                          )}
                          {!account.registroCompleto && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                              Formulario sin completar
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {account.email}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Phone className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                            {account.telefono || 'Sin teléfono'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <CreditCard className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                            Cédula: {account.cedula || 'Sin especificar'}
                          </span>
                          {account.fechaNacimiento && (
                            <span className="inline-flex items-center gap-1 font-mono-num">
                              Nac.: {account.fechaNacimiento}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                            {account.sector || 'Sin sector'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                            {formatFirestoreDate(account.fechaRegistro)}
                          </span>
                        </div>

                        {account.rol === 'conductor' && (
                          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#090B10] border border-slate-200 dark:border-white/10">
                              <Car className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
                              {account.tipoVehiculo === 'carro' ? 'Carro' : 'Moto'} ·{' '}
                              {account.modeloVehiculo || 'Sin modelo'} ({account.colorVehiculo || 'Sin color'}) ·{' '}
                              <strong className="font-mono-num">{account.placa || 'Sin placa'}</strong>
                            </span>
                            {account.numeroLicencia && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 font-mono-num">
                                Lic.: {account.numeroLicencia} (Vence {account.vencimientoLicencia || '—'})
                              </span>
                            )}
                            {account.vencimientoSeguro && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 font-mono-num">
                                Seguro vence: {account.vencimientoSeguro}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Approve / Reject Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy || account.status === 'aprobado'}
                        onClick={() => void handleDecision(account, 'aprobado')}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        {account.status === 'aprobado' ? (
                          <BadgeCheck className="w-4 h-4" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        APROBAR
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || account.status === 'rechazado'}
                        onClick={() => void handleDecision(account, 'rechazado')}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <XCircle className="w-4 h-4" />
                        RECHAZAR
                      </button>
                    </div>
                  </div>

                  {/* Documents Gallery */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
                    {photoCards.map((docItem) => (
                      <div
                        key={docItem.title}
                        className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-2 space-y-1.5"
                      >
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {docItem.title}
                        </p>
                        {docItem.url ? (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedPhoto({ title: `${displayName} · ${docItem.title}`, url: docItem.url! })
                            }
                            className="relative group w-full h-24 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 bg-black/20 block cursor-pointer"
                          >
                            <img
                              src={docItem.url}
                              alt={docItem.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-bold gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              Ver
                            </span>
                          </button>
                        ) : (
                          <div className="w-full h-24 rounded-lg border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center text-[10px] text-slate-400 gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            Sin foto
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Fullscreen Photo Preview Modal */}
      {zoomedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedPhoto(null)}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm p-4 flex flex-col items-center justify-center gap-3"
        >
          <div className="w-full max-w-2xl flex items-center justify-between text-white">
            <p className="text-sm font-bold truncate">{zoomedPhoto.title}</p>
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              aria-label="Cerrar vista previa"
              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={zoomedPhoto.url}
            alt={zoomedPhoto.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[80vh] rounded-2xl border border-white/15 object-contain bg-black"
          />
        </div>
      )}
    </div>
  );
};
