import { ItemRecord } from '../types/domain';
import { formatItemCircleNumber } from './domainUtils';

// 外部URL切れを起こさないローカルSVGデータURIによる商品プレースホルダー＆デモ用LINEスクショ生成

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const SAMPLE_PHOTO_ROLEX_1 = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 232)">
    <rect x="-46" y="-165" width="92" height="75" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2"/>
    <line x1="-18" y1="-165" x2="-18" y2="-90" stroke="#94A3B8" stroke-width="2"/>
    <line x1="18" y1="-165" x2="18" y2="-90" stroke="#94A3B8" stroke-width="2"/>
    <rect x="-46" y="90" width="92" height="75" rx="6" fill="#CBD5E1" stroke="#64748B" stroke-width="2"/>
    <line x1="-18" y1="90" x2="-18" y2="165" stroke="#94A3B8" stroke-width="2"/>
    <line x1="18" y1="90" x2="18" y2="165" stroke="#94A3B8" stroke-width="2"/>
    <circle r="102" fill="#E2E8F0" stroke="#475569" stroke-width="3"/>
    <circle r="90" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5"/>
    <circle r="76" fill="#1E3A5F"/>
    <rect x="34" y="-11" width="24" height="22" rx="2" fill="#FFFFFF"/>
    <text x="46" y="5" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#0F172A">28</text>
    <line x1="0" y1="-64" x2="0" y2="-54" stroke="#E2E8F0" stroke-width="3"/>
    <line x1="0" y1="54" x2="0" y2="64" stroke="#E2E8F0" stroke-width="3"/>
    <line x1="-64" y1="0" x2="-54" y2="0" stroke="#E2E8F0" stroke-width="3"/>
    <line x1="0" y1="0" x2="0" y2="-46" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
    <line x1="0" y1="0" x2="36" y2="-22" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
    <circle r="5" fill="#CBD5E1"/>
    <rect x="98" y="-14" width="16" height="28" rx="3" fill="#94A3B8" stroke="#475569" stroke-width="1.5"/>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">Ref.126234 / 全体正面</text>
  <text x="48" y="432" font-family="sans-serif" font-size="13" fill="#64748B">付属品：保証書（2022年）・外箱・余りコマ2</text>
</svg>
`);

export const SAMPLE_PHOTO_ROLEX_2 = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <rect x="110" y="130" width="420" height="220" rx="8" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/>
  <rect x="134" y="156" width="150" height="24" rx="3" fill="#059669"/>
  <text x="209" y="173" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">GARANTIE INTERNATIONALE</text>
  <line x1="134" y1="206" x2="460" y2="206" stroke="#CBD5E1" stroke-width="2"/>
  <text x="134" y="240" font-family="monospace" font-size="18" font-weight="600" fill="#0F172A">MODEL: 126234</text>
  <text x="134" y="272" font-family="monospace" font-size="15" fill="#475569">SERIAL: X89****2</text>
  <text x="134" y="304" font-family="monospace" font-size="15" fill="#475569">DATE: 2022.09.14</text>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">Ref.126234 / ギャランティカード</text>
</svg>
`);

export const SAMPLE_PHOTO_HERMES_1 = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 250)">
    <path d="M-65,-85 C-65,-145 65,-145 65,-85" fill="none" stroke="#475569" stroke-width="14" stroke-linecap="round"/>
    <path d="M-110,-85 L110,-85 L128,95 C128,107 118,116 106,116 L-106,116 C-118,116 -128,107 -128,95 Z" fill="#334155" stroke="#0F172A" stroke-width="2"/>
    <path d="M-110,-85 L-72,-35 L72,-35 L110,-85" fill="#475569"/>
    <rect x="-112" y="-42" width="224" height="14" rx="2" fill="#1E293B"/>
    <rect x="-14" y="-48" width="28" height="28" rx="3" fill="#FBBF24" stroke="#92400E" stroke-width="1.5"/>
    <circle cx="0" cy="-34" r="5" fill="#92400E"/>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">エルメス バーキン30 / トゴ・ノワール</text>
  <text x="48" y="432" font-family="sans-serif" font-size="13" fill="#64748B">刻印：B（2023年） / 金具：ゴールド / 角スレ極小</text>
