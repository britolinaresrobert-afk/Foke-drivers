import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, CheckCircle2, DollarSign, TrendingUp } from 'lucide-react';
import { DailyTripUsage } from '../types';

interface DriverDashboardPanelProps {
  weeklyMetrics: DailyTripUsage[];
  todayEarningsRD: number;
  completedTripsCount: number;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: DailyTripUsage;
  }>;
}

const DriverChartTooltip: React.FC<ChartTooltipProps> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const earnings = row?.earningsRD ?? 0;
  const trips = row?.trips ?? 0;
  const km = row?.km ?? 0;

  return (
    <div className="rounded-xl bg-[#0D1016] border border-[#1ECBE1]/40 px-3 py-2 shadow-xl text-xs space-y-1">
      <p className="font-bold text-white">{label}</p>
      <p className="text-[#1ECBE1] font-mono-num font-semibold">
        Ingresos: RD${earnings.toLocaleString('es-DO')}
      </p>
      <p className="text-emerald-400 font-mono-num font-semibold">
        Viajes completados: {trips}
      </p>
      {km > 0 && (
        <p className="text-slate-400 font-mono-num text-[11px]">
          Distancia: {km.toFixed(1)} km
        </p>
      )}
    </div>
  );
};

export const DriverDashboardPanel: React.FC<DriverDashboardPanelProps> = ({
  weeklyMetrics,
  todayEarningsRD,
  completedTripsCount,
}) => {
  const totalWeeklyEarnings = weeklyMetrics.reduce((sum, d) => sum + d.earningsRD, 0);
  const totalWeeklyTrips = weeklyMetrics.reduce((sum, d) => sum + d.trips, 0);
  const avgPerTrip =
    totalWeeklyTrips > 0 ? Math.round(totalWeeklyEarnings / totalWeeklyTrips) : 0;

  return (
    <section
      aria-label="Panel de control semanal del conductor"
      className="rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-4 shadow-sm dark:shadow-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[#0891B2] dark:text-[#1ECBE1] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Panel de control · Ingresos y viajes
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Rendimiento semanal (Lun–Dom)
            </p>
          </div>
        </div>
        <span className="text-[11px] font-bold text-[#0891B2] dark:text-[#1ECBE1] font-mono-num shrink-0">
          Hoy RD${todayEarningsRD.toLocaleString('es-DO')}
        </span>
      </div>

      {/* 3 Tabular KPI Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-cyan-50/70 dark:bg-[#0D161B] border border-[#0891B2]/30 dark:border-[#1ECBE1]/30 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-[#0891B2] dark:text-[#1ECBE1]">
            <DollarSign className="w-3 h-3 shrink-0" />
            <span className="truncate font-semibold">Ingresos sem.</span>
          </div>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num mt-1 truncate">
            RD${totalWeeklyEarnings.toLocaleString('es-DO')}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/10 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span className="truncate font-semibold">Viajes sem.</span>
          </div>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num mt-1">
            {totalWeeklyTrips}
            <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 ml-1">
              ({completedTripsCount} hoy)
            </span>
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/10 p-2.5">
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <TrendingUp className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
            <span className="truncate font-semibold">Prom. / viaje</span>
          </div>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num mt-1">
            RD${avgPerTrip.toLocaleString('es-DO')}
          </p>
        </div>
      </div>

      {/* Weekly Bar Chart: Daily Earnings (RD$) & Completed Trips */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Ingresos diarios y viajes completados
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Gráfico semanal
          </span>
        </div>

        <div className="h-56 w-full rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200/70 dark:border-white/10 pt-3 pr-2 pb-2 pl-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={weeklyMetrics}
              margin={{ top: 6, right: 4, left: -8, bottom: 0 }}
              barGap={4}
            >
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
                yAxisId="earnings"
                axisLine={false}
                tickLine={false}
                width={44}
                tick={{ fill: '#1ECBE1', fontSize: 10 }}
                tickFormatter={(val: number) => (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`)}
              />
              <YAxis
                yAxisId="trips"
                orientation="right"
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                width={26}
                tick={{ fill: '#10B981', fontSize: 10 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(30, 203, 225, 0.08)' }}
                content={<DriverChartTooltip />}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                iconType="circle"
                iconSize={8}
              />
              <Bar
                yAxisId="earnings"
                dataKey="earningsRD"
                name="Ingresos (RD$)"
                fill="#1ECBE1"
                radius={[6, 6, 0, 0]}
                maxBarSize={20}
              />
              <Bar
                yAxisId="trips"
                dataKey="trips"
                name="Viajes completados"
                fill="#10B981"
                radius={[6, 6, 0, 0]}
                maxBarSize={20}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {totalWeeklyTrips === 0 && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
            Completa viajes para visualizar tus ingresos diarios y viajes completados de la semana.
          </p>
        )}
      </div>
    </section>
  );
};
