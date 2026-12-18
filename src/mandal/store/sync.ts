import type { ServerState } from '../api';
import type { Candidate, MandalSettings, MandalState } from '../types';

/** Live message ya save ka jawab kisi bhi order me aa sakta hai; bada `rev` hi jeetta hai. */
export function upsertCandidate(list: Candidate[], incoming: Candidate): Candidate[] {
  const index = list.findIndex((c) => c.id === incoming.id);
  if (index === -1) return [incoming, ...list];
  if (incoming.rev < list[index].rev) return list;
  const next = [...list];
  next[index] = incoming;
  return next;
}

export function newerSettings(current: MandalSettings, incoming: MandalSettings): MandalSettings {
  return incoming.rev < current.rev ? current : incoming;
}

/** Poora data aane par bhi wo live update bacha rehta hai jo is data ke padhe jaane ke baad aaya. */
export function mergeServerState(prev: MandalState, server: ServerState): MandalState {
  const merged = new Map(server.candidates.map((c) => [c.id, c]));
  for (const local of prev.candidates) {
    const remote = merged.get(local.id);
    if (!remote || local.rev > remote.rev) merged.set(local.id, local);
  }
  return {
    ...prev,
    candidates: Array.from(merged.values()),
    settings: newerSettings(prev.settings, server.settings),
  };
}
