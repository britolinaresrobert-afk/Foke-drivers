import React from 'react';
import { ChevronRight, Clock, MapPin } from 'lucide-react';
import { FrequentDestination, LatLng } from '../types';

interface FrequentDestinationsProps {
  destinations: FrequentDestination[];
  selectedDestinationName: string;
  onSelect: (
    name: string,
    address: string,
    coords: LatLng,
    neighborhoodId?: string
  ) => void;
}

export const FrequentDestinations: React.FC<FrequentDestinationsProps> = ({
  destinations,
  selectedDestinationName,
  onSelect,
}) => {
  const recentThree = destinations.slice(0, 3);
  if (recentThree.length === 0) return null;

  return (
    <div className="pt-1.5 space-y-2" aria-label="Destinos Frecuentes">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1]" />
          Destinos Frecuentes
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Últimos 3 visitados
        </span>
      </div>

      <div className="space-y-1.5">
        {recentThree.map((dest) => {
          const isSelected =
            selectedDestinationName.trim().toLowerCase() === dest.name.trim().toLowerCase();
          return (
            <button
              key={dest.id}
              type="button"
              onClick={() =>
                onSelect(dest.name, dest.address, dest.coords, dest.neighborhoodId)
              }
              className={`w-full text-left rounded-xl px-3 py-2 border flex items-center justify-between gap-2.5 min-h-[50px] transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10 hover:border-[#0891B2]/50 dark:hover:border-[#1ECBE1]/50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317]'
                      : 'bg-white dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-[#E11D48]'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {dest.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {dest.address}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap">
                  {dest.lastVisitedLabel}
                </span>
                <ChevronRight
                  className={`w-4 h-4 ${
                    isSelected
                      ? 'text-[#0891B2] dark:text-[#1ECBE1]'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
