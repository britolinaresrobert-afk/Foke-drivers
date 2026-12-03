import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PiggyBank, Route, TrendingUp } from 'lucide-react';
import { DailyTripUsage } from '../types';

interface MonthlyTripsSummaryProps {
  dailyUsage: DailyTripUsage[];
  savedVsTraditionalRD: number;
}

export const MonthlyTripsSummary: React.FC<MonthlyTripsSummaryProps> = ({
  dailyUsage,
  savedVsTraditionalRD,
}) => {
  const totalTrips = dailyUsage.reduce((acc, item) => acc + item.trips, 0);
  const totalKm = dailyUsage.reduce((acc, item) => acc + item.km, 0);

  return (
    <section
      aria-label="Resumen mensual de viajes"
      className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Resumen mensual de viajes
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Noviembre · Actividad y ahorro RD
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#0891B2] dark:text-[#1ECBE1] font-mono-num shrink-0">
          {totalTrips} viajes
        </span>
      </div>

      {/* KPI Metrics: Total Trips, Total Mileage, Money Saved */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/5 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <TrendingUp className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
            <span className="truncate">Realizados</span>
          </div>
          <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-num mt-1">
            {totalTrips}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">este mes</p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/5 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Route className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
            <span className="truncate">Kilometraje</span>
          </div>
          <p className="text-base font-extrabold text-slate-900 dark:text-white font-mono-num mt-1">
            {totalKm.toFixed(1)} <span className="text-xs font-semibold">km</span>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">recorridos</p>
        </div>

        <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D161B] border border-[#0891B2]/30 dark:border-[#1ECBE1]/35 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-[#0891B2] dark:text-[#1ECBE1]">
            <PiggyBank className="w-3 h-3 shrink-0" />
            <span className="truncate font-medium">Ahorrado</span>
          </div>
          <p className="text-base font-extrabold text-[#0891B2] dark:text-[#1ECBE1] font-mono-num mt-1">
            RD${savedVsTraditionalRD.toLocaleString('es-DO')}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            vs. tradicional
          </p>
        </div>
      </div>

      {/* Daily Usage Frequency Bar Chart (Recharts) */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Frecuencia de uso por día
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Viajes / día
          </span>
        </div>

        <div className="h-44 w-full rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/5 pt-3 pr-2 pb-1 pl-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyUsage} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148, 163, 184, 0.18)"
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94A3B8', fontSize: 11 }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94A3B8', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(30, 203, 225, 0.08)' }}
                contentStyle={{
                  backgroundColor: '#101218',
                  borderColor: 'rgba(30, 203, 225, 0.35)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(value: unknown, _name: unknown, item: { payload?: DailyTripUsage }) => [
                  `${String(value)} viajes · ${(item?.payload?.km ?? 0).toFixed(1)} km`,
                  'Actividad',
                ]}
              />
              <Bar
                dataKey="trips"
                fill="#1ECBE1"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
