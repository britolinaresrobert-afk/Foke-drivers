import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Mic, MicOff, Search, X } from 'lucide-react';
import { LatLng, Neighborhood } from '../types';
import { SDE_NEIGHBORHOODS } from '../data/sdeData';
import { useVoiceDictation } from '../utils/speechInput';

interface DestinationInputProps {
  value: string;
  selectedNeighborhoodId: string | null;
  disabled?: boolean;
  onChangeText: (text: string) => void;
  onSelectPlace: (name: string, address: string, coords: LatLng, neighborhoodId?: string) => void;
  onClear: () => void;
}

interface OsmPlaceSuggestion {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

export const DestinationInput: React.FC<DestinationInputProps> = ({
  value,
  selectedNeighborhoodId,
  disabled = false,
  onChangeText,
  onSelectPlace,
  onClear,
}) => {
  const [suggestions, setSuggestions] = useState<OsmPlaceSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    isListening,
    voiceError,
    clearVoiceError,
    toggleListening,
    stopListening,
  } = useVoiceDictation({
    lang: 'es-DO',
    onTranscript: (spokenText) => {
      onChangeText(spokenText);
      setIsOpen(true);
    },
  });

  useEffect(() => {
    if (disabled && isListening) {
      stopListening();
    }
  }, [disabled, isListening, stopListening]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen || disabled) return;
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const matchesNeighborhood = SDE_NEIGHBORHOODS.some(
      (n) => n.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (matchesNeighborhood || trimmed === 'Punto en mapa') {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setIsSearching(true);
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=do&accept-language=es&limit=5&q=${encodeURIComponent(trimmed)}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = (await res.json()) as OsmPlaceSuggestion[];
        if (!controller.signal.aborted) {
          setSuggestions(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, isOpen, disabled]);

  const handleOsmPick = (item: OsmPlaceSuggestion) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const parts = item.display_name.split(',').map((p) => p.trim());
    const shortTitle = item.name?.trim() || parts[0] || item.display_name;
    const secondary = parts.slice(0, 3).join(', ');
    onSelectPlace(shortTitle, secondary, { lat, lng });
    setSuggestions([]);
    setIsOpen(false);
  };

  const handleNeighborhoodPick = (n: Neighborhood) => {
    onSelectPlace(n.name, n.reference, n.coords, n.id);
    setSuggestions([]);
    setIsOpen(false);
  };

  const trimmedDest = value.trim().toLowerCase();
  const isExactPickedDest =
    trimmedDest === 'punto en mapa' ||
    SDE_NEIGHBORHOODS.some((n) => n.name.toLowerCase() === trimmedDest);

  const localMatches =
    trimmedDest.length > 0 && !isExactPickedDest
      ? SDE_NEIGHBORHOODS.filter(
          (n) =>
            n.name.toLowerCase().includes(trimmedDest) ||
            n.reference.toLowerCase().includes(trimmedDest)
        )
      : [];

  return (
    <div ref={containerRef} className="relative space-y-2.5">
      <div className="relative">
        <label htmlFor="destination-input" className="sr-only">
          ¿A dónde vas?
        </label>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] absolute left-3.5 pointer-events-none" />
          <input
            id="destination-input"
            type="text"
            value={value}
            disabled={disabled}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              clearVoiceError();
              onChangeText(e.target.value);
              setIsOpen(true);
            }}
            placeholder="¿A dónde vas? (escribe o dicta)"
            autoComplete="off"
            className={`w-full min-h-[48px] pl-10 py-3 rounded-xl bg-slate-50 dark:bg-[#101218] border ${
              isListening
                ? 'border-[#0891B2] dark:border-[#1ECBE1] ring-2 ring-[#0891B2]/25 dark:ring-[#1ECBE1]/30'
                : 'border-slate-300 dark:border-white/15'
            } text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1] focus:ring-2 focus:ring-[#0891B2]/20 dark:focus:ring-[#1ECBE1]/25 disabled:opacity-60 transition-colors ${
              value && !disabled ? 'pr-24' : 'pr-12'
            }`}
          />
          {!disabled && (
            <div className="absolute right-1.5 flex items-center gap-0.5">
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    clearVoiceError();
                    onClear();
                    setSuggestions([]);
                  }}
                  aria-label="Limpiar destino"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleListening}
                aria-pressed={isListening}
                aria-label={
                  isListening
                    ? 'Detener dictado de destino'
                    : 'Dictar destino por micrófono'
                }
                title={isListening ? 'Detener dictado' : 'Dictar destino por voz'}
                className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] animate-pulse shadow-sm'
                    : 'text-[#0891B2] dark:text-[#1ECBE1] hover:bg-cyan-50 dark:hover:bg-[#1ECBE1]/15'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>

        {/* Autocomplete Dropdown (only when user types) */}
        {isOpen &&
          !disabled &&
          trimmedDest.length > 0 &&
          (suggestions.length > 0 || localMatches.length > 0 || isSearching) && (
          <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-white dark:bg-[#11141C] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
            {localMatches.map((n) => (
              <button
                key={`local-${n.id}`}
                type="button"
                onClick={() => handleNeighborhoodPick(n)}
                className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-slate-50 dark:hover:bg-white/5 border-b border-slate-100 dark:border-white/5 transition-colors min-h-[44px] ${
                  selectedNeighborhoodId === n.id ? 'bg-cyan-50/70 dark:bg-[#111920]' : ''
                }`}
              >
                <MapPin className="w-4 h-4 text-[#E11D48] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{n.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{n.reference}</p>
                </div>
              </button>
            ))}

            {suggestions.map((s) => {
              const parts = s.display_name.split(',').map((p) => p.trim());
              const mainText = s.name?.trim() || parts[0] || s.display_name;
              const secondaryText = parts.slice(1, 4).join(', ');
              return (
                <button
                  key={`osm-${s.place_id}`}
                  type="button"
                  onClick={() => handleOsmPick(s)}
                  className="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-slate-50 dark:hover:bg-white/5 border-b border-slate-100 dark:border-white/5 last:border-b-0 transition-colors min-h-[44px]"
                >
                  <MapPin className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {mainText}
                    </p>
                    {secondaryText && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {secondaryText}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}

            {isSearching && suggestions.length === 0 && (
              <div className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                Buscando direcciones en República Dominicana…
              </div>
            )}
          </div>
        )}
      </div>

      {isListening ? (
        <p className="text-[11px] font-semibold text-[#0891B2] dark:text-[#1ECBE1] flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#0891B2] dark:bg-[#1ECBE1] animate-ping" />
          Escuchando… di tu destino para buscar sugerencias.
        </p>
      ) : (
        voiceError && (
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {voiceError}
          </p>
        )
      )}
    </div>
  );
};
