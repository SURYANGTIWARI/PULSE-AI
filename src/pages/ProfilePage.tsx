import React from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { User, ShieldCheck, Key, Award } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans">Institutional Operator Profile</h1>
          <p className="text-xs text-silver-muted mt-1">Terminal session authorization and model governance clearance</p>
        </div>
        <DataStatusTag status="CALIBRATION_PREVIEW" note="Institutional Access Tier" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard variant="gold" className="p-6 space-y-4 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center font-bold text-obsidian text-2xl shadow-gold-glow">
            AI
          </div>
          <div>
            <h3 className="font-bold text-base text-silver-bright font-sans">Institutional Trading Desk</h3>
            <span className="text-xs text-gold">TIER-1 QUANTITATIVE SEAT</span>
          </div>
          <div className="w-full pt-3 border-t border-charcoal-border text-xs text-silver-muted text-left space-y-1">
            <div className="flex justify-between">
              <span>Session Type:</span>
              <span className="text-silver">Phase 1 Sandbox</span>
            </div>
            <div className="flex justify-between">
              <span>Jurisdiction:</span>
              <span className="text-silver">SEBI / NSE India</span>
            </div>
          </div>
        </GlassCard>

        <div className="md:col-span-2 space-y-4">
          <GlassCard className="p-5 space-y-4">
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">Terminal Entitlements</h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-charcoal-surface border border-charcoal-border">
                <span>NIFTY 50 30-Min Real-Time Predictive Stream</span>
                <span className="text-emerald-bull font-bold">AUTHORIZED</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-charcoal-surface border border-charcoal-border">
                <span>BANK NIFTY High-Volatility Ensemble Calibration</span>
                <span className="text-emerald-bull font-bold">AUTHORIZED</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-charcoal-surface border border-charcoal-border">
                <span>Paper Trading Virtual Capital Sandbox (₹10,00,000)</span>
                <span className="text-emerald-bull font-bold">ACTIVE</span>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
