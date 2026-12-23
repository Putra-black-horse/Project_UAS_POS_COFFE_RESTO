import React, { useState } from 'react';
import { PosProvider, usePos } from './context/PosContext';
import { AppPage } from './types/pos';
import { LoginPage } from './pages/LoginPage';
import { AppShell } from './components/AppShell';
import { PosPage } from './pages/PosPage';
import { MejaPage } from './pages/MejaPage';
import { PesananPage } from './pages/PesananPage';
import { MenuResepPage } from './pages/MenuResepPage';
import { StokBahanPage } from './pages/StokBahanPage';
import { PelangganPage } from './pages/PelangganPage';
import { LaporanPage } from './pages/LaporanPage';
import { KasirKeamananPage } from './pages/KasirKeamananPage';
import { DemoWalkthroughDrawer } from './components/DemoWalkthroughDrawer';
import { ViewState } from './components/ui/ViewState';

const AppRouter: React.FC = () => {
  const { currentUser, isBootstrapping, backendError, refreshBootstrap } = usePos();
  const [currentPage, setCurrentPage] = useState<AppPage>('pos');
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);

  if (isBootstrapping) {
    return (
      <div className="min-h-dvh bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <ViewState
            variant="loading"
            title="Menghubungkan ke Server POS"
            description="Memuat sesi kasir dan data operasional dari MySQL Laragon..."
          />
        </div>
      </div>
    );
  }

  if (backendError && currentUser) {
    return (
      <div className="min-h-dvh bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <ViewState
            variant="error"
            title="Koneksi Backend Terputus"
            description={backendError}
            actionLabel="Coba Hubungkan Ulang"
            onAction={() => void refreshBootstrap()}
          />
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage onOpenWalkthrough={() => setWalkthroughOpen(true)} />
        <DemoWalkthroughDrawer
          open={walkthroughOpen}
          onClose={() => setWalkthroughOpen(false)}
          isAuthenticated={false}
        />
      </>
    );
  }

  return (
    <>
      <AppShell
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        onOpenWalkthrough={() => setWalkthroughOpen(true)}
      >
        {currentPage === 'pos' && <PosPage />}
        {currentPage === 'meja' && <MejaPage />}
        {currentPage === 'pesanan' && <PesananPage />}
        {currentPage === 'menu' && <MenuResepPage />}
        {currentPage === 'stok' && <StokBahanPage />}
        {currentPage === 'pelanggan' && <PelangganPage />}
        {currentPage === 'laporan' && <LaporanPage />}
        {currentPage === 'kasir' && <KasirKeamananPage />}
      </AppShell>

      <DemoWalkthroughDrawer
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        isAuthenticated={true}
        onNavigate={setCurrentPage}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <PosProvider>
      <AppRouter />
    </PosProvider>
  );
};

export default App;