</svg>
`);

export const SAMPLE_PHOTO_K18 = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 235)">
    <ellipse cx="0" cy="0" rx="135" ry="96" fill="none" stroke="#D97706" stroke-width="18"/>
    <ellipse cx="0" cy="0" rx="135" ry="96" fill="none" stroke="#FCD34D" stroke-width="8" stroke-dasharray="12 6"/>
    <rect x="-24" y="84" width="48" height="22" rx="3" fill="#F59E0B" stroke="#B45309" stroke-width="2"/>
    <text x="0" y="6" text-anchor="middle" font-family="monospace" font-size="22" font-weight="700" fill="#0F172A">K18 / 30.2g</text>
    <text x="0" y="34" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#475569">6面ダブル 50cm 造幣局検定印有</text>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">K18 喜平ネックレス 6面W</text>
</svg>
`);

export const SAMPLE_PHOTO_LV = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 245)">
    <path d="M-50,-75 C-50,-118 50,-118 50,-75" fill="none" stroke="#92400E" stroke-width="11" stroke-linecap="round"/>
    <rect x="-120" y="-75" width="240" height="150" rx="34" fill="#78350F" stroke="#451A03" stroke-width="2"/>
    <line x1="-120" y1="-15" x2="120" y2="-15" stroke="#92400E" stroke-width="3"/>
    <circle cx="-60" cy="25" r="14" fill="none" stroke="#D97706" stroke-width="2"/>
    <circle cx="0" cy="25" r="14" fill="none" stroke="#D97706" stroke-width="2"/>
    <circle cx="60" cy="25" r="14" fill="none" stroke="#D97706" stroke-width="2"/>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">ルイ・ヴィトン スピーディ25 バンドリエール</text>
  <text x="48" y="432" font-family="sans-serif" font-size="13" fill="#64748B">モノグラム / ストラップ・パドロック付 / ヌメ革ヤケ小</text>
</svg>
`);

export const SAMPLE_PHOTO_CARTIER = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 240)">
    <ellipse cx="0" cy="0" rx="125" ry="78" fill="none" stroke="#F59E0B" stroke-width="24"/>
    <ellipse cx="0" cy="0" rx="125" ry="78" fill="none" stroke="#FEF3C7" stroke-width="4"/>
    <circle cx="-75" cy="-58" r="6" fill="#B45309"/>
    <circle cx="0" cy="-78" r="6" fill="#B45309"/>
    <circle cx="75" cy="-58" r="6" fill="#B45309"/>
    <circle cx="-75" cy="58" r="6" fill="#B45309"/>
    <circle cx="0" cy="78" r="6" fill="#B45309"/>
    <circle cx="75" cy="58" r="6" fill="#B45309"/>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">カルティエ ラブブレス #17 K18YG</text>
  <text x="48" y="432" font-family="sans-serif" font-size="13" fill="#64748B">新型ドライバー・保証書付 / 32.8g</text>
</svg>
`);

export const SAMPLE_PHOTO_OMEGA = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
  <rect width="640" height="480" fill="#F1F5F9"/>
  <rect x="24" y="24" width="592" height="432" rx="8" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
  <g transform="translate(320, 236)">
    <rect x="-42" y="-156" width="84" height="64" fill="#94A3B8" stroke="#475569" stroke-width="2"/>
    <rect x="-42" y="92" width="84" height="64" fill="#94A3B8" stroke="#475569" stroke-width="2"/>
    <circle r="98" fill="#0F172A" stroke="#475569" stroke-width="4"/>
    <circle r="80" fill="#1E293B"/>
    <circle cx="-28" cy="0" r="20" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
    <circle cx="28" cy="0" r="20" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
    <circle cx="0" cy="30" r="20" fill="none" stroke="#94A3B8" stroke-width="1.5"/>
    <line x1="0" y1="0" x2="0" y2="-56" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
    <line x1="0" y1="0" x2="40" y2="18" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
  </g>
  <text x="48" y="64" font-family="sans-serif" font-size="16" font-weight="600" fill="#334155">オメガ スピードマスター プロフェッショナル</text>
  <text x="48" y="432" font-family="sans-serif" font-size="13" fill="#64748B">310.30.42.50.01.001 / 手巻き / 2023年</text>
