import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const PORT = 3000;

// Set up JSON parsing
app.use(express.json());

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;
if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simulated In-Memory Database
const db = {
  users: [
    {
      id: 'usr_admin',
      username: 'BingoMaster',
      email: 'admin@ethiobingo.com',
      phone: '0912345678',
      password: 'password123', // Demo hashing omitted for simple simulation
      balance: 100000,
      referralCode: 'BINGOMASTER99',
      referralsCount: 15,
      matchHistoryCount: 120,
      winsCount: 45,
      badges: ['👑 Owner', '🔥 Pro Dauber', '🎖️ Early Adopter'],
      role: 'admin',
      createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'usr_user1',
      username: 'FuadEthio',
      email: 'fuad@ethiobingo.com',
      phone: '0987654321',
      password: 'password123',
      balance: 1500,
      referralCode: 'FUADEB77',
      referredBy: 'BINGOMASTER99',
      referralsCount: 3,
      matchHistoryCount: 22,
      winsCount: 6,
      badges: ['⚡ Fast Reflexes', '🥉 Bronze Badge'],
      role: 'user',
      createdAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
    }
  ],
  transactions: [
    {
      id: 'tx_1',
      userId: 'usr_user1',
      type: 'deposit',
      amount: 1000,
      status: 'completed',
      provider: 'Telebirr',
      txRef: 'TLB-89H23JK8',
      date: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    },
    {
      id: 'tx_2',
      userId: 'usr_user1',
      type: 'deposit',
      amount: 500,
      status: 'completed',
      provider: 'CBE Birr',
      txRef: 'CBE-78DJ92M1',
      date: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    }
  ] as any[],
  gameHistory: [
    {
      id: 'gh_1',
      userId: 'usr_user1',
      roomName: 'Beginner Room',
      entryFee: 10,
      prizePool: 50,
      result: 'win',
      payout: 50,
      date: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
      calledNumbersCount: 28,
    },
    {
      id: 'gh_2',
      userId: 'usr_user1',
      roomName: 'Fast Room',
      entryFee: 20,
      prizePool: 100,
      result: 'loss',
      payout: 0,
      date: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
      calledNumbersCount: 42,
    }
  ] as any[],
  adminLogs: [
    {
      id: 'log_1',
      action: 'SERVER_BOOT',
      details: 'Ethio Bingo production server initialized on port 3000',
      timestamp: new Date().toISOString(),
    }
  ] as any[]
};

// Seed 10 mock transactions for rich charts
for (let i = 0; i < 15; i++) {
  const providers: ('Telebirr' | 'CBE Birr' | 'Chapa' | 'SantimPay')[] = ['Telebirr', 'CBE Birr', 'Chapa', 'SantimPay'];
  const types: ('deposit' | 'withdrawal')[] = ['deposit', 'withdrawal'];
  const randProv = providers[Math.floor(Math.random() * providers.length)];
  const randType = types[Math.floor(Math.random() * types.length)];
  db.transactions.push({
    id: `tx_seed_${i}`,
    userId: Math.random() > 0.5 ? 'usr_user1' : 'usr_admin',
    type: randType,
    amount: Math.floor(Math.random() * 800) + 50,
    status: Math.random() > 0.1 ? 'completed' : 'pending',
    provider: randProv,
    txRef: `${randProv.substring(0, 3).toUpperCase()}-${Math.random().toString(36).substring(3, 11).toUpperCase()}`,
    date: new Date(Date.now() - (i % 7) * 24 * 3600 * 1000 - Math.random() * 12 * 3600 * 1000).toISOString(),
  });
}

// Dynamic Multi-Room State Management
interface ActiveRoomState {
  id: string;
  name: string;
  type: 'beginner' | 'vip' | 'fast' | 'tournament';
  entryFee: number;
  prizePool: number;
  playerLimit: number;
  status: 'waiting' | 'countdown' | 'playing' | 'finished';
  countdown: number;
  currentNumber: number | null;
  drawnNumbers: number[];
  winnerName: string | null;
  participants: Set<string>; // human players
  bots: { username: string; avatar: string; card: number[]; daubs: Set<number> }[];
  gameloopTimer: NodeJS.Timeout | null;
}

