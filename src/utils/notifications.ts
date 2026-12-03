import { PushNotificationPayload } from '../types';

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotificationPermissionState;
}

export async function registerNotificationSW(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    try {
      return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    } catch {
      return await navigator.serviceWorker.register('/sw-notifications.js', { scope: '/' });
    }
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const result = await Notification.requestPermission();
    return result as NotificationPermissionState;
  } catch {
    return 'denied';
  }
}

let sharedAudioCtx: AudioContext | null = null;

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioContext(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

/**
 * Canto de Cigua Palmera (Dulus dominicus) para solicitudes de viaje del conductor:
 * gorjeos rápidos, trinos agudos y llamados sociales alegres.
 */
export function playCiguaPalmeraSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.Q.setValueAtTime(1.4, now);
    filter.connect(ctx.destination);

    const playChirp = (
      startOffset: number,
      duration: number,
      startHz: number,
      endHz: number,
      peakGain = 0.14,
      midHz?: number
    ) => {
      const start = now + startOffset;
      const end = start + duration;

      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      const harmGain = ctx.createGain();

      osc.type = 'sine';
      harm.type = 'triangle';

      osc.frequency.setValueAtTime(startHz, start);
      harm.frequency.setValueAtTime(startHz * 1.5, start);

      if (midHz) {
        const mid = start + duration * 0.48;
        osc.frequency.exponentialRampToValueAtTime(midHz, mid);
        osc.frequency.exponentialRampToValueAtTime(endHz, end);
        harm.frequency.exponentialRampToValueAtTime(midHz * 1.5, mid);
        harm.frequency.exponentialRampToValueAtTime(endHz * 1.5, end);
      } else {
        osc.frequency.exponentialRampToValueAtTime(endHz, end);
        harm.frequency.exponentialRampToValueAtTime(endHz * 1.5, end);
      }

      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + Math.min(0.012, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0008, end);

      harmGain.gain.setValueAtTime(0.16, start);

      osc.connect(gain);
      harm.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(filter);

      osc.start(start);
      harm.start(start);
      osc.stop(end + 0.01);
      harm.stop(end + 0.01);
    };

    // Secuencia característica de la Cigua Palmera: tres llamados vivos + trino + cierre alegre
    playChirp(0.0, 0.068, 2550, 3850, 0.13);
    playChirp(0.095, 0.068, 2750, 4150, 0.15);
    playChirp(0.19, 0.075, 2950, 4350, 0.16);

    // Trino rápido de palmiche / parloteo
    playChirp(0.34, 0.055, 3700, 2650, 0.13);
    playChirp(0.41, 0.058, 2700, 4000, 0.14);
    playChirp(0.485, 0.072, 3850, 4300, 0.15, 2950);

    // Doble gorjeo final luminoso
    playChirp(0.64, 0.072, 2850, 4150, 0.15);
    playChirp(0.745, 0.095, 3100, 4450, 0.17, 3650);
  } catch {
    // Ignore audio restrictions before user interaction
  }
}

/**
 * Tambora dominicana al ritmo de merengue para notificaciones del pasajero:
 * combinación de palito, cuero grave abierto y tapao en compás 2/4 merenguero.
 */
