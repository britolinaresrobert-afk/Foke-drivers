import React from 'react';
import { ReceiptText } from 'lucide-react';
import { PaymentCard, PaymentMethodType, PaymentTransaction } from '../types';
import { AccountPaymentCardInput, AccountPaymentManager } from './AccountPaymentManager';

interface PaymentsScreenProps {
  selectedMethod: PaymentMethodType;
  cards: PaymentCard[];
  transactions: PaymentTransaction[];
  accountHolderName: string | null;
  isAuthenticatedAccount: boolean;
  requireCardNotice?: boolean;
  onSelectMethod: (method: PaymentMethodType) => void;
  onSelectDefaultCard: (cardId: string) => Promise<void> | void;
  onSaveCard: (card: AccountPaymentCardInput) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onBackToMap?: () => void;
}

export const PaymentsScreen: React.FC<PaymentsScreenProps> = ({
  selectedMethod,
  cards,
  transactions,
  accountHolderName,
  isAuthenticatedAccount,
  requireCardNotice = false,
  onSelectMethod,
  onSelectDefaultCard,
  onSaveCard,
  onDeleteCard,
  onBackToMap,
}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-6">
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Métodos de Pago
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Solo requerimos una tarjeta si decides pagar con ella; puedes guardarla, cambiarla o
            eliminarla cuando desees.
          </p>
        </div>
        {onBackToMap && (
          <button
            type="button"
            onClick={onBackToMap}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#161A23] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-[#0891B2] dark:hover:border-[#1ECBE1] cursor-pointer"
          >
            Volver al viaje
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 shadow-sm dark:shadow-none">
          <AccountPaymentManager
            selectedMethod={selectedMethod}
            cards={cards}
            accountHolderName={accountHolderName}
            isAuthenticatedAccount={isAuthenticatedAccount}
            requireCardNotice={requireCardNotice}
            onSelectMethod={onSelectMethod}
            onSelectDefaultCard={onSelectDefaultCard}
            onSaveCard={onSaveCard}
            onDeleteCard={onDeleteCard}
          />
        </div>

        {/* Right column: Payment History */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#101218] border border-slate-200 dark:border-white/10 p-4 space-y-3 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-[#0891B2] dark:text-[#1ECBE1]" />
              Historial de pagos
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {transactions.length} movimientos
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Aún no tienes movimientos registrados.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {tx.route}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {tx.date} · {tx.vehicleType === 'moto' ? 'Moto' : 'Carro'} ·{' '}
                      <span className="capitalize">{tx.method}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
                      RD${tx.amountRD}
                    </p>
                    <p className="text-[11px] text-[#0891B2] dark:text-[#1ECBE1] mt-0.5">
                      {tx.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