const activeRooms: Record<string, ActiveRoomState> = {
  beginner: {
    id: 'beginner',
    name: '🍀 Beginner Oasis (ጀማሪ)',
    type: 'beginner',
    entryFee: 10,
    prizePool: 50,
    playerLimit: 20,
    status: 'waiting',
    countdown: 10,
    currentNumber: null,
    drawnNumbers: [],
    winnerName: null,
    participants: new Set(),
    bots: [],
    gameloopTimer: null,
  },
  vip: {
    id: 'vip',
    name: '👑 VIP Emperor Lounge (ቪአይፒ)',
    type: 'vip',
    entryFee: 100,
    prizePool: 500,
    playerLimit: 10,
    status: 'waiting',
    countdown: 15,
    currentNumber: null,
    drawnNumbers: [],
    winnerName: null,
    participants: new Set(),
    bots: [],
    gameloopTimer: null,
  },
  fast: {
    id: 'fast',
    name: '⚡ Lightning Fast 2.5s (ፈጣን)',
    type: 'fast',
    entryFee: 20,
    prizePool: 100,
    playerLimit: 15,
    status: 'waiting',
    countdown: 10,
    currentNumber: null,
    drawnNumbers: [],
    winnerName: null,
    participants: new Set(),
    bots: [],
    gameloopTimer: null,
  },
  tournament: {
    id: 'tournament',
    name: '🏆 Grand Ethiopian Cup (ውድድር)',
    type: 'tournament',
    entryFee: 250,
    prizePool: 1500,
    playerLimit: 50,
    status: 'waiting',
    countdown: 25,
    currentNumber: null,
    drawnNumbers: [],
    winnerName: null,
    participants: new Set(),
    bots: [],
    gameloopTimer: null,
  }
};

const BOT_NAMES = ['Alem', 'Selam_Ethio', 'Bekele_Power', 'Tariku_G', 'Aster_Aweke_Fan', 'Yonas_Daub', 'Hana_Y', 'Teddy_Afro_Fan', 'Martha_B', 'Elias_Kab', 'Kidus_Bingo', 'Zenebech_B'];
const BOT_AVATARS = ['boy1', 'girl1', 'boy2', 'girl2', 'boy3', 'girl3'];

