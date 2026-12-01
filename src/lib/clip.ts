/** Copy / paste / duplicate of keys, group-aware. */
import { pruneGroups, uid, type GroupDef, type KeyDef, type Profile } from "./schema";

export interface Clip {
  keys: KeyDef[];
  /** groups whose members were all copied; pasting recreates them as new groups */
  groups: GroupDef[];
}

const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Plain-data snapshot of the keys in `uids`, plus the groups they cover completely. */
export function takeClip(p: Pick<Profile, "keys" | "groups">, uids: ReadonlySet<string>): Clip {
  const keys = p.keys.filter((k) => uids.has(k.uid));
  const groups = p.groups.filter((g) => {
    const members = p.keys.filter((k) => k.group === g.id);
    return members.length > 0 && members.every((k) => uids.has(k.uid));
  });
  return plain({ keys, groups });
}

/**
 * Insert copies of `clip` into `p`, shifted by (dx, dy). Fresh uids; whole groups get fresh
 * ids (layout included); a key copied out of a partly-copied group joins that same group.
 * Returns the new keys' uids.
 */
export function pasteClip(p: Profile, clip: Clip, dx: number, dy: number): string[] {
  const whole = new Map(clip.groups.map((g) => [g.id, g]));
  const existing = new Set(p.groups.map((g) => g.id));
  const remap = new Map<string, string>();
  const fresh: string[] = [];
  for (const src of clip.keys) {
    const c: KeyDef = { ...plain(src), uid: uid(), x: src.x + dx, y: src.y + dy };
    if (src.group) {
      const g = whole.get(src.group);
      if (g) {
        if (!remap.has(g.id)) {
          const id = uid();
          remap.set(g.id, id);
          p.groups.push({ ...plain(g), id });
        }
        c.group = remap.get(g.id);
      } else if (!existing.has(src.group)) delete c.group;
    }
    p.keys.push(c);
    fresh.push(c.uid);
  }
  pruneGroups(p);
  return fresh;
}
