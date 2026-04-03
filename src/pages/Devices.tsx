import React, { useEffect, useState } from 'react';
import { Smartphone, Search, Filter, Plus, Trash2, MapPin, Maximize2, CheckCircle2 } from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, query, orderBy, where } from 'firebase/firestore';
import { Device } from '../types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { cn, logAction } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

export const Devices: React.FC = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [usersMap, setUsersMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  // Form state
 const [formData, setFormData] = useState({
  name: '',
  location: '',
  height: '',
  depth: '',
  syncInterval: '30',
  devEUI: '',          // ← ADD THIS — DingTek device EUI
  connectionType: 'wifi' // ← ADD THIS — wifi | lorawan | dingtek
});

  useEffect(() => {
    if (!user) return;

    let q = query(collection(db, 'devices'), orderBy('name', 'asc'));
    
    // Filter by owner if not admin
    if (user.role !== 'admin') {
      q = query(collection(db, 'devices'), where('ownerId', '==', user.uid), orderBy('name', 'asc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const devicesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Device[];
      setDevices(devicesData);
      setLoading(false);
    }, (error) => {
      console.error("Failed to fetch devices", error);
      setLoading(false);
      // Don't throw here to avoid crashing the app
    });

    // Fetch users mapping if admin
    let unsubUsers: () => void = () => {};
    if (user.role === 'admin') {
      const qUsers = query(collection(db, 'users'));
      unsubUsers = onSnapshot(qUsers, (snapshot) => {
        const mapping: Record<string, string> = {};
        snapshot.docs.forEach(doc => {
          const userData = doc.data();
          mapping[doc.id] = userData.name || userData.email || 'Unknown User';
        });
        setUsersMap(mapping);
      }, (error) => {
        console.error("Failed to fetch users for mapping", error);
      });
    }

    return () => {
      unsubscribe();
      unsubUsers();
    };
  }, [user]);

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'devices'), {
        name: formData.name,
        location: formData.location,
        height: parseInt(formData.height),
        depth: parseInt(formData.depth),
        syncInterval: parseInt(formData.syncInterval),
        status: 'active',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        connectionType: formData.connectionType,               // ← ADD
        ...(formData.devEUI ? { devEUI: formData.devEUI } : {}), // ← ADD (only if provided)
      });
      
      await logAction(user, 'Device Added', `Added device: ${formData.name} at ${formData.location}`);
      setFormData({ name: '', location: '', height: '', depth: '', syncInterval: '30', devEUI: '', connectionType: 'wifi' });

      setSuccess(true);
      setTimeout(() => {
        setIsModalOpen(false);
        setSuccess(false);
        setFormData({ name: '', location: '', height: '', depth: '', syncInterval: '30' });
      }, 1500);
    } catch (error) {
      console.error("Failed to add device", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDevice = async (id: string, name: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'devices', id));
      await logAction(user, 'Device Deleted', `Deleted device: ${name} (${id})`);
    } catch (error) {
      console.error("Failed to delete device", error);
    }
  };

  const filteredDevices = devices.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(search.toLowerCase()) || 
                         d.location.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) return <div className="p-8">Loading devices...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Device Management</h1>
          <p className="text-slate-400">Configure and monitor your bin hardware</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20"
        >
          <Plus size={18} />
          <span>Add New Device</span>
        </button>
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Register New Device"
      >
        {success ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="text-xl font-bold text-white">Device Registered!</h4>
            <p className="text-slate-400">The new bin has been successfully added to the system.</p>
          </div>
        ) : (
          <form onSubmit={handleAddDevice} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-300">Device Name</label>
                <input 
                  required 
                  type="text" 
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="e.g. Bin Zeta" 
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-300">Location</label>
                <input 
                  required 
                  type="text" 
                  value={formData.location}
                  onChange={(e) => setFormData({...formData, location: e.target.value})}
                  placeholder="e.g. East Plaza" 
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-300">Height (cm)</label>
                <input 
                  required 
                  type="number" 
                  value={formData.height}
                  onChange={(e) => setFormData({...formData, height: e.target.value})}
                  placeholder="100" 
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-300">Depth (cm)</label>
                <input 
                  required 
                  type="number" 
                  value={formData.depth}
                  onChange={(e) => setFormData({...formData, depth: e.target.value})}
                  placeholder="60" 
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600" 
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-300">Sync Interval (sec)</label>
              <select 
                value={formData.syncInterval}
                onChange={(e) => setFormData({...formData, syncInterval: e.target.value})}
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white"
              >
                <option value="30" className="bg-brand-surface">30 Seconds</option>
                <option value="60" className="bg-brand-surface">60 Seconds</option>
                <option value="300" className="bg-brand-surface">5 Minutes</option>
              </select>
              {/* Connection Type selector */}
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-300">Connection Type</label>
              <select
                value={formData.connectionType}
                onChange={(e) => setFormData({...formData, connectionType: e.target.value})}
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white"
              >
                <option value="wifi" className="bg-brand-surface">WiFi / 5G</option>
                <option value="lorawan" className="bg-brand-surface">LoRaWAN (TTN)</option>
                <option value="dingtek" className="bg-brand-surface">DingTek GS501</option>
              </select>
            </div>

            {/* DevEUI field — only shown for DingTek or LoRaWAN */}
            {(formData.connectionType === 'dingtek' || formData.connectionType === 'lorawan') && (
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-300">
                  Device EUI <span className="text-slate-500 font-normal">(printed on sensor label)</span>
                </label>
                <input
                  type="text"
                  value={formData.devEUI}
                  onChange={(e) => setFormData({...formData, devEUI: e.target.value.toUpperCase()})}
                  placeholder="e.g. A84041FFFF123456"
                  className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-brand-primary/20 text-white placeholder:text-slate-600 font-mono text-sm"
                />
                <p className="text-xs text-slate-500">
                  Found on the sticker on your DingTek device. Example: A84041FFFF123456
                </p>
              </div>
            )}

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
                {isSubmitting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Register Device'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Card>
        <div className="flex flex-col md:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input 
              type="text" 
              placeholder="Search by name or location..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:ring-2 focus:ring-brand-primary/20 transition-all outline-none placeholder:text-slate-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="text-slate-400" size={18} />
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-brand-primary/20"
            >
              <option value="all" className="bg-brand-surface">All Status</option>
              <option value="active" className="bg-brand-surface">Active</option>
              <option value="maintenance" className="bg-brand-surface">Maintenance</option>
              <option value="offline" className="bg-brand-surface">Offline</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10">
                <th className="pb-4 font-semibold text-slate-400 text-sm">Device Name</th>
                {user?.role === 'admin' && (
                  <th className="pb-4 font-semibold text-slate-400 text-sm">Owner</th>
                )}
                <th className="pb-4 font-semibold text-slate-400 text-sm">Location</th>
                <th className="pb-4 font-semibold text-slate-400 text-sm">Height</th>
                <th className="pb-4 font-semibold text-slate-400 text-sm">Depth</th>
                <th className="pb-4 font-semibold text-slate-400 text-sm">Sync Interval</th>
                <th className="pb-4 font-semibold text-slate-400 text-sm">Status</th>
                <th className="pb-4 font-semibold text-slate-400 text-sm text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredDevices.map((device) => (
                <tr key={device.id} className="group hover:bg-white/5 transition-colors">
                  <td className="py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-white/5 rounded flex items-center justify-center text-slate-400">
                        <Smartphone size={16} />
                      </div>
                      <div>
                        <p className="font-medium text-white">{device.name}</p>
                        <p className="text-xs text-slate-500">{device.id}</p>
                      </div>
                    </div>
                  </td>
                  {user?.role === 'admin' && (
                    <td className="py-4">
                      <div className="text-sm text-slate-300">
                        {usersMap[device.ownerId] || (device.ownerId === user.uid ? 'You (Admin)' : 'Unknown')}
                      </div>
                    </td>
                  )}
                  <td className="py-4">
                    <div className="flex items-center gap-1.5 text-sm text-slate-300">
                      <MapPin size={14} className="text-slate-500" />
                      {device.location}
                    </div>
                  </td>
                  <td className="py-4">
                    <div className="flex items-center gap-1.5 text-sm text-slate-300">
                      <Maximize2 size={14} className="text-slate-500" />
                      {device.height} cm
                    </div>
                  </td>
                  <td className="py-4">
                    <div className="flex items-center gap-1.5 text-sm text-slate-300">
                      <Maximize2 size={14} className="text-slate-500" />
                      {device.depth} cm
                    </div>
                  </td>
                  <td className="py-4 text-sm text-slate-300">{device.syncInterval}s</td>
                  <td className="py-4">
                    <span className={cn(
                      "px-2.5 py-1 rounded-full text-xs font-medium",
                      device.status === 'active' ? "bg-emerald-500/10 text-emerald-400" :
                      device.status === 'maintenance' ? "bg-amber-500/10 text-amber-400" :
                      "bg-white/10 text-slate-400"
                    )}>
                      {device.status.charAt(0).toUpperCase() + device.status.slice(1)}
                    </span>
                  </td>
                  <td className="py-4 text-right">
                    <button 
                      onClick={() => handleDeleteDevice(device.id, device.name)}
                      className="p-2 text-slate-500 hover:text-rose-500 transition-colors"
                      title="Delete Device"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredDevices.length === 0 && (
            <div className="py-12 text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search size={24} className="text-slate-600" />
              </div>
              <p className="text-slate-400 font-medium">No devices found matching your criteria</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
