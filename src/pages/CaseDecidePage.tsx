import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CaseWorkflowHeader } from '../components/CaseWorkflowHeader';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  APPRAISAL_STATUS_LABEL,
  calculateDecisionSummary,
  formatDateSlash,
  formatDeadlineLabel,
  formatItemCircleNumber,
  formatJPY,
  getDeadlineSeverity,
  getRemainingDays,
} from '../lib/domainUtils';

export function CaseDecidePage() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const { snapshot, commitCaseDecisions, showToast } = useWorkspace();

  const caseRecord = snapshot.cases.find((c) => c.id === caseId) || null;
  const items = useMemo(
    () =>
      snapshot.items
        .filter((i) => i.caseId === caseId)
        .sort((a, b) => a.itemNumber - b.itemNumber),
    [snapshot.items, caseId]
  );
  const appraisals = useMemo(
    () => snapshot.appraisals.filter((a) => a.caseId === caseId),
    [snapshot.appraisals, caseId]
  );
  const vendors = snapshot.vendors;

  // 商品ごとの最高額業者マップを算出
  const highestVendorByItemId = useMemo(() => {
    const map: Record<string, { vendorId: string; amount: number } | null> = {};
    for (const item of items) {
      let best: { vendorId: string; amount: number } | null = null;
      for (const app of appraisals) {
        if (
          app.itemId === item.id &&
          app.status !== 'rejected' &&
          app.status !== 'pending' &&
          app.amount !== null
        ) {
          if (!best || app.amount > best.amount) {
            best = { vendorId: app.vendorId, amount: app.amount };
          }
        }
      }
      map[item.id] = best;
    }
    return map;
  }, [items, appraisals]);

  // 商品ごとの選択中売却先（確定済みなら確定値、未確定なら各商品の最高額を初期セット）
  const [selectionByItemId, setSelectionByItemId] = useState<
    Record<string, string | null>
  >({});

  useEffect(() => {
    const init: Record<string, string | null> = {};
    for (const item of items) {
      if (item.decidedVendorId) {
        init[item.id] = item.decidedVendorId;
      } else {
        init[item.id] = highestVendorByItemId[item.id]?.vendorId || null;
      }
    }
    setSelectionByItemId(init);
  }, [items, highestVendorByItemId]);

  const [decisionMode, setDecisionMode] = useState<'split' | string>('split');

  const summary = useMemo(
    () =>
      calculateDecisionSummary(items, vendors, appraisals, selectionByItemId),
    [items, vendors, appraisals, selectionByItemId]
  );

  // 各社にまるごと1社決定した場合のシミュレーション一覧
  const singleVendorSimulations = useMemo(() => {
    return vendors.map((v) => {
      const map: Record<string, string | null> = {};
      let availableCount = 0;
      for (const item of items) {
        const app = appraisals.find(
          (a) =>
            a.itemId === item.id &&
            a.vendorId === v.id &&
            a.status !== 'rejected' &&
            a.status !== 'pending' &&
            a.amount !== null
        );
        if (app) {
          map[item.id] = v.id;
          availableCount += 1;
        } else {
          map[item.id] = null;
        }
      }
      const sim = calculateDecisionSummary(items, vendors, appraisals, map);
      return {
        vendor: v,
        availableCount,
        summary: sim,
        selectionMap: map,
      };
    });
  }, [vendors, items, appraisals]);

  if (!caseRecord) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-medium text-[#0F172A]">案件が見つかりません</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-4 h-10 rounded-md bg-[#1E3A5F] px-4 text-xs font-semibold text-white"
        >
          案件一覧へ戻る
        </button>
      </div>
    );
  }

  const handleSelectBestSplit = () => {
    const next: Record<string, string | null> = {};
    for (const item of items) {
      next[item.id] = highestVendorByItemId[item.id]?.vendorId || null;
    }
    setSelectionByItemId(next);
    setDecisionMode('split');
  };

  const handleSelectSingleVendor = (vendorId: string) => {
    const sim = singleVendorSimulations.find((s) => s.vendor.id === vendorId);
    if (!sim) return;
    setSelectionByItemId(sim.selectionMap);
    setDecisionMode(vendorId);
  };

  const handleSelectCell = (itemId: string, vendorId: string) => {
    setSelectionByItemId((prev) => ({
      ...prev,
      [itemId]: prev[itemId] === vendorId ? null : vendorId,
    }));
    setDecisionMode('split');
  };

  const handleCommitDecisions = () => {
    if (summary.selectedCount === 0) {
      showToast('売却先を1点以上選択してください');
      return;
    }
    const payload = items.map((item) => {
      const vId = selectionByItemId[item.id] || null;
      const app = vId
        ? appraisals.find((a) => a.itemId === item.id && a.vendorId === vId)
        : null;
      return {
        itemId: item.id,
        vendorId: vId,
        amount: app?.amount ?? null,
      };
    });
    commitCaseDecisions(caseRecord.id, payload);
    showToast('売却先を確定しました');
  };

  const handleCopyShippingSummary = async () => {
    const lines = summary.vendorBreakdowns.map((vb) => {
      const targetItems = items
        .filter((it) => selectionByItemId[it.id] === vb.vendor.id)
        .map((it) => {
          const app = appraisals.find(
            (a) => a.itemId === it.id && a.vendorId === vb.vendor.id
          );
          return `  ・${formatItemCircleNumber(it.itemNumber)} ${it.name}：${formatJPY(
            app?.amount
          )}`;
        })
        .join('\n');
      return [
        `【${vb.vendor.name}】`,
        targetItems,
        `  小計：${formatJPY(vb.subtotal)} / 送料：${
          vb.shippingFee === 0 ? '無料' : formatJPY(vb.shippingFee)
        } / 実質手取り：${formatJPY(vb.netProceeds)}`,
      ].join('\n');
    });

    const text = [
      `案件：${caseRecord.id}（${caseRecord.customerLabel}）売却確定リスト`,
      `実質手取り合計：${formatJPY(summary.netProceeds)}`,
      '',
      ...lines,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('業者別発送リストをコピーしました');
    } catch {
      showToast('コピーに失敗しました');
    }
  };

  return (
    <div>
      <CaseWorkflowHeader
        caseRecord={caseRecord}
        activeStep="decide"
        itemCount={items.length}
      />

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-6">
        {/* 常時表示：実質手取り＆粗利シミュレーションサマリー */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <div className="text-[11px] font-medium text-[#475569]">
                  選択中（{summary.selectedCount}/{summary.totalItems}点）
                </div>
                <div className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                  {formatJPY(summary.grossTotal)}
                </div>
                <div className="text-[11px] text-[#64748B]">査定額合計</div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#475569]">
                  送料合計（{summary.vendorBreakdowns.length}社）
                </div>
                <div className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
                  {summary.totalShipping === 0
                    ? '¥0（無料）'
                    : `-${formatJPY(summary.totalShipping)}`}
                </div>
                <div className="text-[11px] text-[#64748B]">
                  送料無料ライン自動判定
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#475569]">
                  実質手取り額
                </div>
                <div className="mt-1 text-xl font-bold text-[#059669] tabular-nums">
                  {formatJPY(summary.netProceeds)}
                </div>
                <div className="text-[11px] text-[#64748B]">
                  査定額 − 送料
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-[#475569]">
                  想定粗利
                  {summary.pricedPurchaseCount > 0 &&
                  summary.pricedPurchaseCount < summary.selectedCount
                    ? `（仕入有${summary.pricedPurchaseCount}点）`
                    : ''}
                </div>
                <div
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    summary.estimatedProfit === null
                      ? 'text-[#64748B]'
                      : summary.estimatedProfit >= 0
                      ? 'text-[#1E3A5F]'
                      : 'text-[#DC2626]'
                  }`}
                >
                  {summary.estimatedProfit === null
                    ? '仕入未入力'
                    : formatJPY(summary.estimatedProfit)}
                </div>
                <div className="text-[11px] text-[#64748B] tabular-nums">
                  {summary.profitMargin !== null
                    ? `粗利率 ${summary.profitMargin.toFixed(1)}%`
                    : '仕入値入力で自動算出'}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={handleCommitDecisions}
                className="flex h-12 items-center justify-center gap-2 rounded-md bg-[#059669] px-5 text-sm font-semibold text-white hover:bg-[#047857] whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4" />
                {caseRecord.status === 'decided'
                  ? '売却先を更新して確定'
                  : '売却先を確定する'}
              </button>
            </div>
          </div>

          {/* 決定モード切替：バラ売り vs まるごと1社 */}
          <div className="mt-4 border-t border-[#E2E8F0] pt-4">
            <div className="mb-2 text-xs font-semibold text-[#475569]">
              決定モード切替（ワンタップでシミュレーション）
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSelectBestSplit}
                className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  decisionMode === 'split'
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                商品ごとに最高値（バラ売り）
              </button>

              {singleVendorSimulations.map((sim) => {
                const active = decisionMode === sim.vendor.id;
                return (
                  <button
                    key={sim.vendor.id}
                    type="button"
                    disabled={sim.availableCount === 0}
                    onClick={() => handleSelectSingleVendor(sim.vendor.id)}
                    className={`min-h-[40px] rounded-md border px-3 py-1.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      active
                        ? 'border-[#1E3A5F] bg-[#EFF6FF] font-semibold text-[#1E3A5F]'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="font-semibold">{sim.vendor.name}に一括</span>
                    <span className="ml-1.5 text-[11px] text-[#475569] tabular-nums">
                      ({sim.availableCount}/{items.length}点 · 手取{' '}
                      {formatJPY(sim.summary.netProceeds)})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* PC / iPad 横並び比較マトリクス (>= 768px) */}
        <section className="hidden overflow-hidden rounded-lg border border-[#E2E8F0] bg-white md:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <th className="w-64 p-3.5 font-semibold text-[#0F172A]">
                    商品明細（仕入値）
                  </th>
                  {vendors.map((v) => (
                    <th
                      key={v.id}
                      className="min-w-[165px] border-l border-[#E2E8F0] p-3.5 align-top"
                    >
                      <div className="font-semibold text-[#0F172A]">{v.name}</div>
                      <div className="mt-1 text-[11px] font-normal text-[#64748B] tabular-nums">
                        保証 {v.guaranteeDays}
                        {v.excludeWeekends ? '営業日' : '日'} ·{' '}
                        {v.freeShippingThreshold === 0
                          ? '送料無料'
                          : `送料${formatJPY(v.shippingFee)} (${formatJPY(
                              v.freeShippingThreshold
                            )}〜無料)`}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((item) => {
                  const bestVendorId = highestVendorByItemId[item.id]?.vendorId;
                  const selectedVendorId = selectionByItemId[item.id];

                  return (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]/60">
                      <td className="p-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          {item.photos[0] ? (
                            <img
                              src={item.photos[0]}
                              alt={item.name}
                              className="h-11 w-11 shrink-0 rounded border border-[#E2E8F0] object-cover bg-white"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[#E2E8F0] bg-[#F8FAFC] font-bold text-[#1E3A5F] tabular-nums">
                              {formatItemCircleNumber(item.itemNumber)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0F172A]">
                              <span className="mr-1 text-[#1E3A5F] tabular-nums">
                                {formatItemCircleNumber(item.itemNumber)}
                              </span>
                              {item.name}
                            </div>
                            <div className="mt-1 text-[11px] text-[#475569] tabular-nums">
                              {item.category} · 仕入{' '}
                              {item.purchasePrice !== null
                                ? formatJPY(item.purchasePrice)
                                : '未設定'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {vendors.map((v) => {
                        const app = appraisals.find(
                          (a) => a.itemId === item.id && a.vendorId === v.id
                        );
                        const isSelected = selectedVendorId === v.id;
                        const isBest = bestVendorId === v.id;
                        const isSelectable =
                          app &&
                          app.status !== 'rejected' &&
                          app.status !== 'pending' &&
                          app.amount !== null;

                        const rem = app?.expirationDate
                          ? getRemainingDays(app.expirationDate)
                          : null;
                        const sev = getDeadlineSeverity(rem);
                        const isRed = sev === 'expired' || sev === 'today';
                        const isAmber = sev === 'warning';

                        return (
                          <td
                            key={v.id}
                            className="border-l border-[#E2E8F0] p-2 align-top"
                          >
                            {!app || app.status === 'pending' ? (
                              <div className="flex h-24 items-center justify-center rounded text-[11px] text-[#94A3B8]">
                                未回答
                              </div>
                            ) : app.status === 'rejected' ? (
                              <div className="flex h-24 flex-col justify-center rounded bg-[#F8FAFC] p-2.5 text-[#64748B]">
                                <span className="font-semibold text-[#DC2626]">
                                  査定不可
                                </span>
                                {app.memo && (
                                  <span className="mt-1 line-clamp-2 text-[11px]">
                                    {app.memo}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={!isSelectable}
                                onClick={() => handleSelectCell(item.id, v.id)}
                                className={`flex min-h-[96px] w-full flex-col justify-between rounded-md border p-2.5 text-left transition-colors ${
                                  isSelected
                                    ? 'border-[#059669] bg-[#ECFDF5]'
                                    : isBest
                                    ? 'border-[#A7F3D0] bg-[#F0FDF4]/60 hover:bg-[#ECFDF5]'
                                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span
                                    className={`text-sm font-bold tabular-nums ${
                                      isBest || isSelected
                                        ? 'text-[#059669]'
                                        : 'text-[#0F172A]'
                                    }`}
                                  >
                                    {formatJPY(app.amount)}
                                  </span>
                                  {isSelected ? (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-[#059669] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                      <Check className="h-3 w-3" />
                                      選択中
                                    </span>
                                  ) : isBest ? (
                                    <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-semibold text-[#059669]">
                                      最高値
                                    </span>
                                  ) : null}
                                </div>

                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span
                                    className={`font-medium ${
                                      app.status === 'confirmed'
                                        ? 'text-[#059669]'
                                        : 'text-[#D97706]'
                                    }`}
                                  >
                                    {APPRAISAL_STATUS_LABEL[app.status]}
                                  </span>
                                  <span aria-hidden="true" className="text-[#CBD5E1]">
                                    ·
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-0.5 tabular-nums font-medium ${
                                      isRed
                                        ? 'text-[#DC2626]'
                                        : isAmber
                                        ? 'text-[#D97706]'
                                        : 'text-[#64748B]'
                                    }`}
                                  >
                                    {(isRed || isAmber) && (
                                      <AlertTriangle className="h-3 w-3" />
                                    )}
                                    {formatDeadlineLabel(rem)}
                                  </span>
                                </div>

                                <div className="mt-1 text-[10px] text-[#64748B] tabular-nums">
                                  回答 {formatDateSlash(app.repliedDate)} → 期限{' '}
                                  {formatDateSlash(app.expirationDate)}
                                </div>

                                {app.memo && (
                                  <div className="mt-1 line-clamp-1 text-[10px] text-[#475569]">
                                    {app.memo}
                                  </div>
                                )}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* スマホ幅 縦カード比較 UI (< 768px) */}
        <section className="space-y-4 md:hidden">
          {items.map((item) => {
            const bestVendorId = highestVendorByItemId[item.id]?.vendorId;
            const selectedVendorId = selectionByItemId[item.id];

            return (
              <article
                key={item.id}
                className="rounded-lg border border-[#E2E8F0] bg-white p-4"
              >
                <div className="flex items-start gap-3 border-b border-[#E2E8F0] pb-3">
                  {item.photos[0] ? (
                    <img
                      src={item.photos[0]}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded border border-[#E2E8F0] object-cover bg-white"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-bold text-[#1E3A5F] tabular-nums">
                      {formatItemCircleNumber(item.itemNumber)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      <span className="mr-1 text-[#1E3A5F] tabular-nums">
                        {formatItemCircleNumber(item.itemNumber)}
                      </span>
                      {item.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#475569] tabular-nums">
                      {item.category} · 仕入値{' '}
                      {item.purchasePrice !== null
                        ? formatJPY(item.purchasePrice)
                        : '未設定'}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {vendors.map((v) => {
                    const app = appraisals.find(
                      (a) => a.itemId === item.id && a.vendorId === v.id
                    );
                    const isSelected = selectedVendorId === v.id;
                    const isBest = bestVendorId === v.id;
                    const isSelectable =
                      app &&
                      app.status !== 'rejected' &&
                      app.status !== 'pending' &&
                      app.amount !== null;

                    const rem = app?.expirationDate
                      ? getRemainingDays(app.expirationDate)
                      : null;
                    const sev = getDeadlineSeverity(rem);
                    const isRed = sev === 'expired' || sev === 'today';
                    const isAmber = sev === 'warning';

                    if (!app || app.status === 'pending') {
                      return (
                        <div
                          key={v.id}
                          className="flex min-h-[44px] items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#94A3B8]"
                        >
                          <span>{v.name}</span>
                          <span>未回答</span>
                        </div>
                      );
                    }

                    if (app.status === 'rejected') {
                      return (
                        <div
                          key={v.id}
                          className="flex min-h-[44px] items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]"
                        >
                          <span>{v.name}</span>
                          <span className="font-semibold text-[#DC2626]">
                            査定不可
                          </span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={!isSelectable}
                        onClick={() => handleSelectCell(item.id, v.id)}
                        className={`flex min-h-[56px] w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#059669] bg-[#ECFDF5]'
                            : isBest
                            ? 'border-[#A7F3D0] bg-[#F0FDF4]/60'
                            : 'border-[#E2E8F0] bg-white'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-[#0F172A]">
                              {v.name}
                            </span>
                            {isBest && (
                              <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-semibold text-[#059669]">
                                最高値
                              </span>
                            )}
                            {isSelected && (
                              <span className="rounded bg-[#059669] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                選択中
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                            <span
                              className={
                                app.status === 'confirmed'
                                  ? 'font-medium text-[#059669]'
                                  : 'font-medium text-[#D97706]'
                              }
                            >
                              {APPRAISAL_STATUS_LABEL[app.status]}
                            </span>
                            <span className="text-[#CBD5E1]">·</span>
                            <span
                              className={`font-medium ${
                                isRed
                                  ? 'text-[#DC2626]'
                                  : isAmber
                                  ? 'text-[#D97706]'
                                  : 'text-[#475569]'
                              }`}
                            >
                              回答 {formatDateSlash(app.repliedDate)}（
                              {formatDeadlineLabel(rem)}）
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              isBest || isSelected
                                ? 'text-[#059669]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {formatJPY(app.amount)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </section>

        {/* 業者別・発送予定リスト（次工程06引き継ぎサマリー） */}
        {summary.vendorBreakdowns.length > 0 && (
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-[#1E3A5F]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    業者別・発送予定リスト（06 買取依頼書作成向けサマリー）
                  </h2>
                  <p className="text-[11px] text-[#475569]">
                    {caseRecord.status === 'decided'
                      ? '売却先確定済みです。以下の単位で発送および買取依頼書を作成します。'
                      : '現在の選択内容に基づく業者別発送内訳です。「売却先を確定する」で本確定します。'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyShippingSummary}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#1E3A5F] hover:bg-[#F8FAFC]"
              >
                <Copy className="h-3.5 w-3.5" />
                発送リストをコピー
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {summary.vendorBreakdowns.map((vb) => {
                const targetItems = items.filter(
                  (it) => selectionByItemId[it.id] === vb.vendor.id
                );
                return (
                  <div
                    key={vb.vendor.id}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {vb.vendor.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] tabular-nums">
                        <Truck className="h-3.5 w-3.5" />
                        {vb.itemCount}点発送
                      </span>
                    </div>

                    <ul className="mt-2 space-y-1 border-t border-[#E2E8F0] pt-2 text-xs">
                      {targetItems.map((it) => {
                        const app = appraisals.find(
                          (a) => a.itemId === it.id && a.vendorId === vb.vendor.id
                        );
                        return (
                          <li
                            key={it.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate text-[#0F172A]">
                              {formatItemCircleNumber(it.itemNumber)} {it.name}
                            </span>
                            <span className="shrink-0 font-semibold text-[#0F172A] tabular-nums">
                              {formatJPY(app?.amount)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-xs tabular-nums">
                      <span className="text-[#475569]">
                        送料：
                        {vb.shippingFee === 0 ? (
                          <span className="font-medium text-[#059669]">無料</span>
                        ) : (
                          <span className="font-medium text-[#DC2626]">
                            -{formatJPY(vb.shippingFee)}
                            <span className="ml-1 text-[10px] text-[#64748B]">
                              (あと{formatJPY(vb.amountToFreeShipping)}で無料)
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-[#059669]">
                        手取 {formatJPY(vb.netProceeds)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
