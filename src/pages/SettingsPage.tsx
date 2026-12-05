import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import {
  Sliders,
  Bell,
  Database,
  Volume2,
  CheckCircle2,
  RefreshCw,
  Save,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { apiUrl } from '../utils/api';

export interface TerminalSettingsState {
  primaryHorizon: '5m' | '15m' | '30m' | '1h';
  minConvictionGate: number; // 55 - 80
  enableDeadbandFilter: boolean;
  exhaustionAlertThreshold: number; // 50 - 85
  audioChimeEnabled: boolean;
  pollingFrequencySec: 5 | 10 | 15;
  latencyBufferMs: number;
}

const DEFAULT_SETTINGS: TerminalSettingsState = {
  primaryHorizon: '30m',
  minConvictionGate: 62,
  enableDeadbandFilter: true,
  exhaustionAlertThreshold: 65,
  audioChimeEnabled: true,
  pollingFrequencySec: 5,
  latencyBufferMs: 50,
};

const STORAGE_KEY = 'pulse_terminal_settings';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<TerminalSettingsState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {}
    return DEFAULT_SETTINGS;
  });

  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [feedStatus, setFeedStatus] = useState<'CONNECTED' | 'CHECKING' | 'OFFLINE'>('CHECKING');
  const [feedLatencyMs, setFeedLatencyMs] = useState<number | null>(null);
  const [feedDetail, setFeedDetail] = useState<string>('Checking NSE / Yahoo stream...');

  const verifyDataFeed = async () => {
    setFeedStatus('CHECKING');
    const t0 = performance.now();
    try {
      const res = await fetch(apiUrl('/api/v1/market/status'));
      const dt = Math.round(performance.now() - t0);
      if (res.ok) {
        const data = await res.json();
        setFeedStatus('CONNECTED');
        setFeedLatencyMs(dt);
        setFeedDetail(`Connected • 200 OK (${data.session_status || 'NSE Feed Ready'})`);
      } else {
        setFeedStatus('OFFLINE');
        setFeedDetail(`HTTP ${res.status} from backend`);
      }
    } catch {
      setFeedStatus('OFFLINE');
      setFeedDetail('Backend API unreachable');
    }
  };

  useEffect(() => {
    verifyDataFeed();
  }, []);

  const handleSaveSettings = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setSavedBanner(
        `Settings saved & applied (${settings.primaryHorizon.toUpperCase()} horizon, ${settings.minConvictionGate}% conviction gate, ${settings.pollingFrequencySec}s polling).`
      );
      window.setTimeout(() => setSavedBanner(null), 5000);
    } catch (e) {
      setSavedBanner('Failed to write preferences to localStorage.');
    }
  };

  const playTestChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const now = audioCtx.currentTime;

      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(784, now);
      osc1.frequency.exponentialRampToValueAtTime(1046.5, now + 0.16);
      gain1.gain.setValueAtTime(0.18, now);
      gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start(now);
      osc1.stop(now + 0.26);
    } catch {
      // ignore if AudioContext blocked
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans">Terminal Settings &amp; Environment</h1>
          <p className="text-xs text-silver-muted mt-1">
            Persistent local configuration for AI conviction gates, Exit Guard alerts, and market telemetry feeds
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-4 py-2 rounded-xl bg-gold hover:bg-gold-light text-obsidian font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-gold-glow"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save &amp; Apply Settings</span>
          </button>
          <DataStatusTag status="LIVE_STREAM" note="LocalStorage Persisted" />
        </div>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-bull text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Horizon & Execution Parameters */}
        <GlassCard className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-charcoal-border pb-3">
            <Sliders className="w-4 h-4 text-gold" />
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">
              Horizon &amp; Execution Parameters
            </h3>
          </div>

          <div className="space-y-4 text-xs">
            {/* Primary Prediction Horizon */}
            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-silver-bright">Primary Prediction Horizon</span>
                <span className="text-gold font-bold uppercase">{settings.primaryHorizon} IST</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['5m', '15m', '30m', '1h'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, primaryHorizon: h }))}
                    className={`py-1.5 rounded-lg font-bold border transition-all ${
                      settings.primaryHorizon === h
                        ? 'bg-gold text-obsidian border-gold'
                        : 'bg-charcoal border-charcoal-border text-silver-muted hover:text-silver-bright'
                    }`}
                  >
                    {h.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Minimum AI Conviction Gate Slider */}
            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-silver-bright">Minimum AI Conviction Gate</span>
                <span className="text-gold font-bold">{settings.minConvictionGate}%</span>
              </div>
              <input
                type="range"
                min={55}
                max={80}
                step={1}
                value={settings.minConvictionGate}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, minConvictionGate: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-[#D6A344] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-silver-muted">
                <span>55% (Permissive)</span>
                <span>62% (Default)</span>
                <span>80% (High Conviction Only)</span>
              </div>
            </div>

            {/* Risk Cutoff / Deadband Noise Filter Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border">
              <div>
                <span className="font-semibold text-silver-bright block">Risk Cutoff / Deadband Noise Filter</span>
                <span className="text-[10px] text-silver-muted">
                  Suppress marginal sub-threshold signals to SIDEWAYS
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({ ...s, enableDeadbandFilter: !s.enableDeadbandFilter }))
                }
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                  settings.enableDeadbandFilter
                    ? 'bg-emerald-glow border-emerald-bull/50 text-emerald-bull'
                    : 'bg-charcoal border-charcoal-border text-silver-muted'
                }`}
              >
                {settings.enableDeadbandFilter ? 'ENABLED' : 'DISABLED'}
              </button>
            </div>
          </div>
        </GlassCard>

        {/* 2. Smart Exit Guard & Audio Alerts */}
        <GlassCard className="p-5 space-y-5">
          <div className="flex items-center gap-2 border-b border-charcoal-border pb-3">
            <Bell className="w-4 h-4 text-gold" />
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">
              Smart Exit Guard &amp; Audio Alerts
            </h3>
          </div>

          <div className="space-y-4 text-xs">
            {/* Momentum Exhaustion Threshold Slider */}
            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-silver-bright">Momentum Exhaustion Alert Threshold</span>
                <span className="text-crimson-bear font-bold">{settings.exhaustionAlertThreshold}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={85}
                step={1}
                value={settings.exhaustionAlertThreshold}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, exhaustionAlertThreshold: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-[#D6A344] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-silver-muted">
                <span>50% (Early Warning)</span>
                <span>65% (Default)</span>
                <span>85% (Extreme Reversal)</span>
              </div>
            </div>

            {/* Audio Chime Toggle + Test Exit Chime */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border">
              <div>
                <span className="font-semibold text-silver-bright block">Exit Window Audio Chime</span>
                <span className="text-[10px] text-silver-muted">Web Audio alert when reversal risk breaches gate</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={playTestChime}
                  className="px-2.5 py-1.5 rounded-lg bg-charcoal hover:bg-gold/15 border border-gold/40 text-gold text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Test Exit Chime</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, audioChimeEnabled: !s.audioChimeEnabled }))}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                    settings.audioChimeEnabled
                      ? 'bg-emerald-glow border-emerald-bull/50 text-emerald-bull'
                      : 'bg-charcoal border-charcoal-border text-silver-muted'
                  }`}
                >
                  {settings.audioChimeEnabled ? 'ON' : 'MUTED'}
                </button>
              </div>
            </div>

            {/* Live Polling Frequency */}
            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-silver-bright">Live Polling Frequency</span>
                <span className="text-gold font-bold">Every {settings.pollingFrequencySec}s</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([5, 10, 15] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, pollingFrequencySec: sec }))}
                    className={`py-1.5 rounded-lg font-bold border transition-all ${
                      settings.pollingFrequencySec === sec
                        ? 'bg-gold text-obsidian border-gold'
                        : 'bg-charcoal border-charcoal-border text-silver-muted hover:text-silver-bright'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>

        {/* 3. Market Data & Feed Telemetry */}
        <GlassCard variant="gold" className="p-5 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-border pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-gold" />
              <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">
                Market Data &amp; Feed Telemetry
              </h3>
            </div>

            <button
              type="button"
              onClick={verifyDataFeed}
              disabled={feedStatus === 'CHECKING'}
              className="px-3 py-1.5 rounded-lg bg-charcoal-surface hover:bg-charcoal border border-gold/40 text-gold text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${feedStatus === 'CHECKING' ? 'animate-spin' : ''}`} />
              <span>Re-Verify Data Feed</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-1">
              <span className="text-[10px] text-silver-muted block uppercase">NSE / Yahoo Stream Connection</span>
              <div className="flex items-center gap-2 font-bold">
                {feedStatus === 'CONNECTED' ? (
                  <>
                    <Wifi className="w-4 h-4 text-emerald-bull" />
                    <span className="text-emerald-bull">{feedDetail}</span>
                  </>
                ) : feedStatus === 'CHECKING' ? (
                  <span className="text-gold">Verifying connection...</span>
                ) : (
                  <>
                    <WifiOff className="w-4 h-4 text-crimson-bear" />
                    <span className="text-crimson-bear">{feedDetail}</span>
                  </>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-1">
              <span className="text-[10px] text-silver-muted block uppercase">Measured API Round-Trip</span>
              <div className="text-base font-bold text-silver-bright">
                {feedLatencyMs != null ? `${feedLatencyMs} ms` : '—'}
              </div>
              <span className="text-[10px] text-silver-muted">FastAPI local telemetry endpoint</span>
            </div>

            <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-silver-muted uppercase">Latency Compensation Buffer</span>
                <span className="text-gold font-bold">{settings.latencyBufferMs} ms</span>
              </div>
              <input
                type="number"
                min={0}
                max={2000}
                step={10}
                value={settings.latencyBufferMs}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    latencyBufferMs: Math.max(0, parseInt(e.target.value, 10) || 0),
                  }))
                }
                className="w-full bg-obsidian border border-charcoal-border rounded-lg px-2.5 py-1.5 text-silver-bright text-xs outline-none focus:border-gold"
              />
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
