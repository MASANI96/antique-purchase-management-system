import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  MAX_PHOTOS_PER_ITEM,
  formatItemCircleNumber,
  getCurrentTimeHHMM,
  getTodayDateStr,
  resizeImageToBase64,
} from '../lib/domainUtils';
import { StorageQuotaError } from '../lib/localStorageRepository';
import { ItemCategory } from '../types/domain';

interface DraftItemForm {
  key: string;
  name: string;
  category: ItemCategory;
  photos: string[];
  purchasePriceStr: string;
}

interface QuickPhotoItem {
  id: string;
  src: string;
  groupIndex: number;
}

const CATEGORIES: ItemCategory[] = [
  '時計',
  'バッグ',
  '貴金属',
  'ジュエリー',
  'アパレル',
  'その他',
];

function createEmptyItem(): DraftItemForm {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    category: '時計',
    photos: [],
    purchasePriceStr: '',
  };
}

export function CaseNewPage() {
  const { createCase, showToast } = useWorkspace();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'quick' | 'normal'>('quick');
  const [storageError, setStorageError] = useState<string | null>(null);

  // 共通基本情報
  const [customerLabel, setCustomerLabel] = useState('');
  const [visitDate, setVisitDate] = useState(getTodayDateStr());

  // クイック登録用 state
  const [quickGroupCount, setQuickGroupCount] = useState<number>(1);
  const [quickPhotos, setQuickPhotos] = useState<QuickPhotoItem[]>([]);
  const [isQuickProcessing, setIsQuickProcessing] = useState(false);

  // 通常登録用 state
  const [showDetails, setShowDetails] = useState(false);
  const [closerName, setCloserName] = useState('');
  const [referrerName, setReferrerName] = useState('');
  const [memo, setMemo] = useState('');
  const [items, setItems] = useState<DraftItemForm[]>([createEmptyItem()]);
  const [processingPhotoKey, setProcessingPhotoKey] = useState<string | null>(null);

  const quickGroupSummaries = useMemo(() => {
    const counts = new Map<number, number>();
    for (const photo of quickPhotos) {
      counts.set(photo.groupIndex, (counts.get(photo.groupIndex) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([groupIndex, count], seqIdx) => ({
        groupIndex,
        count,
        seqNumber: seqIdx + 1,
      }));
  }, [quickPhotos]);

  const handleQuickPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setStorageError(null);
    setIsQuickProcessing(true);
    try {
      const resizedList = await Promise.all(
        Array.from(files).map(resizeImageToBase64)
      );

      const counts = new Map<number, number>();
      for (const p of quickPhotos) {
        counts.set(p.groupIndex, (counts.get(p.groupIndex) ?? 0) + 1);
      }

      let currentGroup = 0;
      let maxGroupUsed = Math.max(0, quickGroupCount - 1);
      const baseId = Date.now().toString(36);

      const newEntries: QuickPhotoItem[] = resizedList.map((src, idx) => {
        while ((counts.get(currentGroup) ?? 0) >= MAX_PHOTOS_PER_ITEM) {
          currentGroup += 1;
        }
        counts.set(currentGroup, (counts.get(currentGroup) ?? 0) + 1);
        if (currentGroup > maxGroupUsed) {
          maxGroupUsed = currentGroup;
        }
        return {
          id: `qp-${baseId}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          src,
          groupIndex: currentGroup,
        };
      });

      setQuickPhotos((prev) => [...prev, ...newEntries]);
      setQuickGroupCount((prev) => Math.max(prev, maxGroupUsed + 1));
    } catch {
      showToast('画像の読み込みに失敗しました');
    } finally {
      setIsQuickProcessing(false);
      e.target.value = '';
    }
  };

  const handleRemoveQuickPhoto = (photoId: string) => {
    setStorageError(null);
    setQuickPhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const handleAssignQuickPhotoGroup = (photoId: string, targetGroupIndex: number) => {
    const photo = quickPhotos.find((p) => p.id === photoId);
    if (!photo || photo.groupIndex === targetGroupIndex) return;

    const targetCount = quickPhotos.filter(
      (p) => p.groupIndex === targetGroupIndex
    ).length;
    if (targetCount >= MAX_PHOTOS_PER_ITEM) {
      showToast(`1商品あたりの写真は最大${MAX_PHOTOS_PER_ITEM}枚までです`);
      return;
    }

    setQuickPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId ? { ...p, groupIndex: targetGroupIndex } : p
      )
    );
  };

  const handleAddQuickGroupAndAssign = (photoId: string) => {
    const newGroupIndex = quickGroupCount;
    setQuickGroupCount((prev) => prev + 1);
    setQuickPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId ? { ...p, groupIndex: newGroupIndex } : p
      )
    );
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStorageError(null);

    if (quickPhotos.length === 0) {
      showToast('写真を1枚以上選択してください');
      return;
    }

    const grouped = new Map<number, string[]>();
    for (const p of quickPhotos) {
      const list = grouped.get(p.groupIndex) ?? [];
      list.push(p.src);
      grouped.set(p.groupIndex, list);
    }

    const sortedGroups = Array.from(grouped.keys()).sort((a, b) => a - b);
    const itemsPayload = sortedGroups.map((gIdx, idx) => ({
      name: `商品${formatItemCircleNumber(idx + 1)}`,
      category: 'その他' as ItemCategory,
      photos: grouped.get(gIdx) ?? [],
      purchasePrice: null,
    }));

    try {
      const { caseRecord } = createCase({
        customerLabel:
          customerLabel.trim() || `店頭お客様（${getCurrentTimeHHMM()}）`,
        visitDate,
        closerName: '',
        referrerName: '',
        memo: '',
        items: itemsPayload,
      });

      showToast('クイック登録が完了しました');
      navigate(`/cases/${caseRecord.id}/request`);
    } catch (err) {
      const message =
        err instanceof StorageQuotaError
          ? err.message
          : '案件の保存に失敗しました。容量をご確認のうえ再度お試しください。';
      setStorageError(message);
      showToast(message);
    }
  };

  const handlePhotoUpload = async (
    itemKey: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetItem = items.find((it) => it.key === itemKey);
    if (!targetItem) return;

    const remainingSlots = Math.max(
      0,
      MAX_PHOTOS_PER_ITEM - targetItem.photos.length
    );
    if (remainingSlots === 0) {
      showToast(`写真は1商品あたり最大${MAX_PHOTOS_PER_ITEM}枚までです`);
      e.target.value = '';
      return;
    }

    setStorageError(null);
    setProcessingPhotoKey(itemKey);
    try {
      const selected = Array.from(files).slice(0, remainingSlots);
      const resizedList = await Promise.all(selected.map(resizeImageToBase64));
      setItems((prev) =>
        prev.map((it) =>
          it.key === itemKey
            ? {
                ...it,
                photos: [...it.photos, ...resizedList].slice(
                  0,
                  MAX_PHOTOS_PER_ITEM
                ),
              }
            : it
        )
      );
    } catch {
      showToast('画像の読み込みに失敗しました');
    } finally {
      setProcessingPhotoKey(null);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (itemKey: string, photoIdx: number) => {
    setStorageError(null);
    setItems((prev) =>
      prev.map((it) =>
        it.key === itemKey
          ? { ...it, photos: it.photos.filter((_, i) => i !== photoIdx) }
          : it
      )
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyItem()]);
  };

  const handleRemoveItem = (itemKey: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.key !== itemKey));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStorageError(null);

    const validItems = items.filter((it) => it.name.trim().length > 0);
    if (validItems.length === 0) {
      showToast('商品を1点以上入力してください');
      return;
    }

    try {
      const { caseRecord } = createCase({
        customerLabel: customerLabel.trim() || '店頭お客様',
        visitDate,
        closerName,
        referrerName,
        memo,
        items: validItems.map((it) => {
          const parsedPrice = it.purchasePriceStr.replace(/,/g, '').trim();
          const num = parsedPrice ? parseInt(parsedPrice, 10) : NaN;
          return {
            name: it.name.trim(),
            category: it.category,
            photos: it.photos,
            purchasePrice: !Number.isNaN(num) && num >= 0 ? num : null,
          };
        }),
      });

      showToast('案件を登録しました');
      navigate(`/cases/${caseRecord.id}/request`);
    } catch (err) {
      const message =
        err instanceof StorageQuotaError
          ? err.message
          : '案件の保存に失敗しました。容量をご確認のうえ再度お試しください。';
      setStorageError(message);
      showToast(message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 md:px-6 md:py-6">
      <div className="mb-4">
        <h1 className="text-lg font-bold text-[#0F172A]">
          03 新規案件・商品登録
        </h1>
        <p className="mt-1 text-xs text-[#475569]">
          接客中は写真一括の「クイック登録」で仮作成し、後から正式な商品名を追記できます。
        </p>

        {/* モード切替タブ */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('quick');
              setStorageError(null);
            }}
            className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
              mode === 'quick'
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
            }`}
          >
            クイック登録（写真一括）
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('normal');
              setStorageError(null);
            }}
            className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
              mode === 'normal'
                ? 'bg-[#1E3A5F] text-white'
                : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
            }`}
          >
            通常登録（詳細フォーム）
          </button>
        </div>
      </div>

      {storageError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#DC2626]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1 font-medium leading-relaxed">
            {storageError}
          </div>
        </div>
      )}

      {mode === 'quick' ? (
        <form onSubmit={handleQuickSubmit} className="space-y-4">
          {/* 最小限の基本情報 */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  顧客名・識別メモ（任意）
                </label>
                <input
                  type="text"
                  value={customerLabel}
                  onChange={(e) => setCustomerLabel(e.target.value)}
                  placeholder="例：田中様（未入力なら「店頭お客様（HH:mm）」で仮登録）"
                  className="mt-1.5 h-11 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  来店・査定日
                </label>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 写真一括アップロードエリア */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                商品写真の一括アップロード
              </h2>
              <span className="text-xs text-[#64748B] tabular-nums">
                合計 {quickPhotos.length}枚
              </span>
            </div>

            <label
              className={`mt-3 flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors ${
                isQuickProcessing
                  ? 'border-[#94A3B8] bg-[#F1F5F9] text-[#475569]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#1E3A5F] hover:border-[#1E3A5F] hover:bg-[#EFF6FF]/40'
              }`}
            >
              <Camera className="h-7 w-7" />
              <div className="text-sm font-semibold">
                {isQuickProcessing
                  ? '写真を自動圧縮中...'
                  : quickPhotos.length > 0
                  ? '写真を追加する（まとめて選択可）'
                  : `カメラロールから写真をまとめて選択（1商品最大${MAX_PHOTOS_PER_ITEM}枚・自動圧縮）`}
              </div>
              <p className="text-[11px] text-[#64748B]">
                11枚以上選択すると自動的に商品②・③へ振り分けられます
              </p>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={isQuickProcessing}
                className="sr-only"
                onChange={handleQuickPhotoUpload}
              />
            </label>

            {/* 商品枠サマリー表示 */}
            {quickGroupSummaries.length > 0 && (
              <div className="mt-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="text-xs font-semibold text-[#475569]">
                  登録される商品プレビュー（{quickGroupSummaries.length}点）
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {quickGroupSummaries.map((group) => (
                    <span
                      key={group.groupIndex}
                      className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E3A5F] tabular-nums"
                    >
                      <span>商品{formatItemCircleNumber(group.seqNumber)}</span>
                      <span className="text-[#64748B]">（{group.count}枚）</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 写真一覧とワンタップ振り分けUI */}
            {quickPhotos.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {quickPhotos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="flex flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
                  >
                    <div className="relative aspect-square w-full bg-[#F8FAFC]">
                      <img
                        src={photo.src}
                        alt={`アップロード写真 ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveQuickPhoto(photo.id)}
                        aria-label="写真を削除"
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded bg-[#0F172A]/80 text-white hover:bg-[#DC2626]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-2">
                      <div className="mb-1 text-[10px] font-medium text-[#64748B]">
                        商品枠を選択
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {Array.from({ length: quickGroupCount }, (_, gIdx) => {
                          const isSelected = photo.groupIndex === gIdx;
                          return (
                            <button
                              key={gIdx}
                              type="button"
                              onClick={() =>
                                handleAssignQuickPhotoGroup(photo.id, gIdx)
                              }
                              className={`flex h-7 min-w-[28px] items-center justify-center rounded border px-1.5 text-xs font-semibold tabular-nums transition-colors ${
                                isSelected
                                  ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                                  : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#1E3A5F] hover:text-[#1E3A5F]'
                              }`}
                            >
                              {formatItemCircleNumber(gIdx + 1)}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => handleAddQuickGroupAndAssign(photo.id)}
                          className="flex h-7 items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-white px-2 text-[11px] font-medium text-[#1E3A5F] hover:border-[#1E3A5F] hover:bg-[#EFF6FF]"
                        >
                          +追加
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isQuickProcessing}
              className="flex h-12 w-full items-center justify-center rounded-md bg-[#1E3A5F] px-6 text-sm font-semibold text-white hover:bg-[#162C49] disabled:opacity-50"
            >
              写真で仮登録して依頼画面へ進む
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 基本情報 */}
          <section className="rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  顧客名・識別メモ（任意）
                </label>
                <input
                  type="text"
                  value={customerLabel}
                  onChange={(e) => setCustomerLabel(e.target.value)}
                  placeholder="例：田中様（店頭）"
                  className="mt-1.5 h-11 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  来店・査定日
                </label>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
            </div>

            {/* 折りたたみ詳細項目 */}
            <div className="mt-3 border-t border-[#E2E8F0] pt-3">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
              >
                {showDetails ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
                詳細項目（担当者・紹介者・社内メモ）
              </button>

              {showDetails && (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        クロージング担当者
                      </label>
                      <input
                        type="text"
                        value={closerName}
                        onChange={(e) => setCloserName(e.target.value)}
                        placeholder="例：高橋"
                        className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        紹介者・流入元
                      </label>
                      <input
                        type="text"
                        value={referrerName}
                        onChange={(e) => setReferrerName(e.target.value)}
                        placeholder="例：紹介（別会社A）"
                        className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569]">
                      社内用ヒアリングメモ（業者向けURLには表示されません）
                    </label>
                    <textarea
                      rows={2}
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                      placeholder="顧客希望額や支払い予定など"
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] p-2.5 text-sm focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 商品リスト */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                査定対象商品（{items.length}点）
              </h2>
            </div>

            {items.map((item, idx) => (
              <div
                key={item.key}
                className="rounded-lg border border-[#E2E8F0] bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#1E3A5F] tabular-nums">
                    {formatItemCircleNumber(idx + 1)} 商品明細
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.key)}
                      className="inline-flex h-9 items-center gap-1 rounded px-2 text-xs text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      削除
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A]">
                      商品名・型番メモ <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={item.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it) =>
                            it.key === item.key
                              ? { ...it, name: e.target.value }
                              : it
                          )
                        )
                      }
                      placeholder="例：ロレックス デイトジャスト 126234 青文字盤"
                      className="mt-1 h-11 w-full rounded-md border border-[#E2E8F0] px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        カテゴリ
                      </label>
                      <select
                        value={item.category}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it) =>
                              it.key === item.key
                                ? {
                                    ...it,
                                    category: e.target.value as ItemCategory,
                                  }
                                : it
                            )
                          )
                        }
                        className="mt-1 h-11 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] focus:border-[#1E3A5F] focus:outline-none"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#475569]">
                        顧客からの買取金額（任意・業者非表示）
                      </label>
                      <div className="relative mt-1">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                          ¥
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.purchasePriceStr}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it) =>
                                it.key === item.key
                                  ? {
                                      ...it,
                                      purchasePriceStr: e.target.value.replace(
                                        /[^\d]/g,
                                        ''
                                      ),
                                    }
                                  : it
                              )
                            )
                          }
                          placeholder="例：1000000"
                          className="h-11 w-full rounded-md border border-[#E2E8F0] pl-7 pr-3 text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 写真アップロード（0〜10枚） */}
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#475569]">
                        商品写真（任意・最大{MAX_PHOTOS_PER_ITEM}枚 / 自動軽量圧縮）
                      </span>
                      <span className="text-xs text-[#64748B] tabular-nums">
                        {item.photos.length}/{MAX_PHOTOS_PER_ITEM}枚
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                      {item.photos.map((src, pIdx) => (
                        <div
                          key={pIdx}
                          className="relative h-20 w-20 overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC]"
                        >
                          <img
                            src={src}
                            alt={`${item.name || '商品'} 写真${pIdx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(item.key, pIdx)}
                            aria-label="写真を削除"
                            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-[#0F172A]/80 text-white hover:bg-[#DC2626]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      {item.photos.length < MAX_PHOTOS_PER_ITEM && (
                        <label className="flex h-20 min-w-[112px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-medium text-[#475569] hover:border-[#1E3A5F] hover:text-[#1E3A5F]">
                          <Camera className="h-5 w-5" />
                          <span>
                            {processingPhotoKey === item.key
                              ? '圧縮中...'
                              : '写真を追加'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="sr-only"
                            onChange={(e) => handlePhotoUpload(item.key, e)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={handleAddItem}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white text-sm font-medium text-[#1E3A5F] hover:bg-[#F8FAFC]"
            >
              <Plus className="h-4 w-4" />
              商品を追加する
            </button>
          </section>

          <div className="pt-2">
            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center rounded-md bg-[#1E3A5F] px-6 text-sm font-semibold text-white hover:bg-[#162C49]"
            >
              案件を登録してLINE依頼文を作成
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
