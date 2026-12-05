import React from 'react';
import { DataSystemStatus } from '../../types';
import { Cpu, ShieldAlert, Radio } from 'lucide-react';

interface DataStatusTagProps {
  status: DataSystemStatus;
  note?: string;
}

export const DataStatusTag: React.FC<DataStatusTagProps> = ({ status, note }) => {
  const getMeta = () => {
    switch (status) {
      case 'CALIBRATION_PREVIEW':
        return {
          icon: Cpu,
          label: 'CALIBRATION PREVIEW',
          style: 'border-gold/30 bg-gold-glow text-gold-light',
          dot: 'bg-gold',
          defaultNote: 'Phase 1 Structural Sandbox — Awaiting Walk-Forward Ensemble',
        };
      case 'SYSTEM_AWAITING_MODEL':
        return {
          icon: ShieldAlert,
          label: 'AWAITING MODEL CONNECTION',
          style: 'border-silver-muted/30 bg-charcoal/80 text-silver-muted',
          dot: 'bg-silver-muted',
          defaultNote: 'Backend WebSocket API Inactive in Phase 1',
        };
      case 'LIVE_STREAM':
      default:
        return {
          icon: Radio,
          label: 'LIVE STREAM VERIFIED',
          style: 'border-emerald-bull/30 bg-emerald-glow text-emerald-bull',
          dot: 'bg-emerald-bull animate-pulse',
          defaultNote: 'Active NSE Tick Feed Connection',
        };
    }
  };

  const { icon: Icon, label, style, dot, defaultNote } = getMeta();

  return (
    <div className={`inline-flex items-center gap-2 px-2.5 py-1 rounded border text-[11px] font-mono ${style}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      <Icon className="w-3.5 h-3.5 opacity-80" />
      <span className="font-semibold uppercase tracking-wider">{label}</span>
      <span className="opacity-40">|</span>
      <span className="text-[10px] opacity-75">{note || defaultNote}</span>
    </div>
  );
};