</svg>
`);

/**
 * デモ用：LINEトーク画面のスクリーンショット（写真引用リプライ風）をSVGデータURIで生成
 */
export function generateDemoLineScreenshot(itemNames: string[]): string {
  const n1 = itemNames[0] || 'ロレックス デイトジャスト 126234';
  const n2 = itemNames[1] || 'エルメス バーキン30 トゴ';
  const n3 = itemNames[2] || 'K18 喜平ネックレス 30.2g';

  const thirdBlock = itemNames.length >= 3
    ? `
    <g transform="translate(20, 320)">
      <rect width="340" height="86" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
      <rect x="12" y="10" width="316" height="28" rx="4" fill="#F1F5F9"/>
      <text x="20" y="29" font-family="sans-serif" font-size="11" fill="#64748B">返信: ③ ${n3.slice(0, 22)}</text>
      <text x="14" y="62" font-family="sans-serif" font-size="14" font-weight="700" fill="#0F172A">405,000円（本日相場・確定）</text>
      <text x="295" y="76" font-family="sans-serif" font-size="10" fill="#94A3B8">14:23</text>
    </g>
    `
    : '';

  return encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 440" width="420" height="440">
  <rect width="420" height="440" fill="#7494C0"/>
  <rect width="420" height="54" fill="#1E293B"/>
  <text x="20" y="34" font-family="sans-serif" font-size="15" font-weight="600" fill="#FFFFFF">買取査定グループ（B社 担当：佐藤）</text>
  <g transform="translate(20, 74)">
    <rect width="340" height="106" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
    <rect x="12" y="10" width="316" height="32" rx="4" fill="#F1F5F9"/>
    <text x="20" y="30" font-family="sans-serif" font-size="11" fill="#64748B">写真引用: ① ${n1.slice(0, 24)}</text>
    <text x="14" y="68" font-family="sans-serif" font-size="14" font-weight="700" fill="#0F172A">1,160,000円（箱・保証書付で確定）</text>
    <text x="14" y="90" font-family="sans-serif" font-size="11" fill="#475569">保証期限：回答日より5日間</text>
    <text x="295" y="96" font-family="sans-serif" font-size="10" fill="#94A3B8">14:21</text>
  </g>
  <g transform="translate(20, 196)">
    <rect width="340" height="106" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
    <rect x="12" y="10" width="316" height="32" rx="4" fill="#F1F5F9"/>
    <text x="20" y="30" font-family="sans-serif" font-size="11" fill="#64748B">写真引用: ② ${n2.slice(0, 24)}</text>
    <text x="14" y="68" font-family="sans-serif" font-size="14" font-weight="700" fill="#0F172A">2,380,000円〜2,420,000円（概算）</text>
    <text x="14" y="90" font-family="sans-serif" font-size="11" fill="#475569">※実物角スレ確認後、減額の可能性あり</text>
    <text x="295" y="96" font-family="sans-serif" font-size="10" fill="#94A3B8">14:22</text>
  </g>
  ${thirdBlock}
</svg>
`);
}

export type DemoScreenshotPresetKey = 'case1' | 'case2' | 'amount_only';

export interface DemoLineScreenshotPreset {
  key: DemoScreenshotPresetKey;
  label: string;
  imageSrc: string;
  ocrText: string;
}

export const DEMO_LINE_SCREENSHOT_CASE1 = generateDemoLineScreenshot([
  'ロレックス デイトジャスト 126234 ブルー',
  'エルメス バーキン30 トゴ ノワール B刻印',
  'K18 喜平ネックレス 6面W 30.2g 50cm',
]);

export const DEMO_LINE_SCREENSHOT_CASE2 = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 340" width="420" height="340">
  <rect width="420" height="340" fill="#7494C0"/>
  <rect width="420" height="54" fill="#1E293B"/>
  <text x="20" y="34" font-family="sans-serif" font-size="15" font-weight="600" fill="#FFFFFF">買取査定グループ（B社 担当：高橋）</text>
  <g transform="translate(20, 74)">
    <rect width="340" height="108" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
    <rect x="12" y="10" width="316" height="32" rx="4" fill="#F1F5F9"/>
    <text x="20" y="30" font-family="sans-serif" font-size="11" fill="#64748B">写真引用: ① カルティエ ラブブレス #17 K18YG</text>
    <text x="14" y="68" font-family="sans-serif" font-size="14" font-weight="700" fill="#0F172A">745,000円（新型・保証書付で確定）</text>
    <text x="14" y="90" font-family="sans-serif" font-size="11" fill="#475569">保証期限：回答日より3日間</text>
    <text x="295" y="96" font-family="sans-serif" font-size="10" fill="#94A3B8">15:10</text>
  </g>
  <g transform="translate(20, 200)">
    <rect width="340" height="108" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
    <rect x="12" y="10" width="316" height="32" rx="4" fill="#F1F5F9"/>
    <text x="20" y="30" font-family="sans-serif" font-size="11" fill="#64748B">写真引用: ② ルイ・ヴィトン スピーディ25</text>
    <text x="14" y="68" font-family="sans-serif" font-size="14" font-weight="700" fill="#0F172A">168,000円（ヌメ革ヤケ小・確定）</text>
    <text x="14" y="90" font-family="sans-serif" font-size="11" fill="#475569">ストラップ・パドロック揃い前提</text>
    <text x="295" y="96" font-family="sans-serif" font-size="10" fill="#94A3B8">15:11</text>
  </g>
