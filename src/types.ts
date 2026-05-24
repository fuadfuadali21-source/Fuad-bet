export interface User {
  id: string;
  username: string;
  email: string;
  phone: string;
  balance: number;
  referralCode: string;
  referredBy?: string;
  referralsCount: number;
  matchHistoryCount: number;
  winsCount: number;
  badges: string[];
  role: 'user' | 'admin';
  createdAt: string;
}

export interface GameHistory {
  id: string;
  userId: string;
  roomName: string;
  entryFee: number;
  prizePool: number;
  result: 'win' | 'loss';
  payout: number;
  date: string;
  calledNumbersCount: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal' | 'entry' | 'win' | 'daily_reward' | 'referral';
  amount: number;
  status: 'completed' | 'pending' | 'failed';
  provider?: 'Telebirr' | 'CBE Birr' | 'Chapa' | 'SantimPay';
  txRef: string;
  date: string;
}

export interface LeaderboardEntry {
  username: string;
  avatar: string;
  balance: number;
  wins: number;
  rank: number;
  isCurrentUser?: boolean;
}

export type RoomType = 'beginner' | 'vip' | 'fast' | 'tournament';

export interface BingoRoom {
  id: string;
  name: string;
  type: RoomType;
  entryFee: number;
  prizePool: number;
  playerLimit: number;
  playersConnected: number; // dynamically updated
  status: 'waiting' | 'countdown' | 'playing' | 'finished';
  countdown: number; // in seconds
  currentNumber: number | null;
  drawnNumbers: number[];
  winnerName?: string;
}

export interface ChatMessage {
  id: string;
  roomId?: string;
  username: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
  isAi?: boolean;
  avatar: string;
  emoji?: string;
}

export interface BingoCard {
  id: string;
  // A 5x5 grid. The index 12 is center FREE space.
  cells: {
    number: number;
    daubed: boolean;
    isFree: boolean;
  }[];
}
