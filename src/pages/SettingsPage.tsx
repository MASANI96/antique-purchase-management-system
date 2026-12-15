import {
  AlertTriangle,
  Check,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatJPY, VENDOR_FORMAT_LABEL } from '../lib/domainUtils';
import { VendorRecord, VendorReplyFormat } from '../types/domain';

interface VendorFormState {
  id: string | null; // null = create
  name: string;
  replyFormat: VendorReplyFormat;
  guaranteeDays: string;
  excludeWeekends: boolean;
  shippingFee: string;
  freeShippingThreshold: string;
}

const EMPTY_VENDOR_FORM: VendorFormState = {
  id: null,
  name: '',
  replyFormat: 'template',
  guaranteeDays: '5',
  excludeWeekends: true,
  shippingFee: '1500',
  freeShippingThreshold: '100000',
};

export function SettingsPage() {
  const {
    snapshot,
    createVendor,
    updateVendor,
    deleteVendor,
    updateSettings,
    lockSession,
    resetToSeedData,
    showToast,
  } = useWorkspace();

  const [editingForm, setEditingForm] = useState<VendorFormState | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const openCreateModal = () => {
    setEditingForm({ ...EMPTY_VENDOR_FORM });
  };

  const openEditModal = (v: VendorRecord) => {
    setEditingForm({
      id: v.id,
      name: v.name,
      replyFormat: v.replyFormat,
      guaranteeDays: String(v.guaranteeDays),
      excludeWeekends: v.excludeWeekends,
      shippingFee: String(v.shippingFee),
      freeShippingThreshold: String(v.freeShippingThreshold),
    });
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm || !editingForm.name.trim()) return;

    const payload = {
      name: editingForm.name.trim(),
      replyFormat: editingForm.replyFormat,
      guaranteeDays: Math.max(0, parseInt(editingForm.guaranteeDays || '0', 10)),
      excludeWeekends: editingForm.excludeWeekends,
      shippingFee: Math.max(0, parseInt(editingForm.shippingFee || '0', 10)),
      freeShippingThreshold: Math.max(
        0,
        parseInt(editingForm.freeShippingThreshold || '0', 10)
      ),
    };

    if (editingForm.id) {
      updateVendor(editingForm.id, payload);
      showToast('業者情報を更新しました');
    } else {
      createVendor(payload);
      showToast('新しい業者を登録しました');
    }
    setEditingForm(null);
  };

  const handleTogglePasscode = () => {
    const next = !snapshot.settings.passcodeEnabled;
    updateSettings({ passcodeEnabled: next });
    showToast(
      next
        ? '簡易パスコードロックを有効にしました（コード：1234）'
        : '簡易パスコードロックを解除しました'
    );
  };

  const handleConfirmReset = () => {
    resetToSeedData();
    setConfirmResetOpen(false);
    showToast('初期ダミーデータにリセットしました');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-5 md:px-6 md:py-6">
      <div>
        <h1 className="text-lg font-bold text-[#0F172A]">設定・業者マスタ管理</h1>
        <p className="mt-1 text-xs text-[#475569]">
          買取業者ごとの価格保証日数・土日除外ルール・送料条件を管理します。
        </p>
      </div>

      {/* 業者マスタ一覧 */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5 md:px-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            買取業者マスタ（{snapshot.vendors.length}社）
          </h2>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3 text-xs font-semibold text-white hover:bg-[#162C49]"
          >
            <Plus className="h-4 w-4" />
            業者を追加
          </button>
        </div>

        <div className="divide-y divide-[#E2E8F0]">
          {snapshot.vendors.map((v) => (
            <div
              key={v.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:px-5"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#0F172A]">{v.name}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] tabular-nums">
                  <span>形式：{VENDOR_FORMAT_LABEL[v.replyFormat]}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    保証：{v.guaranteeDays}
                    {v.excludeWeekends ? '営業日（土日除く）' : '日間'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    送料：
                    {v.freeShippingThreshold === 0
                      ? '常時無料'
                      : `${formatJPY(v.shippingFee)}（${formatJPY(
                          v.freeShippingThreshold
                        )}以上で無料）`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(v)}
                  className="inline-flex h-9 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  編集
                </button>
                {snapshot.vendors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteVendor(v.id);
                      showToast(`${v.name}を削除しました`);
                    }}
                    aria-label={`${v.name}を削除`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* デモ用機能・セキュリティ */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Lock className="h-4 w-4 text-[#1E3A5F]" />
              簡易パスコードロック（デモ用）
            </div>
            <p className="mt-1 text-xs text-[#475569] tabular-nums">
              ONにするとアクセス時に4桁の認証画面（パスコード：1234）を表示します。
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {snapshot.settings.passcodeEnabled && (
              <button
                type="button"
                onClick={lockSession}
                className="h-10 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC]"
              >
                今すぐロック
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={snapshot.settings.passcodeEnabled}
              onClick={handleTogglePasscode}
              className={`inline-flex h-10 min-w-[88px] items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                snapshot.settings.passcodeEnabled
                  ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                  : 'border-[#CBD5E1] bg-white text-[#475569]'
              }`}
            >
              {snapshot.settings.passcodeEnabled ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  ON
                </>
              ) : (
                'OFF'
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <RotateCcw className="h-4 w-4 text-[#DC2626]" />
              初期ダミーデータにリセット
            </div>
            <p className="mt-1 text-xs text-[#475569]">
              デモ検証で追加・変更した案件や業者データを初期状態（案件3件・業者4社）に戻します。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="h-10 shrink-0 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
          >
            初期データにリセット
          </button>
        </div>
      </section>

      {/* 業者追加/編集モーダル */}
      {editingForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {editingForm.id ? '買取業者の編集' : '買取業者の新規登録'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="flex h-9 w-9 items-center justify-center rounded text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVendor} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  業者名 <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingForm.name}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, name: e.target.value })
                  }
                  placeholder="例：E社（ブランド専門）"
                  className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A]">
                  主な返信フォーマット
                </label>
                <select
                  value={editingForm.replyFormat}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      replyFormat: e.target.value as VendorReplyFormat,
                    })
                  }
                  className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
                >
                  {(Object.keys(VENDOR_FORMAT_LABEL) as VendorReplyFormat[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {VENDOR_FORMAT_LABEL[key]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    価格保証日数（日）
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={editingForm.guaranteeDays}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        guaranteeDays: e.target.value,
                      })
                    }
                    className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={editingForm.excludeWeekends}
                      onChange={(e) =>
                        setEditingForm({
                          ...editingForm,
                          excludeWeekends: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#1E3A5F]"
                    />
                    土日を除外（営業日換算）
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    基本送料（円）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingForm.shippingFee}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        shippingFee: e.target.value,
                      })
                    }
                    className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    送料無料ライン（0=無料）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingForm.freeShippingThreshold}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        freeShippingThreshold: e.target.value,
                      })
                    }
                    className="mt-1 h-10 w-full rounded-md border border-[#E2E8F0] px-3 text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingForm(null)}
                  className="h-10 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-medium text-[#475569]"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-md bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49]"
                >
                  保存する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* リセット確認ダイアログ */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center gap-2 text-base font-semibold text-[#0F172A]">
              <AlertTriangle className="h-5 w-5 text-[#DC2626]" />
              初期データにリセットしますか？
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              現在登録されている案件・査定結果・業者マスタの変更はすべて破棄され、初期のデモデータに戻ります。
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="h-10 rounded-md border border-[#E2E8F0] bg-white px-4 text-xs font-medium text-[#475569]"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="h-10 rounded-md bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                リセットを実行
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
