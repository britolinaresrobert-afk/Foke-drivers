import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface UseVoiceDictationOptions {
  onTranscript: (text: string, isFinal: boolean) => void;
  lang?: string;
}

export function useVoiceDictation({
  onTranscript,
  lang = 'es-DO',
}: UseVoiceDictationOptions) {
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isSupported] = useState<boolean>(() =>
    Boolean(getSpeechRecognitionConstructor())
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const toggleListening = useCallback(() => {
    setVoiceError(null);

    if (isListening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setVoiceError(
        'El dictado por voz no es compatible con este navegador. Usa Chrome o Safari.'
      );
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore prior instance abort
        }
      }

      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const alt = result?.[0]?.transcript;
          if (alt) {
            combined += (combined ? ' ' : '') + alt;
          }
          if (result?.isFinal) {
            hasFinal = true;
          }
        }
        const cleaned = combined.replace(/\s+/g, ' ').trim();
        if (cleaned) {
          onTranscriptRef.current(cleaned, hasFinal);
        }
        if (hasFinal) {
          setIsListening(false);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError(
            'Permiso de micrófono denegado. Habilita el micrófono para dictar tu dirección.'
          );
        } else if (event.error === 'no-speech') {
          setVoiceError('No se detectó voz. Toca el micrófono e intenta hablar más cerca.');
        } else if (event.error === 'audio-capture') {
          setVoiceError('No se detectó un micrófono activo en este dispositivo.');
        } else if (event.error === 'aborted') {
          setVoiceError(null);
        } else {
          setVoiceError('No se pudo completar el dictado por voz. Intenta de nuevo.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('No se pudo iniciar el micrófono. Verifica los permisos.');
    }
  }, [isListening, lang, stopListening]);

  return {
    isSupported,
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    toggleListening,
    stopListening,
  };
}