// Generate standard 5x5 Bingo grid numbers
function generateBingoCardNumbers(): number[] {
  const card: number[] = [];
  const ranges = [
    [1, 15],   // B
    [16, 30],  // I
    [31, 45],  // N
    [46, 60],  // G
    [61, 75]   // O
  ];
  
  for (let col = 0; col < 5; col++) {
    const [min, max] = ranges[col];
    const pool: number[] = [];
    for (let j = min; j <= max; j++) pool.push(j);
    
    // Choose 5 random unique numbers for this column
    const chosen: number[] = [];
    for (let r = 0; r < 5; r++) {
      const idx = Math.floor(Math.random() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    
    card.push(...chosen);
  }
  
  // Arrange in cells: standard representation is 5 lists or flat 25 array.
  // We return a 25-element array indexed by row-major or column-major. Let's do row-major index list.
  // Wait, standard B-I-N-G-O has cols corresponding to columns.
  // Col 0: indices 0, 1, 2, 3, 4 (B)
  // Col 1: indices 5, 6, 7, 8, 9 (I)
  // etc.
  // Let's keep it simple: index 12 (Card center, i.e., 3rd item of Col 2) is FREE space (number 0).
  const finalCard = [...card];
  finalCard[12] = 0; // FREE Center
  return finalCard;
}

// Rest API endpoints

// Chatbot Endpoint (Gemini)
app.post('/api/chatbot', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  if (!aiClient) {
    return res.json({
      text: '🤖 Selam! This is Ethio Bingo support. (Note: Gemini API key is missing in secrets, running in fallback mode). You can play games, purchase virtual coins with local payment systems, and request payouts. All virtual systems are ready for you!',
    });
  }

  try {
    const response = await aiClient.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: `You are the Ethio Bingo Support AI, an extremely helpful and tech-savvy assistant representing Ethio Bingo, the ultimate modern multiplayer Bingo gaming platform in Ethiopia. 
Your personality is highly engaging, responsive, and friendly, reflecting the energetic, futuristic vibe of a premier fintech and gaming platform (inspired by high-end gaming and modern aesthetics).
You speak Amharic, English, or any blended combination, welcoming the user in a culturally delightful manner (e.g. using greetings like "Selam", "Inkuan Dehna Metahu").
Answer user questions regarding:
- Game Rules: Traditional 75-ball bingo. The middle space is FREE. Daub the numbers called. Secure a BINGO! by completing a horizontal, vertical, diagonal, or four corners pattern.
- Rooms: Beginner Oasis (10 Coins entry fee), Lightning Fast (2.5s draw intervals, 20 Coins entry), VIP Emperor Lounge (100 Coins entry), and Grand Ethiopian Cup Tournament (250 Coins entry).
- Virtual Wallet & Coins: Daily spin wheel, daily claim rewards, and easy demo payment templates (Telebirr, CBE Birr, Chapa, SantimPay). Point out that this application is strictly for entertainment utilizing virtual coins (no real money gambling).
- Features: Real-time multiplayer, global leaderboard, live rooms chat & moderation, push announcements, and full developer/admin operations.
Always respond clearly, beautifully, and keep responses relatively concise so they look gorgeous in the chat window. Avoid technical developer details unless requested.`,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Gemini API Error:', error);
    res.status(500).json({ error: 'AI processing failed', details: error.message });
  }
});

// Auth API
app.post('/api/auth/register', (req, res) => {
  const { username, email, phone, password, referralCode } = req.body;
  
  if (!username || !email || !phone || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const userExists = db.users.find(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase());
  if (userExists) {
    return res.status(400).json({ error: 'Username or email already exists' });
  }

  // Create referral code
  const generatedRef = `EB-${username.substring(0, 3).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
  
  // Handlers for referral
  let referredByUser = undefined;
  if (referralCode) {
    referredByUser = db.users.find(u => u.referralCode.toUpperCase() === referralCode.toUpperCase());
    if (referredByUser) {
      referredByUser.referralsCount += 1;
      referredByUser.balance += 100; // Reward referrer with 100 virtual coins!
      
      // log reward transaction
      db.transactions.push({
        id: `tx_ref_${Date.now()}`,
        userId: referredByUser.id,
        type: 'referral',
        amount: 100,
        status: 'completed',
        txRef: `REF-${Math.random().toString(36).substring(3, 8).toUpperCase()}`,
        date: new Date().toISOString()
      });
    }
  }

  const newUser = {
    id: `usr_${Date.now()}`,
    username,
    email,
    phone,
    password,
    balance: referredByUser ? 750 : 500, // 750 coins if referred, else 500 coins sign-up bonus!
    referralCode: generatedRef,
    referredBy: referredByUser ? referredByUser.username : undefined,
    referralsCount: 0,
    matchHistoryCount: 0,
    winsCount: 0,
    badges: referredByUser ? ['🤝 Team Player', '🎖️ Active Citizen'] : ['🎖️ Early Adopter'],
    role: 'user' as const,
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  db.adminLogs.push({
    id: `log_usr_${Date.now()}`,
    action: 'USER_REGISTER',
    details: `${username} joined Ethio Bingo! Balance: ${newUser.balance} coins.`,
    timestamp: new Date().toISOString()
  });

  // Return session (exclude password)
  const { password: _, ...userSession } = newUser;
  res.json({ success: true, user: userSession });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Identifier and password are required' });
  }

  const user = db.users.find(u => 
    (u.email.toLowerCase() === identifier.toLowerCase() || 
     u.phone === identifier || 
     u.username.toLowerCase() === identifier.toLowerCase()) && 
    u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials. Username/email/phone & password must match.' });
  }

  const { password: _, ...userSession } = user;
  res.json({ success: true, user: userSession });
});

// User Profile Actions API
app.get('/api/users/:userId/history', (req, res) => {
  const history = db.gameHistory.filter(h => h.userId === req.params.userId);
  res.json(history);
});

app.get('/api/users/:userId/transactions', (req, res) => {
  const txs = db.transactions.filter(t => t.userId === req.params.userId);
  res.json(txs);
});

// Daily login Reward Spin Wheel
app.post('/api/users/:userId/spin', (req, res) => {
  const user = db.users.find(u => u.id === req.params.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  // Draw dynamic virtual reward
  const rewards = [50, 100, 20, 200, 10, 500, 150, 0];
  const choice = rewards[Math.floor(Math.random() * rewards.length)];

  if (choice > 0) {
    user.balance += choice;
    db.transactions.push({
      id: `tx_spin_${Date.now()}`,
      userId: user.id,
      type: 'daily_reward',
      amount: choice,
      status: 'completed',
      txRef: `SPN-${Math.random().toString(36).substring(3, 8).toUpperCase()}`,
      date: new Date().toISOString(),
    });
  }

  res.json({ choice, balance: user.balance });
});

// Financial / Wallet Demo System
app.post('/api/wallet/deposit', (req, res) => {
  const { userId, amount, provider } = req.body;
  if (!userId || !amount || !provider) {
    return res.status(400).json({ error: 'Missing deposit criteria' });
  }

  const user = db.users.find(u => u.id === userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.balance += Number(amount);
  const txRef = `${provider.substring(0,3).toUpperCase()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

  const newTx = {
    id: `tx_dep_${Date.now()}`,
    userId,
    type: 'deposit' as const,
    amount: Number(amount),
    status: 'completed' as const,
    provider,
    txRef,
    date: new Date().toISOString(),
  };

  db.transactions.push(newTx);
  db.adminLogs.push({
    id: `log_dep_${Date.now()}`,
    action: 'WALLET_DEPOSIT',
    details: `${user.username} deposited ${amount} coins using ${provider}. TxRef: ${txRef}`,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true, balance: user.balance, transaction: newTx });
});

app.post('/api/wallet/withdraw', (req, res) => {
  const { userId, amount, provider, paymentNumber } = req.body;
  if (!userId || !amount || !provider || !paymentNumber) {
    return res.status(400).json({ error: 'Missing withdrawal criteria' });
  }

  const user = db.users.find(u => u.id === userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (user.balance < Number(amount)) {
    return res.status(400).json({ error: 'Insufficient virtual coin balance' });
  }

  user.balance -= Number(amount);
  const txRef = `WTH-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

  const newTx = {
    id: `tx_wth_${Date.now()}`,
    userId,
    type: 'withdrawal' as const,
    amount: Number(amount),
    status: 'pending' as const, // withdrawals start as pending for admin approval/processing simulation
    provider,
    txRef,
    date: new Date().toISOString(),
  };

  db.transactions.push(newTx);
  db.adminLogs.push({
    id: `log_wth_${Date.now()}`,
    action: 'WALLET_WITHDRAW_REQUEST',
    details: `${user.username} requested withdrawal of ${amount} coins to ${provider} (${paymentNumber}). Status: Pending.`,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true, balance: user.balance, transaction: newTx });
});

// Admin Panel API endpoints
app.get('/api/admin/stats', (req, res) => {
  const totalVolume = db.transactions
    .filter(t => t.type === 'deposit' && t.status === 'completed')
    .reduce((sum, t) => sum + t.amount, 0);

  const withdrawReqCount = db.transactions
    .filter(t => t.type === 'withdrawal' && t.status === 'pending').length;

  const totalRegistered = db.users.length;
  const activePlayCount = Object.values(activeRooms).reduce((acc, rm) => acc + rm.participants.size + rm.bots.length, 0);

  // Quick statistics grouped by payment method
  const revenueByProvider = db.transactions
    .filter(t => t.type === 'deposit' && t.status === 'completed')
    .reduce((acc, t) => {
      const p = t.provider || 'Other';
      acc[p] = (acc[p] || 0) + t.amount;
      return acc;
    }, {} as Record<string, number>);

  res.json({
    totalVolume,
    withdrawReqCount,
    totalRegistered,
    activePlayCount,
    logs: db.adminLogs.slice(-20).reverse(),
    revenueByProvider
  });
});

app.get('/api/admin/users', (req, res) => {
  res.json(db.users.map(({ password: _, ...u }) => u));
});

app.post('/api/admin/broadcast', (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  db.adminLogs.push({
    id: `log_bc_${Date.now()}`,
    action: 'SYS_BROADCAST',
    details: `System broadcast sent: "${message}"`,
    timestamp: new Date().toISOString()
  });

  // Send visual socket broadcast
  io.emit('system_broadcast', { text: message, timestamp: new Date().toLocaleTimeString() });
  res.json({ success: true });
});

app.post('/api/admin/ban', (req, res) => {
  const { userId } = req.body;
  const target = db.users.find(u => u.id === userId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Super Admin users cannot be banned' });
  }

  db.users = db.users.filter(u => u.id !== userId);
  db.adminLogs.push({
    id: `log_ban_${Date.now()}`,
    action: 'USER_BAN',
    details: `User ${target.username} (${target.phone}) has been banned from Ethio Bingo.`,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true, message: `Banned user ${target.username}` });
});

// Applet Metadata and health check
app.get('/api/health', (req, res) => {
  res.json({ name: 'Ethio Bingo Server', status: 'healthy', uptime: process.uptime() });
});

// Socket.io Game Server Architecture
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  }
});

io.on('connection', (socket) => {
  let currentRoomId: string | null = null;
  let socketUser: { id: string; username: string; avatar: string } | null = null;

  socket.on('identify', (user) => {
    socketUser = user;
    socket.emit('identified', { status: 'success' });
  });

  socket.on('join_room', (roomId: string) => {
    if (!activeRooms[roomId]) return;

    if (currentRoomId) {
      socket.leave(currentRoomId);
      activeRooms[currentRoomId].participants.delete(socketUser?.username || socket.id);
      io.to(currentRoomId).emit('room_update', getRoomStateForClient(currentRoomId));
    }

    currentRoomId = roomId;
    socket.join(roomId);
    
    const uName = socketUser?.username || `Guest_${socket.id.substring(0, 5)}`;
    activeRooms[roomId].participants.add(uName);
    
    // Auto populate room bots if empty to guarantee active multiplayer environment
    ensureRoomBots(roomId);

    // Initial system notice
    socket.emit('chat_message', {
      id: `sys_${Date.now()}`,
      username: 'SYSTEM',
      text: `Inkuan Dehna Metahu (እንኳን ደህና መጡ) to ${activeRooms[roomId].name}! Realtime Bingo starting soon.`,
      timestamp: new Date().toLocaleTimeString(),
      isSystem: true,
      avatar: 'system'
    });

    // Notify others
    io.to(roomId).emit('room_update', getRoomStateForClient(roomId));
    
    io.to(roomId).emit('chat_message', {
      id: `join_${Date.now()}`,
      username: 'SYSTEM',
      text: `👋 ${uName} entered the chat room`,
      timestamp: new Date().toLocaleTimeString(),
      isSystem: true,
      avatar: 'system'
    });

    // Check if we should kickstart the gameloop (waiting to playing)
    triggerRoomSequence(roomId);
  });

  socket.on('leave_room', (roomId: string) => {
    if (!activeRooms[roomId]) return;
    const uName = socketUser?.username || `Guest_${socket.id.substring(0, 5)}`;
    
    activeRooms[roomId].participants.delete(uName);
    socket.leave(roomId);
    currentRoomId = null;

    io.to(roomId).emit('room_update', getRoomStateForClient(roomId));
    io.to(roomId).emit('chat_message', {
      id: `leave_${Date.now()}`,
      username: 'SYSTEM',
      text: `🚪 ${uName} left the room`,
      timestamp: new Date().toLocaleTimeString(),
      isSystem: true,
      avatar: 'system'
    });
  });

  socket.on('chat_message', (payload) => {
    if (!currentRoomId) return;
    const message = {
      id: `msg_${Date.now()}`,
      username: socketUser?.username || 'Guest',
      text: payload.text,
      timestamp: new Date().toLocaleTimeString(),
      avatar: socketUser?.avatar || 'boy1',
    };
    io.to(currentRoomId).emit('chat_message', message);
  });

  socket.on('emoji_reaction', (payload) => {
    if (!currentRoomId) return;
    io.to(currentRoomId).emit('room_emoji', {
      username: socketUser?.username || 'Guest',
      emoji: payload.emoji,
      avatar: socketUser?.avatar || 'boy1'
    });
  });

  socket.on('daub_number', (payload) => {
    // Human daubs a number
    // Could add security logic, but we keep socket.io client responsive with score feedback
    socket.emit('daub_feedback', { success: true, number: payload.number });
  });

  socket.on('claim_bingo', (payload: { card: { number: number; daubed: boolean; isFree: boolean }[] }) => {
    if (!currentRoomId) return;
    const room = activeRooms[currentRoomId];
    if (room.status !== 'playing') return;

    // Validate Bingo line patterns
    const hasBingo = validateBingoCard(payload.card, room.drawnNumbers);
    const uName = socketUser?.username || 'Guest';

    if (hasBingo) {
      room.status = 'finished';
      room.winnerName = uName;
      if (room.gameloopTimer) clearInterval(room.gameloopTimer);

      // Payout award to winning database user
      if (socketUser) {
        const userDb = db.users.find(u => u.username === socketUser?.username);
        if (userDb) {
          userDb.balance += room.prizePool;
          userDb.winsCount += 1;
          
          db.transactions.push({
            id: `tx_win_${Date.now()}`,
            userId: userDb.id,
            type: 'win',
            amount: room.prizePool,
            status: 'completed',
            txRef: `WN-${Math.random().toString(36).substring(3, 8).toUpperCase()}`,
            date: new Date().toISOString(),
          });
          
          db.gameHistory.push({
            id: `gh_win_${Date.now()}`,
            userId: userDb.id,
            roomName: room.name,
            entryFee: room.entryFee,
            prizePool: room.prizePool,
            result: 'win',
            payout: room.prizePool,
            date: new Date().toISOString(),
            calledNumbersCount: room.drawnNumbers.length,
          });
          
          db.adminLogs.push({
            id: `log_win_${Date.now()}`,
            action: 'BINGO_CHAMPION',
            details: `${userDb.username} won the ${room.name} Jackpot! Payout: ${room.prizePool} coins.`,
            timestamp: new Date().toISOString()
          });
        }
      }

      io.to(currentRoomId).emit('bingo_winner', {
        winnerName: uName,
        message: `🎉 BINGO!!! ${uName} has claimed victory and won ${room.prizePool} Virtual Coins! 🏆`,
        prizePool: room.prizePool
      });

      // Update room state to all room players
      io.to(currentRoomId).emit('room_update', getRoomStateForClient(currentRoomId));

      // Reset room to waiting state after a brief delay
      setTimeout(() => {
        resetRoomToWaiting(room.id);
      }, 8000);

    } else {
      socket.emit('bingo_status', { success: false, text: '❌ False Bingo Claim! Keep daubing numbers carefully!' });
    }
  });

  socket.on('disconnect', () => {
    if (currentRoomId && socketUser) {
      activeRooms[currentRoomId].participants.delete(socketUser.username);
      io.to(currentRoomId).emit('room_update', getRoomStateForClient(currentRoomId));
    }
  });
});

// Helper clean up room state for clients
function getRoomStateForClient(roomId: string) {
  const rm = activeRooms[roomId];
  return {
    id: rm.id,
    name: rm.name,
    type: rm.type,
    entryFee: rm.entryFee,
    prizePool: rm.prizePool,
    playerLimit: rm.playerLimit,
    status: rm.status,
    countdown: rm.countdown,
    currentNumber: rm.currentNumber,
    drawnNumbers: rm.drawnNumbers,
    winnerName: rm.winnerName,
    playersConnected: rm.participants.size + rm.bots.length,
    activePlayers: [
      ...Array.from(rm.participants).map(p => ({ username: p, isBot: false, avatar: 'boy2' })),
      ...rm.bots.map(b => ({ username: b.username, isBot: true, avatar: b.avatar }))
    ]
  };
}

// Generate realistic bots to play against the user
function ensureRoomBots(roomId: string) {
  const room = activeRooms[roomId];
  if (room.bots.length > 0) return; // Keep existing active bots

  const botCount = Math.floor(Math.random() * 5) + 4; // 4 to 8 bots
  for (let i = 0; i < botCount; i++) {
    const randomBotName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    const uniqueBotName = `${randomBotName}_${Math.floor(Math.random() * 90) + 10}`;
    const randAvatar = BOT_AVATARS[Math.floor(Math.random() * BOT_AVATARS.length)];
    
    room.bots.push({
      username: uniqueBotName,
      avatar: randAvatar,
      card: generateBingoCardNumbers(),
      daubs: new Set()
    });
  }
}

// Trigger standard start sequences
function triggerRoomSequence(roomId: string) {
  const room = activeRooms[roomId];
  if (room.status !== 'waiting') return;

  room.status = 'countdown';
  room.countdown = room.type === 'tournament' ? 25 : 10;
  io.to(roomId).emit('room_update', getRoomStateForClient(roomId));

  const countdownTimer = setInterval(() => {
    room.countdown -= 1;
    io.to(roomId).emit('room_countdown', { countdown: room.countdown });

    if (room.countdown <= 0) {
      clearInterval(countdownTimer);
      startBingoGameLoop(roomId);
    }
  }, 1000);
}

// Main autonomous Bingo Match gameplay loop
function startBingoGameLoop(roomId: string) {
  const room = activeRooms[roomId];
  room.status = 'playing';
  room.drawnNumbers = [];
  room.currentNumber = null;
  room.winnerName = null;

  // Compile numerical pool 1-75
  const numberPool: number[] = [];
  for (let s = 1; s <= 75; s++) numberPool.push(s);

  // Interval speed depends on Room Type (Fast Room draws faster)
  const drawSpeed = room.type === 'fast' ? 2500 : 4000;

  io.to(roomId).emit('room_update', getRoomStateForClient(roomId));
  io.to(roomId).emit('chat_message', {
    id: `sys_start_${Date.now()}`,
    username: 'SYSTEM',
    text: `⚡ Match Started! Calling balls every ${drawSpeed / 1000} seconds. Good luck!`,
    timestamp: new Date().toLocaleTimeString(),
    isSystem: true,
    avatar: 'system'
  });

  // Schedule automated chat logs from bots to simulate high-fidelity multiplayer atmosphere
  const botChatInterval = setInterval(() => {
    if (room.status !== 'playing' || room.bots.length === 0) {
      clearInterval(botChatInterval);
      return;
    }
    const readyBots = room.bots;
    const randomBot = readyBots[Math.floor(Math.random() * readyBots.length)];
    const amharicMessages = [
      'አሪፍ ጨዋታ ነው! 🎯',
      'እባካችሁ የእኔን ቁጥር ጥሩልኝ! 🙏',
      'ወይኔ የለኝም!',
      'አንደኛ እወጣለሁ 🏆',
      'Bingo is so exciting!',
      'Telebirr ልሞላ ነው',
      'በጣም ፈጣን ነው!',
      'ቢንጎ በቅርቡ ይመጣል!',
      'Nice platform layout 🔥',
      'እንጫወት!'
    ];
    const randMsg = amharicMessages[Math.floor(Math.random() * amharicMessages.length)];
    io.to(roomId).emit('chat_message', {
      id: `bot_chat_${Date.now()}`,
      username: randomBot.username,
      text: randMsg,
      timestamp: new Date().toLocaleTimeString(),
      avatar: randomBot.avatar,
    });
  }, 9000);

  room.gameloopTimer = setInterval(() => {
    if (numberPool.length === 0 || room.status !== 'playing') {
      clearInterval(room.gameloopTimer!);
      clearInterval(botChatInterval);
      return;
    }

    // Draw random called key
    const randIndex = Math.floor(Math.random() * numberPool.length);
    const calledNumber = numberPool.splice(randIndex, 1)[0];

    room.currentNumber = calledNumber;
    room.drawnNumbers.push(calledNumber);

    // Let bots process and daub called number
    room.bots.forEach(bot => {
      if (bot.card.includes(calledNumber)) {
        bot.daubs.add(calledNumber);
      }
    });

    // Send draw packet
    io.to(roomId).emit('number_called', {
      number: calledNumber,
      drawnNumbers: room.drawnNumbers
    });

    // Check if any bot achieves Bingo
    for (let bot of room.bots) {
      // Setup temporary visual cells layout to pass validate function
      const formattedCardCells = bot.card.map(num => ({
        number: num,
        daubed: bot.daubs.has(num) || num === 0,
        isFree: num === 0
      }));

      const botBingo = validateBingoCard(formattedCardCells, room.drawnNumbers);
      if (botBingo) {
        room.status = 'finished';
        room.winnerName = bot.username;
        clearInterval(room.gameloopTimer!);
        clearInterval(botChatInterval);

        io.to(roomId).emit('bingo_winner', {
          winnerName: bot.username,
          message: `🎉 BINGO!!! Bot player ${bot.username} claims the victory and wins ${room.prizePool} Coins! 🏆`,
          prizePool: room.prizePool
        });

        io.to(roomId).emit('room_update', getRoomStateForClient(roomId));

        // Reset room back to queue after delay
        setTimeout(() => {
          resetRoomToWaiting(room.id);
        }, 8000);

        break;
      }
    }

  }, drawSpeed);
}

// Reset room back to normal queue mode
function resetRoomToWaiting(roomId: string) {
  const room = activeRooms[roomId];
  room.status = 'waiting';
  room.drawnNumbers = [];
  room.currentNumber = null;
  room.winnerName = null;
  room.countdown = 10;
  room.bots = []; // clear bots to regenerate on next human user entry

  io.to(roomId).emit('room_update', getRoomStateForClient(roomId));
  io.to(roomId).emit('chat_message', {
    id: `sys_reset_${Date.now()}`,
    username: 'SYSTEM',
    text: `🔄 The room has been reset. Standard registration is open. Buy in to enter!`,
    timestamp: new Date().toLocaleTimeString(),
    isSystem: true,
    avatar: 'system'
  });

  // auto start if we have humans in room
  if (room.participants.size > 0) {
    triggerRoomSequence(roomId);
  }
}

// Algorithmic validation for 75-Ball 5x5 Bingo rows
function validateBingoCard(cells: { number: number; daubed: boolean; isFree: boolean }[], drawnNumbers: number[]): boolean {
  // Free cell index 12 is always considered daubed
  const daubedArray = cells.map((cell, idx) => {
    if (idx === 12) return true; // Free
    return cell.daubed || drawnNumbers.includes(cell.number);
  });

  // Bingo is achieved via a complete row, column, or major diagonal
  
  // Checking Rows (0-4, 5-9, 10-14, 15-19, 20-24)
  for (let r = 0; r < 5; r++) {
    let rowComplete = true;
    for (let c = 0; c < 5; c++) {
      if (!daubedArray[r * 5 + c]) rowComplete = false;
    }
    if (rowComplete) return true;
  }

  // Checking Columns (0,5,10,15,20; etc)
  for (let c = 0; c < 5; c++) {
    let colComplete = true;
    for (let r = 0; r < 5; r++) {
      if (!daubedArray[r * 5 + c]) colComplete = false;
    }
    if (colComplete) return true;
  }

  // Diagonal Left-to-Right (0, 6, 12, 18, 24)
  if (daubedArray[0] && daubedArray[6] && daubedArray[12] && daubedArray[18] && daubedArray[24]) return true;

  // Diagonal Right-to-Left (4, 8, 12, 16, 20)
  if (daubedArray[4] && daubedArray[8] && daubedArray[12] && daubedArray[16] && daubedArray[20]) return true;

  // Four Corners (0, 4, 20, 24)
  if (daubedArray[0] && daubedArray[4] && daubedArray[20] && daubedArray[24]) return true;

  return false;
}

// Vite integration middleware or build files static loading
if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Bind server to port 3000
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server booted successfully on port ${PORT}!`);
});
