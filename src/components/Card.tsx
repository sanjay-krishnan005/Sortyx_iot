import React from 'react';
import { cn } from '../lib/utils';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
}

export const Card: React.FC<CardProps> = ({ children, className, title, subtitle }) => {
  return (
    <div className={cn("bg-brand-surface/40 backdrop-blur-sm rounded-xl shadow-xl border border-white/5 overflow-hidden", className)}>
      {(title || subtitle) && (
        <div className="px-6 py-4 border-b border-white/5 bg-white/5">
          {title && <h3 className="text-lg font-semibold text-white">{title}</h3>}
          {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
        </div>
      )}
      <div className="p-6">
        {children}
      </div>
    </div>
  );
};

export const StatCard: React.FC<{
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; isUp: boolean };
  colorClass?: string;
}> = ({ title, value, icon, trend, colorClass = "text-brand-primary bg-brand-primary/10" }) => {
  return (
    <Card className="hover:bg-brand-surface/60 transition-all duration-300">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-400 mb-1">{title}</p>
          <h4 className="text-2xl font-bold text-white">{value}</h4>
          {trend && (
            <div className={cn("flex items-center mt-2 text-xs font-medium", trend.isUp ? "text-emerald-400" : "text-rose-400")}>
              <span>{trend.isUp ? '↑' : '↓'} {trend.value}%</span>
              <span className="ml-1 text-slate-500 font-normal">vs last month</span>
            </div>
          )}
        </div>
        <div className={cn("p-3 rounded-lg", colorClass)}>
          {icon}
        </div>
      </div>
    </Card>
  );
};
