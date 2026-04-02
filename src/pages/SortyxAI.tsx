import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Send, 
  Sparkles, 
  User, 
  Loader2, 
  RefreshCcw,
  Info,
  Activity,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
  fillLevel?: number;
  batteryLevel?: number;
  temperature?: number;
}

export const SortyxAI: React.FC = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hello! I am Sortyx AI, your smart waste management twin. I have real-time access to all your sensors and devices. How can I help you today?",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [devices, setDevices] = useState<DeviceData[]>([]);
  const [telemetry, setTelemetry] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch context data
  useEffect(() => {
    if (!user) return;

    const devicesQuery = query(collection(db, 'devices'), where('ownerId', '==', user.uid));
    const unsubscribeDevices = onSnapshot(devicesQuery, (snapshot) => {
      const devicesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DeviceData));
      setDevices(devicesData);
    });

    const telemetryQuery = query(
      collection(db, 'telemetry'), 
      where('ownerId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(20)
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
  }, [user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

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
      // Prepare context for the AI
      const context = `
        Current User: ${user?.name} (${user?.email})
        Devices: ${JSON.stringify(devices.map(d => ({ name: d.name, location: d.location, status: d.status })))}
        Latest Telemetry: ${JSON.stringify(telemetry.map(t => ({ deviceId: t.deviceId, fillLevel: t.fillLevel, battery: t.batteryLevel, temp: t.temperature, time: t.timestamp })))}
        Open Alerts: ${JSON.stringify(alerts.map(a => ({ device: a.device, type: a.type, severity: a.severity })))}
      `;

      // Create placeholder assistant message so we can append chunks
      const assistantId = (Date.now() + 1).toString();
      const assistantMessage: Message = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMessage]);

      // Call streaming endpoint
      const resp = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input, context })
      });

      if (!resp.ok) throw new Error('AI server error');

      const reader = resp.body?.getReader();
      if (!reader) throw new Error('Readable stream not supported');

      const decoder = new TextDecoder();
      let done = false;
      let accumulated = '';

      while (!done) {
        const { value, done: rDone } = await reader.read();
        done = !!rDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          accumulated += chunk;
          // Update the assistant message content progressively
          setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, content: accumulated } : m));
        }
      }

    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: "I encountered an error while connecting to my neural core. Please try again in a moment.",
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-12rem)] max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 bg-brand-purple/40 p-4 rounded-2xl border border-white/10 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-brand-accent/20 rounded-xl flex items-center justify-center border border-brand-accent/30 shadow-lg shadow-brand-accent/10">
            <Bot className="text-brand-accent" size={28} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              Sortyx AI <Sparkles size={16} className="text-brand-accent animate-pulse" />
            </h1>
            <p className="text-slate-400 text-sm">Your Real-time Sensor Twin</p>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-xs text-emerald-400">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            Connected to Sensors
          </div>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-2 custom-scrollbar">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={cn(
                "flex w-full gap-3",
                msg.role === 'user' ? "justify-end" : "justify-start"
              )}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-brand-accent/20 flex items-center justify-center border border-brand-accent/30 shrink-0 mt-1">
                  <Bot size={16} className="text-brand-accent" />
                </div>
              )}
              
              <div className={cn(
                "max-w-[80%] p-4 rounded-2xl shadow-sm",
                msg.role === 'user' 
                  ? "bg-brand-primary text-white rounded-tr-none" 
                  : "bg-white/5 border border-white/10 text-slate-200 rounded-tl-none backdrop-blur-sm"
              )}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                <span className="text-[10px] opacity-40 mt-2 block text-right">
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-brand-primary/20 flex items-center justify-center border border-brand-primary/30 shrink-0 mt-1">
                  <User size={16} className="text-brand-primary" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-brand-accent/20 flex items-center justify-center border border-brand-accent/30 shrink-0">
              <Loader2 size={16} className="text-brand-accent animate-spin" />
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-2xl rounded-tl-none">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-2 no-scrollbar">
        {[
          { label: "Status Overview", icon: Activity, prompt: "Give me a quick status overview of all my sensors." },
          { label: "Alerts Check", icon: AlertCircle, prompt: "Are there any critical alerts I should know about?" },
          { label: "Maintenance", icon: RefreshCcw, prompt: "Which bins need collection or maintenance soon?" },
          { label: "System Info", icon: Info, prompt: "How does the Sortyx AI twin work?" }
        ].map((action, i) => (
          <button
            key={i}
            onClick={() => {
              setInput(action.prompt);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-slate-300 transition-all whitespace-nowrap"
          >
            <action.icon size={14} className="text-brand-accent" />
            {action.label}
          </button>
        ))}
      </div>

      {/* Input Area */}
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-brand-accent/20 to-brand-primary/20 rounded-2xl blur opacity-25 group-focus-within:opacity-100 transition duration-500" />
        <div className="relative flex items-center bg-brand-purple/80 border border-white/10 rounded-2xl p-2 backdrop-blur-xl">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask Sortyx AI about your sensors..."
            className="flex-1 bg-transparent border-none focus:ring-0 text-white px-4 py-2 placeholder:text-slate-500"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className={cn(
              "p-3 rounded-xl transition-all",
              input.trim() && !isLoading 
                ? "bg-brand-accent text-brand-purple shadow-lg shadow-brand-accent/20" 
                : "bg-white/5 text-slate-500"
            )}
          >
            {isLoading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>
      </div>
    </div>
  );
};
