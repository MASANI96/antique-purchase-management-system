import {
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  Inbox,
  Plus,
  Settings,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import { CASE_STATUS_LABEL } from '../lib/domainUtils';
import { DeadlineDrawer } from './DeadlineDrawer';
import { PasscodeLockScreen } from './PasscodeModal';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { snapshot, alerts, toastMessage, unlocked } = useWorkspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const caseMatch = useMatch('/cases/:caseId/*');
  const currentCaseId =
    caseMatch?.params.caseId && caseMatch.params.caseId !== 'new'
      ? caseMatch.params.caseId
      : null;

  // ボトムナビ等で案件コンテキストが無い場合のフォールバック先案件ID
  const fallbackCaseId = useMemo(() => {
    const active =
      snapshot.cases.find((c) => c.status === 'collecting') ||
      snapshot.cases.find((c) => c.status === 'requesting') ||
      snapshot.cases[0];
    return active?.id || null;
  }, [snapshot.cases]);

  const targetCaseId = currentCaseId || fallbackCaseId;

  const isHome = location.pathname === '/';
  const isNewOrRequest =
    location.pathname === '/cases/new' || location.pathname.endsWith('/request');
  const isAutoCollect = location.pathname === '/collect';
  const isCollect = location.pathname.endsWith('/collect');
  const isDecide = location.pathname.endsWith('/decide');
  const isSettings = location.pathname === '/settings';

  const redAlertCount = alerts.filter(
    (a) => a.severity === 'expired' || a.severity === 'today'
  ).length;

  if (!unlocked) {
    return <PasscodeLockScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] md:flex">
      {/* PC / iPad 左サイドバー (>= 768px) */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-[#E2E8F0] md:bg-white">
        <div className="flex h-14 items-center border-b border-[#E2E8F0] px-5">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#0F172A] whitespace-nowrap"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded bg-[#1E3A5F] text-white">
              <Briefcase className="h-4 w-4" />
            </span>
            査定・売却先管理
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          <Link
            to="/"
            className={`flex h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isHome
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <Briefcase className="h-4 w-4 shrink-0" />
            案件一覧
          </Link>

          <Link
            to="/cases/new"
            className={`flex h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              location.pathname === '/cases/new'
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <FilePlus2 className="h-4 w-4 shrink-0" />
            新規案件・依頼作成
          </Link>

          <Link
            to="/collect"
            className={`flex h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isAutoCollect
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <Inbox className="h-4 w-4 shrink-0" />
            業者回答の自動振分
          </Link>

          <Link
            to="/settings"
            className={`flex h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
              isSettings
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            設定・業者マスタ
          </Link>

          {snapshot.cases.length > 0 && (
            <div className="pt-5">
              <div className="px-3 pb-2 text-xs font-semibold text-[#64748B]">
                進行中の案件
              </div>
              <div className="space-y-1">
                {snapshot.cases.slice(0, 5).map((c) => {
                  const active = currentCaseId === c.id;
                  const dest =
                    c.status === 'decided'
                      ? `/cases/${c.id}/decide`
                      : c.status === 'collecting'
                      ? `/cases/${c.id}/collect`
                      : `/cases/${c.id}/request`;
                  return (
                    <Link
                      key={c.id}
                      to={dest}
                      className={`block rounded-md px-3 py-2 text-xs transition-colors ${
                        active
                          ? 'bg-[#EFF6FF] font-semibold text-[#1E3A5F]'
                          : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <div className="truncate font-medium">{c.customerLabel}</div>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
                        <span className="font-mono">{c.id.slice(-7)}</span>
                        <span>{CASE_STATUS_LABEL[c.status]}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-[#E2E8F0] p-3 text-[11px] text-[#64748B]">
          ローカル保存モード（GAS移行対応構成）
        </div>
      </aside>

      {/* メインエリア */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* コンパクトトップバー */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 md:h-14 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Link
              to="/"
              className="flex items-center gap-2 text-sm font-bold text-[#0F172A] whitespace-nowrap"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded bg-[#1E3A5F] text-white">
                <Briefcase className="h-3.5 w-3.5" />
              </span>
              査定・売却先管理
            </Link>
          </div>

          <div className="hidden md:block text-sm font-medium text-[#475569]">
            {isHome && '案件一覧'}
            {location.pathname === '/cases/new' && '03 新規案件・査定依頼作成'}
            {location.pathname === '/collect' && '業者回答の自動振分（結果回収）'}
            {location.pathname.endsWith('/request') && '03 複数業者への査定依頼'}
            {location.pathname.endsWith('/collect') &&
              !isAutoCollect &&
              '04 査定結果の回収・一覧化'}
            {location.pathname.endsWith('/decide') && '05 売却先の決定'}
            {isSettings && '設定・業者マスタ管理'}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="価格保証期限アラートを開く"
              className="relative flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Bell className="h-4 w-4 text-[#475569]" />
              <span className="hidden sm:inline">期限通知</span>
              {alerts.length > 0 && (
                <span
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 text-[11px] font-semibold text-white tabular-nums ${
                    redAlertCount > 0 ? 'bg-[#DC2626]' : 'bg-[#D97706]'
                  }`}
                >
                  {alerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('/cases/new')}
              className="inline-flex h-11 items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3.5 text-xs font-semibold text-white hover:bg-[#162C49] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>新規案件</span>
            </button>
          </div>
        </header>

        {/* コンテンツ領域（スマホはボトムナビ分の余白を確保） */}
        <main className="flex-1 pb-24 md:pb-8">{children}</main>
      </div>

      {/* スマホ固定ボトムナビゲーション (< 768px) */}
      <nav
        aria-label="メインナビゲーション"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E8F0] bg-white pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-stretch">
          <Link
            to="/"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap ${
              isHome ? 'text-[#1E3A5F] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <Briefcase className="h-5 w-5" />
            <span>案件一覧</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              navigate(
                currentCaseId ? `/cases/${currentCaseId}/request` : '/cases/new'
              )
            }
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap ${
              isNewOrRequest ? 'text-[#1E3A5F] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <FilePlus2 className="h-5 w-5" />
            <span>依頼作成</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/collect')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap ${
              isAutoCollect || isCollect
                ? 'text-[#1E3A5F] font-semibold'
                : 'text-[#64748B]'
            }`}
          >
            <Inbox className="h-5 w-5" />
            <span>結果回収</span>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate(
                targetCaseId ? `/cases/${targetCaseId}/decide` : '/cases/new'
              )
            }
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap ${
              isDecide ? 'text-[#1E3A5F] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <ClipboardCheck className="h-5 w-5" />
            <span>売却決定</span>
          </button>

          <Link
            to="/settings"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap ${
              isSettings ? 'text-[#1E3A5F] font-semibold' : 'text-[#64748B]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span>設定</span>
          </Link>
        </div>
      </nav>

      {/* 期限アラートドロワー */}
      <DeadlineDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* トースト通知 */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-md border border-[#0F172A] bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white shadow-sm md:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span className="whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
