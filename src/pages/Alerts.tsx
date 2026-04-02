import React, { useEffect, useState } from 'react';
import { Bell, AlertCircle, Info, CheckCircle, Filter, Calendar, Smartphone, X, Search } from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, query, orderBy, doc, updateDoc, where } from 'firebase/firestore';
import { Alert } from '../types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

export const Alerts: React.FC = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (!user) return;

    let q = query(collection(db, 'alerts'), orderBy('time', 'desc'));
    if (user.role !== 'admin') {
      q = query(collection(db, 'alerts'), where('ownerId', '==', user.uid), orderBy('time', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const alertsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Alert[];
      setAlerts(alertsData);
      setLoading(false);
    }, (error) => {
      console.error("Failed to fetch alerts", error);
      setLoading(false);
      // Don't throw here to avoid crashing the app
    });

    return () => unsubscribe();
  }, [user]);

  const handleResolve = async (id: string) => {
    try {
      await updateDoc(doc(db, 'alerts', id), {
        status: 'resolved'
      });
    } catch (error) {
      console.error("Failed to resolve alert", error);
    }
  };

  const handleViewDetails = (alert: Alert) => {
    setSelectedAlert(alert);
    setIsModalOpen(true);
  };

  const filteredAlerts = alerts.filter(a => {
    const matchesSeverity = severityFilter === 'all' || a.severity === severityFilter;
    const matchesSearch = a.device.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         a.type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSeverity && matchesSearch;
  });

  if (loading) return <div className="p-8">Loading alerts...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-2xl font-bold text-white">System Alerts</h1>
        <p className="text-slate-400">Monitor and manage critical system notifications</p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-4 mb-8">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search alerts by device or type..." 
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:ring-2 focus:ring-brand-primary/20 transition-all outline-none text-white placeholder:text-slate-600"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
            <Filter size={16} className="text-slate-500" />
            <select 
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-transparent text-sm outline-none font-medium text-white"
            >
              <option value="all" className="bg-brand-surface">All Severities</option>
              <option value="critical" className="bg-brand-surface">Critical</option>
              <option value="warning" className="bg-brand-surface">Warning</option>
              <option value="info" className="bg-brand-surface">Info</option>
            </select>
          </div>
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white">
            <Calendar size={16} className="text-slate-500" />
            <span className="text-sm font-medium">Last 7 Days</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white">
            <Smartphone size={16} className="text-slate-500" />
            <span className="text-sm font-medium">All Devices</span>
          </div>
        </div>

        <div className="space-y-4">
          {filteredAlerts.map((alert) => (
            <div 
              key={alert.id} 
              className={cn(
                "p-4 rounded-xl border flex items-start gap-4 transition-all hover:bg-white/5",
                alert.severity === 'critical' ? "bg-rose-500/5 border-rose-500/20" :
                alert.severity === 'warning' ? "bg-amber-500/5 border-amber-500/20" :
                "bg-brand-primary/5 border-brand-primary/20"
              )}
            >
              <div className={cn(
                "p-2 rounded-lg",
                alert.severity === 'critical' ? "bg-rose-500/20 text-rose-400" :
                alert.severity === 'warning' ? "bg-amber-500/20 text-amber-400" :
                "bg-brand-primary/20 text-brand-primary"
              )}>
                {alert.severity === 'critical' ? <AlertCircle size={20} /> :
                 alert.severity === 'warning' ? <Bell size={20} /> :
                 <Info size={20} />}
              </div>
              
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-bold text-white">{alert.type} Alert: {alert.device}</h4>
                  <span className="text-xs text-slate-500">{new Date(alert.time).toLocaleString()}</span>
                </div>
                <p className="text-sm text-slate-400 mb-3">
                  {alert.type === 'Full' ? `Device ${alert.device} has reached critical fill level (>90%). Immediate collection required.` :
                   alert.type === 'Battery' ? `Battery level for ${alert.device} is low (<15%). Schedule maintenance.` :
                   `Device ${alert.device} has stopped sending telemetry data.`}
                </p>
                <div className="flex items-center justify-between">
                  <span className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                    alert.status === 'open' ? "bg-rose-500/20 text-rose-400" : "bg-emerald-500/20 text-emerald-400"
                  )}>
                    {alert.status}
                  </span>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => handleViewDetails(alert)}
                      className="text-sm font-semibold text-slate-400 hover:text-white transition-colors"
                    >
                      View Details
                    </button>
                    {alert.status === 'open' && (
                      <button 
                        onClick={() => handleResolve(alert.id)}
                        className="text-sm font-semibold text-brand-primary hover:text-brand-primary/80 transition-colors"
                      >
                        Mark as Resolved
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {filteredAlerts.length === 0 && (
            <div className="py-12 text-center">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={24} className="text-emerald-500/40" />
              </div>
              <p className="text-slate-500 font-medium">No active alerts found</p>
            </div>
          )}
        </div>
      </Card>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Alert Details"
      >
        {selectedAlert && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 p-4 bg-white/5 rounded-xl border border-white/10">
              <div className={cn(
                "p-3 rounded-lg",
                selectedAlert.severity === 'critical' ? "bg-rose-500/20 text-rose-400" :
                selectedAlert.severity === 'warning' ? "bg-amber-500/20 text-amber-400" :
                "bg-brand-primary/20 text-brand-primary"
              )}>
                {selectedAlert.severity === 'critical' ? <AlertCircle size={24} /> :
                 selectedAlert.severity === 'warning' ? <Bell size={24} /> :
                 <Info size={24} />}
              </div>
              <div>
                <h4 className="text-lg font-bold text-white">{selectedAlert.type} Alert</h4>
                <p className="text-sm text-slate-400">{selectedAlert.device}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <p className="text-xs text-slate-500 uppercase font-bold mb-1">Status</p>
                <span className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                  selectedAlert.status === 'open' ? "bg-rose-500/20 text-rose-400" : "bg-emerald-500/20 text-emerald-400"
                )}>
                  {selectedAlert.status}
                </span>
              </div>
              <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                <p className="text-xs text-slate-500 uppercase font-bold mb-1">Time</p>
                <p className="text-sm text-white font-medium">{new Date(selectedAlert.time).toLocaleString()}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-slate-500 uppercase font-bold">Description</p>
              <p className="text-sm text-slate-300 leading-relaxed">
                {selectedAlert.type === 'Full' ? `The smart bin "${selectedAlert.device}" has reached its maximum capacity. This requires immediate attention from the waste management team to prevent overflow and maintain hygiene standards.` :
                 selectedAlert.type === 'Battery' ? `The sensor battery for "${selectedAlert.device}" is critically low. Please schedule a maintenance visit to replace the battery and ensure continuous monitoring.` :
                 `The system has lost connection with "${selectedAlert.device}". This could be due to network issues or hardware failure. Please check the device's physical status.`}
              </p>
            </div>

            <div className="pt-4">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="w-full py-2 bg-white/5 border border-white/10 rounded-lg font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
