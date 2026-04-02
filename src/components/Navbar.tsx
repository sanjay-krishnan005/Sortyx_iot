import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, User, Menu, AlertCircle, Info, X, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { Alert } from '../types';
import { cn } from '../lib/utils';
import { Link, useNavigate } from 'react-router-dom';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  useEffect(() => {
    if (!user) return;

    let q = query(
      collection(db, 'alerts'), 
      where('status', '==', 'open'),
      orderBy('time', 'desc')
    );

    if (user.role !== 'admin') {
      q = query(
        collection(db, 'alerts'), 
        where('status', '==', 'open'),
        where('ownerId', '==', user.uid),
        orderBy('time', 'desc')
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const alertsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Alert[];
      setAlerts(alertsData);
    }, (error) => {
      console.error("Failed to fetch alerts", error);
    });

    return () => unsubscribe();
  }, [user]);

  // Click away listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  return (
    <header className="h-16 bg-brand-purple/80 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-8 sticky top-0 z-40">
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search devices, alerts, reports..." 
            className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:ring-2 focus:ring-brand-primary/20 transition-all outline-none placeholder:text-slate-500"
          />
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="relative" ref={notificationRef}>
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className={cn(
              "relative p-2 text-slate-400 hover:bg-white/5 rounded-full transition-colors",
              showNotifications && "bg-white/10 text-white"
            )}
            title="Notifications"
          >
            <Bell size={20} />
            {alerts.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-brand-purple"></span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-3 w-80 bg-brand-surface border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200">
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/5">
                <h4 className="font-bold text-white flex items-center gap-2">
                  <Bell size={16} className="text-brand-primary" />
                  Notifications
                </h4>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded-full font-bold uppercase">
                    {alerts.length} New
                  </span>
                  <button 
                    onClick={() => setShowNotifications(false)}
                    className="p-1 hover:bg-white/10 rounded-md text-slate-500 hover:text-white transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              
              <div className="max-h-96 overflow-y-auto custom-scrollbar">
                {alerts.length > 0 ? (
                  alerts.map((alert) => (
                    <div 
                      key={alert.id} 
                      onClick={() => {
                        setShowNotifications(false);
                        navigate('/alerts');
                      }}
                      className="p-4 border-b border-white/5 flex items-start gap-3 hover:bg-white/5 transition-colors cursor-pointer group"
                    >
                      <div className={cn(
                        "p-1.5 rounded-lg shrink-0 transition-transform group-hover:scale-110",
                        alert.severity === 'critical' ? "bg-rose-500/20 text-rose-400" : "bg-amber-500/20 text-amber-400"
                      )}>
                        {alert.severity === 'critical' ? <AlertCircle size={16} /> : <Info size={16} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate group-hover:text-brand-primary transition-colors">
                          {alert.type} Alert: {alert.device}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
                          {new Date(alert.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center">
                    <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Bell size={20} className="text-slate-600" />
                    </div>
                    <p className="text-sm text-slate-500 font-medium">No new notifications</p>
                  </div>
                )}
              </div>
              
              <button 
                onClick={() => {
                  setShowNotifications(false);
                  navigate('/alerts');
                }}
                className="w-full p-3 text-center text-xs font-bold text-brand-primary hover:bg-brand-primary/5 transition-colors border-t border-white/5"
              >
                View All Alerts
              </button>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3 pl-6 border-l border-white/10 relative group/user">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-white">{user?.name || 'User'}</p>
            <p className="text-xs text-slate-400 capitalize">{user?.role || 'Guest'}</p>
          </div>
          <div className="w-10 h-10 bg-brand-primary/20 rounded-full flex items-center justify-center text-brand-primary border border-brand-primary/30 overflow-hidden">
            {user?.photoURL ? (
              <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <User size={20} />
            )}
          </div>
          
          {/* User Dropdown */}
          <div className="absolute right-0 top-full mt-2 w-48 bg-brand-surface border border-white/10 rounded-xl shadow-2xl opacity-0 invisible group-hover/user:opacity-100 group-hover/user:visible transition-all duration-200 z-50 overflow-hidden">
            <div className="p-3 border-b border-white/5 bg-white/5 sm:hidden">
              <p className="text-sm font-semibold text-white">{user?.name}</p>
              <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
            </div>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-4 py-3 text-sm text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogIn size={16} className="rotate-180" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
