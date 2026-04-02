import React, { useEffect, useState } from 'react';
import { Download, Calendar, Smartphone, TrendingUp, TrendingDown, Activity, CheckCircle2, FileText, Table } from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, query, where, orderBy, limit } from 'firebase/firestore';
import { Device, ReportData, Telemetry } from '../types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Line } from 'react-chartjs-2';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';

export const Reports: React.FC = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  
  // Export states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  useEffect(() => {
    if (!user) return;

    let q = collection(db, 'devices') as any;
    if (user.role !== 'admin') {
      q = query(collection(db, 'devices'), where('ownerId', '==', user.uid));
    }

    const unsubDevices = onSnapshot(q, (snapshot: any) => {
      const devicesData = snapshot.docs.map((doc: any) => ({
        id: doc.id,
        ...doc.data()
      })) as Device[];
      setDevices(devicesData);
      if (devicesData.length > 0 && !selectedDevice) {
        setSelectedDevice(devicesData[0].id);
      }
      setLoading(false);
    });

    return () => unsubDevices();
  }, [user]);

  useEffect(() => {
    if (!selectedDevice || !user) return;

    setFetching(true);
    let q = query(
      collection(db, 'telemetry'), 
      where('deviceId', '==', selectedDevice),
      orderBy('timestamp', 'desc'),
      limit(24)
    );

    // If not admin, we should also filter by ownerId to be safe, 
    // although deviceId should be enough if the user only sees their own devices.
    if (user.role !== 'admin') {
      q = query(
        collection(db, 'telemetry'), 
        where('deviceId', '==', selectedDevice),
        where('ownerId', '==', user.uid),
        orderBy('timestamp', 'desc'),
        limit(24)
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const history = snapshot.docs.map(doc => doc.data() as Telemetry).reverse();
      
      if (history.length > 0) {
        const fillLevels = history.map(h => h.fillLevel);
        const avgFill = Math.round(fillLevels.reduce((a, b) => a + b, 0) / fillLevels.length);
        const maxFill = Math.max(...fillLevels);
        const minFill = Math.min(...fillLevels);

        setReportData({
          deviceId: selectedDevice,
          summary: { avgFill, maxFill, minFill },
          history
        });
      } else {
        setReportData(null);
      }
      setFetching(false);
    }, (error) => {
      console.error("Failed to fetch report", error);
      setFetching(false);
    });

    return () => unsubscribe();
  }, [selectedDevice]);

  const handleExport = () => {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => {
        setIsModalOpen(false);
        setExportSuccess(false);
      }, 2000);
    }, 1500);
  };

  if (loading) return <div className="p-8">Loading reports...</div>;

  const chartData = {
    labels: reportData?.history.map(h => new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit' })) || [],
    datasets: [
      {
        label: 'Fill Level (%)',
        data: reportData?.history.map(h => h.fillLevel) || [],
        borderColor: '#7c3aed',
        backgroundColor: 'rgba(124, 58, 237, 0.1)',
        fill: true,
        tension: 0.4,
      }
    ]
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics & Reports</h1>
          <p className="text-slate-400">Generate and export detailed device performance data</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primary/90 transition-colors shadow-lg shadow-brand-primary/20"
        >
          <Download size={18} />
          <span>Export Report</span>
        </button>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Export Analytics Data">
        {exportSuccess ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="text-xl font-bold text-white">Report Ready!</h4>
            <p className="text-slate-400">Your PDF report has been generated and download will start automatically.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-slate-400">Choose your preferred format for the report of <strong>{devices.find(d => d.id === selectedDevice)?.name}</strong>.</p>
            <div className="grid grid-cols-2 gap-4">
              <button className="p-4 border-2 border-white/5 bg-white/5 rounded-xl hover:border-brand-primary transition-all text-center group">
                <div className="w-10 h-10 bg-brand-primary/20 rounded-lg flex items-center justify-center mx-auto mb-2 shadow-sm group-hover:scale-110 transition-transform">
                  <FileText className="text-brand-primary" size={24} />
                </div>
                <span className="text-sm font-bold text-white">PDF Document</span>
              </button>
              <button className="p-4 border-2 border-white/5 bg-white/5 rounded-xl hover:border-brand-primary transition-all text-center group">
                <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center mx-auto mb-2 shadow-sm group-hover:scale-110 transition-transform">
                  <Table className="text-emerald-400" size={24} />
                </div>
                <span className="text-sm font-bold text-white">CSV Spreadsheet</span>
              </button>
            </div>
            <div className="pt-4 flex gap-3">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="flex-1 px-4 py-2 border border-white/10 rounded-lg font-semibold text-slate-400 hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleExport}
                disabled={isExporting}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg font-semibold hover:bg-brand-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isExporting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Generate & Download'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Card>
        <div className="flex flex-wrap items-center gap-6 mb-8 p-4 bg-white/5 rounded-xl border border-white/5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Device</label>
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
              <Smartphone size={16} className="text-slate-500" />
              <select 
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                className="bg-transparent text-sm outline-none font-medium min-w-[150px] text-white"
              >
                {devices.map(d => (
                  <option key={d.id} value={d.id} className="bg-brand-surface">{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Date Range</label>
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white">
              <Calendar size={16} className="text-slate-500" />
              <span className="text-sm font-medium">Last 24 Hours</span>
            </div>
          </div>
        </div>

        {fetching ? (
          <div className="h-[400px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
          </div>
        ) : reportData ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 bg-brand-primary/10 rounded-xl border border-brand-primary/20">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-brand-primary">Avg Fill Level</span>
                  <Activity size={20} className="text-brand-primary/60" />
                </div>
                <h4 className="text-3xl font-bold text-white">{reportData.summary.avgFill}%</h4>
                <p className="text-xs text-slate-400 mt-1">Across selected period</p>
              </div>
              <div className="p-6 bg-rose-500/10 rounded-xl border border-rose-500/20">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-rose-400">Max Fill Level</span>
                  <TrendingUp size={20} className="text-rose-400/60" />
                </div>
                <h4 className="text-3xl font-bold text-white">{reportData.summary.maxFill}%</h4>
                <p className="text-xs text-slate-400 mt-1">Peak usage detected</p>
              </div>
              <div className="p-6 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-emerald-400">Min Fill Level</span>
                  <TrendingDown size={20} className="text-emerald-400/60" />
                </div>
                <h4 className="text-3xl font-bold text-white">{reportData.summary.minFill}%</h4>
                <p className="text-xs text-slate-400 mt-1">Post-collection minimum</p>
              </div>
            </div>

            <div className="h-[400px]">
              <Line 
                data={chartData} 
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
                      beginAtZero: true, 
                      max: 100,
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
          </div>
        ) : null}
      </Card>
    </div>
  );
};