export function playMerengueTamboraSound(): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Reusable short noise buffer for wooden stick ("palito") and leather slap ("tapao")
    const bufferSize = Math.floor(ctx.sampleRate * 0.08);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    // 1. Golpe grave de tambora (cuero abierto / maza)
    const playBassHit = (offset: number, peakGain = 0.36, startHz = 152, endHz = 64) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.09);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(peakGain, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    };

    // 2. Golpe seco en aro/madera ("palito" de tambora)
    const playPalito = (offset: number, peakGain = 0.2) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(510, t + 0.032);
      oscGain.gain.setValueAtTime(peakGain * 0.65, t);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2100, t);
      filter.Q.setValueAtTime(2.2, t);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(peakGain, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      osc.start(t);
      noise.start(t);
      osc.stop(t + 0.05);
      noise.stop(t + 0.05);
    };

    // 3. "Tapao" / galleta en el parche agudo
    const playSlap = (offset: number, peakGain = 0.24) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(165, t + 0.055);
      gain.gain.setValueAtTime(peakGain, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1350, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(peakGain * 0.75, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);

      osc.start(t);
      noise.start(t);
      osc.stop(t + 0.085);
      noise.stop(t + 0.06);
    };

    // Patrón clásico de merengue dominicano (~134 BPM):
    // Compás 1: Pa - PUM - Tá - Pa - PUM - Tá
    playPalito(0.0, 0.19);
    playBassHit(0.095, 0.36, 155, 64);
    playSlap(0.19, 0.25);
    playPalito(0.3, 0.19);
    playBassHit(0.395, 0.34, 150, 62);
    playSlap(0.49, 0.24);

    // Compás 2 con repique alegre final: Pa - PUM - ta-pa - PUM!
    playPalito(0.6, 0.2);
    playBassHit(0.695, 0.36, 155, 64);
    playSlap(0.785, 0.24);
    playPalito(0.86, 0.21);
    playBassHit(0.94, 0.42, 162, 60);
    playPalito(0.94, 0.15);
  } catch {
    // Ignore audio restrictions before user interaction
  }
}

export function playArrivalChime(): void {
  playMerengueTamboraSound();
}

export function playChatMessageChime(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    const playSoftNote = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0005, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    // Soft, gentle two-note bubble chime (E5 -> G5)
    playSoftNote(659.25, 0, 0.11, 0.055);
    playSoftNote(783.99, 0.07, 0.16, 0.045);
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}

export function playSosAlertTone(): void {
  const ctx = createAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    const playPulse = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playPulse(880, 0, 0.16);
    playPulse(660, 0.18, 0.16);
    playPulse(880, 0.36, 0.22);
  } catch {
    // Ignore audio context restrictions
  }
}

export function triggerDeviceVibration(
  pattern: number | number[] = [220, 80, 220, 80, 260]
): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export async function dispatchPushNotification(
  payload: PushNotificationPayload,
  options: {
    soundEnabled?: boolean;
    passengerTamboraEnabled?: boolean;
    driverBirdSoundEnabled?: boolean;
    vibrationEnabled?: boolean;
    onInAppNotify: (p: PushNotificationPayload) => void;
  }
): Promise<void> {
  // Always trigger the high-visibility in-app push banner
  options.onInAppNotify(payload);

  const isDriverDecision =
    payload.type === 'driver_approved' || payload.type === 'driver_rejected';
  const isGeofenceMatch = payload.type === 'geofence_match';

  // Haptic vibration via Browser Vibration API when enabled
  if (options.vibrationEnabled !== false) {
    triggerDeviceVibration(
      payload.type === 'arrival'
        ? [220, 80, 220, 80, 260]
        : payload.type === 'driver_approved' || isGeofenceMatch
          ? [180, 70, 220]
          : payload.type === 'driver_rejected'
            ? [160, 90, 160]
            : [120]
    );
  }

  // Contextual Dominican sound alerts
  if (options.soundEnabled !== false) {
    if (payload.type === 'driver_approved' || isGeofenceMatch) {
      if (options.driverBirdSoundEnabled !== false) {
        playCiguaPalmeraSound();
      } else if (options.passengerTamboraEnabled !== false) {
        playMerengueTamboraSound();
      }
    } else if (payload.type === 'driver_rejected') {
      playChatMessageChime();
    } else if (options.passengerTamboraEnabled !== false) {
      playMerengueTamboraSound();
    }
  }

  // Real browser / OS push notification via Service Worker or Notification API
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    const notifOptions: NotificationOptions = {
      body: payload.body,
      tag: `foke-${payload.id}`,
      requireInteraction: payload.type === 'arrival' || isDriverDecision || isGeofenceMatch,
    };

    try {
      let swReg = await navigator.serviceWorker?.getRegistration?.();
      if (!swReg) {
        swReg = (await registerNotificationSW()) ?? undefined;
      }
      if (swReg && 'showNotification' in swReg) {
        await swReg.showNotification(payload.title, notifOptions);
        return;
      }
      new Notification(payload.title, notifOptions);
    } catch {
      try {
        new Notification(payload.title, notifOptions);
      } catch {
        // Fallback already handled by in-app push banner
      }
    }
  }
}
