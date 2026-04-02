import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  User, 
  Loader2, 
  X,
  Maximize2,
  Minimize2,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface DeviceData {
  id: string;
  name: string;
  location: string;
  status: string;
}

export const SortyxWidget: React.FC<{ sidebarCollapsed: boolean }> = ({ sidebarCollapsed }) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hi! I'm Sortyx AI. How can I help you with your sensors today?",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [devices, setDevices] = useState<DeviceData[]>([]);
  const [telemetry, setTelemetry] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch context data (same as the page)
  useEffect(() => {
    if (!user || !isOpen) return;

    const devicesQuery = query(collection(db, 'devices'), where('ownerId', '==', user.uid));
    const unsubscribeDevices = onSnapshot(devicesQuery, (snapshot) => {
      setDevices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DeviceData)));
    });

    const telemetryQuery = query(
      collection(db, 'telemetry'), 
      where('ownerId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    const unsubscribeTelemetry = onSnapshot(telemetryQuery, (snapshot) => {
      setTelemetry(snapshot.docs.map(doc => doc.data()));
    });

    const alertsQuery = query(
      collection(db, 'alerts'), 
      where('ownerId', '==', user.uid),
      where('status', '==', 'open')
    );
    const unsubscribeAlerts = onSnapshot(alertsQuery, (snapshot) => {
      setAlerts(snapshot.docs.map(doc => doc.data()));
    });

    return () => {
      unsubscribeDevices();
      unsubscribeTelemetry();
      unsubscribeAlerts();
    };
  }, [user, isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const context = `
        Devices: ${JSON.stringify(devices.map(d => ({ name: d.name, status: d.status })))}
        Latest Telemetry: ${JSON.stringify(telemetry.map(t => ({ deviceId: t.deviceId, fill: t.fillLevel, bat: t.batteryLevel })))}
        Open Alerts: ${alerts.length} active alerts.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [{ role: "user", parts: [{ text: `Context: ${context}\n\nUser: ${input}` }] }],
        config: {
          systemInstruction: "You are Sortyx AI, a quick-access sensor twin. Be extremely concise and helpful. Focus on real-time data."
        }
      });

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.text || "Error processing request.",
        timestamp: new Date()
      }]);
    } catch (error) {
      console.error("AI Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div 
      className={cn(
        "fixed bottom-6 z-[60] transition-all duration-300 flex flex-col items-start",
        sidebarCollapsed ? "left-24" : "left-72"
      )}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9, transformOrigin: 'bottom left' }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={cn(
              "bg-brand-purple/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl mb-4 flex flex-col overflow-hidden",
              isExpanded ? "w-[500px] h-[600px]" : "w-80 h-[450px]"
            )}
          >
            {/* Header */}
            <div className="p-4 bg-white/5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot size={18} className="text-brand-accent" />
                <span className="font-bold text-white text-sm">Sortyx AI Twin</span>
              </div>
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 transition-colors"
                >
                  {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {messages.map((msg) => (
                <div key={msg.id} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[85%] p-3 rounded-xl text-xs leading-relaxed",
                    msg.role === 'user' 
                      ? "bg-brand-primary text-white rounded-tr-none" 
                      : "bg-white/5 border border-white/10 text-slate-200 rounded-tl-none"
                  )}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-1 p-2">
                  <div className="w-1 h-1 bg-brand-accent rounded-full animate-bounce" />
                  <div className="w-1 h-1 bg-brand-accent rounded-full animate-bounce delay-75" />
                  <div className="w-1 h-1 bg-brand-accent rounded-full animate-bounce delay-150" />
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 bg-white/5 border-t border-white/10">
              <div className="relative flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask sensors..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:ring-1 focus:ring-brand-accent outline-none"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  className="p-2 bg-brand-accent text-brand-purple rounded-xl disabled:opacity-50"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl transition-all duration-300",
          isOpen 
            ? "bg-white text-brand-purple" 
            : "bg-brand-accent text-brand-purple hover:shadow-brand-accent/20"
        )}
      >
        {isOpen ? <MessageSquare size={20} /> : <Bot size={20} />}
        <span className="font-bold text-sm">Sortyx AI</span>
        {!isOpen && (
          <div className="flex items-center gap-1 ml-1 px-1.5 py-0.5 bg-brand-purple/10 rounded-full">
            <Sparkles size={10} className="animate-pulse" />
          </div>
        )}
      </motion.button>
    </div>
  );
};
