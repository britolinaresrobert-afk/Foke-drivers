import React from 'react';
import { Shield } from 'lucide-react';
import { FokeBrandMark } from './VehicleIcons';

interface BrandMapShellProps {
  isMapExpanded: boolean;
  onLogoTap: () => void;
  onOpenSafetyShield: () => void;
  hasActiveSafetyAlert?: boolean;
  mapSlot: React.ReactNode;
  bottomSlot?: React.ReactNode | null;
}

/**
 * Shared layout shell for BOTH Passenger and Driver "Inicio" screens.
 * Full-bleed large FOKE Logo header box (no corner overlays), Safety Shield lowered
 * to the top-left of the map area, and full-screen map expansion hiding the Logo.
 */
export const BrandMapShell: React.FC<BrandMapShellProps> = ({
  isMapExpanded,
  onLogoTap,
  onOpenSafetyShield,
  hasActiveSafetyAlert = false,
  mapSlot,
  bottomSlot,
}) => {
  return (
    <div
      className={`flex flex-col bg-[#F4F7FA] dark:bg-[#060709] transition-colors ${
        bottomSlot
          ? 'min-h-[100dvh] pb-[74px]'
          : 'h-[calc(100dvh-64px)] pb-2'
      }`}
    >
      {/* Unified Logo + Map Frame: zero gap and zero divider line between Logo and Map */}
      <div
        className={
          isMapExpanded
            ? 'fixed inset-x-0 top-0 bottom-16 z-30 bg-[#111418]'
            : `mx-3 mt-2 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/15 shadow-sm flex flex-col bg-white ${
                bottomSlot ? 'shrink-0' : 'flex-1 min-h-0'
              }`
        }
      >
        {!isMapExpanded && (
          <header className="relative h-[176px] sm:h-[200px] bg-white overflow-hidden flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={onLogoTap}
              aria-label="Logo FOKE Drivers"
              className="w-full h-full flex items-center justify-center p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1ECBE1] cursor-pointer"
            >
              <FokeBrandMark className="w-full h-full" />
            </button>
          </header>
        )}

        {/* Map Area flush beneath the Logo */}
        <div
          className={
            isMapExpanded
              ? 'w-full h-full relative bg-[#111418]'
              : bottomSlot
                ? 'h-[32dvh] min-h-[210px] sm:h-[36dvh] lg:h-[42dvh] relative bg-[#111418] shrink-0 overflow-hidden'
                : 'flex-1 min-h-[240px] relative bg-[#111418] overflow-hidden'
          }
        >
          {mapSlot}

          {/* Safety Shield lowered to the left side of the map */}
          <button
            type="button"
            onClick={onOpenSafetyShield}
            aria-label="Escudo de seguridad"
            className={`absolute top-3 left-3 z-[510] w-9 h-9 rounded-full flex items-center justify-center shadow-md border transition-colors cursor-pointer ${
              hasActiveSafetyAlert
                ? 'bg-[#E11D48] border-[#FB7185] text-white'
                : 'bg-white text-[#1D4ED8] border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Shield className="w-4 h-4 fill-current/15" />
          </button>
        </div>
      </div>

      {/* Bottom Action Card / Dock (Hidden while map is expanded or when null) */}
      {!isMapExpanded && bottomSlot && (
        <div className="px-3 pt-2.5 flex-1 flex flex-col justify-end">
          {bottomSlot}
        </div>
      )}
    </div>
  );
};
