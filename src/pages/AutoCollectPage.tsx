import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileImage,
  FileText,
  Loader2,
  RotateCcw,
  ScanText,
  Sparkles,
  Upload,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  addCalendarDaysStr,
  APPRAISAL_STATUS_LABEL,
  calculateExpirationDate,
  CaseMatchCandidate,
  CaseMatchCandidate as CandidateType,
  formatDateSlash,
  formatItemCircleNumber,
  getTodayDateStr,
  matchCasesForVendorReply,
  MatchCasesOutput,
  resizeImageToBase64,
  VENDOR_FORMAT_LABEL,
} from '../lib/domainUtils';
import {
  DEMO_LINE_SCREENSHOTS,
  DEMO_OCR_TEXT_AMOUNT_ONLY,
  DEMO_OCR_TEXT_CASE2,
  DemoScreenshotPresetKey,
  mockExtractTextFromScreenshot,
} from '../lib/sampleAssets';
import { AppraisalStatus, ItemRecord } from '../types/domain';

type InputMode = 'paste' | 'screenshot';

interface DraftRow {
  itemId: string;
  itemNumber: number;
  amountStr: string;
  status: AppraisalStatus;
  memo: string;
  highlightMissing: boolean;
}

const SAMPLE_TEXT_CASE1 = [
  '①ロレックス デイトジャスト 126234 ブルー',
  '金額：1,195,000円',
  '',
  '②エルメス バーキン30 トゴ ノワール B刻印',
  '金額：2,450,000円（概算）',
  '',
  '③K18 喜平ネックレス 6面W 30.2g 50cm',
  '金額：418,000円',
  '',
  '[管理ID: CASE-202612-001]',
].join('\n');

const SAMPLE_TEXT_CASE2 = DEMO_OCR_TEXT_CASE2;
const SAMPLE_TEXT_AMOUNT_ONLY = DEMO_OCR_TEXT_AMOUNT_ONLY;

function buildDraftRowsFromCandidate(cand: CaseMatchCandidate): DraftRow[] {
  return cand.items.map((item) => {
    const parsed = cand.parseResult.entries.find((e) => e.itemId === item.id);
    if (!parsed || parsed.isMissing) {
      return {
        itemId: item.id,
        itemNumber: item.itemNumber,
        amountStr: '',
        status: 'pending',
        memo: '',
        highlightMissing: true,
      };
    }
    return {
      itemId: item.id,
      itemNumber: item.itemNumber,
      amountStr: parsed.amount !== null ? String(parsed.amount) : '',
      status: parsed.status,
      memo: parsed.memo || '',
      highlightMissing: false,
    };
  });
}

