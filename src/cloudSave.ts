import { type Family, validFamily } from "./family";

export type Save = { family: Family; revision: number; pending: boolean };
export class SaveError extends Error {}
export const CONFLICT =
  "Another device saved changes. Open Family account to choose which gardens to keep.";

export function decodeSave(value: unknown): Save {
  const record = value as Save;
  if (
    !validFamily(record?.family) ||
    !Number.isSafeInteger(record.revision) ||
    record.revision < 0 ||
    typeof record.pending !== "boolean"
  )
    throw new SaveError(
      "This family save can't be opened. Nothing was replaced.",
    );
  return record;
}

export function decodeCloud(value: unknown): Save {
  const data = value as { family: string; revision: number };
  try {
    if (typeof data.family === "string" && data.revision >= 1)
      return decodeSave({
        family: JSON.parse(data.family),
        revision: data.revision,
        pending: false,
      });
  } catch {
    /* Reject unreadable saves instead of replacing them. */
  }
  throw new SaveError("The online save can't be opened. Nothing was replaced.");
}

export function encodeCloud(save: Save) {
  const family = JSON.stringify(decodeSave(save).family);
  if (new TextEncoder().encode(family).length > 1_000_000)
    throw new SaveError(
      "This family is too large for cloud saving. Export a family backup to keep all gardens.",
    );
  return { family, revision: save.revision + 1 };
}

export function reconcile(
  local: Save | undefined,
  remote: Save | undefined,
): Save | undefined {
  if (!local) return remote;
  if (remote && JSON.stringify(local.family) === JSON.stringify(remote.family))
    return remote;
  if ((remote?.revision ?? 0) < local.revision) throw new SaveError(CONFLICT);
  if (!local.pending) return remote ?? local;
  if ((remote?.revision ?? 0) !== local.revision) throw new SaveError(CONFLICT);
  return local;
}
