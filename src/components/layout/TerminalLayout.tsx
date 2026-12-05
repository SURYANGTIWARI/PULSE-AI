import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopMarketBar } from './TopMarketBar';
import { MarketInstrument } from '../../types';

interface TerminalLayoutProps {
  children: React.ReactNode;
}

export const TerminalLayout: React.FC<TerminalLayoutProps> = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [currentInstrument, setCurrentInstrument] = useState<MarketInstrument>('NIFTY 50');

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-obsidian text-silver">
      {/* 15-Route Collapsible Sidebar */}
      <Sidebar isCollapsed={isCollapsed} onToggle={() => setIsCollapsed(!isCollapsed)} />

      {/* Main Terminal Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top IST Market Session & Countdown Bar */}
        <TopMarketBar
          currentInstrument={currentInstrument}
          onInstrumentChange={setCurrentInstrument}
        />

        {/* Workspace Canvas / Route Pages with proper top spacing */}
        <main className="flex-1 overflow-y-auto px-6 py-4 bg-obsidian relative">
          {children}
        </main>
      </div>
    </div>
  );
};
