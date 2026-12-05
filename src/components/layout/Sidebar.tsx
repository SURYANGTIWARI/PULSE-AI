import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, 
  Terminal, 
  TrendingUp, 
  BarChart3, 
  Newspaper, 
  History, 
  RotateCcw, 
  Briefcase, 
  Eye, 
  Cpu, 
  Settings, 
  ChevronLeft, 
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggle }) => {
  // 11 Core Functional Routes matching user specifications
  const navItems = [
    { to: '/', label: 'Landing Page', icon: Home, exact: true },
    { to: '/terminal', label: 'Live Forecast Terminal', icon: Terminal },
    { to: '/markets', label: 'Market Overview', icon: TrendingUp },
    { to: '/analytics', label: 'AI Analytics & Cones', icon: BarChart3 },
    { to: '/news', label: 'News Sentiment', icon: Newspaper },
    { to: '/history', label: 'Prediction Audit Ledger', icon: History },
    { to: '/backtesting', label: 'Backtesting Replay', icon: RotateCcw },
    { to: '/paper-trading', label: 'Paper Trading Ledger', icon: Briefcase },
    { to: '/watchlist', label: 'Institutional Watchlist', icon: Eye },
    { to: '/models', label: 'Model Calibration', icon: Cpu },
    { to: '/settings', label: 'Settings & Alerts', icon: Settings },
  ];

  return (
    <aside
      className={`h-screen bg-charcoal border-r border-charcoal-border flex flex-col justify-between transition-all duration-300 z-30 select-none ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex-shrink-0 flex items-center justify-between px-4 border-b border-charcoal-border">
        {!isCollapsed && (
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center font-bold text-obsidian text-sm shadow-gold-glow">
              P
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-wider gold-gradient-text">
                PULSE <span className="text-silver">AI</span>
              </span>
              <span className="text-[9px] font-mono text-silver-muted block -mt-0.5">
                NSE/BSE EXIT GUARD
              </span>
            </div>
          </div>
        )}

        {isCollapsed && (
          <div className="w-8 h-8 mx-auto rounded-lg bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center font-bold text-obsidian text-sm shadow-gold-glow">
            P
          </div>
        )}

        <button
          onClick={onToggle}
          className="p-1 rounded-lg text-silver-muted hover:text-gold hover:bg-charcoal-surface transition-colors ml-auto"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Items (11 Core Routes stretched evenly down to footer card) */}
      <nav className="flex-1 flex flex-col justify-between px-2 py-3 overflow-y-auto min-h-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-semibold tracking-wide transition-all group ${
                  isActive
                    ? 'bg-charcoal-surface text-gold border border-gold/35 shadow-card-glass'
                    : 'text-silver hover:text-white hover:bg-charcoal-surface/70'
                } ${isCollapsed ? 'justify-center px-2' : ''}`
              }
              title={isCollapsed ? item.label : undefined}
            >
              <Icon
                size={17}
                strokeWidth={2.2}
                className="w-[17px] h-[17px] flex-shrink-0 group-hover:text-gold transition-colors"
              />
              {!isCollapsed && (
                <span className="truncate tracking-wide">{item.label}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Institutional Transparency Footer Badge */}
      {!isCollapsed && (
        <div className="flex-shrink-0 p-3 border-t border-charcoal-border m-2 rounded-xl bg-obsidian/60 text-[10px] font-mono text-silver-muted space-y-1">
          <div className="flex items-center gap-1.5 text-gold-light font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-gold" />
            <span>Smart Exit Guard</span>
          </div>
          <p className="text-[9px] leading-tight text-silver-dim">
            Real-time momentum exhaustion & reversal risk detection.
          </p>
        </div>
      )}
    </aside>
  );
};
