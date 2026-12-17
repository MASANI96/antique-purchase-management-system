import {
  AlertTriangle,
  ChevronRight,
  Inbox,
  Plus,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  CASE_STATUS_LABEL,
  formatDateSlash,
  formatDeadlineLabel,
  formatJPY,
  getDeadlineSeverity,
  getRemainingDays,
} from '../lib/domainUtils';
import { CaseStatus } from '../types/domain';

type FilterTab = 'all' | 'waiting' | 'collecting' | 'decided';

export function CaseListPage() {
  const { snapshot, alerts } = useWorkspace();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');

  const totalVendors = snapshot.vendors.length;

  const caseSummaries = useMemo(() => {
    return snapshot.cases.map((c) => {
      const items = snapshot.items.filter((i) => i.caseId === c.id);
      const appraisals = snapshot.appraisals.filter((a) => a.caseId === c.id);

      const repliedVendorIds = new Set(
        appraisals.filter((a) => a.status !== 'pending').map((a) => a.vendorId)
      );

      let minRemaining: number | null = null;
      if (c.status !== 'decided') {
        for (const app of appraisals) {
          if (app.status === 'rejected' || app.status === 'pending' || !app.expirationDate) {
            continue;
          }
          const rem = getRemainingDays(app.expirationDate);
          if (rem !== null && (minRemaining === null || rem < minRemaining)) {
            minRemaining = rem;
          }
        }
      }

      const decidedTotal =
        c.status === 'decided'
          ? items.reduce((acc, it) => acc + (it.decidedAmount || 0), 0)
          : null;

      return {
        caseRecord: c,
        itemCount: items.length,
        repliedVendorCount: repliedVendorIds.size,
        minRemaining,
        severity: getDeadlineSeverity(minRemaining),
        decidedTotal,
      };
    });
  }, [snapshot]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return caseSummaries.filter(({ caseRecord }) => {
      if (filter === 'waiting' && caseRecord.status !== 'draft' && caseRecord.status !== 'requesting') {
        return false;
      }
      if (filter === 'collecting' && caseRecord.status !== 'collecting') {
        return false;
      }
      if (filter === 'decided' && caseRecord.status !== 'decided') {
        return false;
      }
      if (!q) return true;
      return (
        caseRecord.customerLabel.toLowerCase().includes(q) ||
        caseRecord.id.toLowerCase().includes(q) ||
        caseRecord.closerName.toLowerCase().includes(q)
      );
    });
  }, [caseSummaries, filter, query]);

  const counts = useMemo(() => {
    const active = snapshot.cases.filter((c) => c.status !== 'decided').length;
    const waiting = snapshot.cases.filter(
      (c) => c.status === 'draft' || c.status === 'requesting'
    ).length;
    const decided = snapshot.cases.filter((c) => c.status === 'decided').length;
    return { active, waiting, decided, alertCount: alerts.length };
  }, [snapshot.cases, alerts.length]);

  const getDefaultRoute = (caseId: string, status: CaseStatus) => {
    if (status === 'decided') return `/cases/${caseId}/decide`;
    if (status === 'collecting') return `/cases/${caseId}/collect`;
    return `/cases/${caseId}/request`;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 md:px-6 md:py-6">
      {/* 業務サマリー */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
          <div className="text-xs text-[#475569]">進行中の案件</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
            {counts.active}
            <span className="ml-1 text-xs font-normal text-[#64748B]">件</span>
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
          <div className="text-xs text-[#475569]">依頼・回答待ち</div>
          <div className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
            {counts.waiting}
            <span className="ml-1 text-xs font-normal text-[#64748B]">件</span>
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
          <div className="text-xs text-[#475569]">保証期限アラート</div>
          <div
            className={`mt-1 text-2xl font-bold tabular-nums ${
              counts.alertCount > 0 ? 'text-[#DC2626]' : 'text-[#0F172A]'
            }`}
          >
            {counts.alertCount}
            <span className="ml-1 text-xs font-normal text-[#64748B]">件</span>
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
          <div className="text-xs text-[#475569]">売却先決定済</div>
          <div className="mt-1 text-2xl font-bold text-[#059669] tabular-nums">
            {counts.decided}
            <span className="ml-1 text-xs font-normal text-[#64748B]">件</span>
          </div>
        </div>
      </div>

      {/* 業者回答自動振分CTA */}
      <div className="mt-4 flex flex-col gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 sm:flex-row sm:items-center sm:justify-between md:px-5">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#1E3A5F]">
            買取業者からのLINE回答が届いていますか？
          </div>
          <p className="mt-0.5 text-xs text-[#475569]">
            返信テキストやスクショを貼るだけで該当案件を自動判別し、そのまま査定結果を登録できます。
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/collect')}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162C49] whitespace-nowrap"
        >
          <Inbox className="h-4 w-4 shrink-0" />
          <span>業者回答を取り込む（自動判別）</span>
        </button>
      </div>

      {/* 検索＆ステータスフィルタ */}
      <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-4 gap-1 rounded-md border border-[#E2E8F0] bg-white p-1 md:inline-flex">
          {(
            [
              { key: 'all', label: 'すべて' },
              { key: 'waiting', label: '査定待ち' },
              { key: 'collecting', label: '回収中' },
              { key: 'decided', label: '決定済' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`min-h-[36px] rounded px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === t.key
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="顧客名・案件番号で検索"
            className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
          />
        </div>
      </div>

      {/* 案件リスト */}
      <div className="mt-4 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A]">
              該当する案件がありません
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              検索条件を変更するか、新しい案件を登録してください。
            </p>
            <button
              type="button"
              onClick={() => navigate('/cases/new')}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162C49]"
            >
              <Plus className="h-4 w-4" />
              新規案件を登録する
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {filtered.map(
              ({
                caseRecord,
                itemCount,
                repliedVendorCount,
                minRemaining,
                severity,
                decidedTotal,
              }) => {
                const statusBadgeStyle =
                  caseRecord.status === 'decided'
                    ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
                    : caseRecord.status === 'collecting'
                    ? 'bg-[#EFF6FF] text-[#1E3A5F] border-[#BFDBFE]'
                    : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]';

                const isRed = severity === 'expired' || severity === 'today';
                const isAmber = severity === 'warning';

                return (
                  <div
                    key={caseRecord.id}
                    className="flex flex-col gap-3 p-4 transition-colors hover:bg-[#F8FAFC] md:flex-row md:items-center md:justify-between md:px-5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigate(getDefaultRoute(caseRecord.id, caseRecord.status))
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${statusBadgeStyle}`}
                        >
                          {CASE_STATUS_LABEL[caseRecord.status]}
                        </span>
                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                          {caseRecord.id}
                        </span>
                        <span className="text-xs text-[#64748B] tabular-nums">
                          来店 {formatDateSlash(caseRecord.visitDate)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <h2 className="truncate text-base font-semibold text-[#0F172A]">
                          {caseRecord.customerLabel}
                        </h2>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8] md:hidden" />
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] tabular-nums">
                        <span>商品 {itemCount}点</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          回答状況{' '}
                          <strong className="font-semibold text-[#0F172A]">
                            {repliedVendorCount}/{totalVendors}社
                          </strong>
                        </span>
                        {minRemaining !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isRed
                                  ? 'text-[#DC2626]'
                                  : isAmber
                                  ? 'text-[#D97706]'
                                  : 'text-[#475569]'
                              }`}
                            >
                              {(isRed || isAmber) && (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              )}
                              最短期限：{formatDeadlineLabel(minRemaining)}
                            </span>
                          </>
                        )}
                        {decidedTotal !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#059669]">
                              確定合計 {formatJPY(decidedTotal)}
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    {/* クイック工程ショートカット */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={`/cases/${caseRecord.id}/request`}
                        className="flex h-9 items-center justify-center rounded border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] whitespace-nowrap"
                      >
                        03 依頼
                      </Link>
                      <Link
                        to={`/cases/${caseRecord.id}/collect`}
                        className="flex h-9 items-center justify-center rounded border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] whitespace-nowrap"
                      >
                        04 回収
                      </Link>
                      <Link
                        to={`/cases/${caseRecord.id}/decide`}
                        className="flex h-9 items-center justify-center rounded bg-[#1E3A5F] px-3 text-xs font-semibold text-white hover:bg-[#162C49] whitespace-nowrap"
                      >
                        05 決定
                      </Link>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </div>
    </div>
  );
}
