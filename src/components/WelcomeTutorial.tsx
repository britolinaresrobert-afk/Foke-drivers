import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  Clock,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import { TabId } from '../types';

export const WELCOME_TUTORIAL_STORAGE_KEY = 'foke_drivers_welcome_seen_v2';

interface TutorialStep {
  id: 'request-ride' | 'driver-mode' | 'trip-history';
  kicker: string;
  title: string;
  description: string;
  tip: string;
  targetSelector: string;
  targetTab: TabId;
  icon: 'ride' | 'driver' | 'history';
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface WelcomeTutorialProps {
  isOpen: boolean;
  allowDriverMode?: boolean;
  isApprovedDriver?: boolean;
  isRegisteredPassenger?: boolean;
  onClose: () => void;
  onPreviewTab?: (tab: TabId) => void;
}

export const WelcomeTutorial: React.FC<WelcomeTutorialProps> = ({
  isOpen,
  allowDriverMode = false,
  isApprovedDriver = false,
  isRegisteredPassenger = false,
  onClose,
  onPreviewTab,
}) => {
  const steps = useMemo<TutorialStep[]>(() => {
    const driverDescription = isApprovedDriver
      ? 'Toca Menú aquí abajo y selecciona "Cambiar a modo Conductor" para conectarte y recibir solicitudes en vivo.'
      : isRegisteredPassenger
        ? 'Toca Menú → Configuración y entra a "Quiero ser conductor" para registrar tu vehículo, cédula y licencia.'
        : allowDriverMode
          ? 'Toca Menú aquí abajo y pulsa "Explorar modo Conductor" para ver el mapa y panel de conductor, o regístrate para aceptar viajes.'
          : 'Toca Menú → Configuración para inscribirte como conductor cuando quieras.';

    const driverTip = isApprovedDriver
      ? 'También podrás ver tus ganancias diarias y activar o pausar tu turno desde el mismo Menú.'
      : isRegisteredPassenger
        ? 'El modo Conductor permanece oculto para pasajeros hasta completar tu registro como conductor.'
        : 'Explora las zonas de alta demanda libremente; para conectarte y aceptar viajes necesitarás tu cuenta de conductor.';

    return [
      {
        id: 'request-ride',
        kicker: 'Paso 1 de 3 · Solicitar viajes',
        title: 'Pide tu Moto o Carro aquí',
        description:
          'Elige tu punto de recogida y destino tocando el mapa o este panel inferior, compara la tarifa en Moto o Carro y pulsa Pedir viaje.',
        tip: 'Puedes calcular rutas y precios libremente; al pedir el viaje te pedirá iniciar sesión o crear tu cuenta FOKE Drivers.',
        targetSelector: 'passenger-request-area',
        targetTab: 'pasajero',
        icon: 'ride',
      },
      {
        id: 'driver-mode',
        kicker: 'Paso 2 de 3 · Modo Conductor',
        title: 'Cómo cambiar a modo Conductor',
        description: driverDescription,
        tip: driverTip,
        targetSelector: 'nav-menu',
        targetTab: 'pasajero',
        icon: 'driver',
      },
      {
        id: 'trip-history',
        kicker: 'Paso 3 de 3 · Historial',
        title: 'Consulta tus viajes en Actividades',
        description:
          'Toca Actividades en la barra inferior (o desde Menú) para ver el historial completo de tus viajes, rutas, montos y calificaciones.',
        tip: 'Cada viaje completado queda guardado automáticamente en tu cuenta FOKE Drivers.',
        targetSelector: 'nav-actividades',
        targetTab: 'pasajero',
        icon: 'history',
      },
    ];
  }, [allowDriverMode, isApprovedDriver, isRegisteredPassenger]);

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window === 'undefined'
      ? { width: 390, height: 844 }
      : { width: window.innerWidth, height: window.innerHeight }
  );

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    } else {
      setTargetRect(null);
    }
  }, [isOpen]);

  const safeIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const step = steps[safeIndex];

  useEffect(() => {
    if (!isOpen) return;
    if (step?.targetTab && onPreviewTab) {
      onPreviewTab(step.targetTab);
    }
  }, [isOpen, step?.targetTab, onPreviewTab]);

  const measureTarget = useCallback(() => {
    if (!isOpen || typeof window === 'undefined' || !step) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = document.querySelector<HTMLElement>(
      `[data-tour-target="${step.targetSelector}"]`
    );
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      setTargetRect(null);
      return;
    }

    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) return;

    measureTarget();
    const rafId = window.requestAnimationFrame(measureTarget);
    const timerId = window.setTimeout(measureTarget, 140);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, safeIndex, measureTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !step) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;
  const progressPercent = ((safeIndex + 1) / steps.length) * 100;

  const pad = 6;
  const spotlightBox = targetRect
    ? {
        top: Math.max(4, targetRect.top - pad),
        left: Math.max(4, targetRect.left - pad),
        width: Math.min(viewport.width - 8, targetRect.width + pad * 2),
        height: Math.min(viewport.height - 8, targetRect.height + pad * 2),
      }
    : null;

  // Position tooltip card above bottom targets (or centered fallback) so the spotlight target stays 100% visible
  const placeAboveTarget = Boolean(
    spotlightBox && spotlightBox.top > Math.min(280, viewport.height * 0.42)
  );

  const cardWidth = Math.min(392, Math.max(280, viewport.width - 24));
  const cardLeft = Math.max(12, (viewport.width - cardWidth) / 2);
  const targetCenterX = spotlightBox
    ? spotlightBox.left + spotlightBox.width / 2
    : viewport.width / 2;
  const arrowOffsetLeft = Math.max(
    24,
    Math.min(cardWidth - 24, targetCenterX - cardLeft)
  );

  const cardPositionStyle: React.CSSProperties = spotlightBox
    ? placeAboveTarget
      ? {
          left: cardLeft,
          width: cardWidth,
          bottom: Math.max(16, viewport.height - spotlightBox.top + 14),
          maxHeight: Math.max(220, spotlightBox.top - 24),
        }
      : {
          left: cardLeft,
          width: cardWidth,
          top: Math.min(
            viewport.height - 260,
            spotlightBox.top + spotlightBox.height + 14
          ),
          maxHeight: Math.max(
            220,
            viewport.height - (spotlightBox.top + spotlightBox.height + 28)
          ),
        }
    : {
        left: cardLeft,
        width: cardWidth,
        top: '50%',
        transform: 'translateY(-50%)',
        maxHeight: viewport.height - 32,
      };

  const renderStepIcon = () => {
    if (step.icon === 'ride') {
      return (
        <div className="w-11 h-11 rounded-2xl bg-[#1D63ED]/15 border border-[#1D63ED]/35 text-[#1D63ED] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
          <Navigation className="w-5 h-5" />
        </div>
      );
    }
    if (step.icon === 'driver') {
      return (
        <div className="w-11 h-11 rounded-2xl bg-[#0891B2]/15 border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
          <Car className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
        <Clock className="w-5 h-5" />
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tutorial-title"
      className="fixed inset-0 z-[1100]"
    >
      {/* Interactive scrim blocker */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 ${
          spotlightBox ? 'bg-transparent' : 'bg-[#04070D]/75 backdrop-blur-[2px]'
        }`}
      />

      {/* Spotlight Cutout & Glowing Highlight Ring */}
      {spotlightBox && (
        <div
          aria-hidden="true"
          style={{
            top: spotlightBox.top,
            left: spotlightBox.left,
            width: spotlightBox.width,
            height: spotlightBox.height,
            boxShadow: '0 0 0 9999px rgba(4, 7, 13, 0.74)',
          }}
          className="fixed z-[1101] rounded-2xl border-2 border-[#1ECBE1] pointer-events-none transition-all duration-300 ease-out"
        >
          <span className="absolute -inset-1 rounded-[18px] border-2 border-[#1ECBE1]/60 animate-pulse" />
        </div>
      )}

      {/* Guided Tour Card */}
      <div
        style={cardPositionStyle}
        className="fixed z-[1102] rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-[#1ECBE1]/40 shadow-2xl overflow-visible flex flex-col transition-all duration-300 ease-out"
      >
        {/* Downward or upward caret pointing directly to the highlighted UI control */}
        {spotlightBox && (
          <div
            aria-hidden="true"
            style={{ left: arrowOffsetLeft - 7 }}
            className={`absolute w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#101218] ${
              placeAboveTarget
                ? '-bottom-[8px] border-r border-b border-slate-200 dark:border-[#1ECBE1]/40'
                : '-top-[8px] border-l border-t border-slate-200 dark:border-[#1ECBE1]/40'
            }`}
          />
        )}

        {/* Progress bar */}
        <div className="h-1 w-full bg-slate-100 dark:bg-white/10 rounded-t-2xl overflow-hidden shrink-0">
          <div
            className="h-full bg-[#0891B2] dark:bg-[#1ECBE1] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {renderStepIcon()}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#0891B2] dark:text-[#1ECBE1]">
                  {step.kicker}
                </p>
                <h2
                  id="welcome-tutorial-title"
                  className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-white leading-snug mt-0.5"
                >
                  {step.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar recorrido guiado"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Description */}
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {step.description}
          </p>

          {/* Key Action Tip */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/80 dark:border-white/10 px-3 py-2.5 flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <MapPin className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
            <span>{step.tip}</span>
          </div>

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-2 pt-0.5" aria-hidden="true">
            {steps.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                tabIndex={-1}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'w-6 bg-[#0891B2] dark:bg-[#1ECBE1]'
                    : 'w-1.5 bg-slate-300 dark:bg-white/20'
                }`}
              />
            ))}
          </div>

          {/* Footer Navigation Controls */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {isFirst ? (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Omitir tour
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-slate-300 dark:hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Anterior
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1D63ED] hover:bg-[#1552CA] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg shadow-blue-600/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                ¡Entendido!
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
                }
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] text-white dark:text-[#041317] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Siguiente
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
