const queues = new Map();

export function parcoursReplica(storage, key, exchange, isCurrent) {
  const metadataKey = key + '.sync';
  const local = () => storage.getItem(key);
  function baseline() {
    try {
      const value = JSON.parse(storage.getItem(metadataKey));
      if (Number.isSafeInteger(value?.revision) && value.revision > 0 && typeof value.state === 'string') return value;
    } catch {}
    return {revision:0,state:null};
  }

  async function synchronize({pull = true, resolution = null} = {}) {
    if (!isCurrent()) throw Error('Das Konto wurde gewechselt.');
    const saved = local();
    const agreed = baseline();
    const chosen = resolution ? (resolution.device ? resolution.local : resolution.remote.state) : null;
    if (resolution && saved !== (resolution.expectedLocal ?? resolution.local)) return synchronize();
    const candidate = resolution ? chosen : saved !== agreed.state && hasActivity(saved) ? saved : null;
    const preserve = resolution ? (resolution.device ? resolution.remote.state : resolution.local) : null;
    const remote = await exchange(resolution?.remote.revision ?? agreed.revision, candidate, preserve);
    if (!isCurrent()) throw Error('Das Konto wurde gewechselt.');
    if (typeof remote?.ok !== 'boolean' || !Number.isSafeInteger(remote.revision) || remote.revision < 0 ||
        (remote.revision === 0 ? remote.state !== null : typeof remote.state !== 'string' || remote.state.length > 100_000)) {
      throw Error('Unvollständiger Parcours-Abgleich.');
    }
    if (!remote.ok || (!candidate && remote.state !== agreed.state && !pull)) {
      return {local:local(),remote};
    }
    if (local() !== saved && (!candidate || remote.state !== candidate || resolution)) {
      // The open device recorded another edit while a pull was in flight.
      // Its edit did not start from the newly fetched remote revision.
      return remote.state === agreed.state ? null : {local:local(),remote};
    }
    if (remote.state !== null) {
      if (local() === saved && local() !== remote.state) storage.setItem(key, remote.state);
      storage.setItem(metadataKey, JSON.stringify(remote));
    }
    return null;
  }
  return options => {
    const task = (queues.get(key) ?? Promise.resolve()).then(() => synchronize(options));
    const settled = task.catch(() => {});
    queues.set(key, settled);
    settled.then(() => { if (queues.get(key) === settled) queues.delete(key); });
    return task;
  };
}

function hasActivity(raw) {
  try {
    const state = JSON.parse(raw);
    return Array.isArray(state?.done) && (state.done.length > 0 || Object.keys(state.records ?? {}).length > 0 ||
      state.history?.lastCompletedAt || state.history?.single > 0 || state.history?.all > 0);
  } catch { return false; }
}
