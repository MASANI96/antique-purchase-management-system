import { Delete, Lock } from 'lucide-react';
import { useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';

export function PasscodeLockScreen() {
  const { unlockWithPasscode } = useWorkspace();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      const ok = unlockWithPasscode(next);
      if (!ok) {
        setError(true);
        window.setTimeout(() => {
          setDigits('');
        }, 450);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setDigits((prev) => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8FAFC] px-6">
      <div className="w-full max-w-xs rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A5F]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-base font-semibold text-[#0F172A]">
            スタッフ認証
          </h1>
          <p className="mt-1 text-xs text-[#475569]">
            4桁のパスコードを入力してください
          </p>

          <div className="mt-5 flex items-center gap-3">
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                    error
                      ? 'border-[#DC2626] bg-[#DC2626]'
                      : filled
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                />
              );
            })}
          </div>

          <p className="mt-2 h-4 text-xs text-[#DC2626]">
            {error ? 'パスコードが一致しません' : ''}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleDigit(n)}
              className="flex h-12 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-base font-semibold text-[#0F172A] tabular-nums transition-colors hover:bg-[#F8FAFC] active:bg-[#F1F5F9]"
            >
              {n}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex h-12 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-base font-semibold text-[#0F172A] tabular-nums transition-colors hover:bg-[#F8FAFC] active:bg-[#F1F5F9]"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="1文字削除"
            className="flex h-12 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:bg-[#F1F5F9]"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-[#64748B] tabular-nums">
          デモ用パスコード：1234
        </p>
      </div>
    </div>
  );
}