</svg>
`);

export const DEMO_LINE_SCREENSHOT_AMOUNT_ONLY = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 260" width="420" height="260">
  <rect width="420" height="260" fill="#7494C0"/>
  <rect width="420" height="54" fill="#1E293B"/>
  <text x="20" y="34" font-family="sans-serif" font-size="15" font-weight="600" fill="#FFFFFF">買取査定チャット（D社 スピード買取）</text>
  <g transform="translate(20, 78)">
    <rect width="260" height="120" rx="10" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="16" y="32" font-family="sans-serif" font-size="12" fill="#475569">お世話になっております！</text>
    <text x="16" y="60" font-family="sans-serif" font-size="16" font-weight="700" fill="#0F172A">680,000円</text>
    <text x="16" y="88" font-family="sans-serif" font-size="16" font-weight="700" fill="#0F172A">145,000円</text>
    <text x="216" y="108" font-family="sans-serif" font-size="10" fill="#94A3B8">16:04</text>
  </g>
</svg>
`);

export const DEMO_OCR_TEXT_CASE1 = [
  '①ロレックス デイトジャスト 126234 ブルー',
  '金額：1,160,000円',
  '',
  '②エルメス バーキン30 トゴ ノワール B刻印',
  '金額：2,420,000円（概算）',
  '',
  '③K18 喜平ネックレス 6面W 30.2g 50cm',
  '金額：405,000円',
].join('\n');

export const DEMO_OCR_TEXT_CASE2 = [
  '①カルティエ ラブブレス #17 K18YG 32.8g',
  '金額：745,000円',
  '',
  '②ルイ・ヴィトン スピーディ25 バンドリエール',
  '金額：168,000円',
].join('\n');

export const DEMO_OCR_TEXT_AMOUNT_ONLY = ['680,000円', '145,000円'].join('\n');

export const DEMO_LINE_SCREENSHOTS: Record<
  DemoScreenshotPresetKey,
  DemoLineScreenshotPreset
> = {
  case1: {
    key: 'case1',
    label: '田中様(3点)スクショ',
    imageSrc: DEMO_LINE_SCREENSHOT_CASE1,
    ocrText: DEMO_OCR_TEXT_CASE1,
  },
  case2: {
    key: 'case2',
    label: '佐藤様(2点)スクショ',
    imageSrc: DEMO_LINE_SCREENSHOT_CASE2,
    ocrText: DEMO_OCR_TEXT_CASE2,
  },
  amount_only: {
    key: 'amount_only',
    label: '金額のみ(2点)スクショ',
    imageSrc: DEMO_LINE_SCREENSHOT_AMOUNT_ONLY,
    ocrText: DEMO_OCR_TEXT_AMOUNT_ONLY,
  },
};

/**
 * 疑似OCR関数（将来の Gemini API 等への差し替え用独立インターフェース）
 */
export function mockExtractTextFromScreenshot(params: {
  presetKey?: DemoScreenshotPresetKey;
  hintText?: string;
  fallbackItems?: ItemRecord[];
}): Promise<string> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      if (params.presetKey && DEMO_LINE_SCREENSHOTS[params.presetKey]) {
        resolve(DEMO_LINE_SCREENSHOTS[params.presetKey].ocrText);
        return;
      }

      const trimmedHint = params.hintText?.trim();
      if (trimmedHint) {
        resolve(trimmedHint);
        return;
      }

      if (params.fallbackItems && params.fallbackItems.length > 0) {
        const first = params.fallbackItems[0];
        const basePrice =
          first.purchasePrice && first.purchasePrice > 0
            ? Math.round(first.purchasePrice * 1.12)
            : 580000;
        resolve(
          `${formatItemCircleNumber(first.itemNumber)}${first.name}\n金額：${basePrice.toLocaleString('ja-JP')}円`
        );
        return;
      }

      resolve(DEMO_OCR_TEXT_AMOUNT_ONLY);
    }, 1200);
  });
}
