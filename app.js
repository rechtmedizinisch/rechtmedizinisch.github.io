import {roleIcon} from './reading-style.mjs?v=20261230-jahresueberblick-4';
import {podcastListening,loadPodcastEpisodes,renderPodcastListening} from './podcast-listening.mjs?v=20261230-jahresueberblick-4';
import {sessionCoordinator,grantDetails} from './session-coordinator.mjs?v=20261111-guided-learning';
import {notify,sessionFeedback} from './feedback.mjs?v=20261111-guided-learning';
import {createLearningUpdateNotice,webLearningUpdate} from './learning-update.mjs?v=20261230-neujahr';
import {codePanel} from './code-panel.mjs?v=20261111-guided-learning';
import {renderCancellation} from './cancellation.js?v=20261111-guided-learning';
import {billingPanel} from './billing.js?v=20261111-guided-learning';
import {replacePresentation} from './presentation-transition.mjs?v=20261111-guided-learning';
import {renderLearningOffer} from './learning-offer.mjs?v=20261111-guided-learning';
import {renderFreeContent} from './free-content.mjs?v=20261126-parcours-dialog-fit';
import {homeLearning} from './home-learning.mjs?v=20261126-parcours-quellen';
import {progressActions} from './progress-actions.mjs?v=20261111-guided-learning';
import {progressSync} from './progress-sync.mjs?v=20261111-guided-learning';
import {syncPanel} from './progress-sync-ui.mjs?v=20261111-guided-learning';
import {renderSearch} from './search.js?v=20261230-jahresueberblick-4';
import {renderPodcast} from './podcast.js?v=20261230-jahresueberblick-4';
import {renderProgress,progressBadge,catalogOverall} from './progress-overview.mjs?v=20261129-parcours-certificate-speed';
import {renderCourseLearning} from './course-learning.js?v=20261111-guided-learning';
import {progressStore} from './progress-store.mjs?v=20261111-guided-learning';
import {renderReferences} from './references.js?v=20261209-direkte-urteile';
import {formatSlideText} from './slide-tools.js?v=20261111-guided-learning';
import {loginPanel} from './email-login.js?v=20261111-guided-learning';
import {passwordPanel} from './password-panel.mjs?v=20261111-guided-learning';
import {renderLegal} from './legal.js?v=20261125-brevo';
import {renderPractice,renderPracticeOverview} from './practice.js?v=20261129-parcours-certificate-speed';
import {renderMTR,closeMTR} from './mtr.js?v=20261129-parcours-certificate-speed';
import {renderCasework} from './casework.js?v=20261209-direkte-urteile';
import {renderCasefile,closeActiveCasefile} from './casefile.js?v=20261230-jahresueberblick-4';
import {accountTools} from './account-tools.js?v=20261111-guided-learning';
import {renderLibrary,courseMaterials,loadLibraryEntries} from './library.js?v=20261230-jahresueberblick-4';
import {readingViewState} from './reading-view-state.mjs?v=20261111-guided-learning';
import {config} from './config.js?v=20261111-guided-learning';
import {installContextHelp} from './context-help.mjs?v=20261126-parcours-dialog-fit';
import {hasAccess,shuffle,safeURL,scopeLabel,accessDuration,accessFingerprint,nextAccessChange} from './policy.mjs?v=20261111-guided-learning';
const main=document.querySelector('main');
// Anchor navigation must leave the entire target below the wrapping header.
const pageHeader=document.querySelector('body > header');
const readingBar=document.createElement('div'), readingToggle=document.createElement('button'), menuToggle=document.createElement('button');
readingBar.className='reading-mode-bar';
readingBar.setAttribute('role','group');
readingBar.setAttribute('aria-label','Vollbild und Navigation');
menuToggle.type='button';
menuToggle.className='secondary reading-nav-toggle';
menuToggle.append(roleIcon('navigation'),document.createTextNode(' Navigation'));
menuToggle.hidden=true;
readingToggle.type='button';
readingToggle.className='secondary';
readingToggle.id='reading-focus-toggle';
if(pageHeader){
 pageHeader.id='learning-platform-header';
 menuToggle.setAttribute('aria-controls',pageHeader.id);
}
readingBar.append(menuToggle,readingToggle);
let focusReading=false, menuPinned=false, edgeHovered=false, usedBrowserFullscreen=false, requestedFullscreen=false;
function updateReadingClearance(){
 const height=focusReading?0:(pageHeader?.getBoundingClientRect().height??0);
 document.documentElement.style.scrollPaddingTop=(height+16)+'px';
}
function showReadingNavigation(){
 const shown=focusReading&&(menuPinned||edgeHovered);
 document.body.classList.toggle('reading-nav-open',shown);
 menuToggle.setAttribute('aria-expanded',String(shown));
}
function placeReadingBar(){
 const slideHeader=main.classList.contains('presentation-player')&&main.querySelector('.player-header');
 if(slideHeader)slideHeader.append(readingBar);
 else if(!focusReading&&pageHeader)pageHeader.append(readingBar);
 else main.before(readingBar);
}
function setReadingFocus(active){
 focusReading=active;
 if(!active){menuPinned=false;edgeHovered=false;}
 document.body.classList.toggle('reading-focus',active);
 menuToggle.hidden=!active;
 const label=document.createElement('span');
 label.className='reading-label';
 label.textContent=active?'Vollbild verlassen':'Vollbild';
 readingToggle.replaceChildren(roleIcon(active?'shrink':'expand'),label);
 readingToggle.setAttribute('aria-label',label.textContent);
 placeReadingBar();
 readingToggle.setAttribute('aria-pressed',String(active));
 showReadingNavigation();
 updateReadingClearance();
}
async function endReadingFocus(){
 setReadingFocus(false);
 if(document.fullscreenElement&&usedBrowserFullscreen){
  try{await document.exitFullscreen();}catch{/* The normal site layout is already active. */}
 }
 usedBrowserFullscreen=false;
}
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement&&requestedFullscreen){usedBrowserFullscreen=true;if(!focusReading)endReadingFocus();}
 else if(usedBrowserFullscreen&&!document.fullscreenElement){usedBrowserFullscreen=false;setReadingFocus(false);readingToggle.focus();}
});
if(pageHeader&&typeof ResizeObserver!=='undefined')new ResizeObserver(updateReadingClearance).observe(pageHeader);
setReadingFocus(false);
readingToggle.addEventListener('click',async()=>{
 if(focusReading){await endReadingFocus();return;}
 setReadingFocus(true);
 if(!document.fullscreenElement&&document.fullscreenEnabled&&document.documentElement.requestFullscreen){
  requestedFullscreen=true;
  try{await document.documentElement.requestFullscreen();}catch{/* In-page full-screen reading works without this browser API. */}
  finally{requestedFullscreen=false;}
 }
});
menuToggle.addEventListener('click',()=>{
 menuPinned=!menuPinned;edgeHovered=false;showReadingNavigation();
 if(menuPinned)pageHeader?.querySelector('a')?.focus();
});
pageHeader?.addEventListener('click',event=>{
 if(!focusReading||!event.target.closest('a'))return;
 menuPinned=false;edgeHovered=false;showReadingNavigation();
 readingToggle.focus({preventScroll:true});
});
document.addEventListener('pointermove',event=>{
 if(!focusReading||event.pointerType==='touch')return;
 const nearEdge=event.clientY<=14||edgeHovered&&event.clientY<=(pageHeader?.getBoundingClientRect().height??0)+12;
 if(nearEdge!==edgeHovered){edgeHovered=nearEdge;showReadingNavigation();}
},{passive:true});
function escapeReadingFocus(event){
 if(!focusReading||event?.defaultPrevented||document.querySelector('dialog[open]'))return;
 event?.preventDefault();
 endReadingFocus();
 readingToggle.focus();
}
document.addEventListener('keydown',event=>{if(event.key==='Escape')escapeReadingFocus(event);});
document.addEventListener('rm-parcours-escape',()=>escapeReadingFocus());
const learningUpdateNotice=createLearningUpdateNotice({model:webLearningUpdate});
installContextHelp(main);
const returningFromLogin=new URLSearchParams(location.search).has('code')||new URLSearchParams(location.search).has('error')||new URLSearchParams(location.hash.slice(1)).has('error');
let loginReturnFailed=new URLSearchParams(location.search).has('error')||new URLSearchParams(location.hash.slice(1)).has('error'),authSettled=false;
let sessionMessage=null;
let catalog,user=null,grants=[],auth=null,routeVersion=0,expiryTimer;
let renderedAccess;
let sessionManager,sessionProblem=null,accountNotice=null;
const readingViews=readingViewState();let resetScrollOnRoute=false;
let learningOwner,learningStoreInstance,syncService,syncInfo={kind:'local'};
let observedProgressEpoch,progressSessionChanged=false;
function learningStore(){
 const owner=user?.id??null;if(learningStoreInstance&&learningOwner===owner)return learningStoreInstance;
 syncService?.stop();learningOwner=owner;learningStoreInstance=progressStore(owner);learningStoreInstance.subscribe(refreshHeader);syncService=null;syncInfo={kind:'local'};
 if(owner&&auth?.readProgress){const active=learningStoreInstance;syncService=progressSync(active,{read:auth.readProgress,write:auth.writeProgress},owner,state=>{if(learningOwner===owner){syncInfo=state;const panel=document.querySelector('.sync-panel');if(panel&&syncService)panel.replaceWith(syncPanel(state,syncService,route));}});
 const service=syncService;service.sync().then(()=>{if(learningOwner===owner&&syncService===service){const page=location.hash.slice(1).split('/')[0];if(!['account','shop'].includes(page))route();else refreshHeader();}});}
 return learningStoreInstance;
}
function watchExpiry(){clearTimeout(expiryTimer);const next=nextAccessChange(grants);if(Number.isFinite(next))expiryTimer=setTimeout(()=>{if(accessFingerprint(grants)!==renderedAccess)route();else watchExpiry();},Math.min(next-Date.now()+50,2147483647));}
function refreshHeader(){
 const page=location.hash.slice(1).split('/')[0]||'home';
 const active=['quiz','mtr','casework','casefile'].includes(page)?'practice':page==='course'||page==='free'?'courses':page==='material'?(location.hash.startsWith('#material/slides%3A')?'slides':'library'):page;
 let selectedNav=null;
 for(const a of document.querySelectorAll('body > header a[href^="#"]')){
  const section=a.getAttribute('href').slice(1),selected=section===active;
  a.classList.toggle('is-active',selected);
  if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  if(selected&&a.closest('nav'))selectedNav=a;
 }
 const nav=document.querySelector('body > header nav');if(nav){if(selectedNav&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=selectedNav.offsetLeft-nav.offsetLeft-(nav.clientWidth-selectedNav.clientWidth)/2;else if(!selectedNav)nav.scrollLeft=0;}
 const value=document.getElementById('header-progress-value');
 if(value&&catalog&&learningStoreInstance){
  const percent=catalogOverall(catalog,learningStoreInstance.snapshot).percent;
  value.textContent=`${percent} %`;
  value.style.setProperty('--progress',`${percent}%`);
  value.closest('a')?.setAttribute('aria-label',`Kursfortschritt: ${percent} Prozent`);
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&catalog){if(sessionManager)sessionManager.notify();else if(accessFingerprint(grants)!==renderedAccess)route();else watchExpiry();syncService?.sync();}});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const link=(text,href,cls)=>{const a=el('a',text,cls);a.href=href;return a;};
function external(text,url){const href=safeURL(url);if(!href)return el('span',text);const a=link(text,href);a.target='_blank';a.rel='noopener noreferrer';return a;}
function button(text,action,cls=''){const b=el('button',text,cls);b.type='button';b.addEventListener('click',action);return b;}
function card(title){const n=el('section',undefined,'card');if(title)n.append(el('h2',title));return n;}
function list(items){const ul=el('ul');for(const x of items??[])ul.append(el('li',x));return ul;}
function status(text){const n=el('p',text,'status');n.role='status';return n;}
function allowed(c){return c.free||hasAccess(`course:${String(c.no).padStart(2,'0')}`,grants);}
function badge(c){return el('span',c.free?'Kostenlos':allowed(c)?'✓ Freigeschaltet':'🔒 Premium',`badge ${allowed(c)?'':'lock'}`);}
const courseSymbols=['🧭','⏱','⚖','📋','🔎','🤝','🏛','⚖','🩺','🛡','💊','🔗','⚖','🗂','🏛'];
function courseCard(c){const n=card();n.classList.add('course-preview');if(c.free)n.classList.add('course-free');const top=el('div',undefined,'course-card-top'),symbol=el('span',courseSymbols[c.no-1]??'📚','course-symbol');symbol.setAttribute('aria-hidden','true');top.append(symbol,badge(c));n.append(top,el('p',`KURS ${String(c.no).padStart(2,'0')}`,'section-number'),el('h3',c.title),el('p',c.subtitle),progressBadge(c,learningStore(),catalog.courses.find(x=>x.id===c.id)),link('Kurs ansehen →',`#course/${c.id}`,'button secondary'));return n;}
function home(){const hero=el('section',undefined,'hero'),copy=el('div',undefined,'hero-copy');copy.append(el('p','Medizinrecht verstehen. Sicherer handeln.','eyebrow'));const h=el('h1','Recht haben.');h.append(el('br'),el('span','Recht bekommen.'));copy.append(h,el('p','15 fallbasierte Kurse, Urteile und Normen. Für Medizin, Recht und alle Gesundheitsberufe.'),link('Kostenlos mit Kurs 1 starten →','#course/tag-01','button'));const image=el('img');image.src='assets/login-klinik-gericht-v1.webp';image.alt='Ärztin zwischen Behandlungszimmer und Gerichtssaal';hero.append(copy,image);main.append(hero,el('p','⚠ Lehr- und Lernangebot. Keine individuelle Rechts- oder medizinische Beratung.','notice disclaimer'));const intro=card('Ihr Einstieg ist kostenlos');intro.append(el('p','Kurse 1 und 2, Urteile und Normen sind ohne Anmeldung zugänglich. Weitere Inhalte öffnen Sie mit Premium, einem passenden Einzelkauf oder einem gültigen Freischaltcode.'),link('🎁 Kostenlos entdecken →','#free','button secondary'));const update=card('Medizinrecht im Jahresüberblick');
 update.append(el('p','Organspende, KI in der Medizin, Patientenwille und neue Regeln für die Versorgung.'),
 link('Ausblick 2027','#jahresblick/2027','button'),document.createTextNode(' '),link('Rückblick 2026','#jahresblick/2026','button secondary'));
 main.append(update,intro);homeLearning(main,catalog,learningStore());homePodcast();}
