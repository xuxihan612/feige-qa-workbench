import type { EvalCase } from '../types/eval';
import type { VobSample } from '../types/vob';

function nextSequence(ids: string[], pattern: RegExp): number {
  let max = 0;
  for (const id of ids) {
    const match = pattern.exec(id);
    if (match) {
      max = Math.max(max, Number.parseInt(match[1], 10));
    }
  }
  return max + 1;
}

/** 从已有 EVAL-NEW- 编号取最大序号加 1，左补零到三位。 */
export function nextEvalNewId(cases: EvalCase[]): string {
  const sequence = nextSequence(
    cases.map((item) => item.id),
    /^EVAL-NEW-(\d+)$/,
  );
  return `EVAL-NEW-${`${sequence}`.padStart(3, '0')}`;
}

/** 从已有 VOB-NEW- 编号取最大序号加 1，左补零到三位。 */
export function nextVobNewId(samples: VobSample[]): string {
  const sequence = nextSequence(
    samples.map((item) => item.id),
    /^VOB-NEW-(\d+)$/,
  );
  return `VOB-NEW-${`${sequence}`.padStart(3, '0')}`;
}

export function nextTagRuleId(existingIds: string[]): string {
  const sequence = nextSequence(existingIds, /^TAG-NEW-(\d+)$/);
  return `TAG-NEW-${`${sequence}`.padStart(3, '0')}`;
}