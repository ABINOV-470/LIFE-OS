import React, { useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Topbar } from '../components/Topbar';
import { MobileNavigation } from '../components/MobileNavigation';
import { ToastContainer } from '../components/Toast';
import { OfflineIndicator } from '../components/PWAInstallButton';
import { QuickAddModal, QuickAddTab } from '../components/QuickAddModal';
import { MigrationModal } from '../components/MigrationModal';
import { useLifeOS } from '../context/LifeOSContext';

interface AppLayoutProps {
  children: React.ReactNode;
  quickAddRef?: React.MutableRefObject<((tab?: QuickAddTab) => void) | null>;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children, quickAddRef }) => {
  const { isLoading } = useLifeOS();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>('task');

  const openQuickAdd = (tab: QuickAddTab = 'task') => {
    setQuickAddTab(tab);
    setQuickAddOpen(true);
  };

  if (quickAddRef) {
    quickAddRef.current = openQuickAdd;
  }

  return (
    <div className="min-h-screen liquid-canvas-backdrop flex">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar />

        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
          {isLoading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-32 rounded-2xl bg-slate-200/60 dark:bg-white/6" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((k) => (
                  <div key={k} className="h-28 rounded-2xl bg-slate-200/60 dark:bg-white/6" />
                ))}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      <MobileNavigation onQuickAdd={() => openQuickAdd('task')} />
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        initialTab={quickAddTab}
      />
      <MigrationModal />
      <ToastContainer />
      <OfflineIndicator />
    </div>
  );
};