export function AutoCollectPage() {
  const navigate = useNavigate();
  const { snapshot, upsertAppraisalsBatch, showToast } = useWorkspace();
  const vendors = snapshot.vendors;

  // STEP 1
  const [selectedVendorId, setSelectedVendorId] = useState<string>(
    () => vendors[0]?.id || ''
  );
  const selectedVendor =
    vendors.find((v) => v.id === selectedVendorId) || vendors[0] || null;

  const today = getTodayDateStr();
  const yesterday = addCalendarDaysStr(today, -1);
  const twoDaysAgo = addCalendarDaysStr(today, -2);
  const [repliedDate, setRepliedDate] = useState<string>(today);

  // STEP 2
  const [mode, setMode] = useState<InputMode>('paste');
  const [pasteText, setPasteText] = useState('');

  // スクショ読取モード用
  const [screenshotSrc, setScreenshotSrc] = useState<string | null>(null);
  const [screenshotPresetKey, setScreenshotPresetKey] =
    useState<DemoScreenshotPresetKey | null>(null);
  const [hintText, setHintText] = useState('');
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [usedMockCustomUpload, setUsedMockCustomUpload] = useState(false);

  // STEP 3（自動判別結果・確定）
  const [analyzedRawText, setAnalyzedRawText] = useState<string | null>(null);
  const [includeDecided, setIncludeDecided] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);
  const [savedInfo, setSavedInfo] = useState<{
    caseId: string;
    customerLabel: string;
    vendorName: string;
  } | null>(null);

  // 未回答案件の先頭商品（任意画像アップロード時のモックフォールバック用）
  const fallbackItems = useMemo<ItemRecord[]>(() => {
    if (!selectedVendor) return [];
    const unrepliedCase = snapshot.cases.find(
      (c) =>
        c.status !== 'decided' &&
        !snapshot.appraisals.some(
          (a) =>
            a.caseId === c.id &&
            a.vendorId === selectedVendor.id &&
            a.status !== 'pending'
        )
    );
    const targetCase =
      unrepliedCase || snapshot.cases.find((c) => c.status !== 'decided');
    if (!targetCase) return [];
    return snapshot.items
      .filter((i) => i.caseId === targetCase.id)
      .sort((a, b) => a.itemNumber - b.itemNumber);
  }, [snapshot.cases, snapshot.items, snapshot.appraisals, selectedVendor]);

  // 判別ロジック評価
  const matchOutput = useMemo<MatchCasesOutput | null>(() => {
    if (analyzedRawText === null || !selectedVendor) return null;
    return matchCasesForVendorReply({
      rawText: analyzedRawText,
      vendor: selectedVendor,
      cases: snapshot.cases,
      items: snapshot.items,
      appraisals: snapshot.appraisals,
      includeDecided,
    });
  }, [
    analyzedRawText,
    selectedVendor,
    snapshot.cases,
    snapshot.items,
    snapshot.appraisals,
    includeDecided,
  ]);

  const selectedCandidate = useMemo<CandidateType | null>(() => {
    if (!matchOutput || !selectedCaseId) return null;
    return (
      matchOutput.candidates.find(
        (c) => c.caseRecord.id === selectedCaseId
      ) || null
    );
  }, [matchOutput, selectedCaseId]);

  if (!selectedVendor) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-medium text-[#0F172A]">
          買取業者マスタが登録されていません
        </p>
      </div>
    );
  }

  const computedExpiration = calculateExpirationDate(
    repliedDate,
    selectedVendor.guaranteeDays,
    selectedVendor.excludeWeekends
  );

  // 判別結果をステートに反映する共通処理
  const applyMatchResult = (
    rawText: string,
    nextIncludeDecided: boolean,
    targetVendor = selectedVendor
  ) => {
    const output = matchCasesForVendorReply({
      rawText,
      vendor: targetVendor,
      cases: snapshot.cases,
      items: snapshot.items,
      appraisals: snapshot.appraisals,
      includeDecided: nextIncludeDecided,
    });

    setAnalyzedRawText(rawText);
    setSavedInfo(null);

    if (output.candidates.length === 0 || output.isAmbiguous) {
      setSelectedCaseId(null);
      setDraftRows([]);
      if (output.isAmbiguous) {
        showToast('一致する候補を確認してください');
      } else {
        showToast('一致する案件候補が見つかりませんでした');
      }
      return;
    }

    const top = output.candidates[0];
    setSelectedCaseId(top.caseRecord.id);
    setDraftRows(buildDraftRowsFromCandidate(top));
    showToast(`「${top.caseRecord.customerLabel}」に自動判別しました`);
  };

  // 業者変更時
  const handleSelectVendor = (vendorId: string) => {
    setSelectedVendorId(vendorId);
    const nextVendor = vendors.find((v) => v.id === vendorId);
    if (analyzedRawText !== null && nextVendor) {
      applyMatchResult(analyzedRawText, includeDecided, nextVendor);
    }
  };

  // 売却決定済みチェック切替時
  const handleToggleIncludeDecided = (checked: boolean) => {
    setIncludeDecided(checked);
    if (analyzedRawText !== null) {
      applyMatchResult(analyzedRawText, checked);
    }
  };

  // STEP 2（テキスト貼付）：判別実行
  const handleRunTextMatch = () => {
    if (!pasteText.trim()) {
      showToast('業者の返信テキストを貼り付けてください');
      return;
    }
    setUsedMockCustomUpload(false);
    applyMatchResult(pasteText, includeDecided);
  };

  // STEP 2（スクショ読取）：任意画像アップロード
  const handleScreenshotUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await resizeImageToBase64(file);
      setScreenshotSrc(base64);
      setScreenshotPresetKey(null);
      setUsedMockCustomUpload(true);
      setSavedInfo(null);
    } catch {
      showToast('画像の読み込みに失敗しました');
    } finally {
      e.target.value = '';
    }
  };

  // STEP 2（スクショ読取）：デモ用スクショ読込
  const handleLoadDemoScreenshot = (presetKey: DemoScreenshotPresetKey) => {
    setScreenshotSrc(DEMO_LINE_SCREENSHOTS[presetKey].imageSrc);
    setScreenshotPresetKey(presetKey);
    setUsedMockCustomUpload(false);
    setSavedInfo(null);
  };

  // STEP 2（スクショ読取）：疑似OCR＆案件判別実行
  const handleRunScreenshotMatch = async () => {
    if (!screenshotSrc) {
      showToast('先にスクリーンショット画像を読み込んでください');
      return;
    }
    setIsAnalyzingImage(true);
    try {
      const extractedText = await mockExtractTextFromScreenshot({
        presetKey: screenshotPresetKey ?? undefined,
        hintText,
        fallbackItems,
      });
      setUsedMockCustomUpload(screenshotPresetKey === null);
      applyMatchResult(extractedText, includeDecided);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // 候補カードクリックで案件手動選択
  const handleSelectCandidate = (cand: CaseMatchCandidate) => {
    setSelectedCaseId(cand.caseRecord.id);
    setDraftRows(buildDraftRowsFromCandidate(cand));
    setSavedInfo(null);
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

  // 確定保存
  const handleSave = () => {
    if (!selectedCandidate) return;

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
        caseId: selectedCandidate.caseRecord.id,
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
    setSavedInfo({
      caseId: selectedCandidate.caseRecord.id,
      customerLabel: selectedCandidate.caseRecord.customerLabel,
      vendorName: selectedVendor.name,
    });
    showToast(
      `${selectedVendor.name} → ${selectedCandidate.caseRecord.customerLabel} に保存しました`
    );
  };

  // リセットして次の回答を取り込む
  const handleResetForNext = () => {
    setPasteText('');
    setScreenshotSrc(null);
    setScreenshotPresetKey(null);
    setHintText('');
    setUsedMockCustomUpload(false);
    setAnalyzedRawText(null);
    setSelectedCaseId(null);
    setDraftRows([]);
    setSavedInfo(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 md:px-6 md:py-6">
      {/* ヘッダー説明 */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3.5 md:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-[#0F172A] md:text-lg">
              業者回答の自動振分（一括回収）
            </h1>
            <p className="mt-0.5 text-xs text-[#475569]">
              業者から届いたLINE返信やスクリーンショットから該当案件を自動判別し、そのまま査定結果として登録できます。
            </p>
          </div>
          {analyzedRawText !== null && (
            <button
              type="button"
              onClick={handleResetForNext}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              入力をリセット
            </button>
          )}
        </div>
      </div>

      {/* STEP 1：回答が来た買取業者 & 回答日の選択 */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 items-center rounded bg-[#1E3A5F] px-2 text-xs font-bold text-white tabular-nums">
            STEP 1
          </span>
          <h2 className="text-sm font-bold text-[#0F172A] md:text-base">
            回答が来た買取業者 & 回答日の選択
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label className="block text-xs font-semibold text-[#0F172A]">
              回答元の買取業者
            </label>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {vendors.map((v) => {
                const active = v.id === selectedVendor.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectVendor(v.id)}
                    className={`flex min-h-[44px] flex-col items-start justify-center rounded-md border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#1E3A5F] bg-[#EFF6FF] text-[#1E3A5F]'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="w-full truncate text-xs font-semibold">
                      {v.name}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                      {VENDOR_FORMAT_LABEL[v.replyFormat]} · 保証
                      {v.guaranteeDays}
                      {v.excludeWeekends ? '営業日（土日除く）' : '日間'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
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
                  className={`min-h-[44px] rounded-md border px-3.5 text-xs font-medium transition-colors ${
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
                className="min-h-[44px] rounded-md border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#0F172A] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div className="mt-2.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#0F172A] tabular-nums">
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

      {/* STEP 2：回答結果の添付 */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 items-center rounded bg-[#1E3A5F] px-2 text-xs font-bold text-white tabular-nums">
            STEP 2
          </span>
          <h2 className="text-sm font-bold text-[#0F172A] md:text-base">
            回答結果の添付（LINEテキスト または スクリーンショット）
          </h2>
        </div>

        {/* 2モード切替 */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setMode('paste')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors ${
              mode === 'paste'
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
            }`}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span>テキスト貼付</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('screenshot')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors ${
              mode === 'screenshot'
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
            }`}
          >
            <ScanText className="h-4 w-4 shrink-0" />
            <span>スクショ読取</span>
          </button>
        </div>

        {/* モード1：テキスト貼付 */}
        {mode === 'paste' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#475569]">
                LINEの返信メッセージをそのまま貼り付けてください（管理IDタグ・商品名・点数・金額帯から案件を特定します）。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_TEXT_CASE1)}
                  className="min-h-[44px] rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E3A5F] hover:bg-[#EFF6FF]"
                >
                  田中様(3点)の返信例
                </button>
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_TEXT_CASE2)}
                  className="min-h-[44px] rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#1E3A5F] hover:bg-[#EFF6FF]"
                >
                  佐藤様(2点)の返信例
                </button>
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_TEXT_AMOUNT_ONLY)}
                  className="min-h-[44px] rounded border border-[#F59E0B] bg-[#FFFBEB] px-3 text-xs font-medium text-[#D97706] hover:bg-[#FEF3C7]"
                >
                  金額のみ(2行・要確認)の返信例
                </button>
              </div>
            </div>

            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`例：\n①ロレックス デイトジャスト 126234\n金額：1,180,000円\n\n[管理ID: CASE-202612-001]`}
              className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 font-mono text-xs leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
            />

            <button
              type="button"
              onClick={handleRunTextMatch}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-5 text-sm font-semibold text-white hover:bg-[#162C49] sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              案件を判別して金額を読み取る
            </button>
          </div>
        )}

        {/* モード2：スクショ読取 */}
        {mode === 'screenshot' && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-[#475569]">
              LINEトーク画面のスクリーンショットを読み込み、文字・金額を抽出して該当案件を判別します。
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">
                <Upload className="h-4 w-4" />
                スクショ画像をアップロード
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleScreenshotUpload}
                />
              </label>

              {(
                ['case1', 'case2', 'amount_only'] as DemoScreenshotPresetKey[]
              ).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleLoadDemoScreenshot(key)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                    screenshotPresetKey === key
                      ? 'border-[#1E3A5F] bg-[#EFF6FF] text-[#1E3A5F]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A5F] hover:bg-[#EFF6FF]'
                  }`}
                >
                  <FileImage className="h-4 w-4 shrink-0" />
                  {DEMO_LINE_SCREENSHOTS[key].label}
                </button>
              ))}
            </div>

            {screenshotSrc && (
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#475569]">
                    読込済みスクリーンショット
                    {screenshotPresetKey
                      ? `（デモ：${DEMO_LINE_SCREENSHOTS[screenshotPresetKey].label}）`
                      : '（アップロード画像）'}
                  </span>
                  {screenshotPresetKey === null && (
                    <span className="rounded border border-[#F59E0B] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#D97706]">
                      モック疑似解析モードで動作中
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <img
                      src={screenshotSrc}
                      alt="読み込んだLINEスクリーンショット"
                      className="mx-auto max-h-60 w-full rounded border border-[#E2E8F0] bg-white object-contain"
                    />
                  </div>
                  <div className="flex flex-col justify-between gap-3 md:col-span-7">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A]">
                        補助キーワード / 点数メモ（任意）
                      </label>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        任意の画像をアップロードした際のテスト補助用です。未入力時は未回答案件の先頭商品を仮抽出します。
                      </p>
                      <textarea
                        rows={3}
                        value={hintText}
                        onChange={(e) => setHintText(e.target.value)}
                        placeholder="例：カルティエ 745,000円 / スピーディ 168,000円"
                        className="mt-1.5 w-full rounded-md border border-[#E2E8F0] bg-white p-2.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isAnalyzingImage}
                      onClick={handleRunScreenshotMatch}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-5 text-sm font-semibold text-white hover:bg-[#162C49] disabled:cursor-not-allowed disabled:bg-[#94A3B8] sm:w-auto"
                    >
                      {isAnalyzingImage ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          画像から解析・判別中...
                        </>
                      ) : (
                        <>
                          <ScanText className="h-4 w-4" />
                          画像から案件・金額を判別する
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* STEP 3：判別された案件候補の選択 & 金額確定保存 */}
      {matchOutput && (
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 items-center rounded bg-[#1E3A5F] px-2 text-xs font-bold text-white tabular-nums">
                STEP 3
              </span>
              <h2 className="text-sm font-bold text-[#0F172A] md:text-base">
                判別された案件候補の確認 & 金額確定保存
              </h2>
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A]">
              <input
                type="checkbox"
                checked={includeDecided}
                onChange={(e) => handleToggleIncludeDecided(e.target.checked)}
                className="h-4 w-4 accent-[#1E3A5F]"
              />
              売却決定済み（decided）の案件も候補に含める
            </label>
          </div>

          {usedMockCustomUpload && (
            <div className="mt-3 flex items-center gap-2 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
              <span>
                モック疑似解析モードで動作中：アップロード画像のOCR代わりに補助メモまたは未回答案件データで仮抽出しています。金額を確認・修正して保存してください。
              </span>
            </div>
          )}

          {/* 曖昧警告バナー */}
          {matchOutput.isAmbiguous && matchOutput.ambiguityMessage && (
            <div className="mt-3 rounded-md border border-[#D97706] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
              <div className="flex items-center gap-2 font-bold text-[#D97706]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                自動判別の確認が必要です（自動選択をロックしています）
              </div>
              <p className="mt-1 leading-relaxed">
                {matchOutput.ambiguityMessage}
              </p>
            </div>
          )}

          {/* 候補案件リスト */}
          {matchOutput.candidates.length === 0 ? (
            <div className="mt-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#475569]">
              候補案件がありません。「売却決定済みの案件も候補に含める」をONにするか、案件一覧から新規案件を作成してください。
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <span>
                  案件候補（スコア順 · {matchOutput.candidates.length}件）
                </span>
                {selectedCaseId === null && (
                  <span className="font-semibold text-[#D97706]">
                    上記の候補から正しい案件をタップして選択してください
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {matchOutput.candidates.map((cand) => {
                  const isSelected = cand.caseRecord.id === selectedCaseId;
                  const confBadge =
                    cand.confidence === 'high'
                      ? {
                          label: '信頼度：高',
                          cls: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
                        }
                      : cand.confidence === 'medium'
                      ? {
                          label: '信頼度：中',
                          cls: 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]',
                        }
                      : {
                          label: '信頼度：低',
                          cls: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
                        };

                  const thumb = cand.items[0]?.photos[0] || null;

                  return (
                    <button
                      key={cand.caseRecord.id}
                      type="button"
                      onClick={() => handleSelectCandidate(cand)}
                      className={`flex min-h-[44px] w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                        isSelected
                          ? 'border-[#1E3A5F] bg-[#EFF6FF] ring-1 ring-[#1E3A5F]'
                          : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={cand.items[0]?.name || cand.caseRecord.customerLabel}
                          className="h-14 w-14 shrink-0 rounded border border-[#E2E8F0] bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#64748B] tabular-nums">
                          {cand.items.length}点
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold ${confBadge.cls}`}
                            >
                              {confBadge.label}
                            </span>
                            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                              {cand.caseRecord.id}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-[#475569] tabular-nums">
                            スコア {cand.score}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">
                            {cand.caseRecord.customerLabel}
                          </span>
                          <span className="text-[11px] text-[#64748B] tabular-nums">
                            来店 {formatDateSlash(cand.caseRecord.visitDate)} ·{' '}
                            {cand.items.length}点
                          </span>
                        </div>

                        <p className="mt-1 truncate text-[11px] text-[#475569]">
                          {cand.items
                            .map(
                              (it) =>
                                `${formatItemCircleNumber(it.itemNumber)}${it.name}`
                            )
                            .join(' / ')}
                        </p>

                        {cand.reasons.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {cand.reasons.map((r, idx) => {
                              const isNeg =
                                r === 'この業者：回答済' ||
                                r === '送信記録外' ||
                                r === '決定済';
                              return (
                                <span
                                  key={idx}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                    isNeg
                                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                                      : 'bg-[#F1F5F9] text-[#334155]'
                                  }`}
                                >
                                  {r}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedCaseId === null && (
                <div className="rounded-md border border-dashed border-[#D97706] bg-[#FFFBEB] p-4 text-center text-xs font-semibold text-[#D97706]">
                  上記の候補から正しい案件をタップして選択してください
                </div>
              )}
            </div>
          )}

          {/* 選択された案件の確定前確認・編集エリア（スクショモード時は左に画像照合） */}
          {selectedCandidate && (
            <div className="mt-5 border-t border-[#E2E8F0] pt-5">
              {selectedCandidate.parseResult.warnings.length > 0 && (
                <div className="mb-4 rounded-md border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#D97706]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    抽出結果の不一致・欠番アラート
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {selectedCandidate.parseResult.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {mode === 'screenshot' && screenshotSrc && (
                  <div className="lg:col-span-5">
                    <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 lg:sticky lg:top-20">
                      <div className="mb-1.5 text-[11px] font-semibold text-[#475569]">
                        照合用スクリーンショット
                      </div>
                      <img
                        src={screenshotSrc}
                        alt="照合用LINEスクリーンショット"
                        className="mx-auto max-h-[460px] w-full rounded bg-white object-contain"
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
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      確定前確認・編集（{selectedVendor.name} →{' '}
                      {selectedCandidate.caseRecord.customerLabel}）
                    </h3>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      全{selectedCandidate.items.length}点
                    </span>
                  </div>

                  <div className="space-y-3">
                    {selectedCandidate.items.map((item) => {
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
                                className="h-12 w-12 shrink-0 rounded border border-[#E2E8F0] bg-white object-cover"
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
                                        row.status === 'rejected'
                                          ? ''
                                          : row.amountStr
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

                                {/* 回答区分 */}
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
                                            updateDraftRow(item.id, {
                                              status: st,
                                            })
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
                                    updateDraftRow(item.id, {
                                      memo: e.target.value,
                                    })
                                  }
                                  placeholder="減額条件・業者コメント（任意）"
                                  className="h-10 w-full rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 保存アクション */}
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={handleSave}
                      className="flex min-h-[48px] w-full items-center justify-center rounded-md bg-[#1E3A5F] px-6 text-sm font-semibold text-white hover:bg-[#162C49]"
                    >
                      この内容で確定保存（{selectedVendor.name} →{' '}
                      {selectedCandidate.caseRecord.customerLabel}）
                    </button>
                  </div>

                  {/* 保存完了バナー */}
                  {savedInfo && (
                    <div className="mt-4 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#059669]">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        保存完了：{savedInfo.vendorName} の査定結果を「
                        {savedInfo.customerLabel}」に登録しました
                      </div>
                      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/cases/${savedInfo.caseId}/decide`)
                          }
                          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-[#059669] px-4 text-xs font-semibold text-white hover:bg-[#047857]"
                        >
                          <span>この案件の 05 売却決定へ進む</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleResetForNext}
                          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span>続けて別の回答を取り込む</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
