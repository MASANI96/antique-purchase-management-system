import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AutoCollectPage } from './pages/AutoCollectPage';
import { CaseCollectPage } from './pages/CaseCollectPage';
import { CaseDecidePage } from './pages/CaseDecidePage';
import { CaseListPage } from './pages/CaseListPage';
import { CaseNewPage } from './pages/CaseNewPage';
import { CaseRequestPage } from './pages/CaseRequestPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShareCasePage } from './pages/ShareCasePage';

export default function App() {
  return (
    <BrowserRouter>
      <WorkspaceProvider>
        <Routes>
          {/* 業者向け写真共有ページ（AppShellを通さない完全独立レイアウト） */}
          <Route path="/share/:caseId" element={<ShareCasePage />} />

          {/* 社内スタッフ向け業務画面 */}
          <Route
            path="/*"
            element={
              <AppShell>
                <Routes>
                  <Route path="/" element={<CaseListPage />} />
                  <Route path="/cases/new" element={<CaseNewPage />} />
                  <Route path="/collect" element={<AutoCollectPage />} />
                  <Route path="/cases/:caseId/request" element={<CaseRequestPage />} />
                  <Route path="/cases/:caseId/collect" element={<CaseCollectPage />} />
                  <Route path="/cases/:caseId/decide" element={<CaseDecidePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            }
          />
        </Routes>
      </WorkspaceProvider>
    </BrowserRouter>
  );
}
