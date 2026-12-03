import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Edit3,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { doesHolderMatchAccount } from '../firebase';
import { PaymentCard, PaymentMethodType } from '../types';

export interface AccountPaymentCardInput {
  id?: string;
  brand: 'Visa' | 'Mastercard';
  last4: string;
  expiry: string;
  holder: string;
  saveToAccount: boolean;
}

interface AccountPaymentManagerProps {
  selectedMethod: PaymentMethodType;
  cards: PaymentCard[];
  accountHolderName: string | null;
  isAuthenticatedAccount: boolean;
  requireCardNotice?: boolean;
  compact?: boolean;
  onSelectMethod: (method: PaymentMethodType) => void;
  onSelectDefaultCard: (cardId: string) => Promise<void> | void;
  onSaveCard: (card: AccountPaymentCardInput) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
}

function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export const AccountPaymentManager: React.FC<AccountPaymentManagerProps> = ({
  selectedMethod,
  cards,
  accountHolderName,
  isAuthenticatedAccount,
  requireCardNotice = false,
  compact = false,
  onSelectMethod,
  onSelectDefaultCard,
  onSaveCard,
  onDeleteCard,
}) => {
  const [showCardForm, setShowCardForm] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState(accountHolderName ?? '');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [saveToAccount, setSaveToAccount] = useState(false);
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);

  useEffect(() => {
    if (!editingCardId && accountHolderName && !cardHolder.trim()) {
      setCardHolder(accountHolderName);
    }
  }, [accountHolderName, editingCardId, cardHolder]);

  useEffect(() => {
    if (requireCardNotice && selectedMethod === 'tarjeta' && cards.length === 0) {
      setShowCardForm(true);
    }
  }, [requireCardNotice, selectedMethod, cards.length]);

  const cleanAccountOwner = (accountHolderName ?? '').trim();
  const hasAccountOwner = cleanAccountOwner.length >= 2;

  const resetForm = () => {
    setEditingCardId(null);
    setCardNumber('');
    setCardHolder(cleanAccountOwner);
    setCardExpiry('');
    setCardCvv('');
    setSaveToAccount(false);
    setFormError('');
  };

  const openNewCardForm = () => {
    resetForm();
    setStatusMessage('');
    setShowCardForm(true);
  };

  const openEditCardForm = (card: PaymentCard) => {
    setEditingCardId(card.id);
    setCardNumber('');
    setCardHolder(card.holder || cleanAccountOwner);
    setCardExpiry(card.expiry);
    setCardCvv('');
    setSaveToAccount(Boolean(card.isSavedInAccount));
    setFormError('');
    setStatusMessage('');
    setShowCardForm(true);
  };

  const handleMethodClick = (method: PaymentMethodType) => {
    setFormError('');
    setStatusMessage('');
    onSelectMethod(method);
    if (method === 'tarjeta' && cards.length === 0) {
      openNewCardForm();
    }
  };

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setStatusMessage('');

    if (!hasAccountOwner) {
      setFormError(
        'Debes tener un nombre de titular registrado en tu cuenta FOKE Drivers antes de configurar una tarjeta.'
      );
      return;
    }

    if (!doesHolderMatchAccount(cardHolder, cleanAccountOwner)) {
      setFormError(
        `El titular de la forma de pago debe ser el titular de tu cuenta FOKE Drivers (${cleanAccountOwner}). No se permiten tarjetas de terceros.`
      );
      return;
    }

    const digits = cardNumber.replace(/\D/g, '');
    const editingCard = editingCardId ? cards.find((c) => c.id === editingCardId) : undefined;

    if (!editingCard && digits.length < 13) {
      setFormError('Ingresa un número de tarjeta válido (13 a 16 dígitos).');
      return;
    }
    if (editingCard && digits.length > 0 && digits.length < 13) {
      setFormError('Si cambias el número de tarjeta, ingresa los 13 a 16 dígitos completos.');
      return;
    }

    if (!/^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(cardExpiry.trim())) {
      setFormError('Ingresa una fecha de vencimiento válida en formato MM/AA (ej. 08/29).');
      return;
    }

    if (cardCvv.replace(/\D/g, '').length < 3) {
      setFormError('Ingresa el código de seguridad (CVV de 3 o 4 dígitos) para validar la tarjeta.');
      return;
    }

    if (saveToAccount && !isAuthenticatedAccount) {
      setFormError('Inicia sesión en tu cuenta para guardar métodos de pago en Firestore.');
      return;
    }

    const last4 = digits.length >= 13 ? digits.slice(-4) : editingCard?.last4 ?? '';
    const brand: 'Visa' | 'Mastercard' =
      digits.length >= 13
        ? digits.startsWith('5') || digits.startsWith('2')
          ? 'Mastercard'
          : 'Visa'
        : editingCard?.brand ?? 'Visa';

    setIsSubmitting(true);
    try {
      await onSaveCard({
        id: editingCard?.id,
        brand,
        last4,
        expiry: cardExpiry.trim(),
        holder: cleanAccountOwner,
        saveToAccount,
      });
      onSelectMethod('tarjeta');
      setShowCardForm(false);
      resetForm();
      setStatusMessage(
        saveToAccount
          ? 'Tarjeta verificada y guardada opcionalmente en tu cuenta.'
          : 'Tarjeta lista solo para esta sesión (no se guardó en tu cuenta).'
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo procesar la forma de pago.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cardId: string) => {
    setFormError('');
    setStatusMessage('');
    setDeletingCardId(cardId);
    try {
      await onDeleteCard(cardId);
      if (editingCardId === cardId) {
        setShowCardForm(false);
        resetForm();
      }
      setStatusMessage('Forma de pago eliminada correctamente.');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo eliminar la forma de pago.'
      );
    } finally {
      setDeletingCardId(null);
    }
  };

  const methodCards: {
    id: PaymentMethodType;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'efectivo',
      title: 'Efectivo',
      subtitle: 'Paga en RD$ al finalizar el viaje (sin registrar tarjetas)',
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: 'tarjeta',
      title: 'Tarjeta',
      subtitle: 'Solo requerida si decides pagar con tarjeta a tu nombre',
      icon: <CreditCard className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-3.5">
      {requireCardNotice && selectedMethod === 'tarjeta' && cards.length === 0 && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-400/50 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p>
            Para pedir un viaje con <strong>Tarjeta</strong> necesitas agregar una a nombre del
            titular de tu cuenta, o puedes cambiar a <strong>Efectivo</strong>.
          </p>
        </div>
      )}

      {/* Payment Method Selector */}
      <div
        className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
        role="radiogroup"
        aria-label="Método de pago de la cuenta"
      >
        {methodCards.map((item) => {
          const active = selectedMethod === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => handleMethodClick(item.id)}
              className={`w-full text-left rounded-xl p-3.5 border flex items-center justify-between gap-3 transition-colors min-h-[64px] cursor-pointer ${
                active
                  ? 'bg-cyan-50/80 dark:bg-[#111920] border-[#0891B2] dark:border-[#1ECBE1]'
                  : 'bg-slate-50 dark:bg-[#090B10] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#0891B2] dark:bg-[#1ECBE1] text-white dark:text-[#041317]'
                      : 'bg-white dark:bg-[#101218] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-[#0891B2] dark:bg-[#1ECBE1] border-[#0891B2] dark:border-[#1ECBE1] text-white dark:text-[#041317]'
                    : 'border-slate-300 dark:border-white/25 text-transparent'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
            </button>
          );
        })}
      </div>

      {selectedMethod === 'efectivo' && (
        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3 space-y-1">
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            Efectivo seleccionado · Sin datos de tarjeta requeridos
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Pagas directamente al conductor al llegar (mínimo{' '}
            <span className="font-mono-num font-semibold">RD$70</span> en Moto o{' '}
            <span className="font-mono-num font-semibold">RD$150</span> en Carro). Solo te
            pediremos una tarjeta si decides pagar con tarjeta.
          </p>
        </div>
      )}

      {/* Card Management Section: shown when user chooses Tarjeta or already has cards */}
      {(selectedMethod === 'tarjeta' || cards.length > 0) && (
        <div className="rounded-xl bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                Tarjetas de la cuenta (opcional)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Puedes guardarlas si lo deseas, cambiarlas o eliminarlas cuando quieras.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showCardForm) {
                  setShowCardForm(false);
                  resetForm();
                } else {
                  openNewCardForm();
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 border border-[#0891B2]/35 dark:border-[#1ECBE1]/40 text-xs font-semibold text-[#0891B2] dark:text-[#1ECBE1] inline-flex items-center gap-1.5 hover:bg-[#0891B2]/20 transition-colors cursor-pointer"
            >
              {showCardForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showCardForm ? 'Cerrar' : 'Agregar tarjeta'}
            </button>
          </div>

          {/* Account Holder Ownership Rule Callout */}
          <div className="rounded-lg bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 px-3 py-2 flex items-start gap-2 text-[11px]">
            <UserCheck className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#1ECBE1] shrink-0 mt-0.5" />
            <p className="text-slate-600 dark:text-slate-300 leading-snug">
              Titular autorizado:{' '}
              <strong className="text-slate-900 dark:text-white">
                {hasAccountOwner ? cleanAccountOwner : 'Completa tu registro primero'}
              </strong>
              . La forma de pago debe estar a nombre del titular de la cuenta FOKE Drivers.
            </p>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/35 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {showCardForm && (
            <form
              onSubmit={(e) => void handleCardSubmit(e)}
              className="rounded-xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/15 p-3.5 space-y-3"
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {editingCardId ? 'Cambiar / actualizar tarjeta' : 'Configurar tarjeta de pago'}
              </p>

              <div className="space-y-1">
                <label htmlFor="apm-card-num" className="text-xs text-slate-600 dark:text-slate-400">
                  {editingCardId
                    ? 'Nuevo número de tarjeta (opcional si solo cambias vencimiento)'
                    : 'Número de tarjeta'}
                </label>
                <input
                  id="apm-card-num"
                  type="text"
                  inputMode="numeric"
                  maxLength={19}
                  placeholder="4532 8910 2345 4829"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white font-mono-num focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="apm-card-holder"
                    className="text-xs text-slate-600 dark:text-slate-400"
                  >
                    Titular de la tarjeta (debe ser el titular de FOKE Drivers)
                  </label>
                  {hasAccountOwner && (
                    <button
                      type="button"
                      onClick={() => setCardHolder(cleanAccountOwner)}
                      className="text-[11px] font-semibold text-[#0891B2] dark:text-[#1ECBE1] hover:underline cursor-pointer"
                    >
                      Usar titular de cuenta
                    </button>
                  )}
                </div>
                <input
                  id="apm-card-holder"
                  type="text"
                  placeholder={cleanAccountOwner || 'TITULAR DE LA CUENTA'}
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="apm-card-exp" className="text-xs text-slate-600 dark:text-slate-400">
                    Vencimiento (MM/AA)
                  </label>
                  <input
                    id="apm-card-exp"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    placeholder="08/29"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                    className="w-full min-h-[42px] px-3 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white font-mono-num focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="apm-card-cvv" className="text-xs text-slate-600 dark:text-slate-400">
                    CVV (no se almacena)
                  </label>
                  <input
                    id="apm-card-cvv"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="•••"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="w-full min-h-[42px] px-3 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white font-mono-num focus:outline-none focus:border-[#0891B2] dark:focus:border-[#1ECBE1]"
                  />
                </div>
              </div>

              {/* Explicit opt-in consent to save card metadata */}
              <label className="flex items-start gap-2.5 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-200 dark:border-white/10 p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToAccount}
                  onChange={(e) => setSaveToAccount(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0891B2] dark:accent-[#1ECBE1] cursor-pointer"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Guardar esta tarjeta en mi cuenta (opcional)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Si no marcas esta opción, se usará solo en esta sesión sin guardarse. Nunca se
                    almacena el número completo ni el CVV.
                  </p>
                </div>
              </label>

              {formError && (
                <p role="alert" className="text-xs font-medium text-[#E11D48] dark:text-[#F43F5E]">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#0891B2] dark:bg-[#1ECBE1] hover:bg-[#0E7490] dark:hover:bg-[#45D9EC] disabled:opacity-60 text-white dark:text-[#041317] text-xs font-bold transition-colors cursor-pointer"
                >
                  {isSubmitting
                    ? 'Verificando...'
                    : editingCardId
                      ? 'Actualizar tarjeta'
                      : saveToAccount
                        ? 'Guardar en mi cuenta'
                        : 'Usar tarjeta sin guardar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCardForm(false);
                    resetForm();
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {/* List of active/saved cards with Select, Edit/Change, and Delete */}
          <div className="space-y-2">
            {cards.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                No tienes tarjetas guardadas. Solo se requiere si deseas pagar con tarjeta.
              </p>
            ) : (
              cards.map((card) => (
                <div
                  key={card.id}
                  className={`rounded-xl p-3 border transition-colors ${
                    card.isDefault
                      ? 'bg-white dark:bg-[#101218] border-[#0891B2] dark:border-[#1ECBE1]/75'
                      : 'bg-white dark:bg-[#101218] border-slate-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => void onSelectDefaultCard(card.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
                          {card.brand} •••• {card.last4}
                        </p>
                        {card.isDefault && (
                          <span className="px-1.5 py-0.5 rounded bg-[#0891B2]/12 dark:bg-[#1ECBE1]/15 text-[10px] font-bold text-[#0891B2] dark:text-[#1ECBE1]">
                            Activa
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        Titular: {card.holder} · Exp {card.expiry}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                        <Lock className="w-3 h-3 text-[#0891B2] dark:text-[#1ECBE1]" />
                        {card.isSavedInAccount
                          ? 'Guardada en tu cuenta (eliminable)'
                          : 'Solo en esta sesión (no guardada)'}
                      </p>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCardForm(card)}
                        aria-label={`Cambiar tarjeta terminada en ${card.last4}`}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 hover:border-[#0891B2] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Cambiar
                      </button>
                      <button
                        type="button"
                        disabled={deletingCardId === card.id}
                        onClick={() => void handleDelete(card.id)}
                        aria-label={`Eliminar tarjeta terminada en ${card.last4}`}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 hover:border-rose-500 text-[11px] font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3 h-3" />
                        {deletingCardId === card.id ? '...' : 'Eliminar'}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
