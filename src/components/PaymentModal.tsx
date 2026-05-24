import React, { useState } from 'react';
import { CreditCard, ArrowDownRight, ArrowUpRight, Phone, Send, Info, X, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PaymentModalProps {
  userId: string;
  onPaymentSuccess: (newBalance: number) => void;
  onClose: () => void;
  currentBalance: number;
}

export default function PaymentModal({ userId, onPaymentSuccess, onClose, currentBalance }: PaymentModalProps) {
  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [provider, setProvider] = useState<'Telebirr' | 'CBE Birr' | 'Chapa' | 'SantimPay'>('Telebirr');
  const [amount, setAmount] = useState('200');
  const [phone, setPhone] = useState('');
  const [accountName, setAccountName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ txRef: string; msg: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    setIsProcessing(true);

    if (activeTab === 'deposit') {
      try {
        const res = await fetch('/api/wallet/deposit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, amount: Number(amount), provider }),
        });
        const data = await res.json();
        
        if (data.success) {
          setSuccessInfo({
            txRef: data.transaction.txRef,
            msg: `🎉 Success! Deposited ${amount} Virtual Coins into your wallet using ${provider}. Webhook processed instantly!`
          });
          onPaymentSuccess(data.balance);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsProcessing(false);
      }
    } else {
      // Withdrawal
      if (currentBalance < Number(amount)) {
        alert('❌ Insufficient Virtual Coin balance for this withdrawal request.');
        setIsProcessing(false);
        return;
      }
      try {
        const res = await fetch('/api/wallet/withdraw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, amount: Number(amount), provider, paymentNumber: phone }),
        });
        const data = await res.json();
        
        if (data.success) {
          setSuccessInfo({
            txRef: data.transaction.txRef,
            msg: `📤 Withdrawal Request Submitted! Created ${provider} ticket (${phone}) for ${amount} Coins. Pending immediate administrator verification.`
          });
          onPaymentSuccess(data.balance);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-md bg-slate-950 border border-purple-500/30 rounded-2xl overflow-hidden shadow-[0_0_40px_rgba(168,85,247,0.2)]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-purple-950 to-indigo-950 border-b border-purple-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <CreditCard className="w-5 h-5 text-yellow-500" />
            <h3 className="font-display font-semibold text-base tracking-wide">Ethio Cash Platform (እንቅስቃሴ)</h3>
          </div>
          <button
            id="close-payment-modal-btn"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab selection */}
        <div className="flex border-b border-slate-800">
          <button
            id="deposit-tab-btn"
            onClick={() => { setActiveTab('deposit'); setSuccessInfo(null); }}
            className={`flex-1 py-3 text-center text-xs font-display font-bold border-b-2 flex items-center justify-center gap-1 cursor-pointer transition-all ${
              activeTab === 'deposit'
                ? 'border-purple-500 text-purple-400 bg-purple-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowDownRight className="w-4 h-4 text-emerald-500" />
            <span>DEPOSIT FUNDS (ገቢ)</span>
          </button>
          <button
            id="withdraw-tab-btn"
            onClick={() => { setActiveTab('withdraw'); setSuccessInfo(null); }}
            className={`flex-1 py-3 text-center text-xs font-display font-bold border-b-2 flex items-center justify-center gap-1 cursor-pointer transition-all ${
              activeTab === 'withdraw'
                ? 'border-purple-500 text-purple-400 bg-purple-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
            <span>WITHDRAW (ወጪ)</span>
          </button>
        </div>

        {/* Modal content */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            {successInfo ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-6 flex flex-col items-center"
              >
                <CheckCircle className="w-16 h-16 text-green-500 mb-4 animate-bounce" />
                <h4 className="text-white font-display font-semibold text-lg mb-2">Transaction Registered!</h4>
                <p className="text-slate-400 text-xs px-2 leading-relaxed mb-4">{successInfo.msg}</p>
                <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 mb-6">
                  <span className="text-[10px] text-slate-500 uppercase font-mono block">TX Reference ID</span>
                  <span className="text-yellow-500 font-mono text-sm font-semibold">{successInfo.txRef}</span>
                </div>
                <button
                  id="success-done-btn"
                  onClick={onClose}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-medium cursor-pointer"
                >
                  Done
                </button>
              </motion.div>
            ) : (
              <motion.form
                onSubmit={handleSubmit}
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-4"
              >
                {/* Balance Summary */}
                <div className="flex justify-between items-center bg-slate-900/60 rounded-xl px-4 py-2 border border-slate-800">
                  <span className="text-xs text-slate-400">Current Balance:</span>
                  <span className="text-yellow-500 font-bold text-sm tracking-wide">{currentBalance} Coins</span>
                </div>

                {/* Gateway Selector */}
                <div>
                  <label className="text-xs text-slate-400 font-semibold block mb-2">CHOOSE GATEWAY (ማስተላለፊያ)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Telebirr', 'CBE Birr', 'Chapa', 'SantimPay'] as const).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        id={`gateway-select-${prov.replace(' ', '')}`}
                        onClick={() => setProvider(prov)}
                        className={`px-3 py-2.5 rounded-xl border-2 text-xs font-semibold flex items-center justify-between cursor-pointer transition-all ${
                          provider === prov
                            ? 'border-yellow-500 bg-yellow-500/5 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.2)]'
                            : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <span>{prov}</span>
                        {provider === prov && <div className="w-2 h-2 rounded-full bg-yellow-500" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount */}
                <div>
                  <label className="text-xs text-slate-400 font-semibold block mb-1">TRANSACTION AMOUNT (ETB / 1:1 COINS)</label>
                  <div className="relative mt-1">
                    <input
                      id="payment-amount-input"
                      type="number"
                      min="10"
                      max="10000"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl pl-4 pr-12 py-2.5 text-xs text-white uppercase focus:outline-none"
                      required
                    />
                    <span className="absolute right-4 top-3 text-[10px] text-yellow-500 font-bold">COINS</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-1">Min: 10ETB, Max: 10,000ETB. 1 Birr = 1 Virtual Coin.</span>
                </div>

                {/* Receiver Info */}
                <div>
                  <label className="text-xs text-slate-400 font-semibold block mb-1">
                    {activeTab === 'deposit' ? 'DEPOSITOR ACCOUNT DETALS' : 'RECEIVER PAYMENT IDENTIFIER (PHONE / ACCOUNT)'}
                  </label>
                  <div className="grid grid-cols-1 gap-2 mt-1">
                    <div className="relative">
                      <input
                        id="payment-phone-input"
                        type="tel"
                        placeholder="e.g. 0912345678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none"
                        required
                      />
                      <Phone className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                    </div>
                    {activeTab === 'deposit' && (
                      <input
                        id="payment-name-input"
                        type="text"
                        placeholder="Account Holder Full Name"
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                        required
                      />
                    )}
                  </div>
                </div>

                {/* Info Text */}
                <div className="p-3 bg-purple-950/20 border border-purple-950/40 rounded-xl flex items-start gap-2.5">
                  <Info className="w-4.5 h-4.5 text-purple-400 flex-shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
                    Ethio Bingo uses fully integrated webhooks for payments simulation. Payout models are logged inside the Admin Control ledger and virtual balances are cleared safely. No real-money is transacted.
                  </p>
                </div>

                {/* Submit button */}
                <button
                  id="payment-submit-btn"
                  type="submit"
                  disabled={isProcessing}
                  className={`w-full py-3 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-yellow-500 text-white hover:from-purple-500 hover:to-yellow-400 relative font-display font-bold rounded-xl shadow-[0_0_20px_rgba(168,85,247,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/5 ${
                    isProcessing ? 'opacity-50 cursor-not-allowed scale-95' : 'active:scale-95'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>{isProcessing ? 'COMMUNICATING WEBHOOK...' : activeTab === 'deposit' ? 'INITIATE DEPOSIT' : 'SUBMIT WITHDRAWAL'}</span>
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
