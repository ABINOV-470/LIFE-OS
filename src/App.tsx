import React, { useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LifeOSProvider } from './context/LifeOSContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppLayout } from './layouts/AppLayout';
import { QuickAddTab } from './components/QuickAddModal';
import { DashboardPage } from './pages/DashboardPage';
import { MyDayPage } from './pages/MyDayPage';
import { SpreadsheetPage } from './pages/SpreadsheetPage';
import { AbinovBuildsPage } from './pages/AbinovBuildsPage';
import { TasksGoalsPage } from './pages/TasksGoalsPage';
import { StudyWorkPage } from './pages/StudyWorkPage';
import { FitnessPage } from './pages/FitnessPage';
import { FinancePage } from './pages/FinancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AssistantPage } from './pages/AssistantPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const quickAddRef = useRef<((tab?: QuickAddTab) => void) | null>(null);

  return (
    <ErrorBoundary>
      <LifeOSProvider>
        <BrowserRouter>
          <AppLayout quickAddRef={quickAddRef}>
            <Routes>
              <Route
                path="/"
                element={
                  <DashboardPage onQuickAdd={(tab) => quickAddRef.current?.(tab)} />
                }
              />
              <Route path="/my-day" element={<MyDayPage />} />
              <Route path="/spreadsheet" element={<SpreadsheetPage />} />
              <Route path="/abinov-builds" element={<AbinovBuildsPage />} />
              <Route path="/tasks-goals" element={<TasksGoalsPage />} />
              <Route path="/study-work" element={<StudyWorkPage />} />
              <Route path="/fitness" element={<FitnessPage />} />
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </LifeOSProvider>
    </ErrorBoundary>
  );
}
