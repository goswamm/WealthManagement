import { z } from "zod";

/**
 * NOMINEE is intentionally excluded from the 100%-sum requirement: under
 * Indian law a nominee is a custodian, not a beneficial owner, so multiple
 * nominees (or a nominee alongside a will-based beneficiary split) do not
 * need to add up to a whole. BENEFICIARY / LEGAL_HEIR must sum to exactly
 * 100% per asset. CONTINGENT_BENEFICIARY must sum to exactly 100% within
 * each `priorityOrder` tier (so a "if primary beneficiaries predecease"
 * fallback chain can itself be split across multiple contingent parties).
 */
export const AllocationRole = z.enum([
  "NOMINEE",
  "BENEFICIARY",
  "CONTINGENT_BENEFICIARY",
  "LEGAL_HEIR"
]);
export type AllocationRole = z.infer<typeof AllocationRole>;

export const ROLES_REQUIRING_FULL_SPLIT: ReadonlySet<AllocationRole> = new Set([
  "BENEFICIARY",
  "LEGAL_HEIR",
  "CONTINGENT_BENEFICIARY"
]);

export const allocationSchema = z.object({
  id: z.string().optional(),
  assetId: z.string().min(1),
  beneficiaryId: z.string().min(1),
  allocationRole: AllocationRole,
  allocationPercent: z.number().min(0.01).max(100),
  priorityOrder: z.number().int().min(0).default(0),
  legalBasisNote: z.string().optional()
});
export type Allocation = z.infer<typeof allocationSchema>;

export interface AllocationValidationIssue {
  assetId: string;
  allocationRole: AllocationRole;
  priorityOrder: number;
  totalPercent: number;
  message: string;
}

/**
 * Validates a full set of allocation rows for ONE asset (the natural unit of
 * "must sum to 100%"). Call this after any add/edit/remove of a row in the
 * beneficiary-split UI, and again server-side before persisting.
 *
 * Grouping key is (allocationRole, priorityOrder) so BENEFICIARY and
 * CONTINGENT_BENEFICIARY tiers are validated independently, and each
 * contingent tier (0, 1, 2, ...) is its own independent 100% pool.
 */
export function validateAssetAllocations(rows: Allocation[]): AllocationValidationIssue[] {
  const parsed = rows.map((r) => allocationSchema.parse(r));

  const assetIds = new Set(parsed.map((r) => r.assetId));
  if (assetIds.size > 1) {
    throw new Error("validateAssetAllocations expects rows for a single assetId; got multiple");
  }

  const groups = new Map<string, Allocation[]>();
  for (const row of parsed) {
    if (!ROLES_REQUIRING_FULL_SPLIT.has(row.allocationRole)) continue;
    const key = `${row.allocationRole}:${row.priorityOrder}`;
    const bucket = groups.get(key) ?? [];
    bucket.push(row);
    groups.set(key, bucket);
  }

  const issues: AllocationValidationIssue[] = [];
  for (const [, bucket] of groups) {
    const total = round2(sum(bucket.map((r) => r.allocationPercent)));
    if (total !== 100) {
      const first = bucket[0]!;
      issues.push({
        assetId: first.assetId,
        allocationRole: first.allocationRole,
        priorityOrder: first.priorityOrder,
        totalPercent: total,
        message:
          total > 100
            ? `${first.allocationRole} allocations total ${total}% (over-allocated by ${round2(total - 100)}%) for tier ${first.priorityOrder}.`
            : `${first.allocationRole} allocations total ${total}% (under-allocated by ${round2(100 - total)}%) for tier ${first.priorityOrder}. All beneficiary shares must sum to exactly 100%.`
      });
    }
  }

  return issues;
}

export function isFullyAllocated(rows: Allocation[]): boolean {
  return validateAssetAllocations(rows).length === 0;
}

/**
 * Zod refinement usable directly on a form's array field, e.g. with
 * react-hook-form: `resolver: zodResolver(assetAllocationSetSchema)`.
 * Rejects the whole array if any role/tier group doesn't sum to 100%.
 */
export const assetAllocationSetSchema = z.array(allocationSchema).superRefine((rows, ctx) => {
  const issues = rows.length > 0 ? validateAssetAllocations(rows) : [];
  for (const issue of issues) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: issue.message,
      path: ["allocationPercent"]
    });
  }
});

function sum(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
