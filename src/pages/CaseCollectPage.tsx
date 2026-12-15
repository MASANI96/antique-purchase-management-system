import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileImage,
  FileText,
  Keyboard,
  Loader2,
  ScanText,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CaseWorkflowHeader } from '../components/CaseWorkflowHeader';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  addCalendarDaysStr,
  APPRAISAL_STATUS_LABEL,
  calculateExpirationDate,
  formatDateSlash,
  formatItemCircleNumber,
  formatJPY,
  getTodayDateStr,
  parseVendorReplyText,
  resizeImageToBase64,
  VENDOR_FORMAT_LABEL,
} from '../lib/domainUtils';
import { generateDemoLineScreenshot } from '../lib/sampleAssets';
import { AppraisalStatus } from '../types/domain';

type InputMode = 'paste' | 'screenshot' | 'manual';

interface DraftRow {
  itemId: string;
  itemNumber: number;
  amountStr: string;
  status: AppraisalStatus;
  memo: string;
  highlightMissing: boolean;
}

export function CaseCollectPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const { snapshot, upsertAppraisalsBatch, showToast } = useWorkspace();

  const caseRecord = snapshot.cases.find((c) => c.id === caseId) || null;
  const items = useMemo(
    () =>
      snapshot.items
        .filter((i) => i.caseId === caseId)
        .sort((a, b) => a.itemNumber - b.itemNumber),
    [snapshot.items, caseId]
  );
  const vendors = snapshot.vendors;

  const [selectedVendorId, setSelectedVendorId] = useState<string>(() => {
    // 未回答業者があれば最初の未回答業者を初期選択
    if (!caseId) return vendors[0]?.id || '';
    const existing = snapshot.appraisals.filter((a) => a.caseId === caseId);
    const unreplied = vendors.find(
      (v) => !existing.some((a) => a.vendorId === v.id && a.status !== 'pending')
    );
    return unreplied?.id || vendors[0]?.id || '';
  });

  const selectedVendor =
    vendors.find((v) => v.id === selectedVendorId) || vendors[0] || null;

  const today = getTodayDateStr();
  const yesterday = addCalendarDaysStr(today, -1);
  const twoDaysAgo = addCalendarDaysStr(today, -2);

  const [repliedDate, setRepliedDate] = useState<string>(today);
  const [mode, setMode] = useState<InputMode>('paste');

  // 編集中の行データ
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);

  // テキスト貼付モード用
  const [pasteText, setPasteText] = useState('');
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);

  // スクショ疑似AI解析モード用
  const [screenshotSrc, setScreenshotSrc] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [imageAnalyzed, setImageAnalyzed] = useState(false);

  // 選択業者が変わったら既存回答データでドラフト初期化
  useEffect(() => {
    if (!caseId || !selectedVendor) return;
    const vendorAppraisals = snapshot.appraisals.filter(
      (a) => a.caseId === caseId && a.vendorId === selectedVendor.id
    );
    const existingDate = vendorAppraisals.find((a) => a.repliedDate)?.repliedDate;
    setRepliedDate(existingDate || getTodayDateStr());

    setDraftRows(
      items.map((item) => {
        const found = vendorAppraisals.find((a) => a.itemId === item.id);
        return {
          itemId: item.id,
          itemNumber: item.itemNumber,
          amountStr:
            found && found.amount !== null ? String(found.amount) : '',
          status: found ? found.status : 'pending',
          memo: found ? found.memo : '',
          highlightMissing: false,
        };
      })
    );
    setParseWarnings([]);
    setImageAnalyzed(false);
  }, [caseId, selectedVendor, items, snapshot.appraisals]);

  if (!caseRecord || !selectedVendor) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-medium text-[#0F172A]">
          案件または業者データが見つかりません
        </p>
      </div>
    );
  }

  const computedExpiration = calculateExpirationDate(
    repliedDate,
    selectedVendor.guaranteeDays,
    selectedVendor.excludeWeekends
  );

  // テキスト解析実行
  const handleParseText = () => {
    if (!pasteText.trim()) {
      showToast('業者の返信テキストを貼り付けてください');
      return;
    }

    const result = parseVendorReplyText(
      pasteText,
      items,
      selectedVendor.replyFormat
    );

    setParseWarnings(result.warnings);
    setDraftRows((prev) =>
      items.map((item) => {
        const parsed = result.entries.find((e) => e.itemId === item.id);
        const existing = prev.find((r) => r.itemId === item.id);
        if (!parsed || parsed.isMissing) {
          return {
            itemId: item.id,
            itemNumber: item.itemNumber,
            amountStr: existing?.amountStr || '',
            status: existing?.status || 'pending',
            memo: existing?.memo || '',
            highlightMissing: true,
          };
        }
        return {
          itemId: item.id,
          itemNumber: item.itemNumber,
          amountStr: parsed.amount !== null ? String(parsed.amount) : '',
          status: parsed.status,
          memo: parsed.memo || existing?.memo || '',
          highlightMissing: false,
        };
      })
    );

    if (result.warnings.length === 0) {
      showToast(`${result.parsedCount}件の査定結果を反映しました`);
    } else {
      showToast('抽出結果に要確認項目があります');
    }
  };

  // デモ返信サンプル挿入
  const handleInsertSampleReply = (kind: 'complete' | 'missing') => {
    if (selectedVendor.replyFormat === 'top_to_bottom') {
      const lines =
        kind === 'complete'
          ? items.map((_, i) => `${(42 + i * 15) * 10000}`)
          : items.slice(0, Math.max(1, items.length - 1)).map((_, i) => `${40 + i * 10}万`);
      setPasteText(lines.join('\n'));
      return;
    }

    if (selectedVendor.replyFormat === 'bottom_to_top') {
      const reversed = [...items].reverse();
      const lines =
        kind === 'complete'
          ? reversed.map((it) =>
              it.category === '時計' ? '115万' : it.category === 'バッグ' ? '239万' : '41.5万'
            )
          : ['41.5万'];
      setPasteText(lines.join('\n'));
      return;
    }

    const targetItems =
      kind === 'complete'
        ? items
        : items.filter((_, idx) => idx !== 1); // ②を意図的に抜かして欠番アラート実演

    const text = targetItems
      .map((it) => {
        const sampleAmt =
          it.category === '時計'
            ? '1,170,000円'
            : it.category === 'バッグ'
            ? '241万円（概算）'
            : it.category === '貴金属'
            ? '412,000円'
            : '74万円';
        return `${formatItemCircleNumber(it.itemNumber)}${it.name}\n金額：${sampleAmt}`;
      })
      .join('\n\n');
    setPasteText(text);
  };

  // スクショ画像アップロード
  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await resizeImageToBase64(file);
      setScreenshotSrc(base64);
      setImageAnalyzed(false);
    } catch {
      showToast('画像の読み込みに失敗しました');
    } finally {
      e.target.value = '';
    }
  };

  // デモ用LINEスクショ読込
  const handleLoadDemoScreenshot = () => {
    const demoImg = generateDemoLineScreenshot(items.map((i) => i.name));
    setScreenshotSrc(demoImg);
    setImageAnalyzed(false);
  };

  // 疑似画像解析（1.5秒ローディング後、確定前プレビューへ反映）
  const handleRunMockImageParse = () => {
    if (!screenshotSrc) {
      showToast('先にスクリーンショット画像を読み込んでください');
      return;
    }
    setIsAnalyzingImage(true);
    window.setTimeout(() => {
      setDraftRows(
        items.map((it, idx) => {
          const baseAmount =
            it.category === '時計'
              ? 1160000
              : it.category === 'バッグ'
              ? 2400000
              : it.category === '貴金属'
              ? 405000
              : 720000 - idx * 50000;
          const isEst = it.category === 'バッグ';
          return {
            itemId: it.id,
            itemNumber: it.itemNumber,
            amountStr: String(baseAmount),
            status: isEst ? 'estimated' : 'confirmed',
            memo: isEst ? '実物確認後、角スレによる減額可能性あり' : '箱・保証書付で確定',
            highlightMissing: false,
          };
        })
      );
      setIsAnalyzingImage(false);
      setImageAnalyzed(true);
      showToast('画像から金額を読み取りました。内容を確認して保存してください');
    }, 1500);
  };

  const updateDraftRow = (itemId: string, patch: Partial<DraftRow>) => {
    setDraftRows((prev) =>
      prev.map((row) =>
        row.itemId === itemId
          ? { ...row, ...patch, highlightMissing: false }
          : row
      )
    );
  };

  const handleSaveVendorResults = () => {
    const inputs = draftRows.map((row) => {
      const parsedAmount = row.amountStr ? parseInt(row.amountStr, 10) : NaN;
      const validAmount =
        row.status === 'rejected' || row.status === 'pending'
          ? null
          : !Number.isNaN(parsedAmount)
          ? parsedAmount
          : null;

      const effectiveStatus: AppraisalStatus =
        row.status === 'pending' && validAmount !== null
          ? 'confirmed'
          : row.status;

      return {
        caseId: caseRecord.id,
        itemId: row.itemId,
        vendorId: selectedVendor.id,
        amount: validAmount,
        status: effectiveStatus,
        repliedDate,
        expirationDate:
          effectiveStatus === 'rejected' || effectiveStatus === 'pending'
            ? null
            : computedExpiration,
        memo: row.memo.trim(),
      };
    });

    upsertAppraisalsBatch(inputs);
    showToast(`${selectedVendor.name}の査定結果を保存しました`);
  };

  return (
    <div>
      <CaseWorkflowHeader
        caseRecord={caseRecord}
        activeStep="collect"
        itemCount={items.length}
      />

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-6">
        {/* 上部：対象業者＆回答日（起算日）設定 */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <label className="block text-xs font-semibold text-[#0F172A]">
                入力対象の買取業者
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {vendors.map((v) => {
                  const hasReplied = snapshot.appraisals.some(
                    (a) =>
                      a.caseId === caseRecord.id &&
                      a.vendorId === v.id &&
                      a.status !== 'pending'
                  );
                  const active = v.id === selectedVendor.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVendorId(v.id)}
                      className={`flex min-h-[44px] items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-[#1E3A5F] bg-[#EFF6FF] text-[#1E3A5F]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="truncate text-xs font-semibold">{v.name}</span>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          hasReplied ? 'text-[#059669]' : 'text-[#64748B]'
                        }`}
                      >
                        {hasReplied ? '回答済' : '未回答'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-[#475569]">
                返信形式：{VENDOR_FORMAT_LABEL[selectedVendor.replyFormat]} · 保証：
                {selectedVendor.guaranteeDays}
                {selectedVendor.excludeWeekends ? '営業日（土日除く）' : '日間'}
              </p>
            </div>

            <div className="lg:col-span-6">
              <label className="block text-xs font-semibold text-[#0F172A]">
                業者の回答日（保証期限の起算日）
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {[
                  { label: '本日', date: today },
                  { label: '昨日', date: yesterday },
                  { label: '一昨日', date: twoDaysAgo },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setRepliedDate(preset.date)}
                    className={`h-10 rounded-md border px-3 text-xs font-medium transition-colors ${
                      repliedDate === preset.date
                        ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <input
                  type="date"
                  value={repliedDate}
                  onChange={(e) => setRepliedDate(e.target.value)}
                  className="h-10 rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
              <div className="mt-2 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] tabular-nums">
                算出される価格保証期限：
                <strong className="ml-1 font-semibold text-[#1E3A5F]">
                  {formatDateSlash(computedExpiration)}
                </strong>
                <span className="ml-2 text-[#64748B]">
                  （{selectedVendor.guaranteeDays}
                  {selectedVendor.excludeWeekends ? '営業日換算' : '日'}）
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 入力モード切替（3モード） */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
          <div className="grid grid-cols-3 gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded px-2 text-xs font-semibold transition-colors ${
                mode === 'paste'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span className="truncate">テキスト貼付</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('screenshot')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded px-2 text-xs font-semibold transition-colors ${
                mode === 'screenshot'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <ScanText className="h-4 w-4 shrink-0" />
              <span className="truncate">スクショ読取</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded px-2 text-xs font-semibold transition-colors ${
                mode === 'manual'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <Keyboard className="h-4 w-4 shrink-0" />
              <span className="truncate">高速手入力</span>
            </button>
          </div>

          {/* モード1：テキスト貼付（自動パース） */}
          {mode === 'paste' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#475569]">
                  LINEの返信文を貼り付けて解析します（「40万」「400,000円」「NG」「下から順」等に対応）。
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInsertSampleReply('complete')}
                    className="h-8 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-[11px] font-medium text-[#1E3A5F] hover:bg-[#EFF6FF]"
                  >
                    サンプル返信を入力
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsertSampleReply('missing')}
                    className="h-8 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-[11px] font-medium text-[#475569] hover:bg-[#F1F5F9]"
                  >
                    欠番テスト用を入力
                  </button>
                </div>
              </div>

              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={`例：\n①ロレックス デイトジャスト\n金額：118万\n\n②エルメス バーキン30\n金額：240万 概算`}
                className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 font-mono text-xs leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
              />

              <button
                type="button"
                onClick={handleParseText}
                className="flex h-11 w-full items-center justify-center rounded-md bg-[#1E3A5F] px-4 text-sm font-semibold text-white hover:bg-[#162C49] sm:w-auto"
              >
                解析して下の確認表へ反映
              </button>

              {parseWarnings.length > 0 && (
                <div className="rounded-md border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#D97706]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    抽出結果の不一致・欠番アラート
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {parseWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* モード2：スクショ疑似AI解析 */}
          {mode === 'screenshot' && (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#475569]">
                  写真引用リプライ等のLINEスクリーンショットから金額を読み取り、目視照合のうえ確定します。
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">
                  <Upload className="h-4 w-4" />
                  スクショ画像をアップロード
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleScreenshotUpload}
                  />
                </label>

                <button
                  type="button"
                  onClick={handleLoadDemoScreenshot}
                  className="flex h-11 items-center justify-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EFF6FF]"
                >
                  <FileImage className="h-4 w-4" />
                  デモ用LINEスクショを読み込む
                </button>

                <button
                  type="button"
                  disabled={!screenshotSrc || isAnalyzingImage}
                  onClick={handleRunMockImageParse}
                  className="flex h-11 items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
                >
                  {isAnalyzingImage ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      読み取り中...
                    </>
                  ) : (
                    <>
                      <ScanText className="h-4 w-4" />
                      画像から金額を読み取る
                    </>
                  )}
                </button>
              </div>

              {imageAnalyzed && (
                <div className="flex items-center gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#059669]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  読み取り結果を右（下）の確認欄に反映しました。画像と見比べて必要があれば修正してください。
                </div>
              )}
            </div>
          )}

          {/* モード3：高速手入力の説明 */}
          {mode === 'manual' && (
            <p className="mt-3 text-xs text-[#475569]">
              各商品の金額欄をタップすると数字テンキーが開きます。入力後、最下部の「この内容で確定保存」を押してください。
            </p>
          )}

          {/* 共通：Human-in-the-loop 確定前確認テーブル（スクショモード時は左に画像照合ビュー） */}
          <div className="mt-5 border-t border-[#E2E8F0] pt-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {mode === 'screenshot' && screenshotSrc && (
                <div className="lg:col-span-5">
                  <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                    <div className="mb-1.5 text-[11px] font-semibold text-[#475569]">
                      照合用スクリーンショット
                    </div>
                    <img
                      src={screenshotSrc}
                      alt="アップロードされたLINEスクリーンショット"
                      className="mx-auto max-h-[460px] w-full rounded object-contain bg-white"
                    />
                  </div>
                </div>
              )}

              <div
                className={
                  mode === 'screenshot' && screenshotSrc
                    ? 'lg:col-span-7'
                    : 'lg:col-span-12'
                }
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    確定前確認・編集（{selectedVendor.name}）
                  </h3>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    全{items.length}点
                  </span>
                </div>

                <div className="space-y-3">
                  {items.map((item) => {
                    const row = draftRows.find((r) => r.itemId === item.id) || {
                      itemId: item.id,
                      itemNumber: item.itemNumber,
                      amountStr: '',
                      status: 'pending' as AppraisalStatus,
                      memo: '',
                      highlightMissing: false,
                    };

                    return (
                      <div
                        key={item.id}
                        className={`rounded-md border p-3.5 transition-colors ${
                          row.highlightMissing
                            ? 'border-[#D97706] bg-[#FFFBEB]'
                            : 'border-[#E2E8F0] bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {item.photos[0] ? (
                            <img
                              src={item.photos[0]}
                              alt={item.name}
                              className="h-12 w-12 shrink-0 rounded border border-[#E2E8F0] object-cover bg-white"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#1E3A5F] tabular-nums">
                              {formatItemCircleNumber(item.itemNumber)}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-sm font-semibold text-[#0F172A]">
                                <span className="mr-1.5 text-[#1E3A5F] tabular-nums">
                                  {formatItemCircleNumber(item.itemNumber)}
                                </span>
                                {item.name}
                              </div>
                              {row.highlightMissing && (
                                <span className="text-[11px] font-semibold text-[#D97706]">
                                  テキスト未抽出・要確認
                                </span>
                              )}
                            </div>

                            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                              {/* 金額 */}
                              <div className="sm:col-span-5">
                                <label className="block text-[11px] text-[#475569]">
                                  査定金額（円）
                                </label>
                                <div className="relative mt-1">
                                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                                    ¥
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    disabled={row.status === 'rejected'}
                                    value={
                                      row.status === 'rejected' ? '' : row.amountStr
                                    }
                                    onChange={(e) => {
                                      const cleaned = e.target.value.replace(
                                        /[^\d]/g,
                                        ''
                                      );
                                      updateDraftRow(item.id, {
                                        amountStr: cleaned,
                                        status:
                                          cleaned && row.status === 'pending'
                                            ? 'confirmed'
                                            : row.status,
                                      });
                                    }}
                                    placeholder={
                                      row.status === 'rejected'
                                        ? '査定不可'
                                        : '例：400000'
                                    }
                                    className="h-11 w-full rounded border border-[#CBD5E1] bg-white pl-7 pr-2.5 text-sm font-semibold text-[#0F172A] tabular-nums focus:border-[#1E3A5F] focus:outline-none disabled:bg-[#F1F5F9]"
                                  />
                                </div>
                              </div>

                              {/* ステータス */}
                              <div className="sm:col-span-7">
                                <label className="block text-[11px] text-[#475569]">
                                  回答区分
                                </label>
                                <div className="mt-1 grid grid-cols-4 gap-1">
                                  {(
                                    [
                                      'confirmed',
                                      'estimated',
                                      'rejected',
                                      'pending',
                                    ] as const
                                  ).map((st) => {
                                    const active = row.status === st;
                                    const activeCls =
                                      st === 'confirmed'
                                        ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]'
                                        : st === 'estimated'
                                        ? 'border-[#D97706] bg-[#FFFBEB] text-[#D97706]'
                                        : st === 'rejected'
                                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                                        : 'border-[#64748B] bg-[#F1F5F9] text-[#0F172A]';
                                    return (
                                      <button
                                        key={st}
                                        type="button"
                                        onClick={() =>
                                          updateDraftRow(item.id, { status: st })
                                        }
                                        className={`h-11 rounded border text-xs font-semibold transition-colors whitespace-nowrap ${
                                          active
                                            ? activeCls
                                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                                        }`}
                                      >
                                        {APPRAISAL_STATUS_LABEL[st]}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <div className="mt-2">
                              <input
                                type="text"
                                value={row.memo}
                                onChange={(e) =>
                                  updateDraftRow(item.id, { memo: e.target.value })
                                }
                                placeholder="減額条件・業者コメント（任意）"
                                className="h-9 w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleSaveVendorResults}
                    className="flex h-12 flex-1 items-center justify-center rounded-md bg-[#1E3A5F] px-6 text-sm font-semibold text-white hover:bg-[#162C49]"
                  >
                    この内容で確定保存（{selectedVendor.name}）
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/cases/${caseRecord.id}/decide`)}
                    className="flex h-12 items-center justify-center gap-1.5 rounded-md border border-[#1E3A5F] bg-white px-5 text-sm font-semibold text-[#1E3A5F] hover:bg-[#EFF6FF] whitespace-nowrap"
                  >
                    <span>05 売却先の比較・決定へ</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 全社の回収状況サマリー表 */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            業者別の回収状況サマリー
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#475569]">
                  <th className="py-2 pr-3 font-medium">買取業者</th>
                  <th className="py-2 px-3 font-medium">回答日</th>
                  <th className="py-2 px-3 font-medium">保証期限</th>
                  <th className="py-2 px-3 font-medium">回答点数</th>
                  <th className="py-2 pl-3 text-right font-medium">査定合計</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {vendors.map((v) => {
                  const vApps = snapshot.appraisals.filter(
                    (a) => a.caseId === caseRecord.id && a.vendorId === v.id
                  );
                  const answered = vApps.filter((a) => a.status !== 'pending');
                  const sum = answered.reduce(
                    (acc, a) => acc + (a.amount || 0),
                    0
                  );
                  const repDate = answered[0]?.repliedDate || null;
                  const expDate =
                    answered.find((a) => a.expirationDate)?.expirationDate || null;

                  return (
                    <tr
                      key={v.id}
                      onClick={() => setSelectedVendorId(v.id)}
                      className={`cursor-pointer transition-colors hover:bg-[#F8FAFC] ${
                        v.id === selectedVendor.id ? 'bg-[#EFF6FF]/60' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">
                        {v.name}
                      </td>
                      <td className="py-2.5 px-3 text-[#475569] tabular-nums">
                        {formatDateSlash(repDate)}
                      </td>
                      <td className="py-2.5 px-3 text-[#475569] tabular-nums">
                        {formatDateSlash(expDate)}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {answered.length}/{items.length}点
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-[#0F172A] tabular-nums">
                        {answered.length > 0 ? formatJPY(sum) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
