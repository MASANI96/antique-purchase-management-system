import {
  Camera,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CaseWorkflowHeader } from '../components/CaseWorkflowHeader';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  MAX_PHOTOS_PER_ITEM,
  buildLineRequestText,
  formatItemCircleNumber,
  formatJPY,
  resizeImageToBase64,
} from '../lib/domainUtils';
import { StorageQuotaError } from '../lib/localStorageRepository';
import { ItemCategory, ItemRecord } from '../types/domain';

const CATEGORIES: ItemCategory[] = [
  '時計',
  'バッグ',
  '貴金属',
  'ジュエリー',
  'アパレル',
  'その他',
];

export function CaseRequestPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const navigate = useNavigate();
  const {
    snapshot,
    updateCase,
    addItemToCase,
    updateItem,
    deleteItem,
    showToast,
  } = useWorkspace();

  const caseRecord = snapshot.cases.find((c) => c.id === caseId) || null;
  const items = useMemo(
    () =>
      snapshot.items
        .filter((i) => i.caseId === caseId)
        .sort((a, b) => a.itemNumber - b.itemNumber),
    [snapshot.items, caseId]
  );

  const [formatMode, setFormatMode] = useState<'with_url' | 'text_only'>('with_url');
  const [includeCaseTag, setIncludeCaseTag] = useState(true);
  const [copied, setCopied] = useState(false);

  // 商品追加フォーム用
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ItemCategory>('時計');
  const [newPurchasePrice, setNewPurchasePrice] = useState('');

  // 商品インライン編集用
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ItemCategory>('その他');
  const [editPurchasePrice, setEditPurchasePrice] = useState('');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://example.vercel.app';

  const lineText = useMemo(() => {
    if (!caseRecord) return '';
    return buildLineRequestText(caseRecord.id, items, origin, formatMode, {
      includeCaseTag,
    });
  }, [caseRecord, items, origin, formatMode, includeCaseTag]);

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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(lineText);
      setCopied(true);
      showToast('LINE送信用テキストをコピーしました');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('コピーに失敗しました');
    }
  };

  const handleCopyShareUrl = async () => {
    const shareUrl = `${origin}/share/${caseRecord.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('業者向け写真共有URLをコピーしました');
    } catch {
      showToast('コピーに失敗しました');
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const priceNum = newPurchasePrice ? parseInt(newPurchasePrice, 10) : NaN;
    try {
      addItemToCase(caseRecord.id, {
        name: newName.trim(),
        category: newCategory,
        photos: [],
        purchasePrice: !Number.isNaN(priceNum) ? priceNum : null,
      });
      setNewName('');
      setNewPurchasePrice('');
      setShowAddForm(false);
      showToast('商品を追加しました');
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        showToast(err.message);
      } else {
        showToast('商品の追加に失敗しました');
      }
    }
  };

  const handleStartEditItem = (item: ItemRecord) => {
    setEditingItemId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditPurchasePrice(
      item.purchasePrice !== null ? String(item.purchasePrice) : ''
    );
  };

  const handleSaveEditItem = (itemId: string) => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      showToast('商品名を入力してください');
      return;
    }
    const priceNum = editPurchasePrice ? parseInt(editPurchasePrice, 10) : NaN;
    const purchasePrice =
      !Number.isNaN(priceNum) && priceNum >= 0 ? priceNum : null;

    try {
      updateItem(itemId, {
        name: trimmedName,
        category: editCategory,
        purchasePrice,
      });
      setEditingItemId(null);
      showToast('商品情報を更新しました');
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        showToast(err.message);
      } else {
        showToast('商品情報の更新に失敗しました');
      }
    }
  };

  const handleAppendPhoto = async (
    itemId: string,
    existingPhotos: string[],
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const slots = Math.max(0, MAX_PHOTOS_PER_ITEM - existingPhotos.length);
    if (slots === 0) {
      showToast(`写真は1商品につき${MAX_PHOTOS_PER_ITEM}枚までです`);
      e.target.value = '';
      return;
    }
    let resized: string[];
    try {
      resized = await Promise.all(
        Array.from(files).slice(0, slots).map(resizeImageToBase64)
      );
    } catch {
      showToast('写真の処理に失敗しました');
      e.target.value = '';
      return;
    }

    try {
      updateItem(itemId, {
        photos: [...existingPhotos, ...resized].slice(0, MAX_PHOTOS_PER_ITEM),
      });
      showToast('写真を追加しました');
    } catch (err) {
      if (err instanceof StorageQuotaError) {
        showToast(err.message);
      } else {
        showToast('写真の保存に失敗しました');
      }
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div>
      <CaseWorkflowHeader
        caseRecord={caseRecord}
        activeStep="request"
        itemCount={items.length}
      />

      <div className="mx-auto max-w-6xl px-4 py-5 md:px-6 md:py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 左：LINE送信用フォーマット生成 */}
          <div className="lg:col-span-7">
            <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    LINE送信用テキスト生成
                  </h2>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    業者の運用に合わせてフォーマットを切替・ワンタップコピーできます
                  </p>
                </div>
              </div>

              {/* パターン切替セグメント */}
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => setFormatMode('with_url')}
                  className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
                    formatMode === 'with_url'
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  写真共有URL付き（推奨）
                </button>
                <button
                  type="button"
                  onClick={() => setFormatMode('text_only')}
                  className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
                    formatMode === 'text_only'
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  テキストのみ（LINE画像添付用）
                </button>
              </div>

              {/* 管理IDタグ付与トグル */}
              <label className="mt-3 flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    管理IDタグ（<span className="font-mono">[管理ID: {caseRecord.id}]</span>）を末尾に含める（自動判別用）
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    業者が引用返信した際、一括回収画面で案件を自動特定できます
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includeCaseTag}
                  onChange={(e) => setIncludeCaseTag(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[#1E3A5F]"
                />
              </label>

              {/* プレビューテキストエリア */}
              <div className="mt-3">
                <textarea
                  readOnly
                  rows={Math.min(16, Math.max(8, items.length * 3 + 4))}
                  value={lineText}
                  className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs leading-relaxed text-[#0F172A] focus:outline-none"
                />
              </div>

              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 text-sm font-semibold text-white hover:bg-[#162C49]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4" />
                      コピー完了
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      テキストをコピー
                    </>
                  )}
                </button>

                <Link
                  to={`/share/${caseRecord.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#1E3A5F] hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <ExternalLink className="h-4 w-4" />
                  業者向け写真ページをプレビュー
                </Link>
              </div>

              {/* 写真URL直接コピー欄 */}
              <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-[#64748B]">
                    業者向け写真共有URL（社内メモ・仕入値は完全非表示）
                  </div>
                  <div className="truncate font-mono text-xs text-[#0F172A]">
                    {origin}/share/{caseRecord.id}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="h-9 shrink-0 rounded border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  URLコピー
                </button>
              </div>
            </section>

            {/* 依頼送信済みの業者記録 */}
            <section className="mt-4 rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-1.5 text-base font-semibold text-[#0F172A]">
                    <Send className="h-4 w-4 text-[#1E3A5F]" />
                    依頼送信済みの業者記録
                  </h2>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    LINEで依頼を送った業者にチェックを入れると、回答の自動振分精度が上がります
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allIds = snapshot.vendors.map((v) => v.id);
                    updateCase(caseRecord.id, { requestedVendorIds: allIds });
                    showToast('すべての買取業者を送信済みに記録しました');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-white px-3 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EFF6FF] whitespace-nowrap"
                >
                  <CheckCheck className="h-4 w-4" />
                  すべて送信済みにする
                </button>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {snapshot.vendors.map((v) => {
                  const requestedIds = Array.isArray(caseRecord.requestedVendorIds)
                    ? caseRecord.requestedVendorIds
                    : [];
                  const isRequested = requestedIds.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        const next = isRequested
                          ? requestedIds.filter((id) => id !== v.id)
                          : [...requestedIds, v.id];
                        updateCase(caseRecord.id, { requestedVendorIds: next });
                        showToast(
                          isRequested
                            ? `${v.name} の送信記録を解除しました`
                            : `${v.name} を送信済みに記録しました`
                        );
                      }}
                      className={`flex min-h-[44px] items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                        isRequested
                          ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="truncate text-xs font-semibold">
                        {v.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold whitespace-nowrap">
                        {isRequested ? (
                          <>
                            <Check className="h-4 w-4" />
                            送信済
                          </>
                        ) : (
                          '未送信'
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 右：登録済み商品明細＆社内メモ */}
          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 md:p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  商品明細（{items.length}点）
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="inline-flex h-9 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#F8FAFC]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  商品追加
                </button>
              </div>

              {showAddForm && (
                <form
                  onSubmit={handleAddItem}
                  className="mt-3 space-y-2.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-3"
                >
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="商品名・型番メモ"
                    className="h-10 w-full rounded border border-[#E2E8F0] bg-white px-2.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as ItemCategory)}
                      className="h-10 rounded border border-[#E2E8F0] bg-white px-2 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={newPurchasePrice}
                      onChange={(e) =>
                        setNewPurchasePrice(e.target.value.replace(/[^\d]/g, ''))
                      }
                      placeholder="仕入値（任意）"
                      className="h-10 rounded border border-[#E2E8F0] bg-white px-2.5 text-xs tabular-nums"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="h-9 rounded px-3 text-xs text-[#475569]"
                    >
                      キャンセル
                    </button>
                    <button
                      type="submit"
                      className="h-9 rounded bg-[#1E3A5F] px-3 text-xs font-semibold text-white"
                    >
                      追加する
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-3 divide-y divide-[#E2E8F0]">
                {items.map((item) => {
                  const isEditing = editingItemId === item.id;
                  return (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                      {isEditing ? (
                        <div className="space-y-2.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#1E3A5F] tabular-nums">
                              {formatItemCircleNumber(item.itemNumber)}
                            </span>
                            <span className="text-xs font-semibold text-[#475569]">
                              商品情報の編集
                            </span>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#475569]">
                              商品名・型番メモ <span className="text-[#DC2626]">*</span>
                            </label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="商品名・型番メモ"
                              className="mt-1 h-10 w-full rounded border border-[#E2E8F0] bg-white px-2.5 text-sm text-[#0F172A] focus:border-[#1E3A5F] focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-medium text-[#475569]">
                                カテゴリ
                              </label>
                              <select
                                value={editCategory}
                                onChange={(e) =>
                                  setEditCategory(e.target.value as ItemCategory)
                                }
                                className="mt-1 h-10 w-full rounded border border-[#E2E8F0] bg-white px-2 text-xs text-[#0F172A] focus:border-[#1E3A5F] focus:outline-none"
                              >
                                {CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-[#475569]">
                                買取金額／仕入値（任意）
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={editPurchasePrice}
                                onChange={(e) =>
                                  setEditPurchasePrice(
                                    e.target.value.replace(/[^\d]/g, '')
                                  )
                                }
                                placeholder="例：1000000"
                                className="mt-1 h-10 w-full rounded border border-[#E2E8F0] bg-white px-2.5 text-xs tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingItemId(null)}
                              className="h-9 rounded border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9]"
                            >
                              キャンセル
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditItem(item.id)}
                              className="h-9 rounded bg-[#1E3A5F] px-3 text-xs font-semibold text-white hover:bg-[#162C49]"
                            >
                              保存
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#1E3A5F] tabular-nums">
                                {formatItemCircleNumber(item.itemNumber)}
                              </span>
                              <span className="truncate text-sm font-semibold text-[#0F172A]">
                                {item.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
                              <span>{item.category}</span>
                              {item.purchasePrice !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>仕入値 {formatJPY(item.purchasePrice)}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="text-[#64748B]">
                                写真 {item.photos.length}/{MAX_PHOTOS_PER_ITEM}枚
                              </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEditItem(item)}
                              aria-label="商品を編集"
                              className="flex h-8 w-8 items-center justify-center rounded text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#1E3A5F]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  deleteItem(item.id);
                                  showToast('商品を削除しました');
                                }}
                                aria-label="商品を削除"
                                className="flex h-8 w-8 items-center justify-center rounded text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.photos.map((src, idx) => (
                          <div
                            key={idx}
                            className="relative h-14 w-14 overflow-hidden rounded border border-[#E2E8F0]"
                          >
                            <img
                              src={src}
                              alt={`${item.name} ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateItem(item.id, {
                                  photos: item.photos.filter((_, i) => i !== idx),
                                })
                              }
                              className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded bg-[#0F172A]/75 text-white"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}

                        {item.photos.length < MAX_PHOTOS_PER_ITEM && (
                          <label className="flex h-14 w-14 cursor-pointer flex-col items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[10px] text-[#475569] hover:border-[#1E3A5F]">
                            <Camera className="h-4 w-4" />
                            <span className="mt-0.5">追加</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="sr-only"
                              onChange={(e) =>
                                handleAppendPhoto(item.id, item.photos, e)
                              }
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {caseRecord.memo && (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-4">
                <h3 className="text-xs font-semibold text-[#475569]">
                  社内用ヒアリングメモ（業者非表示）
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#0F172A]">
                  {caseRecord.memo}
                </p>
              </section>
            )}

            <button
              type="button"
              onClick={() => navigate(`/cases/${caseRecord.id}/collect`)}
              className="flex h-11 w-full items-center justify-center rounded-md border border-[#1E3A5F] bg-white text-sm font-semibold text-[#1E3A5F] hover:bg-[#EFF6FF]"
            >
              次の工程（04 査定結果の回収）へ進む
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
