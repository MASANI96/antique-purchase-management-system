import { WorkspaceSnapshot } from '../types/domain';
import { addCalendarDaysStr, calculateExpirationDate, getTodayDateStr } from './domainUtils';
import {
  SAMPLE_PHOTO_CARTIER,
  SAMPLE_PHOTO_HERMES_1,
  SAMPLE_PHOTO_K18,
  SAMPLE_PHOTO_LV,
  SAMPLE_PHOTO_OMEGA,
  SAMPLE_PHOTO_ROLEX_1,
  SAMPLE_PHOTO_ROLEX_2,
} from './sampleAssets';

export function buildInitialSeedData(): WorkspaceSnapshot {
  const today = getTodayDateStr();
  const yesterday = addCalendarDaysStr(today, -1);
  const twoDaysAgo = addCalendarDaysStr(today, -2);
  const threeDaysAgo = addCalendarDaysStr(today, -3);
  const fourDaysAgo = addCalendarDaysStr(today, -4);
  const fiveDaysAgo = addCalendarDaysStr(today, -5);

  const vendors = [
    {
      id: 'V-A',
      name: 'A社（大手時計専門）',
      replyFormat: 'template' as const,
      guaranteeDays: 5,
      excludeWeekends: true,
      shippingFee: 1500,
      freeShippingThreshold: 300000,
    },
    {
      id: 'V-B',
      name: 'B社（総合ブランド）',
      replyFormat: 'image_quote' as const,
      guaranteeDays: 3,
      excludeWeekends: false,
      shippingFee: 1200,
      freeShippingThreshold: 100000,
    },
    {
      id: 'V-C',
      name: 'C社（貴金属・地金強め）',
      replyFormat: 'top_to_bottom' as const,
      guaranteeDays: 1,
      excludeWeekends: false,
      shippingFee: 1000,
      freeShippingThreshold: 50000,
    },
    {
      id: 'V-D',
      name: 'D社（スピード買取）',
      replyFormat: 'bottom_to_top' as const,
      guaranteeDays: 7,
      excludeWeekends: false,
      shippingFee: 0,
      freeShippingThreshold: 0,
    },
  ];

  const cases = [
    {
      id: 'CASE-202612-001',
      customerLabel: '田中様（紹介）',
      visitDate: twoDaysAgo,
      status: 'collecting' as const,
      closerName: '高橋（店長）',
      referrerName: '提携FP・山田様',
      memo: 'ロレックスはギャラ付で美品。バーキンは角スレ確認のためB社にも概算取得中。顧客へは本日中に振込予定。',
      requestedVendorIds: ['V-A', 'V-B', 'V-C', 'V-D'],
      createdAt: `${twoDaysAgo}T11:15:00`,
    },
    {
      id: 'CASE-202612-002',
      customerLabel: '佐藤様（店頭新規）',
      visitDate: today,
      status: 'requesting' as const,
      closerName: '鈴木（アルバイト）',
      referrerName: '店頭ウォークイン',
      memo: 'カルティエとLVの2点持ち込み。先にLINE一斉査定を送付済み。返信待ち。',
      requestedVendorIds: ['V-A', 'V-B', 'V-C', 'V-D'],
      createdAt: `${today}T10:30:00`,
    },
    {
      id: 'CASE-202612-003',
      customerLabel: '山本様（リピート）',
      visitDate: fiveDaysAgo,
      status: 'decided' as const,
      closerName: '高橋（店長）',
      referrerName: 'リピート顧客',
      memo: 'A社へ発送手配待ち。',
      requestedVendorIds: ['V-A', 'V-B'],
      createdAt: `${fiveDaysAgo}T15:40:00`,
    },
  ];

  const items = [
    // Case 1 (3点)
    {
      id: 'ITEM-001-1',
      caseId: 'CASE-202612-001',
      itemNumber: 1,
      name: 'ロレックス デイトジャスト 126234 ブルー',
      category: '時計' as const,
      photos: [SAMPLE_PHOTO_ROLEX_1, SAMPLE_PHOTO_ROLEX_2],
      purchasePrice: 1020000,
      decidedVendorId: null,
      decidedAmount: null,
    },
    {
      id: 'ITEM-001-2',
      caseId: 'CASE-202612-001',
      itemNumber: 2,
      name: 'エルメス バーキン30 トゴ ノワール B刻印',
      category: 'バッグ' as const,
      photos: [SAMPLE_PHOTO_HERMES_1],
      purchasePrice: 2150000,
      decidedVendorId: null,
      decidedAmount: null,
    },
    {
      id: 'ITEM-001-3',
      caseId: 'CASE-202612-001',
      itemNumber: 3,
      name: 'K18 喜平ネックレス 6面W 30.2g 50cm',
      category: '貴金属' as const,
      photos: [SAMPLE_PHOTO_K18],
      purchasePrice: 365000,
      decidedVendorId: null,
      decidedAmount: null,
    },
    // Case 2 (2点)
    {
      id: 'ITEM-002-1',
      caseId: 'CASE-202612-002',
      itemNumber: 1,
      name: 'カルティエ ラブブレス #17 K18YG 32.8g',
      category: 'ジュエリー' as const,
      photos: [SAMPLE_PHOTO_CARTIER],
      purchasePrice: 680000,
      decidedVendorId: null,
      decidedAmount: null,
    },
    {
      id: 'ITEM-002-2',
      caseId: 'CASE-202612-002',
      itemNumber: 2,
      name: 'ルイ・ヴィトン スピーディ25 バンドリエール',
      category: 'バッグ' as const,
      photos: [SAMPLE_PHOTO_LV],
      purchasePrice: 145000,
      decidedVendorId: null,
      decidedAmount: null,
    },
    // Case 3 (1点)
    {
      id: 'ITEM-003-1',
      caseId: 'CASE-202612-003',
      itemNumber: 1,
      name: 'オメガ スピードマスター プロ 310.30.42.50.01.001',
      category: '時計' as const,
      photos: [SAMPLE_PHOTO_OMEGA],
      purchasePrice: 540000,
      decidedVendorId: 'V-A',
      decidedAmount: 635000,
    },
  ];

  // 期限が本日・2日以内・期限切れになるよう回答日を調整した査定データ
  const appraisals = [
    // Case 1 - A社（回答日：3日前 -> 保証5営業日または期限近）
    {
      id: 'APP-101',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-1',
      vendorId: 'V-A',
      amount: 1185000,
      status: 'confirmed' as const,
      repliedDate: twoDaysAgo,
      expirationDate: calculateExpirationDate(twoDaysAgo, 5, true),
      memo: 'ギャラ・箱揃いで確定額。ブレス伸びなし前提。',
    },
    {
      id: 'APP-102',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-2',
      vendorId: 'V-A',
      amount: null,
      status: 'rejected' as const,
      repliedDate: twoDaysAgo,
      expirationDate: null,
      memo: '時計専門のためバッグ対象外',
    },
    {
      id: 'APP-103',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-3',
      vendorId: 'V-A',
      amount: 398000,
      status: 'confirmed' as const,
      repliedDate: twoDaysAgo,
      expirationDate: calculateExpirationDate(twoDaysAgo, 5, true),
      memo: '',
    },
    // Case 1 - B社（回答日：2日前 -> 保証3日なので残り1日＝アンバー警告！）
    {
      id: 'APP-104',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-1',
      vendorId: 'V-B',
      amount: 1160000,
      status: 'confirmed' as const,
      repliedDate: twoDaysAgo,
      expirationDate: calculateExpirationDate(twoDaysAgo, 3, false),
      memo: '保証書付で確定',
    },
    {
      id: 'APP-105',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-2',
      vendorId: 'V-B',
      amount: 2420000,
      status: 'estimated' as const,
      repliedDate: twoDaysAgo,
      expirationDate: calculateExpirationDate(twoDaysAgo, 3, false),
      memo: '実物角スレ・型崩れなければ上限額',
    },
    {
      id: 'APP-106',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-3',
      vendorId: 'V-B',
      amount: 405000,
      status: 'confirmed' as const,
      repliedDate: twoDaysAgo,
      expirationDate: calculateExpirationDate(twoDaysAgo, 3, false),
      memo: '',
    },
    // Case 1 - C社（回答日：昨日 -> 保証1日なので「本日まで」赤アラート！）
    {
      id: 'APP-107',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-1',
      vendorId: 'V-C',
      amount: 1120000,
      status: 'estimated' as const,
      repliedDate: yesterday,
      expirationDate: calculateExpirationDate(yesterday, 1, false),
      memo: '時計は他社様推奨',
    },
    {
      id: 'APP-108',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-2',
      vendorId: 'V-C',
      amount: 2350000,
      status: 'confirmed' as const,
      repliedDate: yesterday,
      expirationDate: calculateExpirationDate(yesterday, 1, false),
      memo: '角スレ許容で確定',
    },
    {
      id: 'APP-109',
      caseId: 'CASE-202612-001',
      itemId: 'ITEM-001-3',
      vendorId: 'V-C',
      amount: 416000,
      status: 'confirmed' as const,
      repliedDate: yesterday,
      expirationDate: calculateExpirationDate(yesterday, 1, false),
      memo: '本日地金相場適用・当日発送分まで保証',
    },
    // Case 1 - D社（未回答・結果回収テストに使える）
    // Case 2 - B社のみ一部期限切れデモ用に1社入れておく？いやCase2はrequesting（査定待ち）で0/4社回答の方がクリーン。
    // Case 1にもう1つ期限超過のアラート例を作るより、Case 3のB社（4日前回答、保証3日＝1日超過）を残しておくと比較履歴としてもリアル！
    {
      id: 'APP-301',
      caseId: 'CASE-202612-003',
      itemId: 'ITEM-003-1',
      vendorId: 'V-A',
      amount: 635000,
      status: 'confirmed' as const,
      repliedDate: fourDaysAgo,
      expirationDate: calculateExpirationDate(fourDaysAgo, 5, true),
      memo: 'A社へ売却確定',
    },
    {
      id: 'APP-302',
      caseId: 'CASE-202612-003',
      itemId: 'ITEM-003-1',
      vendorId: 'V-B',
      amount: 615000,
      status: 'confirmed' as const,
      repliedDate: fourDaysAgo,
      expirationDate: calculateExpirationDate(fourDaysAgo, 3, false),
      memo: '',
    },
  ];

  return {
    cases,
    items,
    appraisals,
    vendors,
    settings: {
      passcodeEnabled: false,
      passcode: '1234',
    },
  };
}
