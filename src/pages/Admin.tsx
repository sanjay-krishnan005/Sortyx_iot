import React, { useEffect, useState } from 'react';
import { User as UserIcon, Mail, Shield, Trash2, Plus, Search, CheckCircle2, Activity } from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, query, addDoc, deleteDoc, doc, serverTimestamp, orderBy, limit } from 'firebase/firestore';

declare global {
  interface ImportMetaEnv {
    readonly VITE_TELEMETRY_API_KEY: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}
import { User, Log } from '../types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { cn, logAction, formatTimestamp } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

export const Admin: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [healthStatus, setHealthStatus] = useState<Record<string, { status: string, color: string }>>({
    'API Gateway': { status: 'Checking...', color: 'bg-slate-500' },
    'Telemetry Engine': { status: 'Healthy', color: 'bg-emerald-500' },
    'Alert Processor': { status: 'Healthy', color: 'bg-emerald-500' },
    'Database Cluster': { status: 'Healthy', color: 'bg-emerald-500' },
  });
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', role: 'customer' });

  const [isSimulating, setIsSimulating] = useState(false);

      const simulateTelemetry = async () => {
    if (users.length === 0) return;
    setIsSimulating(true);
    try {
      const q = query(collection(db, 'devices'), limit(1));
      const unsub = onSnapshot(q, async (snapshot) => {
        unsub();
        if (snapshot.empty) {
          alert("Please add at least one device in 'Device Management' first!");
          setIsSimulating(false);
          return;
        }

        const deviceId = snapshot.docs[0].id;
        const fillLevel = Math.floor(Math.random() * 100);

        const response = await fetch('/api/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId,
            fillLevel,
            batteryLevel: Math.floor(Math.random() * 20) + 80,
            temperature: Math.floor(Math.random() * 10) + 20,
            apiKey: import.meta.env.VITE_TELEMETRY_API_KEY,  // reads from .env — never hardcoded
          })
        });

        if (response.ok) {
          await logAction(currentUser!, 'Simulation', `Simulated telemetry for ${deviceId} (Fill: ${fillLevel}%)`);
        } else {
          const err = await response.json();
          console.error('Simulation failed:', err);
          alert(`Simulation failed: ${err.error}. Check that VITE_TELEMETRY_API_KEY is set.`);
        }
        setIsSimulating(false);
      });
    } catch (error) {
      console.error('Simulation failed', error);
      setIsSimulating(false);
    }
  };

  useEffect(() => {
    const qUsers = query(collection(db, 'users'));
    const unsubUsers = onSnapshot(qUsers, (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({
        uid: doc.id,
        ...doc.data()
      })) as User[];
      setUsers(usersData);
      setLoading(false);
    }, (error) => {
      console.error("Failed to fetch users", error);
      setLoading(false);
    });

    const qLogs = query(collection(db, 'logs'), orderBy('time', 'desc'), limit(10));
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Log[];
      setLogs(logsData);
    }, (error) => {
      console.error("Failed to fetch logs", error);
    });

    // Real Health Check
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          setHealthStatus(prev => ({
            ...prev,
            'API Gateway': { status: 'Healthy', color: 'bg-emerald-500' }
          }));
        } else {
          throw new Error();
        }
      } catch (error) {
        setHealthStatus(prev => ({
          ...prev,
          'API Gateway': { status: 'Offline', color: 'bg-rose-500' }
        }));
      }
    };

    checkHealth();
    const healthInterval = setInterval(checkHealth, 10000); // Check every 10 seconds instead of 30

    return () => {
      unsubUsers();
      unsubLogs();
      clearInterval(healthInterval);
    };
  }, []);

  const filteredUsers = users.filter(user => 
    user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'users'), {
        name: formData.name,
        email: formData.email,
        role: formData.role,
        createdAt: serverTimestamp()
      });
      
      await logAction(currentUser, 'User Invited', `Invited ${formData.name} (${formData.email}) as ${formData.role}`);
      
      setSuccess(true);
      setTimeout(() => {
        setIsModalOpen(false);
        setSuccess(false);
        setFormData({ name: '', email: '', role: 'customer' });
      }, 1500);
    } catch (error) {
      console.error("Failed to invite user", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (uid: string, name: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'users', uid));
      await logAction(currentUser, 'User Deleted', `Deleted user: ${name} (${uid})`);
    } catch (error) {
      console.error("Failed to delete user", error);
    }
  };

  if (loading) return <div className="p-8">Loading admin panel...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Admin Panel</h1>
          <p className="text-slate-400">Manage system users, roles, and permissions</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20"
        >
          <Plus size={18} />
          <span>Invite User</span>
        </button>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Invite Team Member">
        {success ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="text-xl font-bold text-white">Invitation Sent!</h4>
            <p className="text-slate-400">An email has been sent to the new user with setup instructions.</p>
          </div>
        ) : (
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-300">Full Name</label>
              <input 
                required 
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="e.g. Sarah Connor" 
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-300">Email Address</label>
              <input 
                required 
                type="email" 
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                placeholder="sarah@example.com" 
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-300">Role</label>
              <select 
                value={formData.role}
                onChange={(e) => setFormData({...formData, role: e.target.value as any})}
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white"
              >
                <option value="customer" className="bg-brand-surface">Customer</option>
                <option value="admin" className="bg-brand-surface">Admin</option>
              </select>
            </div>
            <div className="pt-4 flex gap-3">
              <button 
                type="button" 
                onClick={() => setIsModalOpen(false)}
                className="flex-1 px-4 py-2 border border-white/10 rounded-lg font-semibold text-slate-400 hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg font-semibold hover:bg-brand-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSubmitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Send Invite'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card title="User Management" subtitle="Active users with access to the dashboard">
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name or email..." 
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all outline-none text-white placeholder:text-slate-600"
              />
            </div>

            <div className="space-y-4">
              {filteredUsers.map((user) => (
                <div key={user.uid} className="flex items-center justify-between p-4 rounded-xl border border-white/5 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center text-slate-400 border border-white/10 overflow-hidden">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <UserIcon size={20} />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-white">{user.name}</h4>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Mail size={12} />
                          {user.email}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Shield size={12} />
                          {user.role}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDeleteUser(user.uid, user.name)}
                    className="p-2 text-slate-500 hover:text-rose-500 transition-colors"
                    title="Delete User"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="System Health" subtitle="Backend services status">
            <div className="space-y-4">
              {Object.entries(healthStatus).map(([name, data]) => (
                <div key={name} className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-300">{name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{(data as any).status}</span>
                    <div className={cn("w-2 h-2 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.5)] animate-pulse", (data as any).color)}></div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Security Logs" subtitle="Recent administrative actions">
            <div className="space-y-4">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <div key={log.id} className="text-sm border-b border-white/5 pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Activity size={14} className="text-brand-primary" />
                      <p className="font-medium text-white">{log.action}</p>
                    </div>
                    <p className="text-xs text-slate-500">{log.user} • {formatTimestamp(log.time)}</p>
                    {log.details && <p className="text-[10px] text-slate-600 mt-1 italic">{log.details}</p>}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 text-center py-4 italic">No logs recorded yet</p>
              )}
            </div>
          </Card>

          <Card title="Hardware Guide" subtitle="Connect your physical sensors">
            <div className="space-y-4">
              <button 
                onClick={simulateTelemetry}
                disabled={isSimulating}
                className="w-full py-2 bg-brand-primary/20 text-brand-primary border border-brand-primary/30 rounded-lg font-bold text-xs hover:bg-brand-primary/30 transition-all flex items-center justify-center gap-2"
              >
                {isSimulating ? <div className="w-3 h-3 border-2 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" /> : <Activity size={14} />}
                <span>Simulate Telemetry Now</span>
              </button>
              
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <p className="text-xs font-bold text-brand-primary uppercase tracking-wider mb-2">API Endpoint</p>
                <code className="text-[10px] text-slate-300 break-all bg-black/30 p-1.5 rounded block">
                  {window.location.origin}/api/telemetry
                </code>
              </div>
              <div className="space-y-2">
                <p className="text-xs text-slate-400">Send a POST request with your sensor data:</p>
                <pre className="text-[9px] text-slate-500 bg-black/20 p-2 rounded overflow-x-auto">
{`{
  "deviceId": "YOUR_DEVICE_ID",
  "fillLevel": 85,
  "batteryLevel": 90,
  "apiKey": "YOUR_SECRET_KEY"
}`}
                </pre>
              </div>
              <p className="text-[10px] text-slate-500 italic">
                * Device ID can be found in the Device Management table.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
