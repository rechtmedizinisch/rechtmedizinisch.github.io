import {hasAccess} from './policy.mjs?v=20261111-guided-learning';
import {parcoursReplica} from './parcours-sync.mjs?v=20261129-parcours-sync';

const scope = 'all';
const contentId = 'practice:mtr-rechercheparcours-v1';
const materialHash = '58c2a1c054fb8b24e99ace57b5f514bcc3aeb5fae132789bf66e658e063b923a';
export const mtrBasics = '#material/atlas%3Atopic-mtr-recht-ethik';
let stopPlayer;
const taskIds = new Set([...Array.from({length:32}, (_, i) => i + 1), ...Array.from({length:9}, (_, i) => i + 101)]);
const storageKey = owner => 'rm.mtr-parcours.v1.' + owner;

export function parcoursAccountName(user) {
  if (!user?.id) return null;
  for (const value of [user.user_metadata?.full_name, user.user_metadata?.name]) {
    const name = normalizedCertificateName(value);
    if (name) return name;
  }
  return null;
}
function normalizedCertificateName(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/gu, ' ');
  return name && [...name].length <= 120 && !/[@\p{Cc}]/u.test(name) ? name : null;
}
function completionDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return null;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString() === value ? date : null;
}
function parseRun(saved) {
  try { return typeof saved === 'string' && saved.length <= 100_000 ? JSON.parse(saved) : null; }
  catch { return null; }
}
export function parcoursProgress(saved) {
  const record = parseRun(saved);
  const done = Array.isArray(record?.done) ? record.done : [];
  const completed = new Set(done.filter(id => taskIds.has(id))).size;
  const active = completed === taskIds.size ? completionDate(record.finishedAt) : null;
  const history = Array.isArray(record?.done) ? record.history : null;
  return {completed, total:taskIds.size, certificateDate:completionDate(history?.firstCompletedAt) ??
    completionDate(history?.certificateStats?.completedAt) ?? active ?? completionDate(history?.lastCompletedAt)};
}

export function parcoursCertificateStats(saved, date) {
  if (!date) return null;
  const run = parseRun(saved);
  const history = run?.history;
  if (history?.certificateStats && [history.firstCompletedAt,history.certificateStats.completedAt].includes(date.toISOString())) {
    const latest = history.latestCertificateStats;
    const stats = completionDate(latest?.completedAt) ? latest : history.certificateStats;
    return {
      ...stats, snapshot:stats.capturedAtCompletion !== false,
      totalWrong:history.wrong??stats.totalWrong,single:history.single??stats.single,all:history.all??stats.all,
      attempts:Array.isArray(history.attempts)?history.attempts.slice(-120):[], omittedAttempts:history.omittedAttempts??0
    };
  }
  // An older certificate can use the active run only while its completion still matches.
  if (run?.finishedAt !== date.toISOString() || parcoursProgress(saved).completed !== taskIds.size ||
      !run.first || !run.history) return null;
  const first = {choice:{pass:0,total:0},pair:{pass:0,total:0},practice:{pass:0,total:0}};
  for (const entry of Object.values(run.first)) {
    if (!Object.hasOwn(first, entry?.group) || typeof entry.pass !== 'boolean') continue;
    first[entry.group].total++;
    if (entry.pass) first[entry.group].pass++;
  }
  return {
    completedAt:run.finishedAt,first, wrong:run.wrong, reviewWrong:run.reviewWrong, totalWrong:history.wrong,
    single:history.single, all:history.all, migrated:run.migrated??0, snapshot:false,
    attempts:Array.isArray(history.attempts)?history.attempts.slice(-120):[], omittedAttempts:history.omittedAttempts??0
  };
}

