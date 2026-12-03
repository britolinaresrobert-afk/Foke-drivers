import React, { useState } from 'react';
import { VehicleType } from '../types';

export const FOKE_LOGO_URL = '/assets/aistudio/IMG-20261129-WA7376_f56649a2.jpg';

interface IconProps {
  className?: string;
}

export const VEHICLE_PHOTO_URLS: Record<VehicleType, string> = {
  moto: '/src/assets/images/moto_cg_dos_ruedas_1795576872685.jpg',
  carro: '/src/assets/images/carro_sedan_negro_1795576872390.jpg',
};

/**
 * Two-wheeled CG motorcycle icon for compact map markers and fallback.
 */
export const MotoIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 64 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Rear wheel */}
    <circle cx="13" cy="29" r="8" stroke="currentColor" strokeWidth="2.6" />
    <circle cx="13" cy="29" r="2.2" fill="currentColor" />
    {/* Front wheel */}
    <circle cx="51" cy="29" r="8" stroke="currentColor" strokeWidth="2.6" />
    <circle cx="51" cy="29" r="2.2" fill="currentColor" />
    {/* Frame & engine */}
    <path
      d="M13 29H27L32 21H22L13 29Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    {/* Exhaust pipe */}
    <path d="M9 28L23 28" stroke="#E11D48" strokeWidth="2.4" strokeLinecap="round" />
    {/* Seat */}
    <path
      d="M10 18.5C13 17.5 22 17.5 26 19.5L28 21H14L10 18.5Z"
      fill="currentColor"
      fillOpacity="0.85"
    />
    {/* CG fuel tank */}
    <path
      d="M26 19C28 14.5 34.5 13.5 39 16.5L36 22H27L26 19Z"
      fill="#1ECBE1"
    />
    {/* Front fork & handlebar */}
    <path
      d="M51 29L41 11L36.5 9.5M41 11L44 10"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Headlight */}
    <path
      d="M42.5 13.5H47C48 13.5 48.5 14.3 48.2 15.2L47.3 17H42.5V13.5Z"
      fill="#E11D48"
    />
  </svg>
);

export const CarroIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 64 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Sedan body */}
    <path
      d="M9 25L12.5 17C13.6 14.6 16 13 18.7 13H37.5C40.4 13 43 14.5 44.5 17L49 18.2C52.5 19.1 55 21.8 55 25V28.5C55 29.3 54.3 30 53.5 30H50.5M18 30H44M10.5 30H8.5C7.7 30 7 29.3 7 28.5V26.5C7 25.7 7.7 25 9 25Z"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Sedan cabin windows */}
    <path
      d="M17 19L19.5 15.5H36.5L41 19H17Z"
      fill="#1ECBE1"
      fillOpacity="0.85"
    />
    {/* Headlight */}
    <rect x="49.5" y="21.5" width="4" height="2.4" rx="1" fill="#E11D48" />
    {/* Wheels */}
    <circle cx="16.5" cy="30" r="4.8" fill="#060709" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="46.5" cy="30" r="4.8" fill="#060709" stroke="currentColor" strokeWidth="2.5" />
  </svg>
);

export const VehiclePhoto: React.FC<{
  type: VehicleType;
  className?: string;
}> = ({ type, className = 'w-20 h-14' }) => {
  const [failed, setFailed] = useState(false);

  const src = VEHICLE_PHOTO_URLS[type];
  const alt =
    type === 'moto'
      ? 'Foto de motor CG de 2 ruedas negro con rojo'
      : 'Foto de carro sedán negro de 4 puertas';

  if (failed) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-[#121620] to-[#080A0F] border border-white/10 flex items-center justify-center text-white shrink-0`}
      >
        {type === 'moto' ? (
          <MotoIcon className="w-11 h-7" />
        ) : (
          <CarroIcon className="w-11 h-7" />
        )}
      </div>
    );
  }

  return (
    <div
      className={`${className} rounded-xl overflow-hidden bg-[#07090D] border border-white/10 shrink-0`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
};

export const FokeBrandMark: React.FC<IconProps> = ({ className = 'w-[76px] h-[76px]' }) => (
  <div
    className={`${className} relative overflow-hidden bg-white flex items-center justify-center shrink-0`}
  >
    <img
      src={FOKE_LOGO_URL}
      alt="Logo FOKE Drivers"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain object-center scale-[1.05]"
    />
  </div>
);
