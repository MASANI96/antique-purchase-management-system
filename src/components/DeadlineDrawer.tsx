import { AlertTriangle, ChevronRight, Clock, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatDateSlash,
  formatDeadlineLabel,
  formatItemCircleNumber,
  formatJPY,
} from '../lib/domainUtils';

interface DeadlineDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function DeadlineDrawer({ open, onClose }: DeadlineDrawerProps) {
  const { alerts } = useWorkspace();
  const navigate = useNavigate();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              価格保証期限アラート
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              期限切れ・本日・残り2日以内の査定結果
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="flex h-11 w-11 items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Clock className="h-8 w-8 text-[#94A3B8]" />
              <p className="mt-3 text-sm font-medium text-[#0F172A]">
                期限迫り・期限切れの査定はありません
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                未確定案件で残り2日以内の価格保証が出るとここに表示されます。
              </p>
            </div>
          ) : (
            alerts.map((alert) => {
              const isRed =
                alert.severity === 'expired' || alert.severity === 'today';
              return (
                <button
                  key={alert.appraisal.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/cases/${alert.caseRecord.id}/decide`);
                  }}
                  className="flex w-full items-start justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F8FAFC]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                          isRed
                            ? 'bg-[#FEF2F2] text-[#DC2626]'
                            : 'bg-[#FFFBEB] text-[#D97706]'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        {formatDeadlineLabel(alert.remainingDays)}
                      </span>
                      <span className="text-xs font-mono text-[#475569] tabular-nums">
                        {alert.caseRecord.id}
                      </span>
                      <span className="text-xs text-[#475569]">
                        {alert.caseRecord.customerLabel}
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-sm font-medium text-[#0F172A]">
                      {formatItemCircleNumber(alert.item.itemNumber)}{' '}
                      {alert.item.name}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569]">
                      <span>{alert.vendor.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0F172A] tabular-nums">
                        {formatJPY(alert.appraisal.amount)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        保証期限 {formatDateSlash(alert.appraisal.expirationDate)}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]" />
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
