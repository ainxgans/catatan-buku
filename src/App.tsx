import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { TimerProvider } from './context/TimerContext';
import { ToastProvider } from './context/ToastContext';
import { AuthSyncProvider } from './context/AuthSyncContext';
import { useTheme } from './hooks/useTheme';
import { LibraryPage } from './pages/LibraryPage';
import { TimerPage } from './pages/TimerPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { StatsPage } from './pages/StatsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  // Initialize theme meta sync at root
  useTheme();

  return (
    <ToastProvider>
      <AuthSyncProvider>
        <TimerProvider>
          <HashRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<LibraryPage />} />
                <Route path="/timer" element={<TimerPage />} />
                <Route path="/book/:id" element={<BookDetailPage />} />
                <Route path="/stats" element={<StatsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </HashRouter>
        </TimerProvider>
      </AuthSyncProvider>
    </ToastProvider>
  );
}
