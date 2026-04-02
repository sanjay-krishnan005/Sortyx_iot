export interface Device {
  id: string;
  name: string;
  location: string;
  height: number;
  depth: number;
  syncInterval: number;
  status: 'active' | 'maintenance' | 'offline';
  ownerId: string;
}

export interface Telemetry {
  deviceId: string;
  timestamp: string;
  fillLevel: number;
  batteryLevel: number;
  temperature: number;
  ownerId: string;
}

export interface Alert {
  id: string;
  time: string;
  device: string;
  deviceId: string;
  type: 'Full' | 'Battery' | 'Offline';
  severity: 'critical' | 'warning' | 'info';
  status: 'open' | 'resolved';
  ownerId: string;
}

export type UserRole = 'admin' | 'customer';

export interface User {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  photoURL?: string;
  createdAt: string;
}

export interface Log {
  id: string;
  action: string;
  user: string;
  userId: string;
  time: string;
  details?: string;
}

export interface DashboardStats {
  totalDevices: number;
  activeDevices: number;
  fullBins: number;
  avgFillLevel: number;
  alertsToday: number;
}

export interface ReportData {
  deviceId: string;
  summary: {
    avgFill: number;
    maxFill: number;
    minFill: number;
  };
  history: Telemetry[];
}