export function parcoursCompletionClaim(saved) {
  const date = parcoursProgress(saved).certificateDate;
  return date ? {completed_at: date.toISOString(), task_ids: [...taskIds]} : null;
}
function readLocal(owner) {
  try { return localStorage.getItem(storageKey(owner)); }
  catch { return null; }
}
export function localParcoursProgress(owner) {
  return parcoursProgress(owner ? readLocal(owner) : null);
}
function accountReplica(auth, user) {
  return parcoursReplica(localStorage, storageKey(user.id),
    (revision,state,preserve) => auth.syncParcours(user.id,revision,state,preserve), activeSession(auth));
}
export async function refreshParcoursProgress(auth, user) {
  const conflict = await accountReplica(auth,user)();
  return {...localParcoursProgress(user.id), conflict};
}
async function accountProgress(auth, user) {
  const saved = readLocal(user.id);
  const result = await auth.parcoursCertificate(user.id, parcoursCompletionClaim(saved));
  const certificateDate = completionDate(result?.completed_at);
  return {...parcoursProgress(saved), certificateDate, stats:parcoursCertificateStats(saved, certificateDate)};
}
async function downloadAccountCertificate(auth, user, prepare, isCurrent) {
  let pending;
  const ready = () => pending ??= Promise.resolve().then(prepare).then(progress => {
    if (!progress?.certificateDate) throw Error('Das Zertifikat ist nach allen 41 Aufgaben verfügbar.');
    return progress;
  });
  ready().catch(() => {});
  let name = await auth.parcoursCertificateName(user.id);
  if (!isCurrent()) return false;
  if (!name) name = await confirmCertificateName(user, isCurrent, async proposedName => {
    try { await ready(); }
    catch (error) { pending = undefined; throw error; }
    if (!isCurrent()) return null;
    return auth.parcoursCertificateName(user.id, proposedName);
  });
  if (!name || !isCurrent()) return false;
  const progress = await ready();
  const {downloadParcoursCertificate} = await import('./certificate.mjs?v=20261129-parcours-sync');
  await downloadParcoursCertificate(name, progress, isCurrent);
  return isCurrent();
}
function activeSession(auth) {
  const guard = auth.progressSessionGuard;
  const lease = guard?.capture();
  return () => !guard || guard.isCurrent(lease);
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function confirmCertificateName(user, isCurrent, saveName) {
  return new Promise(resolve => {
    const dialog = node('dialog', null, 'slide-search-dialog parcours-name-dialog');
    const title = node('h2', 'Name für das Parcours-Zertifikat');
    title.id = 'parcours-name-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const form = node('form', null, 'casefile-decision');
    const label = node('label', 'Vor- und Nachname');
    const input = node('input');
    input.value = parcoursAccountName(user) ?? '';
    input.autocomplete = 'name';
    input.required = true;
    label.append(input);
    const feedback = node('p');
    feedback.role = 'status';
    const confirm = node('button', 'Bestätigen und PDF herunterladen', 'button');
    confirm.type = 'submit';
    const cancel = node('button', 'Abbrechen', 'button secondary');
    cancel.type = 'button';
    cancel.onclick = () => dialog.close();
    dialog.addEventListener('cancel', event => { if (confirm.disabled) event.preventDefault(); });
    let savedName = null;
    dialog.addEventListener('close', () => { dialog.remove(); resolve(savedName); }, {once:true});
    form.onsubmit = async event => {
      event.preventDefault();
      const proposedName = normalizedCertificateName(input.value);
      if (!proposedName) {
        feedback.textContent = 'Geben Sie einen Namen mit 1 bis 120 Zeichen ein.';
        input.focus();
        return;
      }
      if (!isCurrent()) { dialog.close(); return; }
      confirm.disabled = true;
      cancel.disabled = true;
      input.readOnly = true;
      feedback.textContent = 'Zertifikat wird vorbereitet …';
      try {
        const result = await saveName(proposedName);
        if (!dialog.open) return;
        if (!result) throw Error();
        savedName = result;
        dialog.close();
      } catch {
        feedback.textContent = 'Der Name konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.';
      } finally {
        confirm.disabled = false;
        cancel.disabled = false;
        input.readOnly = false;
      }
    };
    form.append(node('p', 'Der bestätigte Name wird in Ihrem Konto gespeichert und erscheint auf weiteren Parcours-Zertifikaten. Bei Korrekturen hilft der Support.'), label, feedback, confirm, cancel);
    dialog.append(title, form);
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
  });
}
function link(text, href) {
  const element = node('a', text, 'button secondary');
  element.href = href;
  return element;
}
export function parcoursProgressCard(user, auth, grants) {
  const card = node('section', null, 'card');
  const entry = link('', '#mtr');
  entry.className = 'parcours-progress-entry';
  entry.append(node('h2', 'Parcours für Recht und Ethik'));
  card.append(entry);
  if (!user || !auth || !hasAccess(scope, grants)) {
    entry.append(node('p', 'Der Parcours und das Zertifikat gehören zum Premiumzugang.'));
    return card;
  }
  const progress = localParcoursProgress(user.id);
  const meter = node('progress');
  meter.max = progress.total;
  meter.value = progress.completed;
  meter.setAttribute('aria-label', 'Parcoursfortschritt');
  const progressLabel = node('p', `${progress.completed} von ${progress.total} Aufgaben abgeschlossen`);
  entry.append(progressLabel, meter);
  const download = node('button', 'Parcours-Zertifikat als PDF herunterladen');
  download.type = 'button';
  download.hidden = true;
  const condition = 'Zertifikat nach allen 41 Aufgaben';
  const status = node('p', condition, 'subtle');
  status.role = 'status';
  const sameSession = activeSession(auth);
  const isCurrent = () => sameSession() && card.isConnected && hasAccess(scope, grants);
  const check = async () => {
    const replica = await refreshParcoursProgress(auth,user).catch(() => null);
    if (!isCurrent()) return null;
    const current = await accountProgress(auth, user);
    if (!isCurrent()) return null;
    progressLabel.textContent = `${current.completed} von ${current.total} Aufgaben abgeschlossen`;
    meter.value = current.completed;
    download.hidden = !current.certificateDate;
    status.textContent = replica?.conflict ? 'Zwei Bearbeitungsstände verfügbar. Bitte wählen Sie im Parcours einen Stand aus.' :
      current.certificateDate ? 'Im Konto verfügbar' : condition;
    return current;
  };
  check().catch(() => {
    if (!isCurrent()) return;
    download.hidden = !progress.certificateDate;
    status.textContent = 'Der Zertifikatsstatus konnte gerade nicht abgerufen werden.';
  });
  download.onclick = async () => {
    download.disabled = true;
    try {
      if (await downloadAccountCertificate(auth, user, check, isCurrent)) status.textContent = 'PDF erstellt.';
    } catch (error) {
      if (isCurrent()) status.textContent = error.message || 'PDF konnte nicht erstellt werden.';
    } finally { download.disabled = false; }
  };
  card.append(status, download);
  return card;
}
function safeJSON(text) {
  return text.replace(/</g, '\\u003c');
}
async function checkedMaterial(payload) {
  if (payload?.schemaVersion !== 1 || payload.sha256 !== materialHash ||
      typeof payload.material !== 'string' || payload.material.length > 200_000) throw Error();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload.material));
  if (Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('') !== materialHash) throw Error();
  return payload.material;
}
export function closeMTR() {
  document.querySelector('dialog.parcours-name-dialog')?.close();
  stopPlayer?.();
  stopPlayer = undefined;
}
export async function renderMTR(main, auth, grants, user, isCurrent) {
  const owner = user?.id;
  main.append(link('Parcours verlassen', '#practice'), node('h1', 'Parcours für Recht und Ethik'));
  if (!owner || !auth || !hasAccess(scope, grants)) {
    main.append(node('p', 'Der vollständige Parcours ist mit Premium verfügbar. Die Grundlagen zu Berufszuständigkeit, Einwilligung und Strahlenschutz sind frei zugänglich.', 'notice'));
    main.append(link(owner ? 'Zugänge ansehen' : 'Anmelden & Code einlösen', owner ? '#shop' : '#account'), link('MTR-Grundlagen lesen', mtrBasics));
    return;
  }
  const message = node('p', 'Parcours wird geladen …', 'status');
  const sameSession = activeSession(auth);
  const synchronize = accountReplica(auth,user);
  message.role = 'status';
  message.hidden = true;
  main.append(message);
  const loading = setTimeout(() => { if (isCurrent()) message.hidden = false; }, 250);
  try {
    const [payload, template, syncResult] = await Promise.all([
      auth.getCourse(contentId),
      fetch('./mtr-engine.html?v=20261129-parcours-sync').then(response => {
        if (!response.ok) throw Error();
        return response.text();
      }),
      synchronize().then(conflict => ({conflict})).catch(() => ({offline:true})),
    ]);
    if (!sameSession() || !isCurrent()) return;
    const key = storageKey(owner);
    const parallelKey = key+'.parallel';
    let conflict = syncResult.conflict;
    if (!conflict && !syncResult.offline) {
      try {
        const local = localStorage.getItem(parallelKey);
        const expectedLocal = readLocal(owner);
        const remote = JSON.parse(localStorage.getItem(key+'.sync'));
        if (local && expectedLocal && local !== expectedLocal && remote?.state === expectedLocal) {
          conflict={local,remote,expectedLocal};
        } else if (local && local === expectedLocal) {
          localStorage.removeItem(parallelKey);
        }
      } catch {}
    }
    if (conflict) {
      message.remove();
      const panel=node('section',null,'card');
      const explain=node('p','Auf diesem Gerät und im Konto gibt es unterschiedliche Durchläufe. Wählen Sie den Stand, mit dem Sie weiterarbeiten möchten. Der andere Stand wird im Konto archiviert.','notice');
      panel.append(node('h2','Zwei Parcours-Stände'),explain);
      for (const [device,label,state] of [
        [false,'Kontostand verwenden',conflict.remote.state],
        [true,'Stand dieses Geräts verwenden',conflict.local]
      ]) {
        const option=node('button',label+' · '+parcoursProgress(state).completed+' von '+taskIds.size,'button secondary');
        option.type='button';
        option.disabled=!state;
        option.onclick=async () => {
          panel.querySelectorAll('button').forEach(button => {button.disabled=true;});
          try {
            const remaining=await synchronize({resolution:{...conflict,device}});
            if (!remaining && conflict.expectedLocal && localStorage.getItem(parallelKey)===conflict.local) {
              localStorage.removeItem(parallelKey);
            }
            if (sameSession() && isCurrent()) {main.replaceChildren();await renderMTR(main,auth,grants,user,isCurrent);}
          } catch {
            if (!sameSession() || !isCurrent()) return;
            explain.textContent='Der Abgleich ist gerade nicht verfügbar. Beide Stände sind noch vorhanden. Versuchen Sie es erneut.';
            panel.querySelectorAll('button').forEach(button => {button.disabled=false;});
          }
        };
        panel.append(option);
      }
      main.append(panel);
      return;
    }
    const material = await checkedMaterial(payload);
    const registered = await accountProgress(auth,user).catch(() => null);
    if (!sameSession() || !isCurrent()) return;
    let saved = 'null';
    try {
      const value = localStorage.getItem(key);
      if (value && value.length <= 100_000) saved = JSON.stringify(JSON.parse(value));
    } catch { message.textContent = 'Der bisherige Parcoursstand ist in diesem Browser nicht verfügbar.'; }
    const player = node('iframe');
    player.title = 'Interaktiver Parcours für Recht und Ethik';
    player.setAttribute('data-parcours-player', '');
    player.sandbox = 'allow-scripts allow-popups allow-popups-to-escape-sandbox';
    player.style.cssText = 'display:block;width:100%;height:80dvh;min-height:26rem;border:1px solid #9aada6;border-radius:1rem;margin-block:1rem';
    const syncStatus=node('p',syncResult.offline?'Gespeichert auf diesem Gerät. Der Kontoabgleich folgt, sobald wieder eine Verbindung besteht.':'','subtle');
    syncStatus.role='status';
    let syncPending=false;
    let syncTimer;
    let playerSaved=readLocal(owner);
    const flush = async () => {
      clearTimeout(syncTimer);
      if (!sameSession()) return;
      try {
        const conflict=await synchronize({pull:false});
        syncStatus.textContent=conflict?'Im Konto gibt es einen anderen Stand. Ihr Fortschritt bleibt auf diesem Gerät gespeichert. Öffnen Sie den Parcours erneut, um einen Stand auszuwählen.':'';
        syncPending=Boolean(conflict);
      } catch {
        syncStatus.textContent='Auf diesem Gerät gespeichert. Der Kontoabgleich wird bei der nächsten Verbindung erneut versucht.';
        syncPending=true;
      }
    };
    let certificatePending = false;
    let registeredDate = registered?.certificateDate;
    let registration;
    const registerCompletion = () => {
      if (registeredDate) return Promise.resolve(registeredDate);
      registration ??= accountProgress(auth, user).then(result => (registeredDate = result.certificateDate))
        .finally(() => { registration = null; });
      return registration;
    };
    const isActive = () => sameSession() && isCurrent() && player.isConnected && hasAccess(scope, grants);
    const receive = async event => {
      if (!isActive() || event.source !== player.contentWindow || event.origin !== 'null' ||
          event.data?.channel !== 'rm-mtr') return;
      const {action,value} = event.data;
      if (typeof value !== 'string') return;
      if (action === 'exit' && value === '') {
        location.hash = '#practice';
      } else if (action === 'escape-focus' && value === '') {
        document.dispatchEvent(new Event('rm-parcours-escape'));
      } else if (action === 'save' && value.length <= 100_000) {
        try {
          if (value===playerSaved) return;
          if(readLocal(owner)!==playerSaved) {
            localStorage.setItem(parallelKey,value);
            syncStatus.textContent='Ein anderes Browserfenster hat den Stand geändert. Ihr Stand aus diesem Fenster wurde separat gespeichert. Öffnen Sie den Parcours erneut.';
            return;
          }
          localStorage.setItem(key, value);
          playerSaved=value;
          syncPending=true;
          clearTimeout(syncTimer);
          syncTimer=setTimeout(flush,700);
          if (!registeredDate && parcoursCompletionClaim(value)) registerCompletion().catch(() => {});
        }
        catch {
          message.hidden = false;
          message.textContent = 'Dieser Browser kann den aktuellen Parcoursstand nicht speichern.';
        }
      } else if (action === 'certificate' && value === '' && !certificatePending) {
        certificatePending = true;
        try {
          await downloadAccountCertificate(auth, user, async () => {
            if (syncPending) await flush();
            return isActive() ? accountProgress(auth, user) : null;
          }, isActive);
        } catch (error) {
          if (!isActive()) return;
          message.hidden = false;
          message.textContent = error.message || 'Das PDF konnte nicht erstellt werden.';
          message.tabIndex = -1;
          message.focus();
        } finally { certificatePending = false; }
      }
    };
    window.addEventListener('message', receive);
    window.addEventListener('online',flush);
    stopPlayer = () => {
      window.removeEventListener('message', receive);
      window.removeEventListener('online',flush);
      clearTimeout(syncTimer);
      if(syncPending)void flush();
      player.remove();
      syncStatus.remove();
    };
    player.srcdoc = template.replace('RM_MTR_STATE_JSON', () => safeJSON(saved))
      .replace('RM_MTR_CERTIFIED_JSON', String(Boolean(registeredDate)))
      .replace('RM_MTR_MATERIAL_JSON', () => safeJSON(material))
      .replace('</body>', "<script>document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!document.querySelector('dialog[open]'))window.parent.postMessage({channel:'rm-mtr',action:'escape-focus',value:''},'*');});</script></body>");
    message.hidden = true;
    main.append(syncStatus,player);
  } catch {
    if (isCurrent()) {
      message.hidden = false;
      message.textContent = 'Der Parcours ist gerade nicht erreichbar. Bitte laden Sie die Seite erneut oder prüfen Sie Ihren Zugang.';
    }
  } finally {
    clearTimeout(loading);
  }
}
