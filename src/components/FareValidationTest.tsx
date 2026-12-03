import React, { useEffect, useState } from 'react';
import { Calculator, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { calculateTripFare } from '../data/sdeData';
import { FareBreakdown } from '../types';

interface FareValidationTestProps {
  routeKm: number;
  routeMin: number;
  hasCompleteRoute: boolean;
}

interface PresetScenario {
  id: string;
  label: string;
  km: number;
  min: number;
}

const PRESET_SCENARIOS: PresetScenario[] = [
  { id: 'under-min', label: 'Bajo mínimo (1.5 km · 5 min)', km: 1.5, min: 5 },
  { id: 'mixed', label: '3 km · 10 min', km: 3, min: 10 },
  { id: 'standard', label: '5 km · 15 min', km: 5, min: 15 },
];

export const FareValidationTest: React.FC<FareValidationTestProps> = ({
  routeKm,
  routeMin,
  hasCompleteRoute,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [testKm, setTestKm] = useState<number>(1.5);
  const [testMin, setTestMin] = useState<number>(5);
  const [activePreset, setActivePreset] = useState<string>('under-min');

  useEffect(() => {
    if (hasCompleteRoute && activePreset === 'map-route') {
      setTestKm(routeKm);
      setTestMin(routeMin);
    }
  }, [hasCompleteRoute, activePreset, routeKm, routeMin]);

  const motoFare = calculateTripFare('moto', testKm, testMin);
  const carroFare = calculateTripFare('carro', testKm, testMin);

  const handleSelectPreset = (preset: PresetScenario) => {
    setActivePreset(preset.id);
    setTestKm(preset.km);
    setTestMin(preset.min);
  };

  const handleUseMapRoute = () => {
    if (!hasCompleteRoute) return;
    setActivePreset('map-route');
    setTestKm(routeKm);
    setTestMin(routeMin);
  };

  const renderBreakdownCard = (title: string, fare: FareBreakdown) => {
    const roundedNote =
      fare.rawTotalRD !== fare.roundedTotalRD
        ? ` → redondeo RD$${fare.roundedTotalRD}`
        : '';

    return (
      <div
        key={fare.vehicleType}
        className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-wide">
            {title}
          </span>
          <span className="text-base font-extrabold text-[#0891B2] dark:text-[#1ECBE1] font-mono-num">
            RD${fare.totalRD}
          </span>
        </div>

        <div className="space-y-1 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between">
            <span>Tarifa base</span>
            <span>RD${fare.baseFareRD}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>
              {fare.distanceKm} km × RD${fare.perKmRD}
            </span>
            <span>RD${fare.distanceCostRD}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>
              {fare.durationMin} min × RD${fare.perMinRD}
            </span>
            <span>RD${fare.timeCostRD}</span>
          </div>
          <div className="pt-1 border-t border-slate-200 dark:border-white/10 flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
            <span>Subtotal</span>
            <span>
              RD${fare.rawTotalRD}
              {roundedNote}
            </span>
          </div>
        </div>

        <div
          className={`rounded-lg px-2 py-1.5 text-[11px] font-medium flex items-start gap-1.5 ${
            fare.minimumApplied
              ? 'bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
              : 'bg-cyan-50/70 dark:bg-[#0E1B20] border border-[#0891B2]/30 dark:border-[#1ECBE1]/30 text-[#0E7490] dark:text-[#67E8F9]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {fare.minimumApplied
              ? `Menor a RD$${fare.minFareRD}: forzado al mínimo RD$${fare.minFareRD}`
              : `Cumple mínimo (≥ RD$${fare.minFareRD}): RD$${fare.totalRD}`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Prueba de validación de tarifa dinámica"
      className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none"
    >
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white truncate">
              Prueba de validación: Moto vs Carro
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Verifica mínimo RD$70 / RD$150 y desglose Base + Km + Tiempo
            </p>
          </div>
        </div>

        <span className="text-slate-400 dark:text-slate-500 shrink-0">
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {isExpanded && (
        <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-white/10">
          {/* Quick Test Presets */}
          <div className="flex flex-wrap gap-1.5">
            {PRESET_SCENARIOS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] border-[#0891B2] dark:border-[#1ECBE1]'
                      : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            {hasCompleteRoute && (
              <button
                type="button"
                onClick={handleUseMapRoute}
                className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  activePreset === 'map-route'
                    ? 'bg-[#E11D48] text-white border-[#E11D48]'
                    : 'bg-slate-50 dark:bg-[#090B10] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#E11D48]/50'
                }`}
              >
                Ruta mapa ({routeKm} km)
              </button>
            )}
          </div>

          {/* Interactive Km & Minutes Controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 px-3 py-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Distancia (km)</span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {testKm} km
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={15}
                step={0.5}
                value={testKm}
                onChange={(e) => {
                  setActivePreset('custom');
                  setTestKm(Number(e.target.value));
                }}
                className="w-full mt-1.5 accent-[#0891B2] dark:accent-[#1ECBE1] cursor-pointer"
              />
            </label>

            <label className="block rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 px-3 py-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Tiempo (min)</span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {testMin} min
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={45}
                step={1}
                value={testMin}
                onChange={(e) => {
                  setActivePreset('custom');
                  setTestMin(Number(e.target.value));
                }}
                className="w-full mt-1.5 accent-[#0891B2] dark:accent-[#1ECBE1] cursor-pointer"
              />
            </label>
          </div>

          {/* Side-by-Side Comparison: MOTO vs CARRO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {renderBreakdownCard('MOTO (Mín. RD$70)', motoFare)}
            {renderBreakdownCard('CARRO (Mín. RD$150)', carroFare)}
          </div>
        </div>
      )}
    </section>
  );
};
