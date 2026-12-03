import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { TripChatMessage, TripChatRole } from '../types';
import { playChatMessageChime } from '../utils/notifications';

interface TripQuickChatProps {
  currentRole: TripChatRole;
  counterpartyName: string;
  messages: TripChatMessage[];
  soundEnabled: boolean;
  onAcknowledgeIncoming: (keys: string[]) => boolean;
  onSendMessage: (text: string) => void;
}

const QUICK_REPLIES: Record<TripChatRole, string[]> = {
  passenger: [
    'Ya voy saliendo',
    'Estoy en la esquina',
    '¿Por dónde vienes?',
    'Te espero aquí',
  ],
  driver: [
    'Voy en camino',
    'Estoy llegando al punto',
    'Hay un poco de tapón',
    'Ya estoy afuera',
  ],
};

export const TripQuickChat: React.FC<TripQuickChatProps> = ({
  currentRole,
  counterpartyName,
  messages,
  soundEnabled,
  onAcknowledgeIncoming,
  onSendMessage,
}) => {
  const [customText, setCustomText] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    const incomingKeys = messages
      .filter((msg) => msg.sender !== currentRole)
      .map((msg) => `${currentRole}:${msg.id}`);
    if (incomingKeys.length === 0) return;

    const hasNewIncoming = onAcknowledgeIncoming(incomingKeys);
    if (hasNewIncoming && soundEnabled) {
      playChatMessageChime();
    }
  }, [messages, currentRole, soundEnabled, onAcknowledgeIncoming]);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setCustomText('');
  };

  const quickOptions = QUICK_REPLIES[currentRole];

  return (
    <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageCircle className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1] shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
            Chat rápido con {counterpartyName}
          </span>
        </div>
        <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
          {messages.length} {messages.length === 1 ? 'msj' : 'msjs'}
        </span>
      </div>

      {/* Messages History */}
      <div
        ref={listRef}
        className="max-h-40 overflow-y-auto space-y-2 pr-1"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
            Usa un mensaje rápido para coordinar el encuentro.
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender === currentRole;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-snug ${
                    isMine
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] font-medium'
                      : 'bg-white dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 px-1 font-mono-num">
                  {isMine ? 'Tú' : msg.senderName} · {msg.timestamp}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Predefined Quick Messages */}
      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200 dark:border-white/10">
        {quickOptions.map((text) => (
          <button
            key={text}
            type="button"
            onClick={() => onSendMessage(text)}
            className="px-2.5 py-1.5 min-h-[32px] rounded-lg bg-white dark:bg-[#161A23] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] text-[11px] font-medium text-slate-800 dark:text-slate-200 hover:text-[#0891B2] dark:hover:text-[#1ECBE1] transition-colors cursor-pointer"
          >
            {text}
          </button>
        ))}
      </div>

      {/* Short Custom Message Input */}
      <form onSubmit={handleCustomSubmit} className="flex items-center gap-1.5">
        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder="Escribe un mensaje breve…"
          maxLength={140}
          aria-label="Escribir mensaje al viaje"
          className="flex-1 min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1]"
        />
        <button
          type="submit"
          disabled={!customText.trim()}
          aria-label="Enviar mensaje"
          className="min-h-[38px] px-3 rounded-lg bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317] disabled:opacity-40 inline-flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
