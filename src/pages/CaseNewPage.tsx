import {
  Camera,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatItemCircleNumber,
  getTodayDateStr,
  resizeImageToBase64,
} from '../lib/domainUtils';
import { ItemCategory } from '../types/domain';

interface DraftItemForm {
  key: string;
  name: string;
  category: ItemCategory;
  photos: string[];
  purchasePriceStr: string;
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

  const [customerLabel, setCustomerLabel] = useState('');
  const [visitDate, setVisitDate] = useState(getTodayDateStr());
  const [showDetails, setShowDetails] = useState(false);
  const [closerName, setCloserName] = useState('');
  const [referrerName, setReferrerName] = useState('');
  const [memo, setMemo] = useState('');
  const [items, setItems] = useState<DraftItemForm[]>([createEmptyItem()]);
  const [processingPhotoKey, setProcessingPhotoKey] = useState<string | null>(null);

  const handlePhotoUpload = async (
    itemKey: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const targetItem = items.find((it) => it.key === itemKey);
    if (!targetItem) return;

    const remainingSlots = Math.max(0, 3 - targetItem.photos.length);
    if (remainingSlots === 0) {
      showToast('写真は1商品あたり最大3枚までです');
      e.target.value = '';
      return;
    }

    setProcessingPhotoKey(itemKey);
    try {
      const selected = Array.from(files).slice(0, remainingSlots);
      const resizedList = await Promise.all(selected.map(resizeImageToBase64));
      setItems((prev) =>
        prev.map((it) =>
          it.key === itemKey
            ? { ...it, photos: [...it.photos, ...resizedList].slice(0, 3) }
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
    const validItems = items.filter((it) => it.name.trim().length > 0);
    if (validItems.length === 0) {
      showToast('商品を1点以上入力してください');
      return;
    }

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
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 md:px-6 md:py-6">
      <div className="mb-4">
        <h1 className="text-lg font-bold text-[#0F172A]">
          03 新規案件・商品登録
        </h1>
        <p className="mt-1 text-xs text-[#475569]">
          商品名メモだけで最短登録できます。登録後すぐにLINE依頼文をコピーできます。
        </p>
      </div>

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
                          it.key === item.key ? { ...it, name: e.target.value } : it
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
                              ? { ...it, category: e.target.value as ItemCategory }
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

                {/* 写真アップロード（0〜3枚） */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#475569]">
                      商品写真（任意・最大3枚 / 自動軽量圧縮）
                    </span>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {item.photos.length}/3枚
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

                    {item.photos.length < 3 && (
                      <label className="flex h-20 min-w-[112px] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-medium text-[#475569] hover:border-[#1E3A5F] hover:text-[#1E3A5F]">
                        <Camera className="h-5 w-5" />
                        <span>
                          {processingPhotoKey === item.key ? '圧縮中...' : '写真を追加'}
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
    </div>
  );
}
