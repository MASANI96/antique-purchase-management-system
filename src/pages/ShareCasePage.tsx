import { Check, Copy, ImageIcon, X, ZoomIn } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getRepository } from '../lib/repository';
import { formatDateSlash, formatItemCircleNumber } from '../lib/domainUtils';

/**
 * 業者向け「写真共有ページ」（/share/[caseId]）
 *
 * 【セキュリティ・情報分離方針】
 * - アプリ側のナビゲーション・ヘッダー・通知・社内メモ・顧客名・顧客買取金額（仕入値）・他社査定額は一切表示しない。
 * - 表示するのは案件ID、査定依頼日、商品番号・商品名・カテゴリ・写真のみ。
 */
export function ShareCasePage() {
  const { caseId } = useParams<{ caseId: string }>();
  const repo = getRepository();

  const caseRecord = caseId ? repo.getCaseById(caseId) : null;
  const items = useMemo(
    () => (caseId ? repo.listItemsByCase(caseId) : []),
    [caseId, repo]
  );

  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; caption: string } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  if (!caseRecord) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-16 text-center">
        <div className="mx-auto max-w-md rounded-lg border border-[#E2E8F0] bg-white p-6">
          <h1 className="text-base font-semibold text-[#0F172A]">
            査定依頼データが見つかりません
          </h1>
          <p className="mt-2 text-xs text-[#475569]">
            URLに誤りがあるか、案件データが削除された可能性があります。
          </p>
        </div>
      </div>
    );
  }

  const replyTemplate = items
    .map((it) => `${formatItemCircleNumber(it.itemNumber)}${it.name}\n金額：`)
    .join('\n\n');

  const handleCopyReplyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(replyTemplate);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* 完全に独立した業者向けヘッダー */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-base font-bold text-[#0F172A]">
              査定依頼 商品写真一覧
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
              <span className="font-mono">{caseRecord.id}</span>
              <span aria-hidden="true">·</span>
              <span>依頼日 {formatDateSlash(caseRecord.visitDate)}</span>
              <span aria-hidden="true">·</span>
              <span>全{items.length}点</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5 pb-12">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-lg border border-[#E2E8F0] bg-white p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h2 className="text-base font-semibold text-[#0F172A]">
                <span className="mr-1.5 text-[#1E3A5F] tabular-nums">
                  {formatItemCircleNumber(item.itemNumber)}
                </span>
                {item.name}
              </h2>
              <span className="text-xs font-medium text-[#475569]">
                カテゴリ：{item.category}
              </span>
            </div>

            {item.photos.length === 0 ? (
              <div className="mt-3 flex h-28 items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#64748B]">
                <ImageIcon className="mr-1.5 h-4 w-4" />
                添付写真はありません
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {item.photos.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        src,
                        caption: `${formatItemCircleNumber(item.itemNumber)} ${item.name}（写真${
                          idx + 1
                        }）`,
                      })
                    }
                    className="group relative overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-left"
                  >
                    <img
                      src={src}
                      alt={`${item.name} 写真${idx + 1}`}
                      className="aspect-[4/3] w-full object-contain bg-white"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded bg-[#0F172A]/80 px-2 py-1 text-[11px] font-medium text-white">
                      <ZoomIn className="h-3 w-3" />
                      拡大
                    </span>
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}

        {/* ページ最下部：回答用テンプレートコピー */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            LINE回答用テンプレート
          </h3>
          <p className="mt-1 text-xs text-[#475569]">
            以下のボタンでテンプレートをコピーし、LINEに貼り付けて金額をご記入ください。
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs leading-relaxed text-[#0F172A]">
            {replyTemplate}
          </pre>
          <button
            type="button"
            onClick={handleCopyReplyTemplate}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 text-sm font-semibold text-white hover:bg-[#162C49]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                回答用テンプレートをコピーしました
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                回答用テンプレートをコピー
              </>
            )}
          </button>
        </section>
      </main>

      {/* 画像拡大モーダル */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#0F172A]/95 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="flex items-center justify-between text-white">
            <span className="truncate text-xs font-medium">{zoomPhoto.caption}</span>
            <button
              type="button"
              onClick={() => setZoomPhoto(null)}
              aria-label="閉じる"
              className="flex h-11 w-11 items-center justify-center rounded-md text-white hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            className="flex flex-1 items-center justify-center overflow-hidden py-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomPhoto.src}
              alt={zoomPhoto.caption}
              className="max-h-full max-w-full rounded object-contain bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
