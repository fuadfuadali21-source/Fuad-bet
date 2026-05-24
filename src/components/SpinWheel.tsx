import { useState } from 'react';
import { Sparkles, Coins } from 'lucide-react';
import { motion } from 'motion/react';

interface SpinWheelProps {
  userId: string;
  onSpinSuccess: (rewardCoins: number) => void;
  disabled: boolean;
}

const SECTORS = [
  { coins: 50, color: 'from-purple-900 to-indigo-900' },
  { coins: 100, color: 'from-yellow-600 to-amber-700' },
  { coins: 20, color: 'from-emerald-900 to-teal-900' },
  { coins: 200, color: 'from-purple-950 to-indigo-950' },
  { coins: 10, color: 'from-slate-900 to-slate-800' },
  { coins: 500, color: 'from-yellow-500 via-amber-500 to-yellow-600' }, // Gold jackpot!
  { coins: 150, color: 'from-pink-900 to-rose-900' },
  { coins: 0, color: 'from-slate-950 to-slate-900' }, // Better luck next time
];

export default function SpinWheel({ userId, onSpinSuccess, disabled }: SpinWheelProps) {
  const [degree, setDegree] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);

  const startSpin = async () => {
    if (spinning || disabled) return;
    setSpinning(true);
    setRewardMessage(null);

    // Initial spin animation logic
    // Select index randomly
    const targetIdx = Math.floor(Math.random() * SECTORS.length);
    const chosenSector = SECTORS[targetIdx];

    // Compute final degrees
    // Each slice is 45 degrees
    const sliceAngle = 360 / SECTORS.length;
    
    // We want the selector (pointing at the top, i.e., 270 degrees on a normal grid, or 0)
    // to align correctly. Let's make it spin 5 full rotations + offset
    const randomRotations = (5 + Math.floor(Math.random() * 3)) * 360;
    // Align degree offset to targetIdx (slices are indexed clockwise)
    const offset = 360 - (targetIdx * sliceAngle);
    const finalDegree = degree + randomRotations + offset + (sliceAngle / 2);

    setDegree(finalDegree);

    // Communicate with server if possible
    let finalRewardCoins = chosenSector.coins;
    if (userId && userId !== 'guest') {
      try {
        const response = await fetch(`/api/users/${userId}/spin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const data = await response.json();
        if (data.choice !== undefined) {
          finalRewardCoins = data.choice;
        }
      } catch (err) {
        console.error('Failed to sync spin with server, local fallback used.');
      }
    }

    setTimeout(() => {
      setSpinning(false);
      onSpinSuccess(finalRewardCoins);
      
      if (finalRewardCoins > 0) {
        setRewardMessage(`🎁 Congratulations! You hit the jackpot and won +${finalRewardCoins} Virtual Coins!`);
        // Synthesise cool payout sound using Audio Context
        playAudioTone(600, 'sine', 0.15);
        setTimeout(() => playAudioTone(880, 'sine', 0.25), 180);
      } else {
        setRewardMessage('😢 Near miss! Try again tomorrow!');
        playAudioTone(250, 'sawtooth', 0.3);
      }
    }, 4500); // 4.5 seconds rotation easing effect
  };

  // Synthesize sound safely via browser AudioContext API (no download required)
  const playAudioTone = (freq: number, type: OscillatorType, length: number) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + length);
    } catch (_) {}
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative mb-6">
        {/* Glow behind the wheel */}
        <div className="absolute inset-0 bg-purple-600/20 rounded-full blur-3xl" />

        {/* Outer futuristic ring */}
        <div className="relative w-72 h-72 rounded-full border-4 border-yellow-500 p-1 flex items-center justify-center bg-slate-950 shadow-[0_0_30px_rgba(234,179,8,0.3)]">
          {/* Rotating Wheel body */}
          <div
            id="spin-wheel-body"
            style={{
              transform: `rotate(${degree}deg)`,
              transition: 'transform 4.5s cubic-bezier(0.15, 0.85, 0.3, 1)',
            }}
            className="w-full h-full rounded-full overflow-hidden relative border border-slate-800"
          >
            {/* Draw 8 sectors of SVG */}
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {SECTORS.map((sec, i) => {
                const angle = 45;
                const rotate = i * angle;
                return (
                  <g key={i} transform={`rotate(${rotate} 50 50)`}>
                    {/* Path for 1/8 fraction of a circle */}
                    <path
                      d="M50,50 L50,0 A50,50 0 0,1 85.35,14.64 Z"
                      className={`fill-purple-950 opacity-90 stroke-slate-800/10`}
                      style={{ fill: `url(#gradient-${i})` }}
                    />
                    {/* Unique gradient fill for each piece */}
                    <defs>
                      <linearGradient id={`gradient-${i}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" className="stop-slate-900" style={{ stopColor: i === 5 ? '#eab308' : (i % 2 === 0 ? '#1e1b4b' : '#312e81') }} />
                        <stop offset="100%" style={{ stopColor: i === 5 ? '#ca8a04' : (i % 2 === 0 ? '#581c87' : '#030712') }} />
                      </linearGradient>
                    </defs>

                    {/* Text placement at correct radius & rotation */}
                    <text
                      x="50"
                      y="18"
                      transform="rotate(22.5 50 50)"
                      textAnchor="middle"
                      className="fill-white font-display text-[5px] font-bold tracking-wider"
                    >
                      {sec.coins === 500 ? '⭐ JACKPOT' : sec.coins > 0 ? `+${sec.coins}` : 'TRY AGAIN'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Central spinner core pointing arrow */}
          <div className="absolute top-0 transform -translate-y-2 z-20">
            <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[20px] border-t-yellow-500 drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]" />
          </div>

          {/* Center core cap */}
          <div className="absolute w-14 h-14 bg-gradient-to-tr from-yellow-600 via-amber-500 to-yellow-400 rounded-full border-2 border-slate-900 z-10 flex items-center justify-center shadow-[0_0_15px_rgba(234,179,8,0.6)]">
            <Coins className="w-6 h-6 text-slate-950 animate-pulse" />
          </div>
        </div>
      </div>

      <button
        id="spin-trigger-btn"
        onClick={startSpin}
        disabled={spinning || disabled}
        className={`px-8 py-3 bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-slate-950 font-display font-bold rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.4)] hover:shadow-[0_0_30px_rgba(234,179,8,0.6)] transition-all flex items-center gap-2 cursor-pointer border border-yellow-300/40 ${
          spinning || disabled ? 'opacity-50 cursor-not-allowed scale-95' : 'active:scale-95'
        }`}
      >
        <Sparkles className="w-5 h-5" />
        <span>{spinning ? 'SPINNING...' : 'SPIN THE WHEEL'}</span>
      </button>

      {rewardMessage && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 text-center font-semibold text-xs text-yellow-400 bg-yellow-500/10 p-3 rounded-lg border border-yellow-500/20 max-w-sm"
        >
          {rewardMessage}
        </motion.p>
      )}
    </div>
  );
}
