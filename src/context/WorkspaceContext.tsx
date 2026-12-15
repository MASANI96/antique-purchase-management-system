import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  getDeadlineSeverity,
  getRemainingDays,
  DeadlineSeverity,
} from '../lib/domainUtils';
import {
  CreateCaseInput,
  getRepository,
  UpsertAppraisalInput,
} from '../lib/repository';
import {
  AppraisalRecord,
  AppSettings,
  CaseRecord,
  CaseStatus,
  ItemRecord,
  VendorRecord,
  WorkspaceSnapshot,
} from '../types/domain';

export interface DeadlineAlertItem {
  appraisal: AppraisalRecord;
  caseRecord: CaseRecord;
  item: ItemRecord;
  vendor: VendorRecord;
  remainingDays: number;
  severity: DeadlineSeverity;
}

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  alerts: DeadlineAlertItem[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  unlocked: boolean;
  unlockWithPasscode: (code: string) => boolean;
  lockSession: () => void;
  refresh: () => void;
  createCase: (input: CreateCaseInput) => { caseRecord: CaseRecord; items: ItemRecord[] };
  updateCase: (caseId: string, patch: Partial<Omit<CaseRecord, 'id' | 'createdAt'>>) => void;
  updateCaseStatus: (caseId: string, status: CaseStatus) => void;
  deleteCase: (caseId: string) => void;
  addItemToCase: (
    caseId: string,
    item: Omit<ItemRecord, 'id' | 'caseId' | 'itemNumber' | 'decidedVendorId' | 'decidedAmount'>
  ) => ItemRecord;
  updateItem: (itemId: string, patch: Partial<Omit<ItemRecord, 'id' | 'caseId'>>) => void;
  deleteItem: (itemId: string) => void;
  upsertAppraisalsBatch: (inputs: UpsertAppraisalInput[]) => void;
  commitCaseDecisions: (
    caseId: string,
    decisions: Array<{ itemId: string; vendorId: string | null; amount: number | null }>
  ) => void;
  createVendor: (input: Omit<VendorRecord, 'id'>) => void;
  updateVendor: (vendorId: string, patch: Partial<Omit<VendorRecord, 'id'>>) => void;
  deleteVendor: (vendorId: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetToSeedData: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const repo = getRepository();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(() => repo.getSnapshot());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.sessionStorage.getItem('kobutsu_unlocked') === '1';
  });

  const refresh = useCallback(() => {
    setSnapshot(repo.getSnapshot());
  }, [repo]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const unlockWithPasscode = useCallback(
    (code: string) => {
      if (code === snapshot.settings.passcode) {
        setUnlocked(true);
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('kobutsu_unlocked', '1');
        }
        return true;
      }
      return false;
    },
    [snapshot.settings.passcode]
  );

  const lockSession = useCallback(() => {
    setUnlocked(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('kobutsu_unlocked');
    }
  }, []);

  const alerts = useMemo<DeadlineAlertItem[]>(() => {
    const caseMap = new Map(snapshot.cases.map((c) => [c.id, c]));
    const itemMap = new Map(snapshot.items.map((i) => [i.id, i]));
    const vendorMap = new Map(snapshot.vendors.map((v) => [v.id, v]));

    const list: DeadlineAlertItem[] = [];
    for (const app of snapshot.appraisals) {
      if (app.status === 'rejected' || app.status === 'pending' || !app.expirationDate) {
        continue;
      }
      const c = caseMap.get(app.caseId);
      const item = itemMap.get(app.itemId);
      const vendor = vendorMap.get(app.vendorId);
      if (!c || !item || !vendor) continue;
      // 売却先決定済みの案件はアラート対象外
      if (c.status === 'decided') continue;

      const remaining = getRemainingDays(app.expirationDate);
      if (remaining === null || remaining > 2) continue;

      const severity = getDeadlineSeverity(remaining);
      list.push({
        appraisal: app,
        caseRecord: c,
        item,
        vendor,
        remainingDays: remaining,
        severity,
      });
    }

    return list.sort((a, b) => a.remainingDays - b.remainingDays);
  }, [snapshot]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      snapshot,
      alerts,
      toastMessage,
      showToast,
      unlocked: !snapshot.settings.passcodeEnabled || unlocked,
      unlockWithPasscode,
      lockSession,
      refresh,
      createCase: (input) => {
        const res = repo.createCase(input);
        refresh();
        return res;
      },
      updateCase: (caseId, patch) => {
        repo.updateCase(caseId, patch);
        refresh();
      },
      updateCaseStatus: (caseId, status) => {
        repo.updateCaseStatus(caseId, status);
        refresh();
      },
      deleteCase: (caseId) => {
        repo.deleteCase(caseId);
        refresh();
      },
      addItemToCase: (caseId, item) => {
        const res = repo.addItemToCase(caseId, item);
        refresh();
        return res;
      },
      updateItem: (itemId, patch) => {
        repo.updateItem(itemId, patch);
        refresh();
      },
      deleteItem: (itemId) => {
        repo.deleteItem(itemId);
        refresh();
      },
      upsertAppraisalsBatch: (inputs) => {
        repo.upsertAppraisalsBatch(inputs);
        refresh();
      },
      commitCaseDecisions: (caseId, decisions) => {
        repo.commitCaseDecisions(caseId, decisions);
        refresh();
      },
      createVendor: (input) => {
        repo.createVendor(input);
        refresh();
      },
      updateVendor: (vendorId, patch) => {
        repo.updateVendor(vendorId, patch);
        refresh();
      },
      deleteVendor: (vendorId) => {
        repo.deleteVendor(vendorId);
        refresh();
      },
      updateSettings: (patch) => {
        repo.updateSettings(patch);
        refresh();
      },
      resetToSeedData: () => {
        repo.resetToSeedData();
        refresh();
      },
    }),
    [
      snapshot,
      alerts,
      toastMessage,
      showToast,
      unlocked,
      unlockWithPasscode,
      lockSession,
      refresh,
      repo,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
