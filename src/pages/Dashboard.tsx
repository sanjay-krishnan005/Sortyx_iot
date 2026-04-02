import React, { useEffect, useState } from 'react';
import { 
  Smartphone, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  Clock,
  Bell
} from 'lucide-react';
import { StatCard, Card } from '../components/Card';
import { 
  Chart as ChartJS, 
  CategoryScale, 
  LinearScale, 
  PointElement, 
  LineElement, 
  Title, 
  Tooltip, 
  Legend, 
  ArcElement,
  Filler
} from 'chart.js';
import { Line, Pie } from 'react-chartjs-2';
import { db } from '../firebase';
import { collection, onSnapshot, query, orderBy, limit, where } from 'firebase/firestore';
import { DashboardStats, Telemetry, Device, Alert } from '../types';
import { useAuth } from '../context/AuthContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalDevices: 0,
    activeDevices: 0,
    fullBins: 0,
    avgFillLevel: 0,
    alertsToday: 0
  });
  const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
  const [loading, setLoading] = useState(true);

  const [deviceStats, setDeviceStats] = useState({ active: 0, maintenance: 0, offline: 0 });

  useEffect(() => {
    if (!user) return;

    // Listen to devices for stats
    let qDevices = collection(db, 'devices') as any;
    if (user.role !== 'admin') {
      qDevices = query(collection(db, 'devices'), where('ownerId', '==', user.uid));
    }

    const unsubDevices = onSnapshot(qDevices, (snapshot: any) => {
      const devices = snapshot.docs.map((doc: any) => doc.data() as Device);
      const total = devices.length;
      const active = devices.filter((d: any) => d.status === 'active').length;
      const maintenance = devices.filter((d: any) => d.status === 'maintenance').length;
      const offline = devices.filter((d: any) => d.status === 'offline').length;
      
      setStats(prev => ({
        ...prev,
        totalDevices: total,
        activeDevices: active
      }));
      setDeviceStats({ active, maintenance, offline });
    }, (error) => {
      console.error("Failed to fetch devices for stats", error);
      // Don't throw here to avoid crashing the app
    });

    // Listen to alerts for stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let qAlerts = collection(db, 'alerts') as any;
    if (user.role !== 'admin') {
      qAlerts = query(collection(db, 'alerts'), where('ownerId', '==', user.uid));
    }

    const unsubAlerts = onSnapshot(qAlerts, (snapshot: any) => {
      const alerts = snapshot.docs.map((doc: any) => doc.data() as Alert);
      const full = alerts.filter((a: any) => a.type === 'Full' && a.status === 'open').length;
      const todayAlerts = alerts.filter((a: any) => new Date(a.time) >= today).length;

      setStats(prev => ({
        ...prev,
        fullBins: full,
        alertsToday: todayAlerts
      }));
    }, (error) => {
      console.error("Failed to fetch alerts for stats", error);
      // Don't throw here to avoid crashing the app
    });

    // Listen to telemetry for trends
    let qTelemetry = query(collection(db, 'telemetry'), orderBy('timestamp', 'desc'), limit(24));
    if (user.role !== 'admin') {
      qTelemetry = query(
        collection(db, 'telemetry'), 
        where('ownerId', '==', user.uid),
        orderBy('timestamp', 'desc'), 
        limit(24)
      );
    }

    const unsubTelemetry = onSnapshot(qTelemetry, (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Telemetry).reverse();
      setTelemetry(data);
      
      if (data.length > 0) {
        const avgFill = Math.round(data.reduce((acc, curr) => acc + curr.fillLevel, 0) / data.length);
        setStats(prev => ({
          ...prev,
          avgFillLevel: avgFill
        }));
      } else {
        setStats(prev => ({
          ...prev,
          avgFillLevel: 0
        }));
      }
      setLoading(false);
    }, (error) => {
      console.error("Telemetry fetch failed", error);
      setLoading(false);
      // Don't throw here to avoid crashing the app
    });

    return () => {
      unsubDevices();
      unsubAlerts();
      unsubTelemetry();
    };
  }, [user]);

  if (loading) return <div className="p-8">Loading dashboard...</div>;

  const lineData = {
    labels: telemetry.map(t => new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
    datasets: [
      {
        label: 'Fill Level (%)',
        data: telemetry.map(t => t.fillLevel),
        borderColor: '#7c3aed',
        backgroundColor: 'rgba(124, 58, 237, 0.1)',
        fill: true,
        tension: 0.4,
      }
    ]
  };

  const pieData = {
    labels: ['Active', 'Maintenance', 'Offline'],
    datasets: [
      {
        data: [deviceStats.active, deviceStats.maintenance, deviceStats.offline],
        backgroundColor: [
          '#10b981',
          '#f59e0b',
          '#f43f5e',
        ],
        borderWidth: 0,
      }
    ]
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">System Overview</h1>
          <p className="text-slate-400">Real-time status of your smart bin network</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-400 bg-white/5 px-4 py-2 rounded-lg border border-white/10 shadow-sm">
          <Clock size={16} />
          <span>Last updated: {new Date().toLocaleTimeString()}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatCard 
          title="Total Devices" 
          value={stats?.totalDevices || 0} 
          icon={<Smartphone size={24} />} 
          trend={{ value: 12, isUp: true }}
          colorClass="text-brand-primary bg-brand-primary/10"
        />
        <StatCard 
          title="Active Now" 
          value={stats?.activeDevices || 0} 
          icon={<Activity size={24} />} 
          colorClass="text-emerald-400 bg-emerald-400/10"
        />
        <StatCard 
          title="Full Bins" 
          value={stats?.fullBins || 0} 
          icon={<AlertTriangle size={24} />} 
          colorClass="text-rose-400 bg-rose-400/10"
        />
        <StatCard 
          title="Avg Fill Level" 
          value={`${stats?.avgFillLevel || 0}%`} 
          icon={<CheckCircle2 size={24} />} 
          colorClass="text-amber-400 bg-amber-400/10"
        />
        <StatCard 
          title="Alerts Today" 
          value={stats?.alertsToday || 0} 
          icon={<Bell size={24} />} 
          colorClass="text-brand-accent bg-brand-accent/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" title="Fill Level Trends" subtitle="Average fill level across all active devices (24h)">
          <div className="h-[300px]">
            <Line 
              data={lineData} 
              options={{ 
                maintainAspectRatio: false, 
                plugins: { 
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#240046',
                    titleColor: '#fff',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1
                  }
                },
                scales: {
                  y: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#94a3b8' }
                  },
                  x: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#94a3b8' }
                  }
                }
              }} 
            />
          </div>
        </Card>
        <Card title="Device Status" subtitle="Distribution of device connectivity">
          <div className="h-[300px] flex items-center justify-center">
            <Pie 
              data={pieData} 
              options={{ 
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    labels: { color: '#cbd5e1' }
                  }
                }
              }} 
            />
          </div>
        </Card>
      </div>
    </div>
  );
};
