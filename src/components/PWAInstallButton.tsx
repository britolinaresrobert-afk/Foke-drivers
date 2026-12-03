import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { FOKE_LOGO_URL } from './VehicleIcons';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'card' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled && variant === 'compact') {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  if (variant === 'compact') {
    if (!isInstallable && !isIOS) {
      return null;
    }

    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-[#0891B2] dark:text-[#1ECBE1] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#0891B2]/20 dark:hover:bg-[#1ECBE1]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Instalar
        </button>

        {showGuideModal && (
          <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuideModal(false)} />
        )}
      </>
    );
  }

  return (
    <>
      <section className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
        <div className="flex items-center gap-3.5">
          <img
            src={FOKE_LOGO_URL}
            alt="Ícono de FOKE DRIVERS"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl bg-white object-contain p-0.5 border border-slate-200 dark:border-white/15 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Instalar FOKE DRIVERS en tu teléfono
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {isInstalled
                ? 'La app ya está instalada con el ícono oficial en tu pantalla de inicio.'
                : 'Agrega la app a tu pantalla de inicio con este ícono oficial para abrirla como aplicación móvil.'}
            </p>
          </div>
        </div>

        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            {isInstallable
              ? 'Descargar / Instalar App ahora'
              : isIOS
                ? 'Cómo instalar en iPhone / iPad'
                : 'Instalar en Android o PC'}
          </button>
        )}
      </section>

      {showGuideModal && (
        <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuideModal(false)} />
      )}
    </>
  );
};

const InstallGuideModal: React.FC<{ isIOS: boolean; onClose: () => void }> = ({
  isIOS,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-5 shadow-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={FOKE_LOGO_URL}
            alt="Ícono oficial FOKE DRIVERS"
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-xl bg-white object-contain p-0.5 border border-slate-200 dark:border-white/15 shrink-0"
          />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Instalar FOKE DRIVERS
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ícono oficial para tu pantalla de inicio
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isIOS ? (
        <ol className="text-xs text-slate-700 dark:text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
          <li>
            Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
          </li>
          <li>
            Desliza hacia abajo y elige <strong>Agregar a inicio</strong>.
          </li>
          <li>
            Confirma <strong>Agregar</strong> para ver el logo de FOKE DRIVERS en tu teléfono.
          </li>
        </ol>
      ) : (
        <ol className="text-xs text-slate-700 dark:text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
          <li>
            Abre el menú del navegador (los tres puntos en la esquina superior derecha).
          </li>
          <li>
            Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
          </li>
          <li>
            Acepta para descargar el acceso directo con el logo de FOKE DRIVERS.
          </li>
        </ol>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-[42px] rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] text-xs font-bold hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] transition-colors"
      >
        Entendido
      </button>
    </div>
  </div>
);

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Sin conexión — Usando datos en caché
    </div>
  );
};
