import React, { useEffect, useState } from 'react';
import { Battery, Trash2, MapPin, Clock } from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, query, orderBy, limit, where } from 'firebase/firestore';
import { Device, Telemetry } from '../types';
import { Card } from '../components/Card';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

interface MonitoringCardProps {
  device: Device;
  telemetry: Telemetry | null;
}

const MonitoringCard: React.FC<MonitoringCardProps> = ({ device, telemetry }) => {
  if (!telemetry) return (
    <Card className="hover:bg-brand-surface/60 transition-all group opacity-60">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="font-bold text-white group-hover:text-brand-primary transition-colors">{device.name}</h3>
          <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
            <MapPin size={12} />
            {device.location}
          </div>
        </div>
        <div className={cn(
          "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider",
          device.status === 'active' ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-slate-400"
        )}>
          {device.status}
        </div>
      </div>
      <div className="py-8 text-center text-slate-500 text-sm italic">
        No telemetry data available
      </div>
    </Card>
  );

  const getFillColor = (level: number) => {
    if (level < 50) return "bg-emerald-500";
    if (level < 80) return "bg-amber-500";
    return "bg-rose-500";
  };

  return (
    <Card className="hover:bg-brand-surface/60 transition-all group">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="font-bold text-white group-hover:text-brand-primary transition-colors">{device.name}</h3>
          <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
            <MapPin size={12} />
            {device.location}
          </div>
        </div>
        <div className={cn(
          "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider",
          device.status === 'active' ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-slate-400"
        )}>
          {device.status}
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex justify-between items-end mb-2">
            <span className="text-sm font-medium text-slate-400 flex items-center gap-2">
              <Trash2 size={16} className="text-slate-500" />
              Fill Level
            </span>
            <span className="text-lg font-bold text-white">{telemetry.fillLevel}%</span>
          </div>
          <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden">
            <div 
              className={cn("h-full transition-all duration-1000 shadow-[0_0_8px_rgba(0,0,0,0.3)]", getFillColor(telemetry.fillLevel))}
              style={{ width: `${telemetry.fillLevel}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Battery</p>
            <div className="flex items-center gap-2">
              <Battery size={14} className={cn(telemetry.batteryLevel < 20 ? "text-rose-500" : "text-emerald-500")} />
              <span className="text-sm font-semibold text-slate-300">{telemetry.batteryLevel}%</span>
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Last Update</p>
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-slate-500" />
              <span className="text-sm font-semibold text-slate-300">
                {new Date(telemetry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};

export const Monitoring: React.FC = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [telemetryMap, setTelemetryMap] = useState<Record<string, Telemetry>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    let qDevices = collection(db, 'devices') as any;
    if (user.role !== 'admin') {
      qDevices = query(collection(db, 'devices'), where('ownerId', '==', user.uid));
    }

    const unsubDevices = onSnapshot(qDevices, (snapshot: any) => {
      const devicesData = snapshot.docs.map((doc: any) => ({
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

    let qTelemetry = collection(db, 'telemetry') as any;
    if (user.role !== 'admin') {
      qTelemetry = query(collection(db, 'telemetry'), where('ownerId', '==', user.uid));
    }

    const unsubTelemetry = onSnapshot(qTelemetry, (snapshot: any) => {
      const newMap: Record<string, Telemetry> = {};
      snapshot.docs.forEach((doc: any) => {
        const data = doc.data() as Telemetry;
        // Keep only the latest telemetry for each device
        if (!newMap[data.deviceId] || new Date(data.timestamp) > new Date(newMap[data.deviceId].timestamp)) {
          newMap[data.deviceId] = data;
        }
      });
      setTelemetryMap(prev => ({ ...prev, ...newMap }));
    }, (error) => {
      console.error("Failed to fetch telemetry", error);
      // Don't throw here to avoid crashing the app
    });

    return () => {
      unsubDevices();
      unsubTelemetry();
    };
  }, [user]);

  if (loading) return <div className="p-8">Loading monitoring data...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Live Monitoring</h1>
          <p className="text-slate-400">Real-time sensor data from all connected devices</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {devices.map(device => (
          <MonitoringCard 
            key={device.id} 
            device={device} 
            telemetry={telemetryMap[device.id] || null} 
          />
        ))}
      </div>
    </div>
  );
};
