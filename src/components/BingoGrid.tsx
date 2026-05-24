import React, { useState, useEffect } from 'react';
import { Play, Sparkles, AlertCircle, Eye, EyeOff, Bot, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { BingoCard, ChatMessage } from '../types';

interface BingoGridProps {
  roomState: any;
  socket: any;
  currentUser: { id: string; username: string; avatar: string } | null;
  onGameWon: (prizePool: number, isWinner: boolean) => void;
}

export default function BingoGrid({ roomState, socket, currentUser, onGameWon }: BingoGridProps) {
  const [card, setCard] = useState<BingoCard | null>(null);
  const [autoDaub, setAutoDaub] = useState(false);
  const [muted, setMuted] = useState(false);
  const [checkedCells, setCheckedCells] = useState<Record<number, boolean>>({});
  const [emojiTray, setEmojiTray] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<{ id: string; emoji: string; x: number; y: number }[]>([]);

  // Generate individual 5x5 card layout matching standard B-I-N-G-O parameters
  const generateNewLocalCard = () => {
    const cells: { number: number; daubed: boolean; isFree: boolean }[] = [];
    const ranges = [
      [1, 15],   // B
      [16, 30],  // I
      [31, 45],  // N
      [46, 60],  // G
      [61, 75]   // O
    ];

    // Build the grid columns first, then transpose to row-major format
    const columns: number[][] = [];
    for (let c = 0; c < 5; c++) {
      const [min, max] = ranges[c];
      const pool: number[] = [];
      for (let s = min; s <= max; s++) pool.push(s);
      
      const chosen: number[] = [];
      for (let r = 0; r < 5; r++) {
        const randIdx = Math.floor(Math.random() * pool.length);
        chosen.push(pool.splice(randIdx, 1)[0]);
      }
      columns.push(chosen);
    }

    // Now transpose columns (5x5) to a flat array of 25 cells in row-major
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const isFree = row === 2 && col === 2;
        cells.push({
          number: isFree ? 0 : columns[col][row],
          daubed: isFree,
          isFree
        });
      }
    }

    const newCard: BingoCard = {
      id: `crd_${Date.now()}`,
      cells
    };
    setCard(newCard);
    setCheckedCells(isNewRecordOfDaubs(newCard));
  };

  const isNewRecordOfDaubs = (newCard: BingoCard) => {
    const rec: Record<number, boolean> = {};
    newCard.cells.forEach(cell => {
      rec[cell.number] = cell.isFree; // Free cell is pre-daubed
    });
    return rec;
  };

  // Re-generate card on room status reset or matches finished
  useEffect(() => {
    if (roomState.status === 'playing' && !card) {
      generateNewLocalCard();
    } else if (roomState.status === 'waiting') {
      setCard(null); // Clear old card to prepare for buy-in
      setCheckedCells({});
      setChatMessages([]);
    }
  }, [roomState.status]);

  // Sync auto-daub logic whenever a new number is called by the server
  useEffect(() => {
    if (roomState.currentNumber && card && autoDaub) {
      const num = roomState.currentNumber;
      // If the number exists on user card, auto daub it!
      if (checkedCells[num] === false) {
        handleDaubCell(num);
      }
    }
    // Play drawing ball click sound
    if (roomState.currentNumber) {
      playSynthSound(440, 'sine', 0.08);
    }
  }, [roomState.currentNumber]);

  // Socket chat monitoring
  useEffect(() => {
    if (!socket) return;

    const handleMsg = (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-40), msg]);
      // Play sublte chat pop tone
      if (!muted && msg.username !== currentUser?.username) {
        playSynthSound(700, 'sine', 0.05);
      }
    };

    const handleEmoji = (payload: { username: string; emoji: string; avatar: string }) => {
      const id = `${Date.now()}_${Math.random()}`;
      const x = 20 + Math.random() * 60; // relative percentage
      const y = 50 + Math.random() * 40;
      setReactions((prev) => [...prev, { id, emoji: payload.emoji, x, y }]);
      
      // Cleanup reaction float after 3 seconds
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 3000);
    };

    socket.on('chat_message', handleMsg);
    socket.on('room_emoji', handleEmoji);

    return () => {
      socket.off('chat_message', handleMsg);
      socket.off('room_emoji', handleEmoji);
    };
  }, [socket, muted, currentUser]);

  const handleDaubCell = (num: number) => {
    if (roomState.status !== 'playing' || !card) return;
    
    // Only allow daubing called numbers
    if (num !== 0 && !roomState.drawnNumbers.includes(num)) {
      return; // Not called yet!
    }

    setCheckedCells((prev) => {
      const updated = { ...prev, [num]: true };
      
      // Emit socket daub signal for audit score
      if (socket) {
        socket.emit('daub_number', { number: num });
      }

      playSynthSound(523, 'triangle', 0.1); // Sweet daub ding
      
      return updated;
    });

    // Update cell structure in state to pass verified checks
    setCard((oldCard) => {
      if (!oldCard) return null;
      return {
        ...oldCard,
        cells: oldCard.cells.map(c => c.number === num ? { ...c, daubed: true } : c)
      };
    });
  };

  const handleClaimBingo = () => {
    if (!socket || !card) return;

    // Compile actual daubed cells state
    const mappedCells = card.cells.map(c => ({
      number: c.number,
      daubed: checkedCells[c.number],
      isFree: c.isFree
    }));

    socket.emit('claim_bingo', { card: mappedCells });
  };

  const sendEmojiReaction = (emoji: string) => {
    if (!socket) return;
    socket.emit('emoji_reaction', { emoji });
    setEmojiTray(false);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !socket) return;
    socket.emit('chat_message', { text: chatInput });
    setChatInput('');
  };

  // Synthesize sound effects safely
  const playSynthSound = (freq: number, type: OscillatorType, length: number) => {
    if (muted) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + length);
    } catch (_) {}
  };

  const getColLetter = (index: number) => {
    const letters = ['B', 'I', 'N', 'G', 'O'];
    return letters[index];
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 relative">
      {/* Floating Reaction Layer */}
      <div className="absolute inset-x-0 bottom-24 top-0 pointer-events-none z-40 overflow-hidden">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, scale: 0.5, y: 100 }}
              animate={{ opacity: [0, 1, 1, 0], scale: [1, 1.3, 1.3, 0.8], y: -200 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.5, ease: 'easeOut' }}
              style={{ left: `${r.x}%`, bottom: `${r.y}%` }}
              className="absolute text-3xl pointer-events-none text-center select-none"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Game Screen Board: left and center */}
      <div className="xl:col-span-2 space-y-6 flex flex-col">
        {/* Ball ticker and draw queue display */}
        <div className="glassmorphism rounded-2xl border border-purple-500/20 p-5 shadow-lg relative overflow-hidden">
          {/* Header indicator */}
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
              Real-Time Ball Calling machine
            </span>
            <div className="flex items-center gap-3">
              {/* Sound Mutex */}
              <button
                id="toggle-mute-btn"
                onClick={() => setMuted(!muted)}
                className="p-1 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                title={muted ? 'Unmute' : 'Mute'}
              >
                <Volume2 className={`w-4 h-4 ${muted ? 'opacity-30' : ''}`} />
              </button>
              <span className="text-[10px] text-slate-500 font-mono">Drawn: {roomState.drawnNumbers.length} / 75</span>
            </div>
          </div>

          {/* Large active ball banner and draw queue */}
          <div className="flex items-center gap-5 md:gap-7 bg-slate-950/50 p-4 border border-white/5 rounded-xl">
            {/* Active ball drawing */}
            <div className="flex-shrink-0 relative">
              <div className="absolute inset-0 bg-yellow-500/10 rounded-full blur-xl animate-pulse" />
              <div id="called-ball-ticker" className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-tr from-yellow-600 via-amber-500 to-yellow-400 rounded-full border-4 border-slate-900 shadow-[0_0_20px_rgba(234,179,8,0.5)] flex flex-col items-center justify-center text-slate-950 select-none transform hover:scale-105 transition-all">
                {roomState.currentNumber ? (
                  <>
                    <span className="font-display font-black text-2xl md:text-3xl tracking-tighter leading-none">
                      {getColLetter(Math.floor((roomState.currentNumber - 1) / 15))}
                    </span>
                    <span className="font-mono font-black text-xl md:text-2xl leading-none">
                      {roomState.currentNumber}
                    </span>
                  </>
                ) : (
                  <span className="font-display text-[10px] font-bold text-center px-2 py-1 leading-tight text-slate-900 tracking-wide uppercase animate-pulse">
                    Waiting Draw
                  </span>
                )}
              </div>
            </div>

            {/* Previous 5 called visual queue history */}
            <div className="flex-1">
              <span className="text-[10px] text-slate-500 font-bold block mb-1">BALLS DRAWN SEQUENCE (ታሪክ)</span>
              <div className="flex flex-wrap gap-2 md:gap-3 py-1 items-center">
                {roomState.drawnNumbers.slice(-6).reverse().map((num: number, idx: number) => {
                  if (idx === 0) return null; // Avoid duplicating primary draw bulb
                  const letter = getColLetter(Math.floor((num - 1) / 15));
                  return (
                    <motion.div
                      key={num}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="w-10 h-10 md:w-12 md:h-12 bg-slate-900 border border-slate-800 rounded-full flex flex-col items-center justify-center text-slate-300 shadow"
                    >
                      <span className="text-[8.5px] leading-none text-purple-400 font-semibold">{letter}</span>
                      <span className="text-[10.5px] leading-none font-bold font-mono">{num}</span>
                    </motion.div>
                  );
                })}
                {roomState.drawnNumbers.length <= 1 && (
                  <div className="text-slate-600 text-[11px] py-2 flex items-center gap-1">
                    <Play className="w-3.5 h-3.5 text-purple-500" />
                    <span>Machine starting draw cycle. Ready your cards!</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Live Bingo Interactive Card Grid */}
        <div className="glassmorphism rounded-2xl border border-purple-500/20 p-5 shadow-lg flex-1 flex flex-col justify-between">
          <div>
            {/* Control Header */}
            <div className="flex justify-between items-center border-b border-slate-900 pb-3 mb-4">
              <div>
                <h3 className="font-display font-semibold text-sm text-white">Your Virtual Bingo Card (ካርታ)</h3>
                <p className="text-[9px] text-slate-500 tracking-wide uppercase mt-0.5">Middle grid FREE coordinate is predaubed</p>
              </div>

              {/* Advanced auto-daub toggle */}
              <div className="flex items-center gap-4 bg-slate-900/60 p-1.5 rounded-xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 font-bold tracking-wider px-1">AUTO-DAUB (ራስ-ሰር)</span>
                <button
                  id="toggle-autodaub-btn"
                  onClick={() => setAutoDaub(!autoDaub)}
                  className={`relative w-8 h-4.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    autoDaub ? 'bg-purple-600' : 'bg-slate-700'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                    autoDaub ? 'translate-x-[14px]' : 'translate-x-0'
                  }`} />
                </button>
              </div>
            </div>

            {/* Grid display */}
            {card ? (
              <div className="grid grid-cols-5 gap-1.5 md:gap-2.5 max-w-sm mx-auto mb-6">
                {/* Column Headers B-I-N-G-O */}
                {['B', 'I', 'N', 'G', 'O'].map((lettr, ind) => (
                  <div key={lettr} className="text-center py-2 bg-purple-900/20 border border-purple-500/20 rounded-lg text-xs md:text-sm font-display font-black tracking-widest text-purple-400">
                    {lettr}
                  </div>
                ))}

                {/* 25 cells matrix */}
                {card.cells.map((cell, idx) => {
                  const isDaubed = checkedCells[cell.number];
                  const canDaub = cell.number === 0 || roomState.drawnNumbers.includes(cell.number);
                  const isGold = cell.number !== 0 && roomState.currentNumber === cell.number; // Active target

                  return (
                    <button
                      key={idx}
                      id={`cell-btn-${idx}-${cell.number}`}
                      disabled={isDaubed}
                      onClick={() => handleDaubCell(cell.number)}
                      className={`aspect-square rounded-xl text-center flex flex-col items-center justify-center cursor-pointer transition-all uppercase relative overflow-hidden select-none ${
                        cell.isFree
                          ? 'bg-gradient-to-tr from-yellow-600 to-amber-500 text-slate-950 font-bold border-2 border-yellow-500'
                          : isDaubed
                          ? 'bg-purple-600/30 text-purple-300 border-2 border-purple-500/80 font-semibold shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                          : isGold
                          ? 'bg-gradient-to-tr from-yellow-500/20 to-yellow-600/10 border-2 border-yellow-500 text-yellow-400 animate-pulse shadow-[0_0_12px_rgba(234,179,8,0.3)]'
                          : canDaub
                          ? 'bg-slate-900 text-slate-100 hover:border-purple-400 border border-slate-800'
                          : 'bg-slate-950 text-slate-500 border border-slate-900 cursor-not-allowed opacity-50'
                      }`}
                    >
                      {cell.isFree ? (
                        <div className="flex flex-col items-center">
                          <span className="text-[11px] leading-none tracking-tighter">FREE</span>
                          <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
                        </div>
                      ) : (
                        <span className="font-mono text-sm md:text-base font-extrabold">{cell.number}</span>
                      )}

                      {/* Cool subtle matrix coordinates label */}
                      <span className="absolute bottom-1 right-1.5 text-[7px] text-slate-600/50 block font-mono">
                        {isDaubed ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center flex flex-col justify-center items-center">
                <AlertCircle className="w-12 h-12 text-purple-500 mb-3 animate-bounce" />
                <h4 className="text-white font-semibold text-sm mb-1">Ready your game buy-in!</h4>
                <p className="text-slate-400 text-xs px-8 max-w-sm leading-relaxed">
                  The matchmaking queue triggers automatic cards compiling as soon as registration finishes and match sequence starts. Buy in and wait the countdown!
                </p>
              </div>
            )}
          </div>

          {/* Action Trigger CLAIM BINGO */}
          {card && (
            <motion.button
              id="claim-bingo-btn"
              whileTap={{ scale: 0.98 }}
              onClick={handleClaimBingo}
              className="w-full py-3 bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600 text-slate-950 font-display font-black text-sm tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(234,179,8,0.5)] border border-yellow-300/30 cursor-pointer text-center"
            >
              🚀 CLAIM BINGO!!! (ቢንጎ በል!)
            </motion.button>
          )}
        </div>
      </div>

      {/* Connected Multiplayer Presence List and Live Channels Room Chat panel: right */}
      <div className="glassmorphism rounded-2xl border border-purple-500/20 overflow-hidden shadow-lg flex flex-col h-[525px] xl:h-auto">
        {/* Header tabs toggle presence */}
        <div className="px-5 py-4 bg-gradient-to-r from-purple-950 to-indigo-950 border-b border-purple-500/20">
          <div className="flex justify-between items-center">
            <h3 className="font-display font-semibold text-xs tracking-wider text-purple-300">LIVE SPECTATORS & CHATS (ቀጥታ ውይይት)</h3>
            <span className="px-2 py-0.5 bg-green-500/10 border border-green-500/20 text-green-400 rounded-md text-[9px] font-bold uppercase font-mono">
              ● Live: {roomState.playersConnected || 0}
            </span>
          </div>
        </div>

        {/* Presence active list row (horizontal small avatars) */}
        <div className="p-3 bg-slate-950/40 border-b border-slate-900 flex items-center gap-2 overflow-x-auto">
          {roomState.activePlayers?.map((pl: any, i: number) => (
            <div key={i} className="flex-shrink-0 flex items-center gap-1 bg-slate-900/60 pl-1.5 pr-2.5 py-1 rounded-full border border-slate-800">
              <div className="relative">
                <div className="w-5 h-5 bg-purple-900/30 text-white rounded-full flex items-center justify-center text-[8px] font-bold border border-purple-500/50">
                  {pl.username.substring(0,2).toUpperCase()}
                </div>
                {pl.isBot && <Bot className="absolute -bottom-1 -right-1 w-2.5 h-2.5 text-yellow-500" />}
              </div>
              <span className="text-[10px] text-slate-300 truncate max-w-16 font-medium">{pl.username.split('_')[0]}</span>
            </div>
          ))}
        </div>

        {/* Channels Chat Log */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 flex flex-col">
          {chatMessages.length === 0 && (
            <div className="text-slate-600 text-[10.5px] italic text-center py-6">
              Welcome to the lobby! No chats yet. Send a message to start talking with active players!
            </div>
          )}
          {chatMessages.map((m) => (
            <div key={m.id} className="flex gap-2">
              <div className="w-6 h-6 bg-purple-500/10 border border-purple-500/30 rounded-full flex items-center justify-center text-[8.5px] text-slate-300 font-bold flex-shrink-0 uppercase">
                {m.username.substring(0,2)}
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className={`text-[10.5px] font-semibold ${
                    m.isSystem ? 'text-purple-400' : 'text-slate-400'
                  }`}>
                    {m.username}
                  </span>
                  <span className="text-[8px] text-slate-600">{m.timestamp}</span>
                </div>
                <p className={`text-[11px] leading-relaxed mt-0.5 ${
                  m.isSystem ? 'text-purple-300 italic font-medium' : 'text-slate-100'
                }`}>
                  {m.text}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Emoji Reactions Tray overlay */}
        <div className="px-4 py-2 border-t border-slate-900/80 bg-slate-950/20 flex gap-1.5 justify-around relative">
          {['🔥', '🏆', '🎉', '🍀', '💸', '😮', '👑', '🙏'].map((emo) => (
            <button
              key={emo}
              onClick={() => sendEmojiReaction(emo)}
              className="text-base hover:scale-130 transition-transform cursor-pointer p-1"
            >
              {emo}
            </button>
          ))}
        </div>

        {/* Keyboard Input message box */}
        <form onSubmit={handleSendChat} className="p-3 bg-slate-950/60 border-t border-slate-900 flex gap-2">
          <input
            id="chat-payload-typing-input"
            type="text"
            placeholder="Type a message..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-800 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
          />
          <button
            id="chat-send-submit-btn"
            type="submit"
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow font-display text-xs font-bold cursor-pointer transition-colors"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
