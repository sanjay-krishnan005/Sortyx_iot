import React from 'react';
import { 
  LayoutDashboard, 
  Smartphone, 
  Activity, 
  Bell, 
  FileText, 
  Settings, 
  ChevronLeft, 
  ChevronRight,
  LogOut,
  User,
  Sparkles
} from 'lucide-react';
import { cn } from '../lib/utils';

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (val: boolean) => void;
  activeTab: string;
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { id: 'devices', label: 'Devices', icon: Smartphone, path: '/devices' },
  { id: 'monitoring', label: 'Monitoring', icon: Activity, path: '/monitoring' },
  { id: 'ai', label: 'Sortyx AI', icon: Sparkles, path: '/ai' },
  { id: 'alerts', label: 'Alerts', icon: Bell, path: '/alerts' },
  { id: 'reports', label: 'Reports', icon: FileText, path: '/reports' },
  { id: 'admin', label: 'Admin Panel', icon: Settings, path: '/admin' },
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, setCollapsed, activeTab }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const filteredMenuItems = menuItems.filter(item => {
    if (item.id === 'admin') return user?.role === 'admin';
    return true;
  });

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 h-screen bg-brand-purple text-slate-300 transition-all duration-300 z-50 flex flex-col border-r border-white/5",
        collapsed ? "w-20" : "w-64"
      )}
    >
      <div className="p-6 flex items-center justify-center">
        {/* Show full banner when expanded; show compact mark when collapsed */}
        {collapsed ? (
          <Logo variant="mark" />
        ) : (
          <Logo variant="full" className="w-full max-w-[160px] h-10 object-contain" showText={false} />
        )}
      </div>

      <nav className="flex-1 px-3 mt-4 space-y-1">
        {filteredMenuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.path)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all group relative",
              activeTab === item.id 
                ? "bg-white/10 text-white shadow-lg shadow-black/20" 
                : "hover:bg-white/5 hover:text-white"
            )}
          >
            {activeTab === item.id && (
              <div className="absolute left-0 w-1 h-6 bg-brand-accent rounded-r-full" />
            )}
            <item.icon size={20} className={cn(activeTab === item.id ? "text-brand-accent" : "text-slate-400 group-hover:text-white")} />
            {!collapsed && <span className="font-medium">{item.label}</span>}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-white/5 space-y-2">
        <button 
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-rose-500/10 hover:text-rose-500 transition-colors text-slate-400"
        >
          <LogOut size={20} />
          {!collapsed && <span className="font-medium">Logout</span>}
        </button>
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-white/5 transition-colors"
        >
          {collapsed ? <ChevronRight size={20} /> : <><ChevronLeft size={20} /> <span>Collapse</span></>}
        </button>
      </div>
    </aside>
  );
};

