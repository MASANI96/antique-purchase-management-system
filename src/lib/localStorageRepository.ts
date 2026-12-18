import {
  AppraisalRecord,
  AppSettings,
  CaseRecord,
  CaseStatus,
  ItemRecord,
  VendorRecord,
  WorkspaceSnapshot,
} from '../types/domain';
import { getTodayDateStr } from './domainUtils';
import { AppraisalRepository, CreateCaseInput, UpsertAppraisalInput } from './repository';
import { buildInitialSeedData } from './seedData';

const STORAGE_KEY = 'kobutsu_appraisal_workspace_v1';

export class StorageQuotaError extends Error {
  constructor(
    message = 'ブラウザの保存容量上限に達しました。不要な案件を削除するか、写真枚数を減らしてお試しください。'
  ) {
    super(message);
    this.name = 'StorageQuotaError';
  }
}

function readStorage(): WorkspaceSnapshot {
  if (typeof window === 'undefined') {
    return buildInitialSeedData();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildInitialSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshot>;
    if (!parsed || !Array.isArray(parsed.cases) || !Array.isArray(parsed.vendors)) {
      const seed = buildInitialSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const normalizedCases: CaseRecord[] = (parsed.cases ?? []).map((c) => ({
      ...c,
      requestedVendorIds: Array.isArray(c.requestedVendorIds)
        ? c.requestedVendorIds
        : [],
    }));
    return {
      cases: normalizedCases,
      items: parsed.items ?? [],
      appraisals: parsed.appraisals ?? [],
      vendors: parsed.vendors ?? [],
      settings: parsed.settings ?? { passcodeEnabled: false, passcode: '1234' },
    };
  } catch {
    const seed = buildInitialSeedData();
    return seed;
  }
}

function writeStorage(snapshot: WorkspaceSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (e) {
    console.error('Failed to persist workspace snapshot:', e);
    throw new StorageQuotaError();
  }
}

function generateCaseId(existingCases: CaseRecord[]): string {
  const today = getTodayDateStr();
  const ym = today.slice(0, 7).replace('-', '');
  const prefix = `CASE-${ym}-`;
  let maxSeq = 0;
  for (const c of existingCases) {
    if (c.id.startsWith(prefix)) {
      const n = parseInt(c.id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const localStorageRepository: AppraisalRepository = {
  getSnapshot() {
    return readStorage();
  },

  listCases() {
    const db = readStorage();
    return [...db.cases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getCaseById(caseId: string) {
    const db = readStorage();
    return db.cases.find((c) => c.id === caseId) ?? null;
  },

  createCase(input: CreateCaseInput) {
    const db = readStorage();
    const caseId = generateCaseId(db.cases);
    const nowIso = new Date().toISOString();
    const caseRecord: CaseRecord = {
      id: caseId,
      customerLabel: input.customerLabel.trim() || '顧客名未設定',
      visitDate: input.visitDate || getTodayDateStr(),
      status: 'requesting',
      closerName: input.closerName.trim(),
      referrerName: input.referrerName.trim(),
      memo: input.memo.trim(),
      requestedVendorIds: [],
      createdAt: nowIso,
    };

    const newItems: ItemRecord[] = input.items.map((item, idx) => ({
      id: generateId('ITEM'),
      caseId,
      itemNumber: idx + 1,
      name: item.name.trim(),
      category: item.category,
      photos: item.photos,
      purchasePrice: item.purchasePrice,
      decidedVendorId: null,
      decidedAmount: null,
    }));

    db.cases.unshift(caseRecord);
    db.items.push(...newItems);
    writeStorage(db);

    return { caseRecord, items: newItems };
  },

  updateCase(caseId, patch) {
    const db = readStorage();
    const target = db.cases.find((c) => c.id === caseId);
    if (!target) return null;
    Object.assign(target, patch);
    writeStorage(db);
    return target;
  },

  updateCaseStatus(caseId: string, status: CaseStatus) {
    const db = readStorage();
    const target = db.cases.find((c) => c.id === caseId);
    if (!target) return;
    target.status = status;
    writeStorage(db);
  },

  deleteCase(caseId: string) {
    const db = readStorage();
    db.cases = db.cases.filter((c) => c.id !== caseId);
    db.items = db.items.filter((i) => i.caseId !== caseId);
    db.appraisals = db.appraisals.filter((a) => a.caseId !== caseId);
    writeStorage(db);
  },

  listItemsByCase(caseId: string) {
    const db = readStorage();
    return db.items
      .filter((i) => i.caseId === caseId)
      .sort((a, b) => a.itemNumber - b.itemNumber);
  },

  addItemToCase(caseId, item) {
    const db = readStorage();
    const existing = db.items.filter((i) => i.caseId === caseId);
    const maxNumber = existing.reduce((acc, cur) => Math.max(acc, cur.itemNumber), 0);
    const created: ItemRecord = {
      id: generateId('ITEM'),
      caseId,
      itemNumber: maxNumber + 1,
      name: item.name,
      category: item.category,
      photos: item.photos,
      purchasePrice: item.purchasePrice,
      decidedVendorId: null,
      decidedAmount: null,
    };
    db.items.push(created);
    writeStorage(db);
    return created;
  },

  updateItem(itemId, patch) {
    const db = readStorage();
    const target = db.items.find((i) => i.id === itemId);
    if (!target) return null;
    Object.assign(target, patch);
    writeStorage(db);
    return target;
  },

  deleteItem(itemId: string) {
    const db = readStorage();
    const target = db.items.find((i) => i.id === itemId);
    if (!target) return;
    const caseId = target.caseId;
    db.items = db.items.filter((i) => i.id !== itemId);
    db.appraisals = db.appraisals.filter((a) => a.itemId !== itemId);
    // 残った商品の番号を詰める
    const remaining = db.items
      .filter((i) => i.caseId === caseId)
      .sort((a, b) => a.itemNumber - b.itemNumber);
    remaining.forEach((it, idx) => {
      it.itemNumber = idx + 1;
    });
    writeStorage(db);
  },

  listAllAppraisals() {
    const db = readStorage();
    return db.appraisals;
  },

  listAppraisalsByCase(caseId: string) {
    const db = readStorage();
    return db.appraisals.filter((a) => a.caseId === caseId);
  },

  upsertAppraisalsBatch(inputs: UpsertAppraisalInput[]) {
    const db = readStorage();
    const updated: AppraisalRecord[] = [];
    const touchedCaseIds = new Set<string>();

    for (const input of inputs) {
      touchedCaseIds.add(input.caseId);
      const existing = db.appraisals.find(
        (a) =>
          a.caseId === input.caseId &&
          a.itemId === input.itemId &&
          a.vendorId === input.vendorId
      );
      if (existing) {
        existing.amount = input.amount;
        existing.status = input.status;
        existing.repliedDate = input.repliedDate;
        existing.expirationDate = input.expirationDate;
        existing.memo = input.memo;
        updated.push(existing);
      } else {
        const created: AppraisalRecord = {
          id: generateId('APP'),
          caseId: input.caseId,
          itemId: input.itemId,
          vendorId: input.vendorId,
          amount: input.amount,
          status: input.status,
          repliedDate: input.repliedDate,
          expirationDate: input.expirationDate,
          memo: input.memo,
        };
        db.appraisals.push(created);
        updated.push(created);
      }
    }

    // 案件ステータスが draft/requesting だった場合、1件以上回答が登録されたら collecting へ自動更新
    for (const cid of touchedCaseIds) {
      const c = db.cases.find((item) => item.id === cid);
      if (c && (c.status === 'draft' || c.status === 'requesting')) {
        const hasReply = db.appraisals.some(
          (a) => a.caseId === cid && a.status !== 'pending'
        );
        if (hasReply) {
          c.status = 'collecting';
        }
      }
    }

    writeStorage(db);
    return updated;
  },

  commitCaseDecisions(caseId, decisions) {
    const db = readStorage();
    const decMap = new Map(decisions.map((d) => [d.itemId, d]));
    for (const item of db.items) {
      if (item.caseId === caseId) {
        const d = decMap.get(item.id);
        if (d) {
          item.decidedVendorId = d.vendorId;
          item.decidedAmount = d.amount;
        }
      }
    }
    const c = db.cases.find((item) => item.id === caseId);
    if (c) {
      c.status = 'decided';
    }
    writeStorage(db);
  },

  listVendors() {
    const db = readStorage();
    return db.vendors;
  },

  createVendor(input) {
    const db = readStorage();
    const created: VendorRecord = {
      id: generateId('V'),
      ...input,
    };
    db.vendors.push(created);
    writeStorage(db);
    return created;
  },

  updateVendor(vendorId, patch) {
    const db = readStorage();
    const target = db.vendors.find((v) => v.id === vendorId);
    if (!target) return null;
    Object.assign(target, patch);
    writeStorage(db);
    return target;
  },

  deleteVendor(vendorId: string) {
    const db = readStorage();
    db.vendors = db.vendors.filter((v) => v.id !== vendorId);
    writeStorage(db);
  },

  getSettings() {
    return readStorage().settings;
  },

  updateSettings(patch: Partial<AppSettings>) {
    const db = readStorage();
    db.settings = { ...db.settings, ...patch };
    writeStorage(db);
    return db.settings;
  },

  resetToSeedData() {
    const seed = buildInitialSeedData();
    writeStorage(seed);
    return seed;
  },
};
