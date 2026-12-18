import {
  AppraisalRecord,
  AppraisalStatus,
  CaseRecord,
  CaseStatus,
  ItemRecord,
  VendorRecord,
  VendorReplyFormat,
} from '../types/domain';

// 将来のGAS + Googleドライブ移行時は 20 へ変更する想定
export const MAX_PHOTOS_PER_ITEM = 10;
export const PHOTO_MAX_SIDE_PX = 600;
export const PHOTO_JPEG_QUALITY = 0.6;

const CIRCLED_NUMBERS = [
  '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩',
  '⑪', '⑫', '⑬', '⑭', '⑮', '⑯', '⑰', '⑱', '⑲', '⑳',
];

export function formatItemCircleNumber(num: number): string {
  if (num >= 1 && num <= CIRCLED_NUMBERS.length) {
    return CIRCLED_NUMBERS[num - 1];
  }
  return `(${num})`;
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function parseDateParts(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatDateParts(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addCalendarDaysStr(dateStr: string, offsetDays: number): string {
  const date = parseDateParts(dateStr);
  date.setDate(date.getDate() + offsetDays);
  return formatDateParts(date);
}

/**
 * 業者の回答日起算で価格保証期限を算出（土日除外フラグ対応）
 */
export function calculateExpirationDate(
  repliedDate: string,
  guaranteeDays: number,
  excludeWeekends: boolean
): string | null {
  if (!repliedDate) return null;
  if (guaranteeDays <= 0) return repliedDate;

  const cursor = parseDateParts(repliedDate);
  if (!excludeWeekends) {
    cursor.setDate(cursor.getDate() + guaranteeDays);
    return formatDateParts(cursor);
  }

  let remaining = guaranteeDays;
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay(); // 0 = Sun, 6 = Sat
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return formatDateParts(cursor);
}

export function getRemainingDays(
  expirationDate: string | null,
  referenceDateStr: string = getTodayDateStr()
): number | null {
  if (!expirationDate) return null;
  const exp = parseDateParts(expirationDate).getTime();
  const ref = parseDateParts(referenceDateStr).getTime();
  return Math.round((exp - ref) / (1000 * 60 * 60 * 24));
}

export type DeadlineSeverity = 'expired' | 'today' | 'warning' | 'safe' | 'none';

export function getDeadlineSeverity(remainingDays: number | null): DeadlineSeverity {
  if (remainingDays === null) return 'none';
  if (remainingDays < 0) return 'expired';
  if (remainingDays === 0) return 'today';
  if (remainingDays <= 2) return 'warning';
  return 'safe';
}

export function formatDeadlineLabel(remainingDays: number | null): string {
  if (remainingDays === null) return '期限未設定';
  if (remainingDays < 0) return `${Math.abs(remainingDays)}日超過`;
  if (remainingDays === 0) return '本日まで';
  return `残り${remainingDays}日`;
}

export function formatJPY(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return `¥${Math.round(amount).toLocaleString('ja-JP')}`;
}

export function formatDateSlash(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return dateStr.replace(/-/g, '/');
}

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  draft: '依頼前',
  requesting: '査定待ち',
  collecting: '回収中',
  decided: '売却先決定済',
};

export const APPRAISAL_STATUS_LABEL: Record<AppraisalStatus, string> = {
  confirmed: '確定',
  estimated: '概算',
  rejected: '査定不可',
  pending: '未回答',
};

export const VENDOR_FORMAT_LABEL: Record<VendorReplyFormat, string> = {
  template: 'テンプレ回答（番号＋金額）',
  top_to_bottom: '上から順に金額のみ',
  bottom_to_top: '下から順に金額のみ',
  with_item_name: '商品名＋金額',
  image_quote: '写真引用リプライ',
};

/**
 * Canvas API を用いて画像を長辺600px以下・JPEG品質0.6にリサイズしてBase64化する
 */
export function resizeImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像のデコードに失敗しました'));
      img.onload = () => {
        const maxSide = PHOTO_MAX_SIDE_PX;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvasコンテキストの生成に失敗しました'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * LINE送信用テキストの生成
 */
export function buildLineRequestText(
  caseId: string,
  items: ItemRecord[],
  origin: string,
  mode: 'with_url' | 'text_only',
  options?: { includeCaseTag?: boolean }
): string {
  const sorted = [...items].sort((a, b) => a.itemNumber - b.itemNumber);
  const itemLines = sorted
    .map((item) => `${formatItemCircleNumber(item.itemNumber)}${item.name}\n金額：`)
    .join('\n\n');

  const includeTag = options?.includeCaseTag ?? true;

  let body: string;
  if (mode === 'with_url') {
    body = [
      'いつもお世話になっております。下記商品の査定をお願いいたします。',
      `商品写真URL：${origin}/share/${caseId}`,
      '',
      itemLines,
    ].join('\n');
  } else {
    const rangeStr =
      sorted.length <= 1
        ? formatItemCircleNumber(1)
        : `${formatItemCircleNumber(sorted[0].itemNumber)}〜${formatItemCircleNumber(
            sorted[sorted.length - 1].itemNumber
          )}`;

    body = [
      `いつもお世話になっております。お送りした写真${rangeStr}の査定をお願いいたします。`,
      '',
      itemLines,
    ].join('\n');
  }

  return includeTag ? `${body}\n\n[管理ID: ${caseId}]` : body;
}

/**
 * 全角数字を半角に変換
 */
function normalizeDigits(input: string): string {
  return input
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/，/g, ',')
    .replace(/．/g, '.');
}

/**
 * 文字列から金額・査定不可・概算ステータスを抽出
 */
function extractAmountAndStatus(raw: string): {
  recognized: boolean;
  amount: number | null;
  status: AppraisalStatus;
} {
  const text = normalizeDigits(raw).trim();
  if (!text) return { recognized: false, amount: null, status: 'pending' };

  const isEstimated = /(概算|くらい|前後|程度|目安|〜|~|MAX|上限|仮)/i.test(text);

  if (/(査定不可|買取不可|取扱不可|取り扱い不可|対象外|不可|NG|×|✕|厳し|値段つ|見送り)/i.test(text)) {
    return { recognized: true, amount: null, status: 'rejected' };
  }

  // 例: 40万, 40.5万円, 120万
  const manMatch = text.match(/(\d+(?:[.,]\d+)?)\s*万(?:円)?/);
  if (manMatch) {
    const num = parseFloat(manMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(num)) {
      return {
        recognized: true,
        amount: Math.round(num * 10000),
        status: isEstimated ? 'estimated' : 'confirmed',
      };
    }
  }

  // 例: 400,000円, 400000, 1,150,000
  const yenMatches = text.match(/(\d{1,3}(?:,\d{3})+|\d{3,})(?:\s*円)?/g);
  if (yenMatches && yenMatches.length > 0) {
    // 最も大きい数値、または最後の数値を採用（行頭に番号が残っていない場合に強い）
    const candidate = yenMatches[yenMatches.length - 1].replace(/[,円\s]/g, '');
    const num = parseInt(candidate, 10);
    if (!Number.isNaN(num) && num >= 100) {
      return {
        recognized: true,
        amount: num,
        status: isEstimated ? 'estimated' : 'confirmed',
      };
    }
  }

  return { recognized: false, amount: null, status: 'pending' };
}

function extractLeadingItemNumber(line: string): { itemNumber: number | null; rest: string } {
  const normalized = normalizeDigits(line).trim();
  if (!normalized) return { itemNumber: null, rest: '' };

  for (let i = 0; i < CIRCLED_NUMBERS.length; i++) {
    if (normalized.startsWith(CIRCLED_NUMBERS[i])) {
      return {
        itemNumber: i + 1,
        rest: normalized.slice(CIRCLED_NUMBERS[i].length).trim(),
      };
    }
    const idx = normalized.indexOf(CIRCLED_NUMBERS[i]);
    if (idx >= 0 && idx <= 4) {
      return {
        itemNumber: i + 1,
        rest: normalized.slice(idx + CIRCLED_NUMBERS[i].length).trim(),
      };
    }
  }

  const numPrefixMatch = normalized.match(/^(?:No\.?|#|\[)?(\d{1,2})(?:[.)：:\]\s]+)(.*)$/i);
  if (numPrefixMatch) {
    const num = parseInt(numPrefixMatch[1], 10);
    if (num >= 1 && num <= 50) {
      return { itemNumber: num, rest: numPrefixMatch[2].trim() };
    }
  }

  return { itemNumber: null, rest: normalized };
}

export interface ParsedReplyEntry {
  itemId: string;
  itemNumber: number;
  amount: number | null;
  status: AppraisalStatus;
  memo: string;
  matchedRaw: string;
  isMissing: boolean;
}

export interface ParseVendorReplyResult {
  entries: ParsedReplyEntry[];
  warnings: string[];
  missingItemNumbers: number[];
  parsedCount: number;
}

/**
 * 業者からのLINE返信テキストを高精度でパースする
 */
export function parseVendorReplyText(
  rawText: string,
  items: ItemRecord[],
  replyFormat: VendorReplyFormat
): ParseVendorReplyResult {
  const sortedItems = [...items].sort((a, b) => a.itemNumber - b.itemNumber);
  const sanitizedText = rawText.replace(
    /\[?\s*管理ID\s*[:：]\s*[A-Z0-9-]+\s*\]?/gi,
    ''
  );
  const rawLines = sanitizedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const warnings: string[] = [];

  // 1. まず番号付きブロック（例：①ロレックス...\n金額：400000）としてグループ化できるか試みる
  interface NumberedBlock {
    itemNumber: number;
    lines: string[];
  }
  const blocks: NumberedBlock[] = [];
  let currentBlock: NumberedBlock | null = null;
  let hasExplicitNumbers = false;

  for (const line of rawLines) {
    const { itemNumber, rest } = extractLeadingItemNumber(line);
    if (itemNumber !== null) {
      hasExplicitNumbers = true;
      currentBlock = { itemNumber, lines: rest ? [rest] : [] };
      blocks.push(currentBlock);
    } else if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }

  const mappedByItemNumber = new Map<
    number,
    { amount: number | null; status: AppraisalStatus; memo: string; matchedRaw: string }
  >();

  if (hasExplicitNumbers) {
    const unknownNumbers: number[] = [];
    for (const block of blocks) {
      const targetItem = sortedItems.find((it) => it.itemNumber === block.itemNumber);
      if (!targetItem) {
        unknownNumbers.push(block.itemNumber);
        continue;
      }
      // ブロック内の各行のうち「金額：」や数値・NGが含まれる行を評価
      const combined = block.lines.join(' ');
      // 商品名行だけに数字（例：バーキン30、Ref.126234）が含まれる誤認を防ぐため、
      // 「金額」行がある場合はそちらを優先、なければ最後の行を優先して解析
      const amountLine =
        block.lines.find((l) => /(金額|査定|円|万|NG|不可|×)/i.test(l)) ||
        block.lines[block.lines.length - 1] ||
        '';

      // 商品名と一致する文字列を先に取り除いて型番数字の誤認を防ぐ
      const cleanedLine = amountLine
        .replace(targetItem.name, '')
        .replace(/^金額\s*[:：]?\s*/, '')
        .trim();

      const extracted = extractAmountAndStatus(cleanedLine || combined);
      if (extracted.recognized) {
        mappedByItemNumber.set(block.itemNumber, {
          amount: extracted.amount,
          status: extracted.status,
          memo: extracted.status === 'rejected' ? 'LINE回答：査定不可' : '',
          matchedRaw: block.lines.join(' / '),
        });
      }
    }
    if (unknownNumbers.length > 0) {
      warnings.push(
        `案件に存在しない番号（${unknownNumbers
          .map((n) => formatItemCircleNumber(n))
          .join('・')}）が含まれていました。`
      );
    }
  } else {
    // 2. 番号がない場合は各行から金額/NG行を抽出して replyFormat に応じてマッピング
    const extractedLines: Array<{
      raw: string;
      amount: number | null;
      status: AppraisalStatus;
    }> = [];

    for (const line of rawLines) {
      // 商品名付きフォーマットの場合は商品名を除去してから数値抽出
      let targetLine = line;
      let matchedItemByName: ItemRecord | undefined;
      if (replyFormat === 'with_item_name') {
        matchedItemByName = sortedItems.find((it) => {
          const keywords = it.name.split(/[\s　/]+/).filter((k) => k.length >= 2);
          return keywords.some((kw) => line.includes(kw));
        });
        if (matchedItemByName) {
          for (const kw of matchedItemByName.name.split(/[\s　/]+/)) {
            if (kw.length >= 2) targetLine = targetLine.replace(kw, ' ');
          }
        }
      }

      const parsed = extractAmountAndStatus(targetLine);
      if (parsed.recognized) {
        if (matchedItemByName && !mappedByItemNumber.has(matchedItemByName.itemNumber)) {
          mappedByItemNumber.set(matchedItemByName.itemNumber, {
            amount: parsed.amount,
            status: parsed.status,
            memo: '',
            matchedRaw: line,
          });
        } else {
          extractedLines.push({ raw: line, amount: parsed.amount, status: parsed.status });
        }
      }
    }

    const orderedItems =
      replyFormat === 'bottom_to_top' ? [...sortedItems].reverse() : sortedItems;
    const unmappedItems = orderedItems.filter(
      (it) => !mappedByItemNumber.has(it.itemNumber)
    );

    extractedLines.forEach((ext, idx) => {
      const target = unmappedItems[idx];
      if (target) {
        mappedByItemNumber.set(target.itemNumber, {
          amount: ext.amount,
          status: ext.status,
          memo: '',
          matchedRaw: ext.raw,
        });
      }
    });

    if (extractedLines.length > unmappedItems.length) {
      warnings.push(
        `商品点数（${sortedItems.length}点）より多い${extractedLines.length}件の金額行が検出されました。内容を確認してください。`
      );
    }
  }

  const missingItemNumbers: number[] = [];
  const entries: ParsedReplyEntry[] = sortedItems.map((item) => {
    const hit = mappedByItemNumber.get(item.itemNumber);
    if (!hit) {
      missingItemNumbers.push(item.itemNumber);
      return {
        itemId: item.id,
        itemNumber: item.itemNumber,
        amount: null,
        status: 'pending',
        memo: '',
        matchedRaw: '',
        isMissing: true,
      };
    }
    return {
      itemId: item.id,
      itemNumber: item.itemNumber,
      amount: hit.amount,
      status: hit.status,
      memo: hit.memo,
      matchedRaw: hit.matchedRaw,
      isMissing: false,
    };
  });

  const parsedCount = entries.filter((e) => !e.isMissing).length;
  if (missingItemNumbers.length > 0 && rawText.trim().length > 0) {
    warnings.unshift(
      `商品点数（${sortedItems.length}点）に対して ${parsedCount}件のみ抽出されました。未抽出：${missingItemNumbers
        .map((n) => formatItemCircleNumber(n))
        .join(' ')}`
    );
  }

  return {
    entries,
    warnings,
    missingItemNumbers,
    parsedCount,
  };
}

export interface CaseMatchCandidate {
  caseRecord: CaseRecord;
  items: ItemRecord[];
  score: number;
  confidence: 'high' | 'medium' | 'low';
  reasons: string[];
  hasVendorReplied: boolean;
  isVendorRequested: boolean;
  parseResult: ParseVendorReplyResult;
}

export interface MatchCasesInput {
  rawText: string;
  vendor: VendorRecord;
  cases: CaseRecord[];
  items: ItemRecord[];
  appraisals: AppraisalRecord[];
  includeDecided: boolean;
}

export interface MatchCasesOutput {
  candidates: CaseMatchCandidate[];
  isAmbiguous: boolean;
  ambiguityMessage: string | null;
}

/**
 * 返信テキスト内の有効金額/NG行・ブロック数をカウント
 */
function countDetectedAmountEntries(rawText: string): number {
  const sanitized = rawText.replace(
    /\[?\s*管理ID\s*[:：]\s*[A-Z0-9-]+\s*\]?/gi,
    ''
  );
  const lines = sanitized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return 0;

  const blocks: Array<{ lines: string[] }> = [];
  let current: { lines: string[] } | null = null;
  let hasExplicitNumbers = false;

  for (const line of lines) {
    const { itemNumber, rest } = extractLeadingItemNumber(line);
    if (itemNumber !== null) {
      hasExplicitNumbers = true;
      current = { lines: rest ? [rest] : [] };
      blocks.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }

  if (hasExplicitNumbers) {
    let count = 0;
    for (const block of blocks) {
      const amountLine =
        block.lines.find((l) => /(金額|査定|円|万|NG|不可|×)/i.test(l)) ||
        block.lines[block.lines.length - 1] ||
        '';
      const cleaned = amountLine.replace(/^金額\s*[:：]?\s*/, '').trim();
      const extracted = extractAmountAndStatus(cleaned || block.lines.join(' '));
      if (extracted.recognized) {
        count += 1;
      }
    }
    return count;
  }

  let count = 0;
  for (const line of lines) {
    if (extractAmountAndStatus(line).recognized) {
      count += 1;
    }
  }
  return count;
}

/**
 * 買取業者からのLINE回答テキストを横断照合し、該当案件候補をスコアリングする
 */
export function matchCasesForVendorReply(
  input: MatchCasesInput
): MatchCasesOutput {
  const { rawText, vendor, cases, items, appraisals, includeDecided } = input;
  const targetCases = includeDecided
    ? cases
    : cases.filter((c) => c.status !== 'decided');

  const rawLower = rawText.toLowerCase();
  const detectedCount = countDetectedAmountEntries(rawText);

  const rawCandidates = targetCases.map((c) => {
    const caseItems = items
      .filter((i) => i.caseId === c.id)
      .sort((a, b) => a.itemNumber - b.itemNumber);
    const caseAppraisals = appraisals.filter((a) => a.caseId === c.id);
    const parseResult = parseVendorReplyText(
      rawText,
      caseItems,
      vendor.replyFormat
    );

    let score = 0;
    const reasons: string[] = [];

    // 1. 案件ID一致（最優先）
    if (rawLower.includes(c.id.toLowerCase())) {
      score += 1000;
      reasons.push('案件ID一致');
    }

    // 2. 商品名・型番キーワード一致
    let matchedItemCount = 0;
    for (const item of caseItems) {
      const tokens = item.name
        .split(/[\s　/・]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);
      if (tokens.some((token) => rawLower.includes(token.toLowerCase()))) {
        matchedItemCount += 1;
      }
    }
    if (caseItems.length > 0 && matchedItemCount > 0) {
      score += Math.round(120 * (matchedItemCount / caseItems.length));
      reasons.push(`商品名一致 (${matchedItemCount}/${caseItems.length}点)`);
    }

    // 3. 商品点数の一致
    if (detectedCount > 0 && caseItems.length > 0) {
      if (detectedCount === caseItems.length) {
        score += 50;
        reasons.push(`点数一致 (${caseItems.length}点)`);
      } else if (detectedCount > caseItems.length) {
        score -= 40;
      }
    }

    // 4. 対象業者の回答状況・送信履歴
    const hasVendorReplied = caseAppraisals.some(
      (a) => a.vendorId === vendor.id && a.status !== 'pending'
    );
    if (!hasVendorReplied) {
      score += 40;
      reasons.push('この業者：未回答');
    } else {
      score -= 20;
      reasons.push('この業者：回答済');
    }

    const requestedIds = Array.isArray(c.requestedVendorIds)
      ? c.requestedVendorIds
      : [];
    const isVendorRequested = requestedIds.includes(vendor.id);
    if (requestedIds.length > 0) {
      if (isVendorRequested) {
        score += 35;
        reasons.push('依頼送信済');
      } else {
        score -= 30;
        reasons.push('送信記録外');
      }
    }

    // 5. 価格帯・仕入値との近似性
    let comparableCount = 0;
    let inRangeCount = 0;
    let wideRangeCount = 0;

    for (const entry of parseResult.entries) {
      if (entry.isMissing || entry.amount === null || entry.amount <= 0) {
        continue;
      }
      const targetItem = caseItems.find((it) => it.id === entry.itemId);
      if (!targetItem) continue;

      let basePrice: number | null =
        targetItem.purchasePrice !== null && targetItem.purchasePrice > 0
          ? targetItem.purchasePrice
          : null;

      if (basePrice === null) {
        const otherAmounts = caseAppraisals
          .filter(
            (a) =>
              a.itemId === targetItem.id &&
              a.vendorId !== vendor.id &&
              a.status !== 'rejected' &&
              a.status !== 'pending' &&
              a.amount !== null &&
              a.amount > 0
          )
          .map((a) => a.amount as number);
        if (otherAmounts.length > 0) {
          basePrice =
            otherAmounts.reduce((sum, val) => sum + val, 0) /
            otherAmounts.length;
        }
      }

      if (basePrice !== null && basePrice > 0) {
        comparableCount += 1;
        const ratio = entry.amount / basePrice;
        if (ratio >= 0.4 && ratio <= 2.5) {
          inRangeCount += 1;
        }
        if (ratio >= 0.15 && ratio <= 5.0) {
          wideRangeCount += 1;
        }
      }
    }

    if (comparableCount > 0) {
      if (inRangeCount * 2 >= comparableCount && inRangeCount > 0) {
        score += 30;
        reasons.push('価格帯近似');
      } else if (wideRangeCount === 0) {
        score -= 25;
      }
    }

    // 6. 売却決定済みペナルティ
    if (c.status === 'decided') {
      score -= 50;
      reasons.push('決定済');
    }

    return {
      caseRecord: c,
      items: caseItems,
      score,
      confidence: 'low' as 'high' | 'medium' | 'low',
      reasons,
      hasVendorReplied,
      isVendorRequested,
      parseResult,
    };
  });

  // score降順（同点時は !hasVendorReplied 優先 → createdAt降順）
  rawCandidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.hasVendorReplied !== b.hasVendorReplied) {
      return a.hasVendorReplied ? 1 : -1;
    }
    return b.caseRecord.createdAt.localeCompare(a.caseRecord.createdAt);
  });

  const candidates: CaseMatchCandidate[] = rawCandidates.map((cand, idx) => {
    let confidence: 'high' | 'medium' | 'low' = 'low';
    if (cand.score >= 900) {
      confidence = 'high';
    } else if (
      idx === 0 &&
      ((rawCandidates.length >= 2 &&
        cand.score >= 160 &&
        cand.score - rawCandidates[1].score >= 30) ||
        (rawCandidates.length === 1 && cand.score >= 140))
    ) {
      confidence = 'high';
    } else if (cand.score >= 70) {
      confidence = 'medium';
    }
    return {
      ...cand,
      confidence,
    };
  });

  let isAmbiguous = false;
  let ambiguityMessage: string | null = null;

  if (candidates.length > 0) {
    if (
      candidates.length >= 2 &&
      candidates[0].score - candidates[1].score <= 25
    ) {
      isAmbiguous = true;
      ambiguityMessage =
        '一致度が近い候補が複数あります。誤登録を防ぐため、商品名や写真を確認して正しい案件を選択してください。';
    } else if (candidates[0].confidence === 'low') {
      isAmbiguous = true;
      ambiguityMessage =
        '案件を特定する手掛かりが少ないため、候補リストから正しい案件を手動で確認してください。';
    }
  }

  return {
    candidates,
    isAmbiguous,
    ambiguityMessage,
  };
}

export interface VendorBreakdown {
  vendor: VendorRecord;
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  netProceeds: number;
  freeShippingApplied: boolean;
  amountToFreeShipping: number;
}

export interface DecisionSummary {
  selectedCount: number;
  totalItems: number;
  grossTotal: number;
  totalShipping: number;
  netProceeds: number;
  pricedPurchaseCount: number;
  totalPurchaseCost: number;
  pricedNetProceeds: number;
  estimatedProfit: number | null;
  profitMargin: number | null;
  vendorBreakdowns: VendorBreakdown[];
}

export function calculateDecisionSummary(
  items: ItemRecord[],
  vendors: VendorRecord[],
  appraisals: AppraisalRecord[],
  selectionByItemId: Record<string, string | null>
): DecisionSummary {
  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const groupTotals = new Map<string, { count: number; subtotal: number }>();

  let selectedCount = 0;
  let pricedPurchaseCount = 0;
  let totalPurchaseCost = 0;
  let grossTotal = 0;

  // 仕入値が入力されている商品群だけで粗利を計算する場合用
  const itemNetContribution = new Map<string, number>();

  for (const item of items) {
    const vendorId = selectionByItemId[item.id];
    if (!vendorId) continue;

    const appraisal = appraisals.find(
      (a) => a.itemId === item.id && a.vendorId === vendorId
    );
    if (!appraisal || appraisal.amount === null || appraisal.status === 'rejected') {
      continue;
    }

    selectedCount += 1;
    grossTotal += appraisal.amount;
    itemNetContribution.set(item.id, appraisal.amount);

    const prev = groupTotals.get(vendorId) || { count: 0, subtotal: 0 };
    groupTotals.set(vendorId, {
      count: prev.count + 1,
      subtotal: prev.subtotal + appraisal.amount,
    });
  }

  const vendorBreakdowns: VendorBreakdown[] = [];
  let totalShipping = 0;

  for (const [vendorId, info] of groupTotals.entries()) {
    const vendor = vendorMap.get(vendorId);
    if (!vendor) continue;
    const isFree =
      vendor.freeShippingThreshold === 0 ||
      info.subtotal >= vendor.freeShippingThreshold;
    const shippingFee = isFree ? 0 : vendor.shippingFee;
    totalShipping += shippingFee;
    vendorBreakdowns.push({
      vendor,
      itemCount: info.count,
      subtotal: info.subtotal,
      shippingFee,
      netProceeds: info.subtotal - shippingFee,
      freeShippingApplied: isFree,
      amountToFreeShipping:
        vendor.freeShippingThreshold > 0 && !isFree
          ? vendor.freeShippingThreshold - info.subtotal
          : 0,
    });
  }

  const netProceeds = grossTotal - totalShipping;

  // 仕入値が入っている商品の合計を計算
  let pricedSubtotal = 0;
  for (const item of items) {
    if (item.purchasePrice !== null && itemNetContribution.has(item.id)) {
      pricedPurchaseCount += 1;
      totalPurchaseCost += item.purchasePrice;
      pricedSubtotal += itemNetContribution.get(item.id) || 0;
    }
  }

  // 全選択商品に仕入値がある場合は送料も引いた完全粗利、一部の場合は該当商品ベースの粗利（全選択時は送料差引後）
  const effectiveNetForProfit =
    pricedPurchaseCount === selectedCount && selectedCount > 0
      ? netProceeds
      : pricedSubtotal;

  const estimatedProfit =
    pricedPurchaseCount > 0 ? effectiveNetForProfit - totalPurchaseCost : null;
  const profitMargin =
    estimatedProfit !== null && effectiveNetForProfit > 0
      ? (estimatedProfit / effectiveNetForProfit) * 100
      : null;

  return {
    selectedCount,
    totalItems: items.length,
    grossTotal,
    totalShipping,
    netProceeds,
    pricedPurchaseCount,
    totalPurchaseCost,
    pricedNetProceeds: effectiveNetForProfit,
    estimatedProfit,
    profitMargin,
    vendorBreakdowns,
  };
}
