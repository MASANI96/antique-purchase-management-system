import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CASE_STATUS_LABEL, formatDateSlash } from '../lib/domainUtils';
import { CaseRecord } from '../types/domain';

interface CaseWorkflowHeaderProps {
  caseRecord: CaseRecord;
  activeStep: 'request' | 'collect' | 'decide';
  itemCount: number;
}

export function CaseWorkflowHeader({
  caseRecord,
  activeStep,
  itemCount,
}: CaseWorkflowHeaderProps) {
  const navigate = useNavigate();

  const statusTone =
    caseRecord.status === 'decided'
      ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
      : caseRecord.status === 'collecting'
      ? 'bg-[#EFF6FF] text-[#1E3A5F] border-[#BFDBFE]'
      : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]';

  const tabs: Array<{ key: 'request' | 'collect' | 'decide'; label: string; to: string }> = [
    { key: 'request', label: '03 依頼作成', to: `/cases/${caseRecord.id}/request` },
    { key: 'collect', label: '04 結果回収', to: `/cases/${caseRecord.id}/collect` },
    { key: 'decide', label: '05 売却決定', to: `/cases/${caseRecord.id}/decide` },
  ];

  return (
    <div className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3 md:px-6 md:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="案件一覧へ戻る"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-semibold text-[#0F172A] md:text-lg">
                  {caseRecord.customerLabel}
                </h1>
                <span
                  className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${statusTone}`}
                >
                  {CASE_STATUS_LABEL[caseRecord.status]}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
                <span className="font-mono">{caseRecord.id}</span>
                <span aria-hidden="true">·</span>
                <span>来店日 {formatDateSlash(caseRecord.visitDate)}</span>
                <span aria-hidden="true">·</span>
                <span>商品 {itemCount}点</span>
                {caseRecord.closerName ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>担当 {caseRecord.closerName}</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <Link
            to={`/share/${caseRecord.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#1E3A5F] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            業者向け写真ページ
          </Link>
        </div>

        {/* 03 / 04 / 05 セグメントタブ */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          {tabs.map((tab) => {
            const isActive = tab.key === activeStep;
            return (
              <Link
                key={tab.key}
                to={tab.to}
                className={`flex h-10 items-center justify-center rounded text-xs font-semibold whitespace-nowrap transition-colors md:text-sm ${
                  isActive
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
