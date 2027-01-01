import { get, set, update } from "idb-keyval";
import { emptyFamily, FAMILY_KEY, validFamily, type Family } from "./family";
import { accountKey, fetchFamily, pushFamily } from "./firebase";
import {
  CONFLICT,
  SaveError,
  decodeSave,
  reconcile,
  type Save,
} from "./cloudSave";

const LOCAL = "Saved on this device";
const SYNCED = "Saved to family account";
const OFFLINE =
  "Saved on this device. Cloud sync paused. Check your connection and try again.";

export class FamilySync {
  private key: string;
  private current?: Save;
  private saving?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;
  private conflict = false;
  private active = true;

  constructor(
    private uid: string,
    private status: (text: string) => void,
  ) {
    this.key = accountKey(uid);
  }
  private show(text: string) {
    if (this.active) this.status(text);
  }

  async open() {
    const cached = await get(this.key);
    const local = cached === undefined ? undefined : decodeSave(cached);
    let next: Save | undefined;
    try {
      if (!this.active) return;
      next = reconcile(local, await fetchFamily(this.uid));
    } catch (e) {
      if (!local)
        throw new Error(
          "Could not load your account. Check your connection or sign out to play on this device.",
        );
      this.current = local;
      this.failure(e);
      return local.family;
    }
    if (!this.active) return;
    if (!next) {
      const guest = await get(FAMILY_KEY);
      if (!this.active) return;
      const copy =
        validFamily(guest) &&
        guest.profiles.length > 0 &&
        window.confirm(
          `Copy all ${guest.profiles.length} gardeners and their gardens from this device into your new family account? The originals stay on this device. Cancel to start with an empty account.`,
        );
      next = {
        family: copy ? guest : emptyFamily(),
        revision: 0,
        pending: copy,
      };
    }
    this.current = next;
    await set(this.key, next);
    if (next.pending) this.schedule();
    else this.show(next.revision ? SYNCED : "Family account ready");
    return next.family;
  }

  private failure(e: unknown) {
    this.conflict = e instanceof SaveError && e.message === CONFLICT;
    this.show(e instanceof SaveError ? e.message : OFFLINE);
  }

  // Local storage is the durable outbox. Never wait on the network to play.
  async change(family: Family) {
    if (!this.current) throw new Error("Family not loaded");
    const next = { ...this.current, family, pending: true };
    this.current = next;
    await set(this.key, next);
    if (this.current === next) this.schedule();
  }
  private schedule() {
    if (this.conflict) {
      this.show(CONFLICT);
      return;
    }
    this.show(LOCAL + " · Waiting to sync");
    clearTimeout(this.timer);
    this.timer = setTimeout(this.flush, 10000);
  }
  flush = async () => {
    clearTimeout(this.timer);
    if (this.saving) return this.saving;
    if (!this.current?.pending || this.conflict) return;
    if (!navigator.onLine) {
      this.show(OFFLINE);
      return;
    }
    const sent = this.current;
    this.show(LOCAL + " · Syncing…");
    this.saving = (async () => {
      try {
        const revision = await pushFamily(this.uid, sent);
        // An answer may have arrived while the network request was in flight.
        const latest = this.current!;
        this.current = { ...latest, revision, pending: latest !== sent };
        await update<Save>(this.key, (cached) => {
          if (!cached || cached.revision !== sent.revision) return cached!;
          return {
            ...cached,
            revision,
            pending:
              JSON.stringify(cached.family) !== JSON.stringify(sent.family),
          };
        });
        if (this.current.pending && this.active) this.schedule();
        else this.show(SYNCED);
      } catch (e) {
        this.failure(e);
      } finally {
        this.saving = undefined;
      }
    })();
    return this.saving;
  };
  async resolve(useCloud: boolean) {
    if (this.saving) await this.saving;
    const remote = await fetchFamily(this.uid);
    if (useCloud && !remote) throw new SaveError("No online save found.");
    const next = useCloud
      ? remote!
      : {
          family: this.current!.family,
          revision: remote?.revision ?? 0,
          pending: true,
        };
    await set(this.key, next);
    this.current = next;
    this.conflict = false;
    if (useCloud) this.show(SYNCED);
    else await this.flush();
    return next.family;
  }
  close() {
    this.active = false;
    clearTimeout(this.timer);
  }
}
