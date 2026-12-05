import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MarketProvider } from './context/MarketContext';
import { TerminalLayout } from './components/layout/TerminalLayout';

// Core Pages
import { LandingPage } from './pages/LandingPage';
import { TerminalPage } from './pages/TerminalPage';
import { MarketOverviewPage } from './pages/MarketOverviewPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NewsSentimentPage } from './pages/NewsSentimentPage';
import { PredictionHistoryPage } from './pages/PredictionHistoryPage';
import { BacktestingPage } from './pages/BacktestingPage';
import { PaperTradingPage } from './pages/PaperTradingPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <MarketProvider>
      <BrowserRouter>
        <Routes>
        {/* Route 1: Landing Page with 3D Hero */}
        <Route path="/" element={<LandingPage />} />

        {/* Route 2: Main Live Forecast & Position Exit-Guard Terminal */}
        <Route
          path="/terminal"
          element={
            <TerminalLayout>
              <TerminalPage />
            </TerminalLayout>
          }
        />

        {/* Alias /dashboard to /terminal */}
        <Route path="/dashboard" element={<Navigate to="/terminal" replace />} />

        {/* Route 3: Market Overview */}
        <Route
          path="/markets"
          element={
            <TerminalLayout>
              <MarketOverviewPage />
            </TerminalLayout>
          }
        />

        {/* Route 4: AI Analytics & Probability Cones */}
        <Route
          path="/analytics"
          element={
            <TerminalLayout>
              <AnalyticsPage />
            </TerminalLayout>
          }
        />

        {/* Route 5: News Sentiment Stream */}
        <Route
          path="/news"
          element={
            <TerminalLayout>
              <NewsSentimentPage />
            </TerminalLayout>
          }
        />

        {/* Route 6: Prediction Audit Ledger */}
        <Route
          path="/history"
          element={
            <TerminalLayout>
              <PredictionHistoryPage />
            </TerminalLayout>
          }
        />

        {/* Route 7: Backtesting Replay */}
        <Route
          path="/backtesting"
          element={
            <TerminalLayout>
              <BacktestingPage />
            </TerminalLayout>
          }
        />

        {/* Route 8: Paper Trading Ledger */}
        <Route
          path="/paper-trading"
          element={
            <TerminalLayout>
              <PaperTradingPage />
            </TerminalLayout>
          }
        />

        {/* Route 9: Institutional Watchlist */}
        <Route
          path="/watchlist"
          element={
            <TerminalLayout>
              <WatchlistPage />
            </TerminalLayout>
          }
        />

        {/* Route 10: Model Calibration & Performance */}
        <Route
          path="/models"
          element={
            <TerminalLayout>
              <ModelPerformancePage />
            </TerminalLayout>
          }
        />

        {/* Route 11: Settings & Alerts Preferences */}
        <Route
          path="/settings"
          element={
            <TerminalLayout>
              <SettingsPage />
            </TerminalLayout>
          }
        />

        {/* Catch-all redirect to Terminal */}
        <Route path="*" element={<Navigate to="/terminal" replace />} />
      </Routes>
    </BrowserRouter>
  </MarketProvider>
  );
};

export default App;
