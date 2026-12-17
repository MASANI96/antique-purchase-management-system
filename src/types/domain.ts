export type CaseStatus = 'draft' | 'requesting' | 'collecting' | 'decided';

export interface CaseRecord {
  id: string;
  customerLabel: string;
  visitDate: string; // YYYY-MM-DD
  status: CaseStatus;
  closerName: string; // 予備カラム：クロージング担当者名
  referrerName: string; // 予備カラム：紹介者名・別会社区分含む
  memo: string; // 社内用ヒアリングメモ（業者向け共有ページには非表示）
  requestedVendorIds: string[]; // この案件を査定依頼送信済みの買取業者ID配列
  createdAt: string;
}

export type ItemCategory =
  | '時計'
  | 'バッグ'
  | '貴金属'
  | 'ジュエリー'
  | 'アパレル'
  | 'その他';

export interface ItemRecord {
  id: string;
  caseId: string;
  itemNumber: number; // 1, 2, 3... -> ①, ②, ③
  name: string;
  category: ItemCategory;
  photos: string[]; // Base64 JPEG or local SVG data URI
  purchasePrice: number | null; // 顧客からの買取金額（仕入値）※業者非表示
  decidedVendorId: string | null;
  decidedAmount: number | null;
}

export type AppraisalStatus = 'confirmed' | 'estimated' | 'rejected' | 'pending';

export interface AppraisalRecord {
  id: string;
  caseId: string;
  itemId: string;
  vendorId: string;
  amount: number | null;
  status: AppraisalStatus;
  repliedDate: string; // YYYY-MM-DD（業者の回答日＝保証期限の起算日）
  expirationDate: string | null; // YYYY-MM-DD
  memo: string;
}

export type VendorReplyFormat =
  | 'template'
  | 'top_to_bottom'
  | 'bottom_to_top'
  | 'with_item_name'
  | 'image_quote';

export interface VendorRecord {
  id: string;
  name: string;
  replyFormat: VendorReplyFormat;
  guaranteeDays: number;
  excludeWeekends: boolean;
  shippingFee: number;
  freeShippingThreshold: number; // 0なら常時無料
}

export interface AppSettings {
  passcodeEnabled: boolean;
  passcode: string;
}

export interface WorkspaceSnapshot {
  cases: CaseRecord[];
  items: ItemRecord[];
  appraisals: AppraisalRecord[];
  vendors: VendorRecord[];
  settings: AppSettings;
}
