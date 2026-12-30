import { useEffect, useState, type FormEvent } from 'react';
import {
  saveReadingGoals,
  type DailyGoalUnit,
  type ReadingGoals,
} from '../db/db';
import { useToast } from '../context/ToastContext';
import { sanitizePositiveIntInput } from '../utils/format';
import { Modal } from './Modal';

interface GoalSettingsModalProps {
  open: boolean;
  onClose: () => void;
  goals?: ReadingGoals;
}

const DAILY_PRESETS: Record<DailyGoalUnit, number[]> = {
  pages: [10, 20, 30, 50],
  minutes: [15, 30, 45, 60],
};

const YEARLY_PRESETS = [12, 24, 36, 52];

export function GoalSettingsModal({
  open,
  onClose,
  goals,
}: GoalSettingsModalProps) {
  const { showToast } = useToast();
  const [dailyUnit, setDailyUnit] = useState<DailyGoalUnit>('pages');
  const [dailyTarget, setDailyTarget] = useState('0');
  const [yearlyTarget, setYearlyTarget] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDailyUnit(goals?.dailyUnit === 'minutes' ? 'minutes' : 'pages');
    setDailyTarget(String(goals?.dailyTarget ?? 0));
    setYearlyTarget(String(goals?.yearlyBooksTarget ?? 0));
  }, [open, goals]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedDaily = Number.parseInt(dailyTarget || '0', 10);
      const parsedYearly = Number.parseInt(yearlyTarget || '0', 10);
      await saveReadingGoals({
        dailyUnit,
        dailyTarget: Number.isFinite(parsedDaily) ? Math.max(0, parsedDaily) : 0,
        yearlyBooksTarget: Number.isFinite(parsedYearly)
          ? Math.max(0, parsedYearly)
          : 0,
      });
      showToast('Target membaca disimpan');
      onClose();
    } catch {
      showToast('Gagal menyimpan target membaca', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Atur target membaca">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="daily-goal-target"
              className="text-[13px] font-medium text-ink-secondary"
            >
              Target harian
            </label>
            <div
              role="group"
              aria-label="Satuan target harian"
              className="inline-flex rounded-lg bg-elevated p-0.5"
            >
              {(
                [
                  { value: 'pages', label: 'Halaman' },
                  { value: 'minutes', label: 'Menit' },
                ] as const
              ).map((opt) => {
                const active = dailyUnit === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDailyUnit(opt.value)}
                    className={`min-h-8 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                      active
                        ? 'bg-card text-ink shadow-2xs'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            id="daily-goal-target"
            type="text"
            inputMode="numeric"
            value={dailyTarget}
            onFocus={(e) => {
              if (e.currentTarget.value === '0') e.currentTarget.select();
            }}
            onChange={(e) =>
              setDailyTarget(sanitizePositiveIntInput(e.target.value) || '0')
            }
            placeholder="0"
            className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink tabular-nums focus:border-accent focus:outline-none"
          />

          <div className="flex flex-wrap gap-2">
            {DAILY_PRESETS[dailyUnit].map((val) => {
              const selected = dailyTarget === String(val);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDailyTarget(String(val))}
                  className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium tabular-nums transition-colors duration-150 ease-out ${
                    selected
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-card text-ink-secondary hover:bg-elevated hover:text-ink'
                  }`}
                >
                  {val} {dailyUnit === 'minutes' ? 'mnt' : 'hal'}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setDailyTarget('0')}
              className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                dailyTarget === '0'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-card text-ink-secondary hover:bg-elevated hover:text-ink'
              }`}
            >
              Nonaktif
            </button>
          </div>
          <p className="text-[13px] text-ink-muted">
            Isi 0 untuk menonaktifkan target harian.
          </p>
        </div>

        <div className="space-y-3 border-t border-line pt-5">
          <label
            htmlFor="yearly-goal-target"
            className="block text-[13px] font-medium text-ink-secondary"
          >
            Target tahunan ({new Date().getFullYear()})
          </label>
          <input
            id="yearly-goal-target"
            type="text"
            inputMode="numeric"
            value={yearlyTarget}
            onFocus={(e) => {
              if (e.currentTarget.value === '0') e.currentTarget.select();
            }}
            onChange={(e) =>
              setYearlyTarget(sanitizePositiveIntInput(e.target.value) || '0')
            }
            placeholder="0"
            className="min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-[15px] font-medium text-ink tabular-nums focus:border-accent focus:outline-none"
          />

          <div className="flex flex-wrap gap-2">
            {YEARLY_PRESETS.map((val) => {
              const selected = yearlyTarget === String(val);
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setYearlyTarget(String(val))}
                  className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium tabular-nums transition-colors duration-150 ease-out ${
                    selected
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-card text-ink-secondary hover:bg-elevated hover:text-ink'
                  }`}
                >
                  {val} buku
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setYearlyTarget('0')}
              className={`min-h-9 rounded-lg border px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                yearlyTarget === '0'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-card text-ink-secondary hover:bg-elevated hover:text-ink'
              }`}
            >
              Nonaktif
            </button>
          </div>
          <p className="text-[13px] text-ink-muted">
            Isi 0 untuk menonaktifkan target tahunan.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-line bg-card px-4 py-2.5 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-lg bg-accent px-5 py-2.5 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan target'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
