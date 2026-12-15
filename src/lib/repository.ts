import {
  AppraisalRecord,
  AppSettings,
  CaseRecord,
  CaseStatus,
  ItemRecord,
  VendorRecord,
  WorkspaceSnapshot,
} from '../types/domain';
import { localStorageRepository } from './localStorageRepository';

export interface CreateCaseInput {
  customerLabel: string;
  visitDate: string;
  closerName: string;
  referrerName: string;
  memo: string;
  items: Array<{
    name: string;
    category: ItemRecord['category'];
    photos: string[];
    purchasePrice: number | null;
  }>;
}

export interface UpsertAppraisalInput {
  caseId: string;
  itemId: string;
  vendorId: string;
  amount: number | null;
  status: AppraisalRecord['status'];
  repliedDate: string;
  expirationDate: string | null;
  memo: string;
}

/**
 * 将来の Google Apps Script (GAS) + Googleスプレッドシート移行を見据えた
 * 抽象リポジトリインターフェース
 */
export interface AppraisalRepository {
  getSnapshot(): WorkspaceSnapshot;

  // Cases
  listCases(): CaseRecord[];
  getCaseById(caseId: string): CaseRecord | null;
  createCase(input: CreateCaseInput): { caseRecord: CaseRecord; items: ItemRecord[] };
  updateCase(caseId: string, patch: Partial<Omit<CaseRecord, 'id' | 'createdAt'>>): CaseRecord | null;
  updateCaseStatus(caseId: string, status: CaseStatus): void;
  deleteCase(caseId: string): void;

  // Items
  listItemsByCase(caseId: string): ItemRecord[];
  addItemToCase(
    caseId: string,
    item: Omit<ItemRecord, 'id' | 'caseId' | 'itemNumber' | 'decidedVendorId' | 'decidedAmount'>
  ): ItemRecord;
  updateItem(itemId: string, patch: Partial<Omit<ItemRecord, 'id' | 'caseId'>>): ItemRecord | null;
  deleteItem(itemId: string): void;

  // Appraisals
  listAllAppraisals(): AppraisalRecord[];
  listAppraisalsByCase(caseId: string): AppraisalRecord[];
  upsertAppraisalsBatch(inputs: UpsertAppraisalInput[]): AppraisalRecord[];

  // Decision
  commitCaseDecisions(
    caseId: string,
    decisions: Array<{ itemId: string; vendorId: string | null; amount: number | null }>
  ): void;

  // Vendors
  listVendors(): VendorRecord[];
  createVendor(input: Omit<VendorRecord, 'id'>): VendorRecord;
  updateVendor(vendorId: string, patch: Partial<Omit<VendorRecord, 'id'>>): VendorRecord | null;
  deleteVendor(vendorId: string): void;

  // Settings & Reset
  getSettings(): AppSettings;
  updateSettings(patch: Partial<AppSettings>): AppSettings;
  resetToSeedData(): WorkspaceSnapshot;
}

export function getRepository(): AppraisalRepository {
  return localStorageRepository;
}
