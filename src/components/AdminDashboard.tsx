import React, { useState, useEffect } from 'react';
import { Shield, Users, Radio, Trash2, Award, Terminal, TrendingUp, RefreshCw, Layers } from 'lucide-react';
import { motion } from 'motion/react';

interface UserData {
  id: string;
  username: string;
  email: string;
  phone: string;
  balance: number;
  referralsCount: number;
  matchHistoryCount: number;
  winsCount: number;
  badges: string[];
  role: string;
  referredBy?: string;
}

interface AdminStats {
  totalVolume: number;
  withdrawReqCount: number;
  totalRegistered: number;
  activePlayCount: number;
  logs: { id: string; action: string; details: string; timestamp: string }[];
  revenueByProvider: Record<string, number>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserData[]>([]);
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [subTab, setSubTab] = useState<'metrics' | 'users' | 'broadcast' | 'logs'>('metrics');

  const fetchStatsAndUsers = async () => {
    setIsLoading(true);
    try {
      const statsRes = await fetch('/api/admin/stats');
      const statsData = await statsRes.json();
      setStats(statsData);

      const usersRes = await fetch('/api/admin/users');
      const usersData = await usersRes.json();
      setUsers(usersData);
    } catch (err) {
      console.error('Failed to load admin criteria');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatsAndUsers();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMsg.trim()) return;

    try {
      const res = await fetch('/api/admin/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: broadcastMsg }),
      });
      const data = await res.json();
      if (data.success) {
        alert('📢 System broadcast alerted successfully in all live Bingo channels!');
        setBroadcastMsg('');
        fetchStatsAndUsers();
      }
    } catch (_) {}
  };

  const handleBan = async (userId: string, username: string) => {
    if (!window.confirm(`⚠️ Are you sure you want to BAN ${username}? This will wipe the account and block socket activity!`)) return;

    try {
      const res = await fetch('/api/admin/ban', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`Banned user successfully.`);
        fetchStatsAndUsers();
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (_) {}
  };

  return (
    <div className="glassmorphism rounded-2xl border border-purple-500/20 p-6 shadow-[0_0_30px_rgba(0,0,0,0.5)]">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-400">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-white tracking-wide">Admin Control Panel</h2>
            <p className="text-[10px] text-slate-500 tracking-wider">ETHIO BINGO CORE ENGINE AND SECTOR MODERATOR</p>
          </div>
        </div>
        <button
          id="admin-refresh-btn"
          onClick={fetchStatsAndUsers}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs text-slate-400 hover:text-white rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Monitors</span>
        </button>
      </div>

      {/* Sub tabs */}
      <div className="flex gap-2 mb-6 border-b border-slate-900 pb-4 overflow-x-auto">
        {(['metrics', 'users', 'broadcast', 'logs'] as const).map((tab) => (
          <button
            key={tab}
            id={`admin-subtab-${tab}`}
            onClick={() => setSubTab(tab)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap transition-all ${
              subTab === tab
                ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30 font-bold'
                : 'bg-slate-900/40 text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Metrics tab */}
      {subTab === 'metrics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-950/80 border border-slate-900 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider">TOTAL BANK VOLUME</span>
              <span className="text-xl font-display font-extrabold text-yellow-500 mt-2">
                {stats?.totalVolume || 0} Coins
              </span>
              <span className="text-[9px] text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> +14.2% Growth
              </span>
            </div>
            <div className="bg-slate-950/80 border border-slate-900 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider">REGISTERED PLAYERS</span>
              <span className="text-xl font-display font-extrabold text-white mt-2">
                {stats?.totalRegistered || 0}
              </span>
              <span className="text-[9px] text-purple-400 mt-1">Live DB Records</span>
            </div>
            <div className="bg-slate-950/80 border border-slate-900 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider">WITHDRAW REQUESTS</span>
              <span className={`text-xl font-display font-extrabold mt-2 ${stats?.withdrawReqCount ? 'text-rose-500 animate-pulse' : 'text-slate-400'}`}>
                {stats?.withdrawReqCount || 0}
              </span>
              <span className="text-[9px] text-slate-500 mt-1">Pending Approval</span>
            </div>
            <div className="bg-slate-950/80 border border-slate-900 p-4 rounded-xl flex flex-col justify-between">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider">CONCURRENT PLAYERS</span>
              <span className="text-xl font-display font-extrabold text-green-500 mt-2">
                {stats?.activePlayCount || 0}
              </span>
              <span className="text-[9px] text-slate-500 mt-1">Humans + Simulators</span>
            </div>
          </div>

          {/* SVG Custom Chart and distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="col-span-2 bg-slate-950/60 border border-slate-900 p-5 rounded-xl">
              <h3 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-4">Volume Statistics (Deposits vs Withdrawals)</h3>
              {/* Graphic line chart using pure SVGs layout */}
              <div className="w-full h-44 relative">
                <svg viewBox="0 0 400 150" className="w-full h-full text-slate-700">
                  {/* Grid lines */}
                  <line x1="10" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.04)" strokeDasharray="3" />
                  <line x1="10" y1="60" x2="390" y2="60" stroke="rgba(255,255,255,0.04)" strokeDasharray="3" />
                  <line x1="10" y1="100" x2="390" y2="100" stroke="rgba(255,255,255,0.04)" strokeDasharray="3" />
                  <line x1="10" y1="140" x2="390" y2="140" stroke="rgba(200,200,200,0.1)" />

                  {/* Draw deposit wave (purple) */}
                  <path
                    d="M10,130 Q70,90 130,105 T250,55 T390,30"
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="3"
                    className="drop-shadow-[0_0_5px_rgba(168,85,247,0.5)]"
                  />
                  {/* Payout wave (gold) */}
                  <path
                    d="M10,135 Q70,120 130,115 T250,95 T390,80"
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="2.5"
                    strokeDasharray="4"
                  />

                  {/* Key values pins */}
                  <circle cx="250" cy="55" r="4" fill="#a855f7" />
                  <text x="250" y="45" fill="#f3f4f6" fontSize="8" textAnchor="middle">Peak volume</text>
                </svg>
              </div>
              <div className="flex gap-4 mt-2 justify-center">
                <div className="flex items-center gap-1.5 text-[10.5px] text-purple-400">
                  <div className="w-2.5 h-2.5 bg-purple-500 rounded-full" />
                  <span>CBE/Telebirr Deposits</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-yellow-500">
                  <div className="w-2.5 h-2.5 bg-yellow-500 rounded-full" />
                  <span>Withdrawal approval flow</span>
                </div>
              </div>
            </div>

            {/* Distribution */}
            <div className="bg-slate-950/60 border border-slate-900 p-5 rounded-xl flex flex-col justify-between">
              <div>
                <h3 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-4 text-center lg:text-left">FINANCIAL PROVIDER WEIGHTS</h3>
                <div className="space-y-3 mt-4">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-white font-medium">Telebirr (ቴሌብር)</span>
                      <span className="text-slate-400">45%</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full w-[45%]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-white font-medium">CBE Birr (የኢትዮጵያ ንግድ ባንክ)</span>
                      <span className="text-slate-400">30%</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-yellow-500 to-amber-500 h-full w-[30%]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-white font-medium">Chapa Payment Gateway</span>
                      <span className="text-slate-400">15%</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full w-[15%]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-white font-medium">SantimPay Widget</span>
                      <span className="text-slate-400">10%</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-indigo-500 to-blue-500 h-full w-[10%]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Users management */}
      {subTab === 'users' && (
        <div className="bg-slate-950/80 border border-slate-900 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-bold">
                  <th className="p-3">USERNAME</th>
                  <th className="p-3">PHONE NUMBER</th>
                  <th className="p-3 text-right">WALLET BALANCE</th>
                  <th className="p-3 text-right">MATCHES (WINS)</th>
                  <th className="p-3">BADGES</th>
                  <th className="p-3 text-center">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900 text-slate-300">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold flex items-center gap-1.5 text-white">
                      <Users className="w-3.5 h-3.5 text-purple-400" />
                      <span>{u.username}</span>
                      {u.role === 'admin' && (
                        <span className="px-1.5 py-0.5 bg-red-500/10 border border-red-500/20 text-red-500 rounded text-[9px] font-bold">
                          Admin
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-slate-400">{u.phone}</td>
                    <td className="p-3 text-right text-yellow-500 font-bold">{u.balance} Coins</td>
                    <td className="p-3 text-right text-slate-400">
                      {u.matchHistoryCount} <span className="text-green-500">({u.winsCount})</span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {u.badges.map((b, i) => (
                          <span key={i} className="px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded-md text-[9px] text-slate-400">
                            {b}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        id={`ban-user-${u.id}`}
                        onClick={() => handleBan(u.id, u.username)}
                        disabled={u.role === 'admin'}
                        className={`p-1.5 rounded-lg border border-red-900/30 hover:bg-red-500/10 hover:border-red-500/30 text-rose-500 transition-colors cursor-pointer ${
                          u.role === 'admin' ? 'opacity-30 cursor-not-allowed' : ''
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Broadcast tab */}
      {subTab === 'broadcast' && (
        <div className="bg-slate-950/60 border border-slate-900 p-5 rounded-xl max-w-lg">
          <form onSubmit={handleBroadcast} className="space-y-4">
            <div className="flex items-center gap-2 text-white">
              <Radio className="w-5 h-5 text-purple-400 animate-pulse" />
              <h4 className="font-semibold text-sm">Push System Broadcast Notification</h4>
            </div>
            <p className="text-[10.5px] text-slate-400 leading-relaxed">
              This triggers a high-priority neon announcement bar directly displayed at the top grid for all connected room matches and clients of Ethio Bingo instantly.
            </p>
            <div>
              <textarea
                id="broadcast-msg-textarea"
                rows={3}
                placeholder="Declare maintenance, jackpot boosts, tournament warnings..."
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-4 py-3 text-xs text-white uppercase focus:outline-none placeholder-slate-600"
                required
              />
            </div>
            <button
              id="submit-broadcast-btn"
              type="submit"
              className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-display text-xs font-bold rounded-lg cursor-pointer transition-colors"
            >
              BROADCAST WARNING
            </button>
          </form>
        </div>
      )}

      {/* Security logs */}
      {subTab === 'logs' && (
        <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-4 font-mono select-text">
          <div className="flex items-center gap-2 text-slate-400 border-b border-slate-950 pb-2 mb-3">
            <Terminal className="w-4 h-4" />
            <span className="text-xs font-bold font-mono">LIVE SYSTEMS SECURITY Audit ledger</span>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-2.5 text-[11px]">
            {stats?.logs.map((log) => (
              <div key={log.id} className="flex flex-col md:flex-row md:items-center gap-1 bg-slate-950/50 p-2 border border-slate-900/50 rounded-lg">
                <span className="text-slate-500 min-w-36">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                <span className="px-1.5 py-0.5 bg-purple-950/40 border border-purple-900/30 text-purple-400 rounded text-[9px] font-bold uppercase self-start md:self-auto">
                  {log.action}
                </span>
                <span className="text-slate-300 ml-1 flex-1">{log.details}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
