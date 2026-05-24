import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import {
  Home,
  User,
  Wallet,
  LogOut,
  Coins,
  Lock,
  Trophy,
  Users,
  Bell,
  Sparkles,
  Play,
  Flame,
  ShieldAlert,
  Share2,
  Check,
  Gift,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { User as UserType, BingoRoom } from './types';
import SpinWheel from './components/SpinWheel';
import PaymentModal from './components/PaymentModal';
import AdminDashboard from './components/AdminDashboard';
import BingoGrid from './components/BingoGrid';
import ChatBot from './components/ChatBot';

// Socket singleton manager
let socket: any = null;

const DEFAULT_ROOMS: BingoRoom[] = [
  { id: 'beginner', name: '🍀 Beginner Oasis (ጀማሪ)', type: 'beginner', entryFee: 10, prizePool: 50, playerLimit: 20, playersConnected: 0, status: 'waiting', countdown: 10, currentNumber: null, drawnNumbers: [] },
  { id: 'vip', name: '👑 VIP Emperor Lounge (ቪአይፒ)', type: 'vip', entryFee: 100, prizePool: 500, playerLimit: 10, playersConnected: 0, status: 'waiting', countdown: 15, currentNumber: null, drawnNumbers: [] },
  { id: 'fast', name: '⚡ Lightning Fast 2.5s (ፈጣን)', type: 'fast', entryFee: 20, prizePool: 100, playerLimit: 15, playersConnected: 0, status: 'waiting', countdown: 10, currentNumber: null, drawnNumbers: [] },
  { id: 'tournament', name: '🏆 Grand Ethiopian Cup (ውድድር)', type: 'tournament', entryFee: 250, prizePool: 1500, playerLimit: 50, playersConnected: 0, status: 'waiting', countdown: 25, currentNumber: null, drawnNumbers: [] }
];

export default function App() {
  // Authentication & Member state
  const [user, setUser] = useState<UserType | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | null>(null);
  const [authInput, setAuthInput] = useState({ username: '', email: '', phone: '', password: '', referralCode: '' });
  const [authError, setAuthError] = useState('');

  // Main UI Navigation Tabs: 'home' | 'play' | 'wallet' | 'admin'
  const [activeTab, setActiveTab] = useState<'home' | 'play' | 'wallet' | 'admin'>('home');

  // Multi-room state synced over custom server socket
  const [rooms, setRooms] = useState<BingoRoom[]>(DEFAULT_ROOMS);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeRoomState, setActiveRoomState] = useState<any>(null);

  // Financial deposit/withdrawals modal
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [gameHistory, setGameHistory] = useState<any[]>([]);

  // Spin Wheel & daily reward reward states
  const [wheelOpen, setWheelOpen] = useState(false);
  const [hasSpunToday, setHasSpunToday] = useState(false);

  // Push notifications ticker bar
  const [notifications, setNotifications] = useState<string[]>([
    '🔥 🚀 Mega Jackpot boost is active in VIP Lounge (500 Coins)!',
    '🎉 Aster_Aweke_Fan has achieved Bingo in Fast Room (+100 Coins)!'
  ]);
  const [notifyIndex, setNotifyIndex] = useState(0);

  // Auto scroll notification banners
  useEffect(() => {
    const notifyTimer = setInterval(() => {
      setNotifyIndex((prev) => (prev + 1) % notifications.length);
    }, 6000);
    return () => clearInterval(notifyTimer);
  }, [notifications]);

  // Handle Socket.io instance binding on component mount and user status changes
  useEffect(() => {
    // Standard node WebSocket connects to the same slot 3000
    socket = io({
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      console.log('Connected to socket gateway');
    });

    socket.on('room_update', (roomData: any) => {
      // Sync global lobby rooms player counter representation
      setRooms((prevRooms) =>
        prevRooms.map((rm) =>
          rm.id === roomData.id
            ? { ...rm, playersConnected: roomData.playersConnected, status: roomData.status }
            : rm
        )
      );

      // Sync specific open active room panel views
      if (selectedRoomId === roomData.id) {
        setActiveRoomState(roomData);
      }
    });

    // Handle game draws
    socket.on('number_called', (payload: { number: number; drawnNumbers: number[] }) => {
      setActiveRoomState((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          currentNumber: payload.number,
          drawnNumbers: payload.drawnNumbers
        };
      });
    });

    // Handlers for system notifications broad cast pushed by Admin dashboard
    socket.on('system_broadcast', (payload: { text: string; timestamp: string }) => {
      setNotifications((prev) => [`🚨 ANNOUNCEMENT: ${payload.text}`, ...prev]);
      setNotifyIndex(0);
    });

    socket.on('bingo_winner', (payload: { winnerName: string; message: string; prizePool: number }) => {
      // Show celebration alerting
      alert(`🏆 WINNER!\n${payload.message}`);
      
      // Re-trigger balance update if current user is winner
      if (user && payload.winnerName === user.username) {
        syncUserData();
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedRoomId]);

  // Sync WebSocket identification on user log in
  useEffect(() => {
    if (socket && user) {
      socket.emit('identify', {
        id: user.id,
        username: user.username,
        avatar: 'boy2'
      });
    }
  }, [user]);

  // Fetch updated records from database
  const syncUserData = async () => {
    if (!user) return;
    try {
      // Simple credentials sync
      const res = await fetch('/api/admin/users');
      const usersList = await res.json();
      const updatedMockProfile = usersList.find((u: any) => u.id === user.id);
      if (updatedMockProfile) {
        setUser(updatedMockProfile);
      }

      // Sync historical transactions
      const txRes = await fetch(`/api/users/${user.id}/transactions`);
      const txData = await txRes.json();
      setTransactions(txData);

      // Sync matches
      const historyRes = await fetch(`/api/users/${user.id}/history`);
      const historyData = await historyRes.json();
      setGameHistory(historyData);
    } catch (_) {}
  };

  useEffect(() => {
    if (user) {
      syncUserData();
    }
  }, [user?.id]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: authInput.email || authInput.phone || authInput.username, password: authInput.password }),
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setAuthMode(null);
      } else {
        setAuthError(data.error || 'Login collapsed. Check credentials!');
      }
    } catch (_) {
      setAuthError('Connection failed.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authInput),
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setAuthMode(null);
        alert('🎉 Account created! You received a 500 Coins welcome bonus!');
      } else {
        setAuthError(data.error || 'Failed compiling register logic.');
      }
    } catch (_) {
      setAuthError('Error communicating.');
    }
  };

  const handleBuyInAndJoin = (room: BingoRoom) => {
    if (!user) {
      setAuthMode('login');
      return;
    }

    if (user.balance < room.entryFee) {
      alert(`⚠️ Insufficient funds! Room Entry: ${room.entryFee} Coins. You currently hold ${user.balance} Coins. Please top up your wallet!`);
      setPaymentModalOpen(true);
      return;
    }

    if (socket) {
      // Debit balance simulation
      const debitSimulation = async () => {
        try {
          // Send request or deduct balance with custom deposit route or simple client deduct
          // To keep mock db consistent, let's create deposit ticket manually to sync
          const res = await fetch('/api/wallet/withdraw', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id, amount: room.entryFee, provider: 'CBE Birr', paymentNumber: 'GAME_BUYIN' }),
          });
          const data = await res.json();
          if (data.success) {
            setUser((prev: any) => ({ ...prev, balance: data.balance }));
            setSelectedRoomId(room.id);
            setActiveRoomState({ ...room, status: 'waiting' });
            socket.emit('join_room', room.id);
          }
        } catch (_) {}
      };
      debitSimulation();
    }
  };

  const leaveActiveGameRoom = () => {
    if (socket && selectedRoomId) {
      socket.emit('leave_room', selectedRoomId);
    }
    setSelectedRoomId(null);
    setActiveRoomState(null);
    syncUserData();
  };

  const handleSpinSuccess = (rewardCoins: number) => {
    setHasSpunToday(true);
    if (user && rewardCoins > 0) {
      setUser((prev: any) => ({ ...prev, balance: prev.balance + rewardCoins }));
      syncUserData();
    }
  };

  const loginDemoUser = () => {
    setAuthInput({
      username: 'FuadEthio',
      email: 'fuad@ethiobingo.com',
      phone: '0987654321',
      password: 'password123',
      referralCode: ''
    });
    setAuthMode('login');
  };

  return (
    <div className="min-h-screen bg-[#06040b] bg-radial-[circle_at_top] from-[#150d2e] via-[#06040b] to-[#040207] flex flex-col pb-24 md:pb-6 font-sans antialiased text-slate-100 select-none">
      {/* Dynamic Push Announcement notifications ticker bar */}
      <div className="w-full bg-[#110e25] border-b border-purple-500/20 py-2.5 px-4 overflow-hidden relative">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-yellow-500 animate-bounce flex-shrink-0" />
            <span className="text-[10px] uppercase font-bold tracking-wider text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/25">Live News</span>
          </div>
          <div className="flex-1 px-4 overflow-hidden relative h-5">
            <AnimatePresence mode="wait">
              <motion.span
                key={notifyIndex}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="absolute inset-0 block text-[11.5px] font-medium tracking-wide text-slate-200 truncate"
              >
                {notifications[notifyIndex]}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="hidden sm:flex items-center gap-3">
            <span className="text-[10px] text-slate-500 font-mono">SERVER INGRESS: ONLINE</span>
          </div>
        </div>
      </div>

      {/* Main Container Header */}
      <header className="w-full glassmorphism border-b border-white/5 py-4 px-6 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-yellow-500 rounded-xl flex items-center justify-center font-display font-black text-xl text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] tracking-tighter">
              EB
            </div>
            <div>
              <h1 className="text-base font-display font-bold tracking-tight text-white leading-none">Ethio Bingo</h1>
              <span className="text-[9.5px] text-slate-400 tracking-wider font-semibold">entertainment platform</span>
            </div>
          </div>

          {/* User state and wallet overview */}
          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-4">
                {/* Stats */}
                <div onClick={() => setActiveTab('wallet')} className="bg-slate-900 border border-slate-800 hover:border-purple-500/50 rounded-2xl px-4 py-2 flex items-center gap-3 cursor-pointer transition-all shadow shadow-purple-500/5">
                  <div className="p-1 bgColor bg-amber-500/10 border border-amber-500/20 text-yellow-500 rounded-lg">
                    <Coins className="w-4 h-4 text-yellow-400" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[9px] text-slate-500 font-semibold leading-none uppercase">WALLET</span>
                    <span className="text-xs text-white font-bold tracking-wide mt-0.5">{user.balance} ETB</span>
                  </div>
                  <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center text-xs">
                    <Plus className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* Avatar and Menu */}
                <div className="hidden md:flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-purple-600/20 text-white border border-purple-500/40 flex items-center justify-center text-xs font-bold font-display">
                    {user.username.substring(0,2).toUpperCase()}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs text-white font-bold">{user.username}</span>
                    <span className="text-[9.5px] text-yellow-500 font-medium">Rank {gameHistory.length > 5 ? '#4' : '#12'}</span>
                  </div>
                </div>

                <button
                  id="header-logout-btn"
                  onClick={() => { setUser(null); setSelectedRoomId(null); }}
                  className="p-2 border border-slate-850 hover:bg-white/5 rounded-xl text-slate-500 hover:text-rose-400 cursor-pointer transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  id="auth-demo-btn"
                  onClick={loginDemoUser}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-opacity cursor-pointer border border-transparent hover:border-slate-800 rounded-xl"
                >
                  DEMO ACCESS
                </button>
                <button
                  id="auth-register-trigger"
                  onClick={() => setAuthMode('register')}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white font-display text-xs font-bold rounded-xl shadow-[0_0_15px_rgba(168,85,247,0.3)] cursor-pointer"
                >
                  PLAY NOW
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Primary body view content */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {user && hasSpunToday === false && (
          <div className="glassmorphism p-4 rounded-2xl border border-yellow-500/20 flex flex-col sm:flex-row justify-between items-center gap-4 shadow shadow-yellow-500/5 neon-border-gold">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-full animate-bounce">
                <Gift className="w-5 h-5 text-yellow-400" />
              </div>
              <div className="text-center sm:text-left">
                <h4 className="text-white font-semibold text-sm">Your Daily Golden Reward is available!</h4>
                <p className="text-slate-400 text-xs">Spin the luxury golden wheel today to win up to 500 Virtual Coins!</p>
              </div>
            </div>
            <button
              id="top-spin-trigger-btn"
              onClick={() => setWheelOpen(true)}
              className="px-5 py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-display font-semibold text-xs rounded-xl shadow-[0_0_10px_rgba(234,179,8,0.3)] transition-all cursor-pointer"
            >
              SPIN WHEEL NOW
            </button>
          </div>
        )}

        {/* Real-time Game play arena overlays */}
        {selectedRoomId && activeRoomState ? (
          <div>
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-4">
              <div className="flex items-center gap-3">
                <button
                  id="leave-play-arena-btn"
                  onClick={leaveActiveGameRoom}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-850 text-xs text-slate-400 rounded-lg cursor-pointer"
                >
                  ← Exit Room
                </button>
                <h2 className="text-base md:text-lg font-display font-bold text-white uppercase">{activeRoomState.name}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Prize pool:</span>
                <span className="text-yellow-500 font-bold font-display text-sm md:text-base">{activeRoomState.prizePool} Coins</span>
              </div>
            </div>

            {activeRoomState.status === 'countdown' && (
              <div className="py-20 text-center flex flex-col justify-center items-center glassmorphism rounded-2xl border border-purple-500/20 max-w-xl mx-auto my-6 shadow shadow-purple-500/10">
                <Trophy className="w-16 h-16 text-yellow-500 mb-4 animate-bounce" />
                <h3 className="text-xl md:text-2xl font-display font-black text-white">READYING BINGO MATCHPLACE</h3>
                <p className="text-slate-400 text-xs mt-1">Ethiopian Multiplayer Lobby matching players instantly...</p>
                <div className="w-24 h-24 rounded-full border-4 border-dashed border-purple-500 flex items-center justify-center font-mono font-black text-4xl text-purple-400 mt-6 animate-spin">
                  {/* Keep rotating timer value */}
                  <span className="inline-block transform rotate-[0]">
                    {activeRoomState.countdown}s
                  </span>
                </div>
              </div>
            )}

            {activeRoomState.status === 'finished' && (
              <div className="py-20 text-center flex flex-col justify-center items-center glassmorphism rounded-1xl border border-yellow-500/20 max-w-xl mx-auto my-6 shadow shadow-yellow-500/10">
                <Sparkles className="w-16 h-16 text-yellow-500 mb-4 animate-spin" style={{ animationDuration: '4s' }} />
                <h3 className="text-xl md:text-2xl font-display font-black text-white uppercase">VICTORY SECURED</h3>
                <p className="text-slate-400 text-xs mt-1">The game match has concluded. Rewarding the winner!</p>
                <div className="mt-6 bg-slate-900/60 border border-slate-850 rounded-2xl p-6 max-w-sm">
                  <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-bold">Grand Champion</span>
                  <span className="text-lg text-yellow-500 font-black font-display tracking-tight block mt-1">{activeRoomState.winnerName}</span>
                  <span className="text-[11px] text-slate-400 block mt-3">Jackpot awarded: +{activeRoomState.prizePool} Coins. Returning to lobby registry...</span>
                </div>
              </div>
            )}

            {/* Render direct Active Grid */}
            {(activeRoomState.status === 'playing' || activeRoomState.status === 'waiting') && (
              <BingoGrid
                roomState={activeRoomState}
                socket={socket}
                currentUser={user}
                onGameWon={(prize, isWinner) => {
                  syncUserData();
                }}
              />
            )}
          </div>
        ) : (
          <div>
            {/* Standard Dashboard Tabbed display */}
            {activeTab === 'home' && (
              <div className="space-y-8">
                {/* Hero section */}
                <div className="relative rounded-3xl bg-slate-950/80 border border-purple-500/20 overflow-hidden px-6 py-12 md:px-12 flex flex-col md:flex-row items-center justify-between gap-8 neon-border-purple">
                  {/* Neon floating canvas objects */}
                  <div className="absolute -left-20 -top-20 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl" />
                  <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-yellow-500/10 rounded-full blur-3xl animate-pulse" />

                  {/* Text details */}
                  <div className="relative space-y-4 max-w-lg text-center md:text-left z-10">
                    <div className="flex justify-center md:justify-start items-center gap-2">
                      <Flame className="w-5 h-5 text-yellow-500 animate-pulse" />
                      <span className="text-[10.5px] text-yellow-500 uppercase tracking-widest font-black">Modern Ethiopian Entertainment</span>
                    </div>
                    <h2 className="text-3xl md:text-5xl font-display font-black tracking-tight text-white leading-tight">
                      Let's Daub & Win in <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-fuchsia-400 to-yellow-500">Ethio Bingo</span> Real-time Network!
                    </h2>
                    <p className="text-xs md:text-sm text-slate-400 leading-relaxed font-sans max-w-sm">
                      Experience professional multiplayer lobbies, daily coin spin rewards, premium visual graphs, and live customer chatbot support! Fully localized for CBE Birr and Telebirr.
                    </p>
                    <div className="pt-4 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4">
                      <button
                        id="hero-play-trigger-btn"
                        onClick={() => setActiveTab('play')}
                        className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-yellow-500 text-white hover:from-purple-500 hover:to-yellow-400 font-display font-black text-xs tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] cursor-pointer"
                      >
                        ENTER PLAY ARENA
                      </button>
                      <button
                        id="hero-bonus-wheel"
                        onClick={() => setWheelOpen(true)}
                        className="w-full sm:w-auto px-6 py-3 bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white rounded-xl text-xs font-semibold border border-translate hover:border-slate-800 cursor-pointer"
                      >
                        Claim Daily Bonus
                      </button>
                    </div>
                  </div>

                  {/* Graphic layout of BINGO ball machine */}
                  <div className="relative flex-shrink-0 w-64 h-64 md:w-80 md:h-80 flex items-center justify-center z-10 pb-4">
                    <div className="relative w-48 h-48 md:w-56 md:h-56 rounded-full border-4 border-dashed border-purple-500/50 flex items-center justify-center bg-slate-900/40 p-4">
                      <div className="relative w-full h-full bg-slate-950/80 rounded-full border border-slate-800 flex items-center justify-center animate-spin" style={{ animationDuration: '40s' }}>
                        {/* Static internal ball symbols */}
                        <div className="absolute top-4 left-6 w-10 h-10 rounded-full bg-purple-600 border border-slate-900 text-white font-mono font-bold text-xs flex items-center justify-center shadow float-animation">B12</div>
                        <div className="absolute bottom-6 right-8 w-11 h-11 rounded-full bg-yellow-500 border border-slate-900 text-slate-950 font-mono font-bold text-xs flex items-center justify-center shadow animate-pulse">I24</div>
                        <div className="absolute top-1/2 left-4 w-9 h-9 rounded-full bg-emerald-500 border border-slate-900 text-slate-950 font-mono font-bold text-xs flex items-center justify-center shadow">N45</div>
                        <div className="absolute bottom-8 left-12 w-10 h-10 rounded-full bg-indigo-500 border border-slate-900 text-white font-mono font-bold text-xs flex items-center justify-center shadow">O75</div>
                      </div>
                      {/* Stand base */}
                      <div className="absolute bottom-0 translate-y-12 w-32 h-6 bg-slate-950 border border-slate-800 rounded-md shadow" />
                    </div>
                  </div>
                </div>

                {/* Live lobby stats row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-slate-950/60 border border-slate-900 p-4 rounded-2xl">
                    <span className="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">TOTAL ACTIVE PLAYERS</span>
                    <span className="text-lg md:text-xl font-display font-extrabold text-white block mt-1 tracking-wide">65,124</span>
                    <span className="text-[10px] text-green-400 mt-1 block">● 4 ROOMS RUNNING</span>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-900 p-4 rounded-2xl">
                    <span className="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">ETHIOPIA JACKPOT TOTAL</span>
                    <span className="text-lg md:text-xl font-display font-extrabold text-yellow-500 block mt-1 tracking-wide">12,500 Coins</span>
                    <span className="text-[10px] text-slate-500 mt-1 block">Demo rewards locked</span>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-900 p-4 rounded-2xl">
                    <span className="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">REFERRAL EARNING</span>
                    <span className="text-lg md:text-xl font-display font-extrabold text-purple-400 block mt-1 tracking-wide">100 Coins / User</span>
                    <span className="text-[10px] text-slate-500 mt-1 block">Ref code bonus signup</span>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-900 p-4 rounded-2xl">
                    <span className="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">SYSTEM SECURE LICENSE</span>
                    <span className="text-lg md:text-xl font-display font-extrabold text-emerald-400 block mt-1 tracking-wide">SSL Anti-Cheat</span>
                    <span className="text-[10px] text-slate-500 mt-1 block">Fair play mechanism</span>
                  </div>
                </div>

                {/* Quick Room previews and high ranking list columns */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Features Room list */}
                  <div className="col-span-2 space-y-4">
                    <h3 className="font-display font-black text-xs text-purple-300 uppercase tracking-widest pl-2">⭐ FEATURED PLAY ARENAS</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {rooms.slice(0, 2).map((rm) => (
                        <div key={rm.id} className="bg-slate-950/75 border border-slate-900 p-5 rounded-2xl flex flex-col justify-between hover:border-purple-500/20 transition-colors shadow">
                          <div>
                            <span className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/25 text-purple-400 rounded-md text-[9px] font-bold uppercase">ROOM MATCH</span>
                            <h4 className="text-white font-display font-bold text-sm tracking-wide mt-2">{rm.name}</h4>
                            <p className="text-slate-500 text-[10.5px] mt-1 leading-tight uppercase font-medium">Auto Number calling cycle. Win Jackpot payout!</p>
                          </div>
                          <div className="mt-5 border-t border-slate-900 pt-4 flex items-center justify-between">
                            <div>
                              <span className="text-[9px] text-slate-500 block">ENTRY FEE</span>
                              <span className="text-xs text-yellow-500 font-bold font-display">{rm.entryFee} Coins</span>
                            </div>
                            <button
                              id={`quick-room-join-${rm.id}`}
                              onClick={() => handleBuyInAndJoin(rm)}
                              className="px-4 py-1.5 bg-purple-600/20 hover:bg-purple-600 border border-purple-500/30 hover:border-purple-500 text-purple-300 hover:text-white rounded-lg text-[10.5px] font-bold cursor-pointer transition-all"
                            >
                              BUY IN ENTRY
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Realtime Leaderboards */}
                  <div className="bg-slate-950/60 border border-slate-900 rounded-3xl p-5 shadow">
                    <div className="flex items-center gap-2 mb-4">
                      <Trophy className="w-5 h-5 text-yellow-500" />
                      <h4 className="font-display font-bold text-xs text-white uppercase tracking-wider">Champions Leaderboard (ክብር)</h4>
                    </div>
                    {/* List */}
                    <div className="space-y-3">
                      {[
                        { name: 'Fuad_BingoKing', balance: 14500, rank: 1, avatar: '👑' },
                        { name: 'Almaz_Power', balance: 8200, rank: 2, avatar: '🔥' },
                        { name: 'Tariku_Elite', balance: 5300, rank: 3, avatar: '⚡' },
                        { name: 'Saba_Ethiopia', balance: 3900, rank: 4, avatar: '🍀' }
                      ].map((lead) => (
                        <div key={lead.name} className="flex items-center justify-between p-2.5 bg-slate-900/40 rounded-xl border border-slate-900">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{lead.avatar}</span>
                            <div>
                              <span className="text-[11px] text-white font-semibold block">{lead.name}</span>
                              <span className="text-[9px] text-slate-500">Global Winner Rank #{lead.rank}</span>
                            </div>
                          </div>
                          <span className="text-yellow-500 font-mono font-bold text-xs">{lead.balance} Coins</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'play' && (
              <div className="space-y-6">
                <div className="border-b border-slate-900 pb-2">
                  <h3 className="font-display font-black text-sm text-purple-300 uppercase tracking-widest">Bingo Rooms Lobby Registry (የጨዋታ ክፍሎች)</h3>
                  <p className="text-slate-500 text-[10.5px] mt-0.5">Choose your ticket level. Buy-in and step into the live server synchronization queue.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {rooms.map((room) => {
                    const typeColorMap = {
                      beginner: 'from-emerald-500/10 to-teal-500/5 border-emerald-500/30 text-emerald-400',
                      vip: 'from-amber-500/10 to-yellow-600/5 border-yellow-500/40 text-yellow-500 shadow shadow-yellow-500/5',
                      fast: 'from-purple-500/10 to-indigo-600/5 border-purple-500/40 text-purple-400',
                      tournament: 'from-rose-500/10 to-red-600/5 border-rose-500/40 text-rose-400'
                    };

                    const styleProps = typeColorMap[room.type] || typeColorMap.beginner;

                    return (
                      <div
                        key={room.id}
                        className={`bg-slate-950/80 border rounded-2xl overflow-hidden p-5 flex flex-col justify-between h-[235px] hover:scale-[1.02] transition-transform`}
                      >
                        <div>
                          <div className="flex justify-between items-center">
                            <span className="text-[8.5px] uppercase font-bold tracking-widest text-[#a855f7] bg-purple-500/10 border border-[#a855f7]/25 px-1.5 py-0.5 rounded">
                              {room.type} Room
                            </span>
                            <span className="text-[9px] text-green-400 flex items-center gap-1">
                              <span className="w-1 h-1 bg-green-500 rounded-full animate-ping" />
                              Synced: {room.playersConnected || 0}
                            </span>
                          </div>

                          <h4 className="text-white font-display font-black text-sm leading-snug mt-3">{room.name}</h4>
                          <p className="text-slate-500 text-[10.5px] mt-1 leading-snug uppercase font-medium">Draw cadence matches. Buy in entry to compiling your cards.</p>
                        </div>

                        <div className="mt-4 border-t border-slate-900 pt-3 flex items-center justify-between">
                          <div>
                            <span className="text-[9px] text-slate-500 block uppercase font-bold">Jackpot pool</span>
                            <span className="text-sm text-yellow-500 font-extrabold font-display leading-none">{room.prizePool} Coins</span>
                          </div>
                          <button
                            id={`room-buy-in-btn-${room.id}`}
                            onClick={() => handleBuyInAndJoin(room)}
                            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white hover:from-purple-500 text-xs font-display font-bold rounded-xl cursor-pointer"
                          >
                            Buy-In ({room.entryFee}c)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'wallet' && (
              <div className="space-y-6">
                <div className="border-b border-slate-900 pb-2 flex justify-between items-center">
                  <div>
                    <h3 className="font-display font-black text-sm text-purple-300 uppercase tracking-widest">YOUR DIGITAL WALLET LEDGER (የግል ሂሳብ)</h3>
                    <p className="text-slate-500 text-[10.5px] mt-0.5">Top-up virtual coins to participate in fast tournament lobbies or withdraw earnings simulation.</p>
                  </div>
                  <button
                    id="trigger-fintech-modal"
                    onClick={() => setPaymentModalOpen(true)}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-display font-bold shadow-[0_0_12px_rgba(168,85,247,0.3)] cursor-pointer"
                  >
                    Manage Funds
                  </button>
                </div>

                {/* Balance summary cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-slate-950/80 border border-slate-900 p-5 rounded-2xl flex flex-col justify-between h-30 relative overflow-hidden">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">CURRENT VIRTUAL COINS BALANCE</span>
                    <span className="text-2xl font-display font-black text-yellow-500 block mt-2">
                      {user?.balance || 0} ETB / Coins
                    </span>
                    <div className="absolute right-4 bottom-4 w-12 h-12 bg-yellow-500/10 rounded-full flex items-center justify-center border border-yellow-500/20 text-yellow-500">
                      <Coins className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="bg-slate-950/80 border border-slate-900 p-5 rounded-2xl flex flex-col justify-between h-30">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">MATCH PARTICIPATIONS</span>
                    <span className="text-2xl font-display font-black text-white block mt-2">
                      {gameHistory.length} Matches Played
                    </span>
                    <span className="text-xs text-green-400">Wins secured: {user?.winsCount || 0}</span>
                  </div>

                  <div className="bg-slate-950/80 border border-slate-900 p-5 rounded-2xl flex flex-col justify-between h-30">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">LOYALTY BADGES EARNT</span>
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {user?.badges.map((b, i) => (
                        <span key={i} className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/25 rounded-md text-[9.5px] font-semibold text-purple-400">
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sub panels columns: transactions and matches history ledger */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Financial Transactions list */}
                  <div className="bg-slate-950/60 border border-slate-900 rounded-3xl p-5 shadow">
                    <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider mb-4 border-b border-slate-900 pb-2">Financial History Audit Log</h3>
                    <div className="space-y-3.5 max-h-72 overflow-y-auto">
                      {transactions.length === 0 && (
                        <div className="text-slate-600 text-xs text-center py-6">
                          No transactions on record. Complete deposits using Telebirr/CBE inside cash desk drawer!
                        </div>
                      )}
                      {transactions.slice().reverse().map((t: any) => (
                        <div key={t.id} className="flex items-center justify-between p-2.5 bg-slate-900/40 rounded-xl border border-slate-900">
                          <div>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border mr-2 font-bold uppercase font-mono ${
                              t.type === 'deposit' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
                            }`}>
                              {t.type}
                            </span>
                            <span className="text-slate-500 text-[10px] font-mono">{t.txRef}</span>
                            <span className="text-[10.5px] text-white font-semibold block mt-1">{t.provider || 'Ethio Ledger'} Transaction</span>
                            <span className="text-[8.5px] text-slate-600">{new Date(t.date).toLocaleDateString()}</span>
                          </div>
                          <div className="text-right">
                            <span className={`font-mono font-black text-xs block ${t.type === 'deposit' ? 'text-emerald-500' : 'text-slate-300'}`}>
                              {t.type === 'deposit' ? '+' : '-'}{t.amount} coins
                            </span>
                            <span className={`text-[9px] uppercase font-bold tracking-wider ${t.status === 'completed' ? 'text-green-500' : 'text-yellow-500'}`}>
                              {t.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Historical Bingo matches matches list */}
                  <div className="bg-slate-950/60 border border-slate-900 rounded-3xl p-5 shadow">
                    <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider mb-4 border-b border-slate-900 pb-2">Matches and Bingo History Ledgers</h3>
                    <div className="space-y-3.5 max-h-72 overflow-y-auto">
                      {gameHistory.length === 0 && (
                        <div className="text-slate-600 text-xs text-center py-6">
                          No historical game records on file. Step into a play arena and daub coordinates to win prizes!
                        </div>
                      )}
                      {gameHistory.slice().reverse().map((gh: any) => (
                        <div key={gh.id} className="flex items-center justify-between p-2.5 bg-slate-900/40 rounded-xl border border-slate-900">
                          <div>
                            <span className="text-slate-500 text-[10.5px] font-semibold block">{gh.roomName}</span>
                            <span className="text-[9px] text-slate-600 block">{new Date(gh.date).toLocaleDateString()}</span>
                          </div>
                          <div className="text-right">
                            <span className={`font-mono font-black text-xs block ${gh.result === 'win' ? 'text-yellow-500 animate-pulse' : 'text-slate-400'}`}>
                              {gh.payout > 0 ? `+${gh.payout}` : `-${gh.entryFee}`} Coins
                            </span>
                            <span className={`text-[9.5px] font-bold uppercase ${gh.result === 'win' ? 'text-green-500' : 'text-slate-500'}`}>
                              {gh.result}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'admin' && <AdminDashboard />}
          </div>
        )}
      </main>

      {/* Floating AI chatbot Support assistant */}
      <ChatBot />

      {/* Daily Reward Spin wheel floating Modals */}
      {wheelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-slate-950 border border-purple-500/30 rounded-2xl overflow-hidden p-6 text-center shadow-[0_0_30px_rgba(168,85,247,0.3)]"
          >
            <div className="flex justify-between items-center mb-4">
              <span className="font-display font-black text-xs text-yellow-500 uppercase tracking-widest flex items-center gap-1.5 leading-none">
                <Gift className="w-5 h-5" />
                LOYALTY REWARDS GOLDEN SPIN WHEEL
              </span>
              <button
                id="close-wheel-btn"
                onClick={() => setWheelOpen(false)}
                className="p-1 text-slate-400 hover:text-white hover:bg-white/5 rounded-full cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mb-6 leading-relaxed">
              Unlock unique daily bonuses in Ethio Bingo! Tap below to start rotation. Funds will be directly logged into player wallet instantly.
            </p>

            <SpinWheel
              userId={user ? user.id : 'guest'}
              onSpinSuccess={handleSpinSuccess}
              disabled={false}
            />
          </motion.div>
        </div>
      )}

      {/* Financial Deposit top-up cashier Modals */}
      {paymentModalOpen && user && (
        <PaymentModal
          userId={user.id}
          currentBalance={user.balance}
          onPaymentSuccess={(newBalance) => {
            setUser((prev: any) => ({ ...prev, balance: newBalance }));
            syncUserData();
          }}
          onClose={() => setPaymentModalOpen(false)}
        />
      )}

      {/* User Session Auth Screens overlaid overlays */}
      <AnimatePresence>
        {authMode && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm glassmorphism border border-purple-500/30 rounded-2xl p-6 shadow-[0_0_30px_rgba(168,85,247,0.35)]"
            >
              <div className="flex justify-between items-center border-b border-slate-900 pb-3 mb-5">
                <h3 className="font-display font-extrabold text-sm text-white uppercase tracking-wider">
                  {authMode === 'login' ? 'Login Session' : authMode === 'register' ? 'Register Account' : 'Forgotten Recovery'}
                </h3>
                <button
                  id="close-auth-modal-btn"
                  onClick={() => setAuthMode(null)}
                  className="p-1 text-slate-500 hover:text-slate-300 hover:bg-white/5 rounded-full cursor-pointer"
                >
                  X
                </button>
              </div>

              {authError && (
                <div className="bg-red-500/10 border border-red-500/20 text-rose-500 p-2.5 rounded-xl text-xs flex items-center gap-1.5 mb-4">
                  <ShieldAlert className="w-4.5 h-4.5" />
                  <span>{authError}</span>
                </div>
              )}

              {/* Login form */}
              {authMode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Username / Email / Mobile</label>
                    <input
                      id="login-identifier-input"
                      type="text"
                      placeholder="e.g. FuadEthio"
                      value={authInput.email}
                      onChange={(e) => setAuthInput({ ...authInput, email: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Password</label>
                    <input
                      id="login-password-input"
                      type="password"
                      placeholder="********"
                      value={authInput.password}
                      onChange={(e) => setAuthInput({ ...authInput, password: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <button
                    id="submit-login-btn"
                    type="submit"
                    className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-display text-xs font-bold rounded-xl shadow-[0_0_12px_rgba(168,85,247,0.3)] cursor-pointer"
                  >
                    ENTER ARENA
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-[10.5px] text-slate-500 block">
                      Don't have an account?{' '}
                      <button
                        id="switch-to-register-btn"
                        onClick={() => { setAuthMode('register'); setAuthError(''); }}
                        type="button"
                        className="text-purple-400 hover:underline cursor-pointer"
                      >
                        Register
                      </button>
                    </span>
                  </div>
                </form>
              )}

              {/* Register form */}
              {authMode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label className="text-[9.5px] text-slate-400 font-bold block uppercase mb-1">Username</label>
                    <input
                      id="register-username-input"
                      type="text"
                      placeholder="e.g. AsterDaub"
                      value={authInput.username}
                      onChange={(e) => setAuthInput({ ...authInput, username: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] text-slate-400 font-bold block uppercase mb-1">Email</label>
                    <input
                      id="register-email-input"
                      type="email"
                      placeholder="Aster@ethio.com"
                      value={authInput.email}
                      onChange={(e) => setAuthInput({ ...authInput, email: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] text-slate-400 font-bold block uppercase mb-1">Ethiopian Phone Number</label>
                    <input
                      id="register-phone-input"
                      type="tel"
                      placeholder="0912345678"
                      value={authInput.phone}
                      onChange={(e) => setAuthInput({ ...authInput, phone: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] text-slate-400 font-bold block uppercase mb-1">Password</label>
                    <input
                      id="register-password-input"
                      type="password"
                      placeholder="********"
                      value={authInput.password}
                      onChange={(e) => setAuthInput({ ...authInput, password: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] text-slate-400 font-bold block uppercase mb-1">Referral Code (Optional)</label>
                    <input
                      id="register-refcode-input"
                      type="text"
                      placeholder="e.g. BINGOMASTER99"
                      value={authInput.referralCode}
                      onChange={(e) => setAuthInput({ ...authInput, referralCode: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none uppercase"
                    />
                    <span className="text-[9px] text-slate-500 block mt-1">Get +250 Coins welcome premium bonus with code!</span>
                  </div>
                  <button
                    id="submit-register-btn"
                    type="submit"
                    className="w-full py-2.5 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-yellow-500 text-white font-display text-xs font-bold rounded-xl shadow-[0_0_12px_rgba(168,85,247,0.3)] cursor-pointer"
                  >
                    CREATE ACCOUNT
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-[10.5px] text-slate-500 block">
                      Already have an account?{' '}
                      <button
                        id="switch-to-login-btn"
                        onClick={() => { setAuthMode('login'); setAuthError(''); }}
                        type="button"
                        className="text-purple-400 hover:underline cursor-pointer"
                      >
                        Login
                      </button>
                    </span>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom responsive navigation layout drawer toolbar for mobile sizes */}
      <footer className="fixed bottom-0 inset-x-0 bg-slate-950/90 backdrop-blur-lg border-t border-white/5 py-2.5 px-4 z-40 block">
        <div className="max-w-md mx-auto flex items-center justify-around text-center">
          <button
            id="nav-tab-home-btn"
            onClick={() => { setActiveTab('home'); leaveActiveGameRoom(); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer flex-1 py-1.5 transition-colors ${
              activeTab === 'home' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Home className="w-4.5 h-4.5" />
            <span className="text-[9.5px] uppercase font-display select-none">Home</span>
          </button>
          
          <button
            id="nav-tab-play-btn"
            onClick={() => { setActiveTab('play'); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer flex-1 py-1.5 transition-colors ${
              activeTab === 'play' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Play className="w-4.5 h-4.5 text-yellow-500 animate-pulse" />
            <span className="text-[9.5px] uppercase font-display select-none">Play Lobbies</span>
          </button>

          <button
            id="nav-tab-wallet-btn"
            onClick={() => { if (!user) { setAuthMode('login'); } else { setActiveTab('wallet'); leaveActiveGameRoom(); } }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer flex-1 py-1.5 transition-colors ${
              activeTab === 'wallet' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wallet className="w-4.5 h-4.5" />
            <span className="text-[9.5px] uppercase font-display select-none">Wallet</span>
          </button>

          {user && user.role === 'admin' && (
            <button
              id="nav-tab-admin-btn"
              onClick={() => { setActiveTab('admin'); leaveActiveGameRoom(); }}
              className={`flex flex-col items-center gap-0.5 cursor-pointer flex-1 py-1.5 transition-colors ${
                activeTab === 'admin' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4.5 h-4.5" />
              <span className="text-[9.5px] uppercase font-display select-none">Admin</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
