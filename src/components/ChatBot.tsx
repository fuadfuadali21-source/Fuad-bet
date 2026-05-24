import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: "Selam! 👋 Inkuan Dehna Metahu! I am your Ethio Bingo Support AI. Ask me anything about rooms, prizes, daily bonuses, or how deposits/withdrawals work!",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      sender: 'user',
      text: inputMsg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMsg('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userMessage.text }),
      });
      const data = await response.json();

      const aiMessage: Message = {
        id: `msg_ai_${Date.now()}`,
        sender: 'ai',
        text: data.text || 'Sorry, but our circuits are a bit busy. Please try asking again!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (e) {
      const aiError: Message = {
        id: `msg_ai_${Date.now()}`,
        sender: 'ai',
        text: '❌ Network timeout. Verify your connection or try again!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiError]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="fixed bottom-20 right-6 z-50">
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            id="open-chatbot-btn"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => setIsOpen(true)}
            className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-yellow-500 hover:from-purple-500 hover:to-yellow-400 font-medium rounded-full shadow-[0_0_15px_rgba(168,85,247,0.5)] cursor-pointer text-white text-sm"
          >
            <Bot className="w-5 h-5 animate-pulse" />
            <span>AI Support Chat</span>
          </motion.button>
        )}

        {isOpen && (
          <motion.div
            id="chatbot-container"
            initial={{ scale: 0.9, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 50 }}
            className="w-80 h-[450px] glassmorphism rounded-2xl border border-purple-500/30 flex flex-col overflow-hidden shadow-[0_0_25px_rgba(0,0,0,0.8)] neon-border-purple"
          >
            {/* Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-900 border-b border-purple-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-yellow-500 flex items-center justify-center border border-yellow-500/50">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold tracking-wide text-white flex items-center gap-1">
                    Ethio Bingo AI
                    <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
                  </h4>
                  <span className="text-[10px] text-green-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping"></span>
                    Online
                  </span>
                </div>
              </div>
              <button
                id="close-chatbot-btn"
                onClick={() => setIsOpen(false)}
                className="p-1 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 flex flex-col">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col max-w-[85%] ${
                    m.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div
                    className={`px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-purple-600 text-white rounded-br-none'
                        : 'bg-white/10 text-slate-100 rounded-bl-none border border-white/5'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1 px-1">{m.time}</span>
                </div>
              ))}

              {isTyping && (
                <div className="self-start flex flex-col items-start max-w-[80%]">
                  <div className="px-3 py-2 rounded-2xl rounded-bl-none bg-white/5 border border-white/5 text-slate-400 text-xs flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 bg-fuchsia-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleSend} className="p-3 border-t border-purple-500/20 bg-slate-950/40 flex gap-2">
              <input
                id="chatbot-msg-input"
                type="text"
                placeholder="Ask about deposits, rules, code..."
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-purple-500 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
              <button
                id="chatbot-send-msg-btn"
                type="submit"
                className="p-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-[0_0_10px_rgba(168,85,247,0.3)] transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