function annual(id){
 const changes=podcastListening.changes, years=[...new Set(changes.map(r=>r.year))];
 const year=years.includes(id)?id:years[0], records=changes.filter(r=>r.year===year);
 const months=['Weitere Termine','Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
 const shortMonths=['Weitere Termine','Jan.','Feb.','März','Apr.','Mai','Juni','Juli','Aug.','Sept.','Okt.','Nov.','Dez.'];
 const chronological=[1,2,3,4,5,6,7,8,9,10,11,12,0];
 const title=year==='2026'?'Rückblick 2026':'Ausblick '+year;
 let selectedMonth=null;
 const intro=card();
 intro.append(link('← Startseite','#home','back'),el('p','Medizinrecht im Jahresüberblick','section-number'),el('h1',title));
 intro.append(reference('#podcast/recap-2026','Folge 9 · 2026 – Was für ein Jahr','Den Jahresrückblick hören','focus'));
 const yearNav=el('nav',null,'annual-years');yearNav.setAttribute('aria-label','Jahr wählen');
 for(const y of years){
  const choice=link(y,'#jahresblick/'+y,y===year?'button':'button secondary');
  if(y===year)choice.setAttribute('aria-current','page');yearNav.append(choice);
 }
 intro.append(yearNav);
 const select=el('select');select.setAttribute('aria-label','Rechtsgebiet');
 for(const area of ['Alle Bereiche',...new Set(records.map(r=>r.area))])select.append(el('option',area));
 const calendar=el('section',null,'annual-calendar'),calendarHeading=el('h2','Themen nach Monat'),monthGrid=el('div',null,'annual-months');
 const toolbar=el('div',null,'annual-toolbar'),reset=el('button','Alle Monate anzeigen','button secondary');reset.type='button';
 toolbar.append(calendarHeading,reset);calendar.append(toolbar,monthGrid);
 const monthButtons=new Map();
 for(const index of chronological){
  const count=records.filter(r=>(r.month??0)===index).length;
  if(index===0&&!count)continue;
  const choice=el('button',null,'annual-month');choice.type='button';choice.disabled=!count;
  if(index===0)choice.classList.add('annual-month-unscheduled');
  const countText=count?`${count} ${count===1?'Thema':'Themen'}`:'Keine Themen';
  choice.append(el('strong',months[index],'annual-month-name'),el('strong',shortMonths[index],'annual-month-short'),el('span',count?countText:'–'));
  choice.setAttribute('aria-label',`${months[index]} · ${countText}`);
  choice.setAttribute('aria-pressed','false');
  choice.addEventListener('click',()=>{selectedMonth=selectedMonth===index?null:index;show();});
  monthButtons.set(index,choice);monthGrid.append(choice);
 }
 const filters=el('div',null,'annual-filters'),label=el('label','Nach Thema filtern');select.id='annual-area';label.htmlFor=select.id;
 filters.append(label,select);
 const countLabel=el('p',null,'subtle');countLabel.setAttribute('role','status');
 filters.append(countLabel);intro.append(calendar,filters);
 const results=el('div',undefined,'annual-results');intro.classList.add('annual-head');main.append(intro,results);
 function reference(href,title,subtitle,icon,offsite=false){
  const tile=offsite?external('',href):link('',href);
  tile.classList.add('annual-reference');
  const mark=el('span',null,'annual-reference-icon');mark.append(roleIcon(icon));
  const copy=el('span',null,'annual-reference-copy');copy.append(el('strong',title),el('small',subtitle));
  const arrow=el('span',offsite?'↗':'›','annual-reference-arrow');arrow.setAttribute('aria-hidden','true');
  tile.append(mark,copy,arrow);return tile;
 }
 function show(){
  for(const [index,choice] of monthButtons)choice.setAttribute('aria-pressed',String(selectedMonth===index));
  reset.disabled=selectedMonth===null;
  results.replaceChildren();
  const matched=records.filter(r=>(!select.selectedIndex||select.value===r.area)&&(selectedMonth===null||selectedMonth===(r.month??0)));
  countLabel.textContent=`${matched.length} ${matched.length===1?'Thema':'Themen'}`;
  if(!matched.length)results.append(el('p','Für diese Auswahl gibt es keine Einträge.','notice'));
  for(const index of chronological){
   const group=matched.filter(r=>(r.month??0)===index);if(!group.length)continue;
   const section=el('section',null,'annual-month-section'),cards=el('div',null,'annual-list');
   section.append(el('h2',months[index]),cards);results.append(section);
   for(const r of group){
    const box=card(),detail=el('details'),course=catalog.catalog.find(c=>c.no===r.course);
    box.dataset.annualKind=r.kind;
    box.append(el('p',r.date+' · '+r.area,'section-number'),el('h3',r.title),el('p',r.status,'badge annual-status'));
    const background=el('div',null,'annual-background');background.append(el('h4','Worum geht es?'),el('p',r.context));box.append(background);
    const takeaway=el('div',null,'annual-summary'),takeawayLabel=el('h4');takeawayLabel.append(roleIcon('takeaway'),document.createTextNode('Das Wichtigste'));
    takeaway.append(takeawayLabel,el('p',r.summary));box.append(takeaway);
    for (const episode of r.relatedPodcasts??[])box.append(reference('#podcast/'+encodeURIComponent(episode.id),episode.title,'Thematisch passende Podcastfolge','focus'));
    const disclosure=el('summary','Details und Quellen','annual-details-toggle');detail.append(disclosure);
    const expanded=el('div',null,'annual-detail-content');expanded.append(el('h4','Was das konkret bedeutet'));
    for(const paragraph of r.body.split('\n\n'))expanded.append(el('p',paragraph));
    const sources=el('ul',null,'annual-sources');
    for(const source of [{title:r.source,url:r.url},...(r.sources??[])]){
     const url=safeURL(source.url);if(!url)continue;
     const item=el('li');item.append(reference(url,source.title,new URL(url).hostname,'facts',true));sources.append(item);
    }
    expanded.append(el('h4','Originalquellen'),sources);
    if(course){
     const internal=el('div',null,'annual-related');
     if(allowed(course)){
      internal.append(reference('#course/'+course.id,course.title,`Kurs ${r.course}`,'source'));
      if(r.material)internal.append(reference('#material/'+encodeURIComponent('atlas:'+r.material),r.materialTitle,'Vertiefung','source'));
      const judgment=catalog.landmarkCases.find(j=>j.id===r.judgment);
      if(judgment)internal.append(reference('#cases/'+encodeURIComponent(judgment.id),judgment.docket,'Entscheidung in der Urteilssammlung','reasoning'));
     }else internal.append(reference('#shop',`Kurs ${r.course} freischalten`,course.title,'source'));
     expanded.append(el('h4','In Recht Medizinisch weiterlesen'),internal);
    }
    detail.append(expanded);box.append(detail);cards.append(box);
   }
  }
 }
 reset.addEventListener('click',()=>{selectedMonth=null;show();monthButtons.values().next().value?.focus();});
 select.addEventListener('change',show);show();
}
function homePodcast(){
 const section=card('Recht Medizinisch hören');
 section.append(link('Alle Folgen & passende Lerninhalte','#podcast'));
 main.append(section);
 loadPodcastEpisodes().then(episodes=>{
  const latest=episodes[0];
  if(!latest||!section.isConnected)return;
  section.append(el('h3',latest.label+' · '+latest.title));
  renderPodcastListening(section,{episodeID:latest.id,legacyURL:latest.url});
  if(latest.id==='suizidassistenz-1'){
   const material=link('Lernmaterial & S2k-Leitlinie','#material/atlas%3Atopic-suizidassistenz-leitlinie-096-001','button secondary');
   const prepare=()=>loadLibraryEntries().catch(()=>{});
   material.addEventListener('pointerdown',prepare,{once:true});
   material.addEventListener('focus',prepare,{once:true});
   section.append(material);
  }
 }).catch(()=>{});
}
function courses(){const banner=el('section',undefined,'knowledge-banner');banner.append(el('p','VERSTEHEN · ANWENDEN · VERTIEFEN','section-number'),el('h1','Ihr Weg durch das Medizinrecht'),el('p','15 fallbasierte Kurse – von den ersten Schritten nach einem Konflikt bis zum Gerichtsbesuch.'),el('span','Kurse 1 & 2 kostenlos · ohne Anmeldung','badge'));main.append(banner);const search=el('input');search.type='search';search.placeholder='Kursnummer, Thema oder Lernziel suchen';search.setAttribute('aria-label','Kurse durchsuchen');const results=el('div'),count=el('p','','subtle');count.setAttribute('role','status');const groups=[['🧭','Kostenlos beginnen','Orientierung gewinnen und im Ernstfall die ersten Schritte kennen.',1,2],['⚖','Haftung & Verfahren','Ansprüche, Beweise und gerichtliche sowie außergerichtliche Wege verstehen.',3,8],['🩺','Verantwortung im Berufsalltag','Berufsrecht, Patientenautonomie und sichere Entscheidungen in der Versorgung.',9,13],['🏛','Wissen in die Praxis übertragen','Das Gelernte am Gesamtfall und beim Gerichtsbesuch zusammenführen.',14,15]];const render=()=>{const q=search.value.trim().toLocaleLowerCase('de'),matches=catalog.catalog.filter(c=>`${String(c.no).padStart(2,'0')} ${c.title} ${c.subtitle} ${c.goals.join(' ')}`.toLocaleLowerCase('de').includes(q));results.replaceChildren();count.textContent=q?`${matches.length} ${matches.length===1?"passender Kurs":"passende Kurse"}`:'Alle 15 Kurse · Kurse 1 & 2 kostenlos · weitere Kurse mit Premium oder Kursedition';for(const [icon,title,description,first,last] of groups){const items=matches.filter(c=>c.no>=first&&c.no<=last);if(!items.length)continue;const group=el('section',undefined,'course-group'),heading=el('h2',`${icon} ${title}`),grid=el('div',undefined,'grid');group.append(heading,el('p',description,'subtle'));grid.append(...items.map(courseCard));group.append(grid);results.append(group);}if(!matches.length)results.append(el('p','Kein passender Kurs. Versuchen Sie einen anderen Begriff.','notice'));};search.addEventListener('input',render);main.append(search,count,results);render();}
async function course(id,version){const preview=catalog.catalog.find(c=>c.id===id);main.append(link('← Kursübersicht','#courses','back'));if(!preview){main.append(el('h1','Kurs nicht gefunden'));return;}const head=card();head.classList.add('course-hero');head.append(badge(preview),el('p',`KURS ${String(preview.no).padStart(2,'0')}`,'section-number'),el('h1',preview.title),el('p',preview.subtitle));main.append(head);const goals=card();goals.classList.add('course-goals');goals.append(el('p','IHR LERNZIEL','section-number'),el('h2','🎯 Nach diesem Kurs können Sie …'),list(preview.goals));main.append(goals);let content=catalog.courses.find(c=>c.id===id);if(!content&&allowed(preview)&&auth&&config.backendReady){const loading=status('Kurszugang wird geprüft …');main.append(loading);try{content=await auth.getCourse(id);}catch{loading.textContent='Der Kurs konnte nicht geladen werden. Bitte versuchen Sie es erneut.';return;}if(version!==routeVersion)return;loading.remove();}if(!content){const gate=card('Diesen Kurs freischalten');gate.append(el('p','🔒 Die Vorschau ist frei zugänglich. Für die Kursinhalte wählen Sie Premium, die Kursedition oder lösen einen gültigen Freischaltcode ein.','notice'),link('Zugang wählen →','#shop','button'),link('Freischaltcode einlösen →','#account','button secondary'));main.append(gate);return;}learningStore().rememberLocation({kind:'course',id:preview.id,title:preview.title});const episodes=content.podcast?await loadPodcastEpisodes().catch(()=>[]):[];if(version!==routeVersion)return;renderCourseLearning(main,head,content,learningStore(),!!user,episodes);await courseMaterials(main,preview.no,()=>version===routeVersion);}
function references(type,id){renderReferences(main,type,catalog,id?decodeURIComponent(id):null);}
function sessionNotice(){
 main.querySelector('#session-problem')?.remove();if(!sessionProblem)return;
 const box=card();box.id='session-problem';box.append(status(sessionProblem),button('Erneut prüfen',()=>sessionManager?sessionManager.refresh():location.reload(),'secondary'));main.prepend(box);
}
function accessCodeEntry(){
 if(!user){
  const entry=card('🎟 Freischaltcode einlösen');entry.classList.add('shop-code-entry');
  entry.append(el('p','Sie haben einen Kurs- oder Premium-Code? Melden Sie sich an, um Ihren Zugang freizuschalten.'),link('Anmelden und Code einlösen →','#account','button'));return entry;
 }
 const owner=user.id;
 return codePanel(auth,{notice:accountNotice?.owner===owner?accountNotice:null,onRedeemed:async message=>{
  if(user?.id!==owner)return;accountNotice={owner,...message};await sessionManager.refresh();
 }});
}
async function shop(){
 const version=routeVersion,owner=user?.id??null;
 main.append(el('h1','Zugang wählen'),el('p','Einfach starten, flexibel vertiefen.'));
 const offers=el('div'),loading=status('Kaufangebote werden geladen …');offers.append(loading);
 const codes=accessCodeEntry();codes.classList.add('shop-code-entry');main.append(offers);
 try{const purchases=await billingPanel(auth,{signedIn:!!user,grants});if(version===routeVersion&&owner===(user?.id??null)){offers.replaceChildren();if(purchases)offers.append(purchases);else offers.append(status('Die Kaufangebote konnten gerade nicht geladen werden. Freischaltcodes können Sie hier weiterhin einlösen.'));}}
 catch{if(version===routeVersion&&owner===(user?.id??null))offers.replaceChildren(status('Die Kaufangebote konnten gerade nicht geladen werden. Freischaltcodes können Sie hier weiterhin einlösen.'));}
 if(version===routeVersion&&owner===(user?.id??null))main.append(codes);
}
async function account(){
 const version=routeVersion,owner=user?.id??null;main.classList.add('narrow');
 const welcome=el('section',undefined,'account-welcome'),welcomeCopy=el('div',undefined,'account-welcome-copy');
 welcomeCopy.append(el('p','RECHT MEDIZINISCH','eyebrow'),el('h1','Mein Zugang'));
 const slogan=el('p','Recht haben. ','account-slogan');slogan.append(el('span','Recht bekommen.'));
 welcomeCopy.append(slogan,el('p','Ihr persönlicher Einstieg in die Lernplattform zum Podcast.'));
 const welcomeImage=el('img');welcomeImage.src='assets/login-klinik-gericht-v1.webp';welcomeImage.alt='Ärztin zwischen Behandlungszimmer und Gerichtssaal';welcome.append(welcomeCopy,welcomeImage);
 main.append(welcome,el('p','Anmelden, Freischaltcode einlösen oder Ihren Web-Zugang kaufen und verwalten.'));sessionNotice();
 if(!authSettled){main.append(status('Anmeldung wird geladen …'));return;}
 if(!user){
  if(sessionProblem)return;
  if(sessionMessage)main.append(status(sessionMessage));
  if(loginReturnFailed)main.append(status('Die Anmeldung wurde in diesem Browser nicht abgeschlossen. Bitte versuchen Sie es erneut. Ihr bestehendes Konto bleibt erhalten.'));
  main.append(loginPanel(auth,config,()=>sessionManager.refresh()));
 }else{
  const box=card('✓ Angemeldet');box.append(el('p',user.email??'Ihr Konto'),button('Abmelden',async event=>{
   const target=event.currentTarget;target.disabled=true;
   try{const {error}=await auth.client.auth.signOut({scope:'local'});if(error)throw error;await sessionManager.refresh();}
   catch{target.disabled=false;const text='Abmelden derzeit nicht möglich. Bitte versuchen Sie es erneut.';box.append(status(text));notify({kind:'error',title:'Abmeldung nicht abgeschlossen',text});}
  },'secondary'));main.append(box);
  auth.parcoursCertificateName(owner).then(name=>{
   if(name&&version===routeVersion&&user?.id===owner)box.insertBefore(el('p','Name für das Parcours-Zertifikat · '+name),box.lastChild);
  }).catch(()=>{});
  const grantBox=card('🔓 Ihre Freischaltungen');grantBox.classList.add('account-grants');
  for(const grant of grants.filter(g=>hasAccess(g.scope,[g])))grantBox.append(el('p',`${scopeLabel(grant.scope)} · ${accessDuration(grant.expires_at)}`));
  if(!grantBox.querySelector('p'))grantBox.append(el('p',sessionProblem?'Ihre Freischaltungen konnten gerade nicht geprüft werden.':'Noch kein zusätzlicher Web-Zugang aktiv. Kurse 1 und 2 bleiben kostenlos.'));
  main.append(grantBox,accessCodeEntry(),passwordPanel(auth,user),accountTools(auth,()=>sessionManager.refresh(),user));
 }
 let purchases;
 try{purchases=await billingPanel(auth,{signedIn:!!user,grants});}
 catch{if(version===routeVersion&&owner===(user?.id??null))main.append(status('Die Kaufangebote konnten gerade nicht geladen werden. Anmeldung und Freischaltcodes können Sie weiterhin nutzen.'));}
 if(version!==routeVersion||owner!==(user?.id??null))return;
 if(purchases)main.append(purchases);
 main.append(el('p','Ab App-Version 1.1 verwenden Sie denselben Kontozugang in App und Website. Bereits bestehende Apple-Käufe können Sie einmalig im App-Konto übernehmen.','notice'));
}
async function route(){
 closeActiveCasefile();
 closeMTR();
 renderedAccess=accessFingerprint(grants);
 readingViews.setContext(JSON.stringify([user?.id??null,renderedAccess]));
 readingViews.capture(main,window.scrollY);readingViews.detach();
 delete main.dataset.readingId;delete main.dataset.readingVersion;
 if(resetScrollOnRoute){window.scrollTo(0,0);resetScrollOnRoute=false;}
 learningStore();refreshHeader();document.querySelectorAll('.image-dialog,.slide-search-dialog,.casework-help,.casefile-dialog').forEach(d=>d.remove());watchExpiry();const version=++routeVersion;const [page,id]=location.hash.slice(1).split('/');
 const materialId=page==='material'&&id?decodeURIComponent(id):null;
 updateReadingClearance();
 if(authSettled&&materialId?.startsWith('slides:')){
  const accessKey=JSON.stringify([user?.id??null,renderedAccess]);
  await replacePresentation(main,{accessKey,isCurrent:()=>version===routeVersion&&accessKey===JSON.stringify([user?.id??null,accessFingerprint(grants)]),render:prepared=>renderLibrary(prepared,materialId,auth,grants,()=>version===routeVersion,null,learningStore()),retry:route});
  placeReadingBar();
  return;
 }
 document.querySelectorAll('body > header, body > footer').forEach(el=>{el.inert=false;});main.querySelectorAll('[data-blob-url]').forEach(n=>URL.revokeObjectURL(n.dataset.blobUrl));main.removeAttribute('aria-busy');main.classList.remove('narrow','presentation-player','casework','casefile');main.replaceChildren();placeReadingBar();if(!authSettled&&['library','material','slides','practice','quiz','casework','casefile','mtr','progress','courses','course','search','shop'].includes(page)){main.append(status('Ihr Zugang und Lernstand werden geladen …'));return;}if(page==='library'||page==='material'||page==='slides')await renderLibrary(main,page==='material'&&id?decodeURIComponent(id):null,auth,grants,()=>version===routeVersion,page==='slides'?'slides':page==='library'?id:null,learningStore());else if(page==='practice'&&!id)renderPracticeOverview(main,grants,user,auth,()=>version===routeVersion);else if(page==='quiz'||page==='practice')await renderPractice(main,auth,grants,user,()=>version===routeVersion,learningStore(),id?decodeURIComponent(id):'');else if(page==='mtr')await renderMTR(main,auth,grants,user,()=>version===routeVersion);else if(page==='casework')await renderCasework(main,auth,grants,()=>version===routeVersion,learningStore(),id?decodeURIComponent(id):'');else if(page==='casefile')await renderCasefile(main,auth,grants,user,()=>version===routeVersion,learningStore(),id?decodeURIComponent(id):'');else if(page==='search')await renderSearch(main,catalog,auth,()=>version===routeVersion);else if(page==='jahresblick')annual(id);else if(page==='podcast')await renderPodcast(main,()=>version===routeVersion,id?decodeURIComponent(id):null);else if(page==='progress'){renderProgress(main,catalog,learningStore(),!!user,user,auth,grants);main.append(progressActions(learningStore(),user?progressStore(null):null,!!user,route));if(syncService)main.querySelector('#certificate')?.after(syncPanel(syncInfo,syncService,route));if(id==='certificate')main.querySelector('#certificate')?.scrollIntoView({block:'start'});}else if(page==='offer')renderLearningOffer(main,catalog);else if(page==='free')await renderFreeContent(main,catalog,()=>version===routeVersion);else if(page==='courses')courses();else if(page==='course')await course(id,version);else if(['cases','norms'].includes(page))references(page,id);else if(page==='account')await account();else if(page==='shop')await shop();else if(page==='cancel')renderCancellation(main);else if(['privacy','terms'].includes(page))renderLegal(main,page);else home();
 if(version===routeVersion&&main.dataset.readingId){
  readingViews.restore(main,main.dataset.readingVersion+':'+main.dataset.readingId,y=>requestAnimationFrame(()=>{if(version===routeVersion)window.scrollTo(0,y);}));
 }
}
try{
 catalog=await fetch('./catalog.json?v=20261230-jahresueberblick-4').then(r=>{if(!r.ok)throw Error();return r.json();});
 await route();window.addEventListener('hashchange',()=>{resetScrollOnRoute=true;route();});
 try{
  auth=await import('./auth.js?v=20261129-parcours-certificate-name');
  sessionManager=sessionCoordinator({readUser:auth.currentUser,readGrants:auth.getGrants,apply:async next=>{
   const previousOwner=user?.id??null,previousGrants=grantDetails(grants),first=!authSettled;
   const feedback=sessionFeedback(previousOwner,next.user?.id??null,{initial:first,returningFromLogin:returningFromLogin&&!loginReturnFailed});
   user=next.user;grants=next.grantsError&&previousOwner===(user?.id??null)?grants:next.grants;
   sessionProblem=next.grantsError?'Ihre Anmeldung ist bestätigt. Die Freischaltungen konnten gerade nicht vollständig geladen werden.':null;
   authSettled=true;if(user)loginReturnFailed=false;
   if(feedback){sessionMessage=user?null:'Sie sind erfolgreich abgemeldet.';notify({...feedback,text:next.grantsError?sessionProblem:feedback.text});}
   else if(first&&loginReturnFailed)notify({kind:'error',title:'Anmeldung nicht abgeschlossen',text:'Bitte versuchen Sie es erneut.'});
   if(accountNotice?.owner!==user?.id)accountNotice=null;
   const changed=first||progressSessionChanged||previousOwner!==(user?.id??null)||previousGrants!==grantDetails(grants);progressSessionChanged=false;
   if(changed)await route();else{sessionNotice();watchExpiry();}

  },onError:()=>{
   const first=!authSettled;authSettled=true;sessionProblem='Die Anmeldung konnte gerade nicht geprüft werden. Bitte versuchen Sie es erneut.';
   if(first||!user||progressSessionChanged)route();else sessionNotice();
  }});
  // Subscribe before reading the initial session, and never await inside this callback.
  auth.client.auth.onAuthStateChange((_event,session)=>{
   const epoch=auth.progressSessionGuard.capture().epoch;
   if(observedProgressEpoch!==epoch){
    observedProgressEpoch=epoch;progressSessionChanged=true;routeVersion++;
    syncService?.stop();syncService=null;learningStoreInstance?.retire();learningStoreInstance=null;learningOwner=undefined;
    if(user?.id!==session?.user?.id){user=null;grants=[];authSettled=false;}
   }
   sessionManager.notify();
  });
  if(returningFromLogin)location.hash='#account';
  await sessionManager.refresh();
 }catch{authSettled=true;sessionProblem='Die Anmeldung konnte gerade nicht geladen werden. Bitte laden Sie die Seite erneut.';await route();}
 learningUpdateNotice.setUser('browser');
}catch{main.replaceChildren(el('h1','Lernplattform nicht erreichbar'),el('p','Bitte laden Sie die Seite erneut.'));}

window.addEventListener('keydown',event=>{if(document.querySelector('dialog[open]')||!main.classList.contains('presentation-player')||/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)||event.ctrlKey||event.metaKey||event.altKey)return;const links=main.querySelectorAll('.player-controls a');const target=event.key==='ArrowRight'?[...links].find(a=>a.textContent.includes('Nächste')):event.key==='ArrowLeft'?[...links].find(a=>a.textContent.includes('Vorherige')):null;if(target){event.preventDefault();target.click();}else if(event.key==='Escape'){const exit=main.querySelector('.player-header a');if(exit){event.preventDefault();exit.click();}else location.hash='#slides';}});
