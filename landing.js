'use strict';

/* ---- change these two when the name and the invite are final ---- */
const BRAND = 'QloudUI';
const DISCORD_URL = ''; // e.g. https://discord.gg/xxxx ; empty = buttons say the invite is coming

document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// a real spring (response 0.42 s, damping 0.78, ~2% overshoot) as a WAAPI easing; the same curve is --spring in landing.css
const SPRING_PTS = [0, 0.0277, 0.0931, 0.1815, 0.2845, 0.3874, 0.4874, 0.5805, 0.6671, 0.7405, 0.8034, 0.856, 0.9002, 0.9343, 0.9608, 0.981, 0.9961, 1.0063, 1.013, 1.017, 1.0189, 1.0193, 1.0187, 1.0173, 1.0155, 1.0135, 1.0116, 1.0096, 1.0078, 1.0062, 1.0048, 1.0036, 1.0026, 1.0018, 1.0012, 1.0007, 1];
const SPRING = CSS.supports('transition-timing-function', 'linear(0, 1)') ? { easing: `linear(${SPRING_PTS.join(', ')})`, duration: 580 } : { easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', duration: 600 };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


const IT = {
  // static page
  'Skip to content': 'Vai al contenuto', 'Main': 'Principale', 'QloudUI home': 'Home di QloudUI',
  'Features': 'Funzioni', 'Templates': 'Modelli', 'AI agent': 'Agente IA', 'Open the app': "Apri l'app",
  'Chat with the agent': "Chatta con l'agente", 'Agent chat': "Chat con l'agente", 'Close chat': 'Chiudi la chat',
  '<span data-brand></span> agent': "Agente di <span data-brand></span>", 'From the FAQ': 'Dalle FAQ', 'Message': 'Messaggio',
  'Ask about templates, the agent…': "Chiedi dei modelli, dell'agente…", 'Send': 'Invia',
  'Your dream desktop,': 'Il desktop dei tuoi sogni,', 'minus the hours of tweaking.': 'senza ore passate a configurare.',
  'Pick a free modern template, or describe what you want and the AI agent builds it for you.': "Scegli un modello moderno e gratuito, oppure descrivi cosa vuoi e l'agente IA lo costruisce per te.",
  'See how it works': 'Scopri come funziona', 'Midnight City template': 'Modello Midnight City',
  '“cozy rainy night, coding”': '“notte di pioggia, a programmare”', 'Free, no setup': 'Gratis, senza configurare',
  'Two ways to a desktop you love.': 'Due strade per un desktop che ti piace.',
  'Free modern templates': 'Modelli moderni e gratuiti',
  'Finished setups with their own wallpaper and widgets, applied in one click. Seven to start, all free.': 'Configurazioni già pronte, con sfondo e widget propri, da applicare con un clic. Sette per cominciare, tutte gratuite.',
  'Browse the templates': 'Sfoglia i modelli',
  'cozy rainy night, set up for coding': 'notte di pioggia, pronto per programmare',
  'Done: theme “Rainy Night”, terminal in front.': 'Fatto: tema “Notte di pioggia”, terminale in primo piano.',
  'An AI agent that builds it for you': 'Un agente IA che lo costruisce per te',
  'Write what you want, like a cozy rainy night set up for coding. The agent sets the theme and arranges the windows around it.': "Scrivi cosa vuoi, per esempio una notte di pioggia pronta per programmare. L'agente imposta il tema e sistema le finestre di conseguenza.",
  'Talk to the agent': "Parla con l'agente",
  'From stock to yours in three steps.': 'Da desktop qualunque a tuo, in tre passi.',
  'Start with the desktop you have': 'Parti dal desktop che hai',
  'Open <span data-brand></span> in your browser. A clean desktop loads, with windows that tile themselves.': 'Apri <span data-brand></span> nel browser. Si carica un desktop pulito, con finestre che si dispongono da sole.',
  'Doing it by hand usually means': 'Farlo a mano di solito vuol dire',
  'Hunting for a wallpaper that fits': 'Cercare uno sfondo adatto', 'Matching colors across every app': 'Abbinare i colori in ogni app',
  'Tuning blur and transparency': 'Regolare sfocatura e trasparenza', 'Dragging windows into place, again': 'Trascinare di nuovo le finestre al loro posto',
  'The next two steps skip all of it.': 'I prossimi due passi saltano tutto questo.',
  'Pick a free template': 'Scegli un modello gratuito',
  'Each template is a complete desktop with its own wallpaper, bar and widgets, built for one way of working. Click one and the preview changes.': "Ogni modello è un desktop completo, con sfondo, barra e widget propri, pensato per un modo di lavorare. Cliccane uno e l'anteprima cambia.",
  'Template': 'Modello', 'Or tell the agent what you want': "Oppure dillo all'agente",
  'Describe the mood or the layout you are after. The agent turns your words into a full setup, and in the app you can undo any change.': "Descrivi l'atmosfera o la disposizione che cerchi. L'agente trasforma le tue parole in una configurazione completa, e nell'app puoi annullare ogni modifica.",
  'AI agent chat demo': "Demo della chat con l'agente IA", 'Describe a desktop…': 'Descrivi un desktop…',
  'This chat is a demo with scripted replies. It changes the desktop preview.': "Questa chat è una demo con risposte scritte in anticipo. Cambia l'anteprima del desktop.",
  'Preview of the desktop': 'Anteprima del desktop', 'Terminal': 'Terminale', 'Notes': 'Note', 'Music': 'Musica',
  'ask cozy rainy night': 'chiedi notte di pioggia', 'theme set, 3 windows tiled': 'tema impostato, 3 finestre affiancate',
  'Stock': 'Base', 'Agent': 'Agente',
  'Everything a desktop needs, in one tab.': 'Tutto ciò che serve a un desktop, in una scheda.',
  'Windows that tile themselves': 'Finestre che si dispongono da sole',
  'Open an app and it finds its place. Drag a title bar to swap two windows, double-click to float one.': 'Apri un\'app e trova da sola il suo posto. Trascina una barra del titolo per scambiare due finestre, fai doppio clic per renderne una libera.',
  'Quick settings': 'Impostazioni rapide', 'Switch layouts and wallpapers from one panel in the top bar.': 'Cambia disposizioni e sfondi da un unico pannello nella barra in alto.',
  'Search or describe': 'Cerca o descrivi', 'Option Space opens one box for apps, actions and requests to the agent.': "Opzione Spazio apre un unico campo per app, azioni e richieste all'agente.",
  'Workspaces in the top bar': 'Spazi di lavoro nella barra in alto', 'Jump between four workspaces without losing your windows.': 'Passa tra quattro spazi di lavoro senza perdere le finestre.',
  'A dock that stays out of the way': 'Un dock che non dà fastidio', 'Your apps one click away, with a dot under the ones already open.': 'Le tue app a un clic, con un puntino sotto quelle già aperte.',
  'Terminal and Notes windows tiled side by side in QloudUI': 'Le finestre Terminale e Note affiancate in QloudUI',
  'The quick settings panel with layout and wallpaper options': 'Il pannello delle impostazioni rapide con le opzioni di disposizione e sfondo',
  'The launcher with the prompt: search, or describe the desktop you want': 'Il lanciatore con il messaggio: cerca, oppure descrivi il desktop che vuoi',
  'The top bar with four workspaces and the clock': "La barra in alto con quattro spazi di lavoro e l'orologio",
  'The dock with app icons': 'Il dock con le icone delle app',
  'Planned for launch': 'In programma al lancio', 'One look on every screen.': 'Lo stesso aspetto su ogni schermo.',
  '<span data-brand></span> is planned for Windows and macOS. Same templates, same feel on both.': '<span data-brand></span> è in programma per Windows e macOS. Gli stessi modelli e la stessa sensazione su entrambi.',
  'Show a template on every device': 'Mostra un modello su ogni dispositivo',
  'Concept: the template on a Windows PC and a Mac': 'Immagine di concetto: il modello su un PC Windows e un Mac',
  'Concept mockups. The browser version is the one you can try today.': 'Immagini di concetto. La versione nel browser è quella che puoi provare oggi.',
  'Get <span data-brand></span>.': 'Ottieni <span data-brand></span>.', 'Web app': 'App web',
  'Runs in your browser, tested in Chrome so far. Your templates and notes stay on this device.': 'Funziona nel browser, finora provata su Chrome. I tuoi modelli e le tue note restano su questo dispositivo.',
  'Install as an app': 'Installala come app', 'Its own window and icon, pinned like any desktop app. Coming in a later preview.': "Con finestra e icona proprie, fissata come qualsiasi app del desktop. In arrivo in un'anteprima successiva.",
  'Coming soon': 'In arrivo', 'Mac and Windows': 'Mac e Windows',
  'A version that replaces your real desktop shell is planned. Join the Discord to hear first.': "È in programma una versione che sostituisce la vera interfaccia del tuo desktop. Entra nel Discord per saperlo per primo.",
  'Join the Discord': 'Entra nel Discord', 'Questions': 'Domande', 'Still wondering?': 'Hai ancora dubbi?',
  'Ask in the Discord and the team will answer.': 'Chiedi nel Discord e il team ti risponde.',
  'Are the templates free?': 'I modelli sono gratuiti?', 'Yes. Every template is free, and so is the app while it is in preview.': "Sì. Ogni modello è gratuito, e lo è anche l'app finché è in anteprima.",
  'Does it replace my operating system?': 'Sostituisce il mio sistema operativo?', 'Not yet. It runs inside a browser tab, so you can try every part of it safely. A desktop version is planned.': 'Non ancora. Funziona dentro una scheda del browser, quindi puoi provarne ogni parte senza rischi. Una versione per il desktop è in programma.',
  'Is the agent real?': "L'agente è vero?", 'The chat on this page is a demo with scripted replies. In the app, the agent runs on a built-in planner by default, and a Claude-powered mode is in testing.': "La chat di questa pagina è una demo con risposte scritte in anticipo. Nell'app l'agente usa di base un pianificatore integrato, e una modalità basata su Claude è in prova.",
  'Where is my data?': 'Dove sono i miei dati?', 'In your browser. Templates, layouts and notes are saved on your device and are not uploaded.': 'Nel tuo browser. Modelli, disposizioni e note sono salvati sul tuo dispositivo e non vengono caricati.',
  'How do I give feedback?': 'Come posso dire la mia?', 'Come to the Discord. Tell us what you would build with it.': 'Passa dal Discord e raccontaci cosa costruiresti.',
  'Your desktop is one sentence away.': 'Il tuo desktop è a una frase di distanza.',
  'Preview build': 'Versione di anteprima', 'Language': 'Lingua',
  'QloudUI: your dream desktop, minus the hours of tweaking': 'QloudUI: il desktop dei tuoi sogni, senza ore passate a configurare',
  'Pick a free modern template, or describe what you want and the AI agent builds your desktop for you.': "Scegli un modello moderno e gratuito, oppure descrivi cosa vuoi e l'agente IA costruisce il tuo desktop per te.",
  // set from script
  'Opens in your browser on your Windows PC': 'Si apre nel browser del tuo PC Windows', 'Opens in your browser on your Mac': 'Si apre nel browser del tuo Mac',
  'Opens in your browser on your iPhone or iPad': 'Si apre nel browser del tuo iPhone o iPad', 'Opens in your browser on your Android phone': 'Si apre nel browser del tuo telefono Android',
  'Your device': 'Il tuo dispositivo',
  'The Discord invite is coming soon.': "L'invito al Discord arriverà presto.",
  'For coding': 'Per programmare', 'For writing': 'Per scrivere', 'For music and chill': 'Per musica e relax', 'For deep focus': 'Per la massima concentrazione',
  'For studying': 'Per studiare', 'For gaming': 'Per giocare', 'For coding after dark': 'Per programmare di sera', 'Free': 'Gratis', 'Paper': 'Carta',
  'Rainy Night': 'Notte di pioggia', 'Deep Ocean': 'Oceano profondo', 'Golden Hour': "Ora d'oro", 'Forest': 'Foresta', 'Neon Grid': 'Griglia neon', 'Late Café': 'Caffè serale', 'Nebula': 'Nebulosa',
  'rain 14°': 'pioggia 14°', 'Sunday 6 December': 'domenica 6 dicembre',
  'Hi. Describe the desktop you want and I will build it in the preview.': "Ciao. Descrivi il desktop che vuoi e lo costruisco nell'anteprima.",
  'Cozy rainy night': 'Notte di pioggia', 'Bright and minimal': 'Chiaro e minimale', 'Neon city in columns': 'Città neon in colonne', 'Forest, focus on music': 'Foresta, musica in primo piano',
  'Warm sunset in columns, music in front': 'Tramonto caldo in colonne, musica in primo piano',
  'I can change the look, the layout or which app is in front. Try “warm sunset, columns”.': "Posso cambiare l'aspetto, la disposizione o l'app in primo piano. Prova con “tramonto caldo, colonne”.",
  'theme “{name}”': 'tema “{name}”', '{x} layout': 'disposizione {x}', '{x} in front': '{x} in primo piano',
  'columns': 'a colonne', 'monocle': 'a schermo singolo', 'float': 'a finestre libere', 'dwindle': 'a mosaico', 'terminal': 'terminale', 'notes': 'note', 'music': 'musica',
  'Done: {list}. Look at the preview.': "Fatto: {list}. Guarda l'anteprima.", ' and ': ' e ', 'Demo reply, scripted': 'Risposta di prova, scritta in anticipo', 'Typing…': 'Sto scrivendo…',
  'Hi. Ask me about the templates, the agent, or where your data lives.': "Ciao. Chiedimi dei modelli, dell'agente o di dove stanno i tuoi dati.",
  'I answer from the FAQ on this page. In the app, the agent runs on a built-in planner by default, and a Claude-powered mode is in testing.': "Rispondo in base alle FAQ di questa pagina. Nell'app l'agente usa di base un pianificatore integrato, e una modalità basata su Claude è in prova.",
  'There are {n}: {names}. {a}': 'Sono {n}: {names}. {a}',
  'Open the app at <a href="/app/">/app</a>. Press Ctrl+Space (Option+Space on a Mac) and describe the desktop you want.': 'Apri l\'app su <a href="/app/">/app</a>. Premi Ctrl+Spazio (Opzione+Spazio su Mac) e descrivi il desktop che vuoi.',
  "I don't know that one yet. Try asking about templates, the agent, your data or the price. For anything else, the team answers in the Discord.": 'Questa ancora non la so. Prova a chiedere dei modelli, dell\'agente, dei tuoi dati o del prezzo. Per tutto il resto risponde il team nel Discord.',
  "Hi, I'm the {brand} cloud. Ask me anything about the app.": "Ciao, sono la nuvola di {brand}. Chiedimi pure qualsiasi cosa sull'app.",
  'Hi! Ask me anything': 'Ciao! Chiedimi pure',
  'Concept: {name} on a Windows PC and a Mac': 'Immagine di concetto: {name} su un PC Windows e un Mac',
  'Inside the app.': 'Dentro l\'app.',
  'Real screens from the <span data-brand></span> app. Pick a page to see what it does.': 'Schermate vere dell\'app <span data-brand></span>. Scegli una pagina per vedere cosa fa.',
  'App pages': 'Pagine dell\'app',
  'Quick edit': 'Modifica rapida',
  'Qloudy Agent': 'Qloudy Agent',
  'Apply to my PC': 'Applica al mio PC',
  'Choose whether the theme is for Windows or a Mac, see the theme you are working on, and start from a template.': 'Scegli se il tema è per Windows o per un Mac, guarda il tema su cui stai lavorando e parti da un modello.',
  'Change the accent, wallpaper, dock and clock, and watch the preview follow.': 'Cambia colore principale, sfondo, dock e orologio, e guarda l\'anteprima seguirti.',
  'Click any part of the desktop and edit it in the inspector. Every change can be undone.': 'Clicca qualsiasi parte del desktop e modificala nell\'ispettore. Ogni modifica si può annullare.',
  'Type a short request such as "dock on the left" and the cloud makes the change. Out of the box it runs on your computer.': 'Scrivi una richiesta breve come "dock on the left" e la nuvola fa la modifica. Di base funziona sul tuo computer.',
  'See what will change on your computer before you press Apply.': 'Guarda cosa cambierà sul tuo computer prima di premere Applica.',
  'The Dashboard: a Windows and a Mac preview of the Midnight City theme': 'La Dashboard: anteprima Windows e Mac del tema Midnight City',
  'Quick edit: the desktop preview next to the template, accent and wallpaper settings': 'Modifica rapida: l\'anteprima del desktop accanto alle impostazioni di modello, colore e sfondo',
  'Studio: the dock is selected on the preview and its settings are open on the right': 'Studio: il dock è selezionato nell\'anteprima e le sue impostazioni sono aperte a destra',
  'Qloudy Agent: the chat box and mood buttons next to the desktop preview': 'Qloudy Agent: la chat e i pulsanti d\'umore accanto all\'anteprima del desktop',
  'Apply to my PC: the wallpaper preview and a list of what changes on this PC': 'Applica al mio PC: l\'anteprima dello sfondo e l\'elenco di cosa cambia su questo PC',
  'A desktop in the Midnight City template': 'Un desktop con il modello Midnight City', 'A desktop in the {name} template': 'Un desktop con il modello {name}',
  '7 templates': '7 modelli', 'All free': 'Tutti gratis', 'Try it in your browser': 'Provalo nel browser', 'Nothing to install': 'Niente da installare',
  'Undo built in': 'Annullamento incluso', 'Every change can be undone': 'Ogni modifica si può annullare', 'Windows and Mac': 'Windows e Mac', 'Planned for both': 'In programma per entrambi',
  'You look at your': 'Guardi il tuo', 'all day.': 'tutto il giorno.', 'Make it beautiful.': 'Rendilo bello.',
  'Pick one of seven free templates, or type what you want, like “dock on the left”, and the whole desktop follows.': 'Scegli uno dei sette modelli gratuiti, o scrivi cosa vuoi, come “dock a sinistra”, e tutto il desktop si adegua.',
  'Try a template': 'Prova un modello',
  'cozy rainy night, coding': 'notte di pioggia, a programmare', 'pink clouds, time to write': 'nuvole rosa, si scrive', 'warm room, lo-fi playing': 'stanza calda, lo-fi in sottofondo',
  'ink painting, deep focus': 'pittura a inchiostro, concentrazione', 'quiet dawn, exam week': 'alba tranquilla, settimana di esami', 'neon green, game night': 'verde neon, serata di gioco', 'soft mocha, late-night code': 'moka morbido, codice a notte fonda', 'Free, no account needed.': 'Gratis, senza account.',
  'Describe your desktop. Watch it change.': 'Descrivi il tuo desktop. Guardalo cambiare.',
  'Start from one of seven free templates, or type what you want, like “dock on the left”, and the preview follows.': 'Parti da uno dei sette modelli gratuiti, oppure scrivi cosa vuoi, per esempio “dock on the left”, e l\'anteprima ti segue.',
  '{name} on every device': '{name} su ogni dispositivo',
};

/* ---------- language and device: detected, never asked ----------
   Language: first of navigator.languages we support (English, Italian), else English; the EN/IT switch in the footer overrides it
   and is remembered. Device: same rules as /onboard.js detect(); ?device=windows|macos|ios|android|none forces one for testing. */
const LANGS = ['en', 'it'];
let stored = null; try { stored = localStorage.getItem('crackedui-lang'); } catch { /* private mode: detection only */ }
const LANG = LANGS.includes(stored) ? stored
  : (navigator.languages?.length ? navigator.languages : [navigator.language || 'en']).map((l) => String(l).slice(0, 2).toLowerCase()).find((l) => LANGS.includes(l)) || 'en';
const T = (en, vars = {}) => (LANG === 'it' && IT[en] || en).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
function detectDevice() {
  const forced = new URLSearchParams(location.search).get('device');
  if (forced) return ['windows', 'macos', 'ios', 'android'].includes(forced) ? forced : null;
  const ua = navigator.userAgent, p = navigator.userAgentData?.platform || navigator.platform || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua) || (/mac/i.test(p) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/mac/i.test(p)) return 'macos';
  if (/win/i.test(p)) return 'windows';
  return null; // Linux, ChromeOS and the rest: the neutral page
}
const DEVICE = detectDevice();
document.documentElement.lang = LANG;
if (DEVICE) document.documentElement.dataset.os = DEVICE;
if (LANG === 'it') { // English stays exactly as written in the HTML; Italian is looked up by the English text
  const tr = (v) => IT[v.trim()] ? v.replace(v.trim(), IT[v.trim()]) : v;
  const brandOnly = (el) => [...el.children].every((c) => c.hasAttribute('data-brand'));
  $$('body *').forEach((el) => {
    if (!el.children.length || !el.querySelector('[data-brand]') || !brandOnly(el)) return;
    const key = el.innerHTML.replace(/data-brand=""/g, 'data-brand').trim(); // the browser writes the empty attribute as data-brand=""
    if (IT[key]) { el.innerHTML = el.innerHTML.replace(/data-brand=""/g, 'data-brand').replace(key, IT[key]); el.dataset.tr = ''; }
  });
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest('[data-tr],script') && IT[n.nodeValue.trim()]) n.nodeValue = tr(n.nodeValue);
  $$('[aria-label],[placeholder],[alt]').forEach((el) => ['aria-label', 'placeholder', 'alt'].forEach((a) => { const v = el.getAttribute(a); if (v && IT[v]) el.setAttribute(a, IT[v]); }));
  document.title = IT[document.title] || document.title;
  const md = $('meta[name="description"]'); if (md && IT[md.content]) md.content = IT[md.content];
}
$$('.lang button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)); b.addEventListener('click', () => { try { localStorage.setItem('crackedui-lang', b.dataset.lang); } catch { /* keep going */ } location.reload(); }); });
// the Windows PC has no Option key
if (DEVICE === 'windows') $$('.cell p').forEach((p) => { p.textContent = p.textContent.replace('Option Space', 'Ctrl Space').replace('Opzione Spazio', 'Ctrl Spazio'); });
// a short line under the main call to action names the visitor's device
{ const line = { windows: 'Opens in your browser on your Windows PC', macos: 'Opens in your browser on your Mac', ios: 'Opens in your browser on your iPhone or iPad', android: 'Opens in your browser on your Android phone' }[DEVICE];
  const row = $('.hero .cta-row'); if (line && row) { const p = document.createElement('p'); p.className = 'os-line'; p.textContent = `${T('Free, no account needed.')} ${T(line)}`; row.after(p); } }

/* ---------- brand + Discord ---------- */
$$('[data-brand]').forEach((el) => { el.textContent = BRAND; });
$$('[data-discord]').forEach((a) => {
  if (DISCORD_URL) { a.href = DISCORD_URL; a.target = '_blank'; a.rel = 'noopener'; return; }
  a.addEventListener('click', (e) => { e.preventDefault(); toast(T('The Discord invite is coming soon.')); });
});


/* ---------- the cloud (same drawing as the app icon: frosted puffs, pill eyes cut out) ---------- */
const PUFFS = '<rect x="262" y="520" width="500" height="250" rx="125"/><circle cx="382" cy="530" r="132"/><circle cx="522" cy="452" r="170"/><circle cx="664" cy="530" r="134"/><circle cx="304" cy="640" r="112"/><circle cx="728" cy="644" r="108"/>';
let cloudN = 0;
function cloudSVG(kind) {
  const u = `cl${++cloudN}`, tile = kind === 'tile';
  // small tiles get bigger eyes so they still read at 28-30 px
  const eyes = tile
    ? '<rect x="418" y="500" width="70" height="140" rx="35"/><rect x="536" y="500" width="70" height="140" rx="35"/>'
    : '<rect x="432" y="510" width="48" height="112" rx="24"/><rect x="546" y="510" width="48" height="112" rx="24"/>';
  return `<svg viewBox="0 0 1024 1024" aria-hidden="true" focusable="false"><defs>
${tile ? `<linearGradient id="${u}bg" x1=".2" y1="1" x2=".8" y2="0"><stop offset="0" stop-color="#1E6BFF"/><stop offset="1" stop-color="#7AD7FF"/></linearGradient>
<radialGradient id="${u}sp" cx=".78" cy=".18" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="${u}t"><rect width="1024" height="1024" rx="230"/></clipPath>` : ''}
<linearGradient id="${u}b" x1=".2" y1=".1" x2=".85" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfe0ff"/></linearGradient>
<mask id="${u}m"><rect width="1024" height="1024" fill="#fff"/>${tile ? `<g class="eyes" fill="#000">${eyes}</g>` : ''}</mask>
<filter id="${u}f" x="-20%" y="-20%" width="140%" height="140%">
<feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
<feGaussianBlur in="inv" stdDeviation="20" result="invb"/>
<feOffset in="invb" dx="-16" dy="-22" result="sh"/><feComposite in="sh" in2="SourceAlpha" operator="in" result="shIn"/>
<feFlood flood-color="#1c46c9" flood-opacity=".42"/><feComposite in2="shIn" operator="in" result="shade"/>
<feOffset in="invb" dx="12" dy="16" result="hl"/><feComposite in="hl" in2="SourceAlpha" operator="in" result="hlIn"/>
<feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="hlIn" operator="in" result="hilite"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="hilite"/></feMerge></filter>
<filter id="${u}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter>
</defs><g${tile ? ` clip-path="url(#${u}t)"` : ''}>
${tile ? `<rect width="1024" height="1024" fill="url(#${u}bg)"/><rect width="1024" height="1024" fill="url(#${u}sp)"/>` : ''}
<g fill="#fff" opacity=".38" filter="url(#${u}g)">${PUFFS}</g>
<g opacity=".95"><g filter="url(#${u}f)"><g mask="url(#${u}m)" fill="url(#${u}b)">${PUFFS}</g></g></g>
</g></svg>${tile ? '' : `<svg class="cloud-eyes" viewBox="0 0 1024 1024" aria-hidden="true" focusable="false"><defs>
<linearGradient id="${u}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc0ff"/><stop offset="1" stop-color="#3a7bff"/></linearGradient></defs>
<g class="eyes" fill="url(#${u}e)">${eyes}</g></svg>`}`; // eyes in their own layer: moving them never re-runs the body's blur filters
}
$$('.cloud[data-cloud]').forEach((el) => { el.innerHTML = cloudSVG(el.dataset.cloud); });

/* The flying cloud is drawn once into a bitmap (body + soft shadow): scaling, stretching and tilting a bitmap is pure GPU work,
   while the live SVG re-runs two large blur filters whenever its size changes (measured: an ~890 ms first frame). Eyes stay live SVG. */
async function bakeCloud(el, px = 1024, sh = { a: 0.26, blur: 0.06, y: 0.05 }) {
  const svg = $('svg:not(.cloud-eyes)', el);
  try {
    const xml = new XMLSerializer().serializeToString(svg).replace('<svg ', `<svg width="${px}" height="${px}" xmlns="http://www.w3.org/2000/svg" `);
    const src = new Image(); src.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`; await src.decode();
    const c = document.createElement('canvas'); c.width = c.height = px;
    const g = c.getContext('2d'); g.shadowColor = `rgba(37, 99, 235, ${sh.a})`; g.shadowBlur = px * sh.blur; g.shadowOffsetY = px * sh.y;
    g.drawImage(src, 0, 0, px, px);
    const url = URL.createObjectURL(await new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j()), 'image/png')));
    const img = new Image(); img.className = 'cloud-baked'; img.alt = ''; img.src = url; await img.decode();
    svg.replaceWith(img); el.classList.add('is-baked');
  } catch { /* shortcut: if the browser refuses to draw the SVG (old Safari taints it), the live SVG stays */ }
}
const dockCloud = $('.cloud-dock');
(window.requestIdleCallback || setTimeout)(async () => { // one at a time, so no single long task right after load
  const big = { a: 0.22, blur: 0.075, y: 0.062 }; // matches the old drop-shadow(0 34px 40px) at the hero's size
  if (dockCloud) await bakeCloud(dockCloud);
  for (const el of $$('.cloud-hero, .cloud-final')) await bakeCloud(el, 1024, big);
  const perch = $('.cloud-perch'); if (perch) await bakeCloud(perch, 512);
});

/* ---------- eyes that follow the pointer, with a blink ----------
   One rAF loop that runs only while something is still moving, and only for clouds on screen. */
(() => {
  const watchers = $$('.cloud[data-eyes]').map((el) => ({ el, g: $('.eyes', el), x: -14, y: 6, tx: -14, ty: 6, s: 1, blinkAt: 0, visible: false }));
  if (!watchers.length) return;
  const paint = (w) => w.g.setAttribute('transform', `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) translate(513 566) scale(1 ${w.s.toFixed(3)}) translate(-513 -566)`);
  watchers.forEach(paint);
  if (RM()) return; // reduced motion: eyes stay still, no blinking

  const io = new IntersectionObserver((es) => es.forEach((e) => { const w = watchers.find((v) => v.el === e.target); if (w) w.visible = e.isIntersecting; }));
  watchers.forEach((w) => io.observe(w.el));

  let px = null, py = null, raf = 0;
  const now = () => performance.now();
  const schedule = (w) => { w.blinkAt = now() + 2600 + Math.random() * 3900; };
  watchers.forEach(schedule);

  function aim() {
    if (px === null) return;
    for (const w of watchers) {
      if (!w.visible) continue;
      const r = w.el.getBoundingClientRect();
      const dx = px - (r.left + r.width * 0.5), dy = py - (r.top + r.height * 0.553);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(120, r.width * 0.9));
      w.tx = (dx / d) * 34 * k; w.ty = (dy / d) * 24 * k;
    }
  }
  function frame(t) {
    let busy = false;
    for (const w of watchers) {
      if (!w.visible) continue;
      w.x += (w.tx - w.x) * 0.18; w.y += (w.ty - w.y) * 0.18;
      if (Math.abs(w.tx - w.x) > 0.05 || Math.abs(w.ty - w.y) > 0.05) busy = true;
      const p = (t - w.blinkAt) / 180; // 0..1 while blinking
      if (p >= 0 && p <= 1) { w.s = 1 - 0.9 * Math.sin(Math.PI * p); busy = true; }
      else if (p > 1) { w.s = 1; schedule(w); }
      paint(w);
    }
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; aim(); kick(); }, { passive: true });
  addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; aim(); kick(); }, { passive: true });
  // touch screens have no hover: the eyes glance the way you scroll, then settle back. No layout reads here.
  if (matchMedia('(hover: none)').matches) {
    let lastY = scrollY, settle = 0;
    addEventListener('scroll', () => {
      const dy = scrollY - lastY; lastY = scrollY;
      if (!dy) return;
      for (const w of watchers) { w.tx = -4; w.ty = dy > 0 ? 24 : -18; }
      kick(); clearTimeout(settle);
      settle = setTimeout(() => { for (const w of watchers) { w.tx = -14; w.ty = 6; } kick(); }, 450);
    }, { passive: true });
  }
  // blinks need a tick even when the pointer is still; one cheap timer, no loop while idle
  setInterval(() => { if (!document.hidden && watchers.some((w) => w.visible && now() >= w.blinkAt)) kick(); }, 500);
})();

/* ---------- themes (free templates) ---------- */
// The real templates: names, wallpapers and colours come from the same theme files the desktop app applies
// (templates.js, generated by scripts/sync-templates.mjs). STAGE only says how this page's demo preview dresses each one
// (its use, bar, widget, window layout and app order), which a theme file doesn't describe. Its order is the display order.
const STAGE = {
  'midnight-city': { use: T('For coding'), bar: 'pill', widget: 'stats', layout: 'code', order: ['terminal', 'notes', 'music'] },
  'cloud-nine': { use: T('For writing'), bar: 'pill', widget: 'clock', layout: 'center', order: ['notes', 'music', 'terminal'] },
  'lofi-room': { use: T('For music and chill'), bar: 'full', widget: 'music', layout: 'float', order: ['music', 'notes', 'terminal'] },
  'ink-paper': { use: T('For deep focus'), bar: 'minimal', widget: 'thin', layout: 'half', order: ['notes', 'terminal', 'music'] },
  'study-os': { use: T('For studying'), bar: 'pill', widget: 'clock', layout: 'columns', order: ['notes', 'terminal', 'music'] },
  arena: { use: T('For gaming'), bar: 'full', widget: 'stats', layout: 'monocle', order: ['terminal', 'music', 'notes'] },
  // the palette many code editors already use, so the app suggests it for coding in the dark; its bar is separate pills, as in the theme
  'catppuccin-mocha': { use: T('For coding after dark'), bar: 'pill', widget: 'stats', layout: 'dwindle', order: ['terminal', 'notes', 'music'] },
};
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// a template with no STAGE entry is left out (a warning, not a broken page); so is everything if templates.js failed to load
const THEMES = Object.fromEntries((window.CRACKEDUI_TEMPLATES || []).filter((t) => STAGE[t.metadata.id] || console.warn(`landing: no STAGE entry for template "${t.metadata.id}"`)).map((t) => {
  const c = t.designTokens.color, wall = t.assets.find((a) => a.id === t.displays[0].wallpaper.asset);
  return [t.metadata.id, { ...STAGE[t.metadata.id], name: t.metadata.name, wall: `/assets/wall-${wall.file.replace(/\.jpg$/, '')}.webp`, mid: `/assets/mid-${wall.file.replace(/\.jpg$/, '')}.webp`, accent: c.accent,
    on: lum(c.accent) > 0.45 ? '#0b0d10' : '#ffffff', g: [c.surface, c.background, c.surface], base: c.background, win: c.surface, text: c.text, light: lum(c.background) > 0.5 }];
}).sort(([a], [b]) => Object.keys(STAGE).indexOf(a) - Object.keys(STAGE).indexOf(b)));
const PAPER = { name: T('Paper'), accent: '#2f6bff', on: '#ffffff', g: ['#ffffff', '#dde5f0', '#d6e0ee'], base: '#e9ecef', win: '#fbfbfc', text: '#14171c', light: true };
const STOCK = { name: T('Stock'), accent: '#8a93a6', on: '#0b0d10', g: ['#262a33', '#24282f', '#1b1f26'], base: '#0b0c0f', win: '#14161b', text: '#e6e8ec' };
// a mini desktop that draws the template's own setup: wallpaper art, layout, apps
const THUMB_RECTS = { // x, y, w, h in percent of the thumbnail, in the template's app order
  dwindle: [[4, 15, 54, 64], [60, 15, 36, 31], [60, 48, 36, 31]],
  monocle: [[16, 15, 68, 64]],
  center: [[26, 40, 48, 42]],
  code: [[4, 30, 54, 50], [61, 46, 35, 34]],
  half: [[4, 15, 44, 64]],
  float: [[8, 22, 50, 48], [46, 14, 42, 36], [34, 48, 38, 30]],
  columns: [[4, 15, 29.3, 64], [35.3, 15, 29.3, 64], [66.7, 15, 29.3, 64]],
};
const APP_BODY = {
  terminal: '<i class="t-acc"></i><i></i><i class="short"></i><i></i>',
  notes: '<i class="h"></i><i></i><i></i><i class="short"></i>',
  music: '<span class="art-sq"></span><i></i><i class="short"></i>',
};
// a widget keeps its strip (the big clock and the status chips at the top, the music card at the bottom): windows that
// would reach into it are squeezed, all together so the tiling keeps its shape, into the space the widget leaves
// (only when a window reaches the widget's side of the screen: a half layout on the left keeps its height under a clock on the right)
const clear = (rects, room) => {
  if (!room) return rects;
  const [lo, hi, left, right] = room;
  if (!rects.some(([x, , w]) => x < right && x + w > left)) return rects;
  const top = Math.min(...rects.map((r) => r[1])), bottom = Math.max(...rects.map((r) => r[1] + r[3]));
  const a = Math.max(top, lo), b = Math.min(bottom, hi), k = (b - a) / (bottom - top);
  return k <= 0 || (k === 1 && a === top) ? rects : rects.map(([x, y, w, h]) => [x, a + (y - top) * k, w, h * k]); // k <= 0: no room left, leave them be
};
// the room each widget leaves the windows: [from, to] in % of the height, then the widget's [left, right] in % of the width.
// Thumbnails also sit on the device section's 16:9 screens, where the widgets take a bigger share of the height
const ROOM = {
  thumb: { clock: [36, 100, 25, 75], stats: [24, 100, 66, 100], thin: [36, 100, 60, 100], music: [0, 61, 0, 30] },
  preview: { clock: [29, 100, 30, 70], stats: [15, 100, 70, 100], thin: [31, 100, 60, 100], music: [0, 72, 0, 25] },
};
const thumb = (t, img = t.mid) => { // img: 640 px for cards (all of them sit in the page at once), the full wallpaper for big screens
  const rects = clear(THUMB_RECTS[t.layout] || THUMB_RECTS.dwindle, ROOM.thumb[t.widget]);
  const wins = rects.map((r, i) => { const app = (t.order || ['terminal', 'notes', 'music'])[i];
    return `<span class="w app-${app}${i === 0 ? ' w1' : ''}" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%">${APP_BODY[app]}</span>`; }).join('');
  const bg = img ? `url(${img}) center / cover` : swatch(t);
  const widget = { clock: `<span class="wg wg-clock">21:40<small>${T('Sunday 6 December')}</small></span>`, thin: '<span class="wg wg-thin">21:40</span>',
    music: '<span class="wg wg-music"><span class="art-sq"></span><span class="bars"><b></b><b></b><b></b><b></b><b></b><b></b></span></span>', stats: '<span class="wg wg-stats">cpu 12% · rain 14°</span>' }[t.widget] || '';
  return `<span class="sw${t.light ? ' light' : ''}" data-bar="${t.bar || 'full'}" style="background:${bg};--win:${t.win};--acc:${t.accent};--txt:${t.text}">
  <span class="tb"><b></b><b></b><b></b></span>${widget}${wins}
  <span class="dk"><b></b><b></b><b></b><b></b><b></b></span></span>`;
};
const swatch = (t) => `radial-gradient(60% 80% at 20% 20%, ${t.g[0]}, transparent 65%), radial-gradient(60% 80% at 85% 30%, ${t.g[1]}, transparent 65%), radial-gradient(70% 70% at 50% 110%, ${t.g[2]}, transparent 60%), ${t.base}`;

const preview = $('#preview');
let current = 'midnight-city';
let themed = false;
function fadeWall() { // freeze the current wallpaper in a copy above the live one and fade the copy out: one cheap opacity animation
  const wall = $('.pv-wall', preview); if (!wall || RM()) return;
  const copy = wall.cloneNode(true); copy.classList.add('pv-wall-old');
  [[wall, copy], [$('.art', wall), $('.art', copy)]].forEach(([from, to]) => { if (!from || !to) return; const cs = getComputedStyle(from);
    for (const k of ['background-image', 'background-color', 'background-size', 'background-position', 'opacity']) to.style.setProperty(k, cs.getPropertyValue(k)); to.style.transition = 'none'; });
  wall.after(copy);
  copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }).onfinish = () => copy.remove();
}
function applyTheme(t, label) { // theme colours live on the preview only; the page keeps its own palette
  if (themed) fadeWall(); themed = true;
  const s = preview.style;
  s.setProperty('--accent', t.accent); s.setProperty('--on-accent', t.on);
  ['--g1', '--g2', '--g3'].forEach((k, i) => s.setProperty(k, t.g[i]));
  s.setProperty('--base', t.base); s.setProperty('--pv-win', t.win); s.setProperty('--pv-text', t.text);
  preview.classList.toggle('light', !!t.light);
  preview.dataset.art = t.art || '';
  preview.dataset.bar = t.bar || 'full';
  preview.style.setProperty('--wall', t.wall ? `url(${t.wall})` : 'none');
  const wg = $('.pv-widgets'), time = new Date().toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' });
  const day = new Date().toLocaleDateString(LANG, { weekday: 'long', day: 'numeric', month: 'long' });
  wg.dataset.kind = t.widget || '';
  wg.innerHTML = { clock: `<div class="w-clock">${time}<small>${day}</small></div>`, thin: `<div class="w-thin">${time}<small>${day}</small></div>`,
    music: '<div class="w-music"><span class="art-sq"></span><span><b>Golden Hour</b><small>lo-fi radio</small></span><span class="bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>',
    stats: `<div class="w-stats"><span>cpu 12%</span><span>ram 41%</span><span>${T('rain 14°')}</span></div>` }[t.widget] || '';
  $('#pv-chip').textContent = label || (t.use ? `${t.name}, ${t.use.toLowerCase()}` : t.name);
}
function syncRadios(id) { // id = null when the agent made a custom theme
  if (id) current = id;
  $$('.theme').forEach((b) => { b.setAttribute('aria-checked', String(b.dataset.id === id)); b.tabIndex = b.dataset.id === current ? 0 : -1; });
}
function pickTheme(id) { const t = THEMES[id]; applyTheme(t); syncRadios(id); layout = t.layout; order = [...t.order]; placeWindows(); }

const themesEl = $('.themes');
themesEl.innerHTML = Object.entries(THEMES).map(([id, t]) => `
  <button class="theme" role="radio" data-id="${id}" aria-checked="false" tabindex="-1" style="--acc:${t.accent}">
    ${thumb(t)}
    <span class="meta"><span class="nm"><i class="dot"></i>${t.name}<em>${t.use}</em></span><small>${T('Free')}</small></span>
  </button>`).join('');
themesEl.addEventListener('click', (e) => { const b = e.target.closest('.theme'); if (b) { pickTheme(b.dataset.id); story.touched.template = true; } });
themesEl.addEventListener('keydown', (e) => {
  const ids = Object.keys(THEMES), i = ids.indexOf(current);
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  const next = e.key === 'Home' ? ids[0] : e.key === 'End' ? ids.at(-1) : ids[(i + d + ids.length) % ids.length];
  pickTheme(next); story.touched.template = true;
  $(`.theme[data-id="${next}"]`).focus();
});

/* fanned template cards in the "Free modern templates" card */
const fan = $('.fan');
if (fan) {
  const spots = [[6, 46, -8], [26, 36, -3], [45, 36, 3], [63, 46, 8]];
  fan.innerHTML = Object.values(THEMES).slice(0, spots.length).map((t, i) => { const [l, top, r] = spots[i]; return `<i style="left:${l}%;top:${top}px;--r:${r}deg;z-index:${i === 1 || i === 2 ? 5 : 3}">${thumb(t)}</i>`; }).join('');
}

/* ---------- preview window layouts (percent of the preview) ---------- */
const A = { x: 1.2, y: 8.6, w: 97.6, h: 77, g: 1.2 };
const LAYOUTS = {
  code: (o) => ({ [o[0]]: [A.x, 24, 56, 62], [o[1]]: [59.5, 42, 39, 44], [o[2]]: [59.5, 42, 39, 44] }),
  center: (o) => ({ [o[0]]: [25, 40, 50, 44], [o[1]]: [25, 40, 50, 44], [o[2]]: [25, 40, 50, 44] }),
  half: (o) => ({ [o[0]]: [A.x, A.y, 45, A.h], [o[1]]: [A.x, A.y, 45, A.h], [o[2]]: [A.x, A.y, 45, A.h] }),
  dwindle: (o) => { const w = (A.w - A.g) / 2, h = (A.h - A.g) / 2; return { [o[0]]: [A.x, A.y, w, A.h], [o[1]]: [A.x + w + A.g, A.y, w, h], [o[2]]: [A.x + w + A.g, A.y + h + A.g, w, h] }; },
  columns: (o) => { const w = (A.w - 2 * A.g) / 3; return Object.fromEntries(o.map((id, i) => [id, [A.x + i * (w + A.g), A.y, w, A.h]])); },
  monocle: (o) => Object.fromEntries(o.map((id) => [id, [A.x, A.y, A.w, A.h]])),
  float: (o) => ({ [o[0]]: [6, 13, 52, 52], [o[1]]: [48, 20, 40, 44], [o[2]]: [24, 46, 46, 34] }),
};
let layout = 'float', order = ['terminal', 'notes', 'music'];
let placed = false;
function placeWindows() {
  const box = LAYOUTS[layout](order), fit = clear(order.map((id) => box[id]), ROOM.preview[$('.pv-widgets').dataset.kind]);
  const rects = Object.fromEntries(order.map((id, i) => [id, fit[i]])), wins = order.map((id) => $(`.pv-win[data-app="${id}"]`));
  const flip = placed && !RM(), before = flip ? wins.map((w) => w.getBoundingClientRect()) : null;
  if (flip) wins.forEach((w) => w.getAnimations({ subtree: true }).forEach((x) => { if (x.id === 'flip') x.cancel(); })); // fast switches: start from where it is, not from a stale offset
  placed = true;
  order.forEach((id, i) => {
    const el = $(`.pv-win[data-app="${id}"]`), [x, y, w, h] = rects[id];
    Object.assign(el.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: ['monocle', 'center', 'half'].includes(layout) ? (i === 0 ? 3 : 1) : 2 + i });
    el.classList.toggle('focused', i === 0);
    el.style.opacity = ((layout === 'monocle' || layout === 'center' || layout === 'half') && i !== 0) || (layout === 'code' && i === 2) ? '0' : '1';
  });
  $('.pv-title').textContent = T({ terminal: 'Terminal', notes: 'Notes', music: 'Music' }[order[0]]);
  if (!flip) return;
  // FLIP: windows jump to their new box, then a transform carries them from the old box to it (no layout per frame)
  wins.forEach((w, i) => {
    const a = before[i], b = w.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const dx = a.left - b.left, dy = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) return;
    // follow the spring sample by sample: the window scales, its contents scale back by the inverse, so text clips like a real resize instead of squashing
    const fr = SPRING_PTS.map((p, k) => { const q = 1 - p, x = sx + (1 - sx) * p, y = sy + (1 - sy) * p;
      return { offset: k / (SPRING_PTS.length - 1), win: `translate(${dx * q}px, ${dy * q}px) scale(${x}, ${y})`, kid: `scale(${1 / x}, ${1 / y})` }; });
    const t = { duration: SPRING.duration, easing: 'linear', id: 'flip' };
    w.animate(fr.map((f) => ({ offset: f.offset, transform: f.win })), t);
    for (const kid of w.children) { kid.style.transformOrigin = '0 0'; kid.animate(fr.map((f) => ({ offset: f.offset, transform: f.kid })), t); }
  });
}

/* ---------- AI agent chat demo (scripted) ---------- */
const W = (words) => new RegExp(`\\b(?:${words})(?:s|es|y)?\\b`); // whole words: “lighthouse” is not “light”
const PALETTES = [
  [W('rain|storm|fog|mist|grey|gray|pioggia|temporale|nebbia|grigio'), { name: T('Rainy Night'), accent: '#8fb8ff', on: '#0b1630', g: ['#1c2a44', '#2b3c5a', '#3a4a66'], base: '#05080d', win: '#0b0f15', text: '#eef1f6' }],
  [W('ocean|sea|wave|beach|blue|oceano|mare|onda|onde|spiaggia|blu'), { name: T('Deep Ocean'), accent: '#4cc9f0', on: '#04202b', g: ['#0b4f7a', '#1d7fa8', '#13a3a0'], base: '#03101c', win: '#0a1420', text: '#eef1f6' }],
  [W('sunset|warm|orange|golden|autumn|tramonto|caldo|arancione|dorato|autunno'), { name: T('Golden Hour'), accent: '#ffb347', on: '#2b1700', g: ['#c2541f', '#8f2d56', '#e07a24'], base: '#170b07', win: '#140c09', text: '#eef1f6' }],
  [W('forest|green|nature|moss|jungle|foresta|bosco|verde|natura|muschio|giungla'), { name: T('Forest'), accent: '#b2e872', on: '#142106', g: ['#1f5634', '#5e7f22', '#0f4241'], base: '#060d09', win: '#0c120e', text: '#eef1f6' }],
  [W('neon|cyber|city|synth|night club|sintetico|discoteca'), { name: T('Neon Grid'), accent: '#ff2bd6', on: '#2a0022', g: ['#5b12c9', '#c3179f', '#0089a8'], base: '#07020f', win: '#0a0612', text: '#eef1f6' }],
  [W('minimal|clean|white|bright|light|paper|minimale|minimalista|pulito|bianco|chiaro|luminoso|carta'), PAPER],
  [W('pink|rose|blossom|pastel|candy|rosa|fiori|pastello|caramella'), THEMES['cloud-nine']],
  [W('coffee|cozy|cosy|cafe|wood|accogliente|legno'), { name: T('Late Café'), accent: '#e0a96d', on: '#2a1606', g: ['#5a3420', '#8a5a36', '#a8743f'], base: '#140c07', win: '#140d08', text: '#eef1f6' }],
  [W('space|galaxy|star|nebula|dark|midnight|spazio|galassia|stella|stelle|nebulosa|scuro|buio|mezzanotte'), { name: T('Nebula'), accent: '#b49cff', on: '#1a1040', g: ['#2a1a5e', '#5b2a86', '#7a3fa0'], base: '#04030b', win: '#09080f', text: '#eef1f6' }],
];
function hueTheme(text) {
  let h = 0; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360, hsl = (dh, s, l) => `hsl(${(hue + dh + 360) % 360} ${s}% ${l}%)`;
  const name = text.replace(/[^\p{L} ]/gu, '').split(/\s+/).filter((w) => w.length > 3 && !/^(make|feel|like|with|that|this|want|look|style|theme|desktop|please|give|some|more|focus|notes|music|quiet)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Custom';
  return { name, accent: hsl(0, 85, 66), on: '#0b0d10', g: [hsl(0, 60, 28), hsl(40, 55, 32), hsl(-50, 50, 22)], base: hsl(0, 40, 5), win: hsl(0, 22, 7), text: '#eef1f6' };
}
let agentLook = null; // what the agent last built, restored when the reader scrolls back to step 3
function plan(text) {
  const p = text.toLowerCase(), done = [];
  const pal = PALETTES.find(([re]) => re.test(p));
  const asksLayoutOrApp = /column|colonn|side by side|affiancat|focus|monocle|concentrazione|\bzen\b|one window|una finestra|full ?screen|schermo intero|\bfloat|fluttuant|\bfreeform\b|\btil(e|ed|ing)\b|mosaico|spiral|music|musica|\bsong|canzone|lofi|\bnotes?\b|appunti|\bwrit(e|ing)\b|scrivere|scrittura|\bcod(e|ing)\b|codice|programmare|terminal|\bdev\b/.test(p);
  const wantsTheme = pal || /theme|tema|look|aspetto|style|stile|colou?r|colore|vibe|feel|mood|atmosfera|aesthetic/.test(p) || !asksLayoutOrApp;
  let theme = agentLook ? agentLook.theme : THEMES[current] || STOCK;
  if (wantsTheme) {
    theme = pal ? pal[1] : hueTheme(text);
    applyTheme(theme);
    syncRadios(Object.keys(THEMES).find((k) => THEMES[k] === theme) || null);
    done.push(T('theme “{name}”', { name: theme.name }));
  }
  const next = /column|colonn|side by side|affiancat/.test(p) ? 'columns' : /focus|monocle|concentrazione|zen|one window|una finestra|full ?screen|schermo intero/.test(p) ? 'monocle' : /\bfloat|fluttuant|\bfreeform\b/.test(p) ? 'float' : /\btil(e|ed|ing)\b|mosaico|spiral/.test(p) ? 'dwindle' : null;
  if (next) { layout = next; done.push(T('{x} layout', { x: T(next) })); }
  const app = /music|musica|\bsong|canzone|lofi/.test(p) ? 'music' : /\bnotes?\b|appunti|\bwrit(e|ing)\b|scrivere|scrittura/.test(p) ? 'notes' : /\bcod(e|ing)\b|codice|programmare|terminal|\bdev\b/.test(p) ? 'terminal' : null;
  if (app) { order = [app, ...order.filter((a) => a !== app)]; done.push(T('{x} in front', { x: T(app) })); }
  placeWindows();
  if (done.length) agentLook = { theme, layout, order: [...order] };
  if (!done.length) return { text: T('I can change the look, the layout or which app is in front. Try “warm sunset, columns”.'), done };
  const list = done.length > 1 ? `${done.slice(0, -1).join(', ')}${T(' and ')}${done.at(-1)}` : done[0];
  return { text: T('Done: {list}. Look at the preview.', { list }), done };
}
const log = $('#chat-log');
function addMsg(role, html) {
  const li = document.createElement('li');
  li.className = `msg ${role}`; li.innerHTML = html;
  log.append(li); log.scrollTop = log.scrollHeight;
  return li;
}
const TYPING = `<i></i><i></i><i></i><span class="sr">${T('Typing…')}</span>`;
let busy = false;
function send(text) {
  text = text.trim().slice(0, 200);
  if (!text || busy) return;
  busy = true;
  addMsg('user', esc(text));
  const typing = addMsg('ai typing', TYPING);
  setTimeout(() => {
    typing.remove();
    const r = plan(text);
    addMsg('ai', `${esc(r.text)}${r.done.length ? `<small>${T('Demo reply, scripted')}</small>` : ''}`);
    busy = false;
    if (story.step && story.step !== 'agent') { const s = story.step; story.step = null; showStep(s); } // reader moved on: keep the preview on their step
  }, RM() ? 150 : 750);
}
addMsg('ai', T('Hi. Describe the desktop you want and I will build it in the preview.'));
const CHIPS = ['Cozy rainy night', 'Bright and minimal', 'Neon city in columns', 'Forest, focus on music'].map((c) => T(c));
$('#chips').innerHTML = CHIPS.map((c) => `<button type="button">${c}</button>`).join('');
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { story.touched.agent = true; send(b.textContent); } });
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#chat-input'); story.touched.agent = true; send(i.value); i.value = ''; });

/* ---------- story: each step sets the pinned preview (stock, template, agent) ---------- */
const story = { touched: { template: false, agent: false }, step: null };
const STEPS = ['stock', 'template', 'agent'];
function showStep(name) {
  if (story.step === name) return;
  story.step = name;
  $$('.step').forEach((s) => s.classList.toggle('active', s.dataset.step === name));
  $$('.stage-steps li').forEach((li) => li.classList.toggle('on', li.dataset.for === name));
  $('.stage-progress i').style.setProperty('--p', String((STEPS.indexOf(name) + 1) / STEPS.length));
  if (name === 'stock') { applyTheme(STOCK); syncRadios(null); layout = 'float'; order = ['terminal', 'notes', 'music']; placeWindows(); }
  if (name === 'template' && THEMES[current]) { pickTheme(current); }
  if (name === 'agent') {
    if (agentLook) { applyTheme(agentLook.theme); layout = agentLook.layout; order = [...agentLook.order]; placeWindows(); syncRadios(Object.keys(THEMES).find((k) => THEMES[k] === agentLook.theme) || null); }
    else if (!story.touched.agent) { // first visit: show the agent at work once, if the reader stays on this step
      setTimeout(() => { if (story.step === 'agent' && !story.touched.agent && !agentLook) { story.touched.agent = true; send(T('Warm sunset in columns, music in front')); } }, 600);
    }
  }
}
const stepIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) showStep(e.target.dataset.step); }), { rootMargin: '-45% 0px -45% 0px' });
$$('.step').forEach((s) => stepIO.observe(s));

/* ---------- toast ---------- */
let toastEl, toastTimer;
(function makeToast() {
  toastEl = document.createElement('div');
  toastEl.setAttribute('role', 'status');
  Object.assign(toastEl.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 200, padding: '12px 18px', borderRadius: '999px', background: 'rgba(10,22,51,0.92)', color: '#fff', font: '600 15px var(--font)', boxShadow: '0 20px 50px rgba(10,30,110,0.35)', transition: 'opacity 200ms ease-out', opacity: '0', pointerEvents: 'none' });
  document.body.append(toastEl); // the live region must exist before its text changes
})();
function toast(text) {
  toastEl.textContent = text; toastEl.style.opacity = '1';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
}

/* ---------- reveal fallback where scroll-driven animation is unsupported ---------- */
if (!CSS.supports('animation-timeline: view()')) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -10% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));
} else {
  $$('.reveal').forEach((el) => el.classList.add('in'));
}

/* spring in Apple's terms: response (s) and damping ratio, as stiffness/damping for unit mass */
const spring = (response, damping) => ({ k: (2 * Math.PI / response) ** 2, c: 4 * Math.PI * damping / response });

/* ---------- nav: liquid glass lens that springs between links ---------- */
(() => {
  const list = $('.nav-links');
  if (!list || !matchMedia('(hover: hover) and (pointer: fine)').matches) return; // phones hide the links anyway
  const nav = list.closest('.nav');
  const glass = document.createElement('div');
  glass.className = 'nav-glass'; glass.setAttribute('aria-hidden', 'true');
  nav.prepend(glass); list.classList.add('has-glass');

  const MOVE = spring(0.38, 0.78), SHOW = spring(0.26, 1);
  const s = { y: 8, x: 0, w: 0, a: 0, vx: 0, vw: 0, va: 0, tx: 0, tw: 0, ta: 0 };
  let lit = null, raf = 0, last = 0;

  function step(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    for (const [p, v, t, sp] of [['x', 'vx', 'tx', MOVE], ['w', 'vw', 'tw', MOVE], ['a', 'va', 'ta', SHOW]]) {
      s[v] += (sp.k * (s[t] - s[p]) - sp.c * s[v]) * dt; s[p] += s[v] * dt;
    }
    // stretch along the motion, thin out a little: the jelly squash of iOS glass
    const st = RM() ? 0 : Math.min(Math.abs(s.vx) / 2600, 0.16);
    const pop = RM() ? 1 : 0.86 + 0.14 * s.a;
    glass.style.width = `${s.w}px`;
    glass.style.opacity = Math.max(0, Math.min(1, s.a));
    glass.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) scale(${pop * (1 + st)}, ${pop * (1 - st * 0.55)})`;
    const moving = Math.abs(s.vx) + Math.abs(s.vw) > 2 || Math.abs(s.tx - s.x) + Math.abs(s.tw - s.w) > 0.3 || Math.abs(s.ta - s.a) > 0.002 || Math.abs(s.va) > 0.01;
    raf = moving ? requestAnimationFrame(step) : 0;
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  function lightUp(a) {
    if (a === lit || !a.offsetWidth) return;
    lit?.classList.remove('is-lit'); a.classList.add('is-lit');
    s.y = a.offsetTop; s.tx = a.offsetLeft; s.tw = a.offsetWidth; s.ta = 1;
    if (!lit || s.a < 0.05 || RM()) { s.x = s.tx; s.w = s.tw; s.vx = s.vw = 0; } // appear in place, don't fly in from the last spot
    lit = a; kick();
  }
  function dim() { lit?.classList.remove('is-lit'); lit = null; s.ta = 0; kick(); }

  list.addEventListener('pointerover', (e) => { const a = e.target.closest('a'); if (a) lightUp(a); });
  list.addEventListener('pointerleave', () => { const f = list.querySelector('a:focus-visible'); f ? lightUp(f) : dim(); }); // keyboard focus keeps the lens
  list.addEventListener('pointermove', (e) => {
    const r = nav.getBoundingClientRect(); // highlight follows the pointer across the lens
    glass.style.setProperty('--mx', `${((e.clientX - r.left - nav.clientLeft - s.x) / Math.max(s.w, 1)) * 100}%`);
  });
  list.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) lightUp(e.target); });
  list.addEventListener('focusout', (e) => { if (!list.contains(e.relatedTarget)) dim(); });
  addEventListener('resize', dim);
  $$('.nav .btn-sm, .btn-light, .btn-glass').forEach((b) => b.addEventListener('pointermove', (e) => { // glass buttons: the highlight follows the pointer
    const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
  }));
})();

let cloudFx = null, cloudStage = null; // set by the cloud mascot below: hop() and nod()

/* ---------- agent chat: the docked cloud opens it; answers come from this page's FAQ, so it never makes things up ---------- */
const agentChat = (() => {
  const panel = $('#agent-panel'), dock = $('.agent-dock'), alog = $('#ap-log'), input = $('#ap-input');
  if (!panel || !dock) return null;
  const add = (role, html) => { const li = document.createElement('li'); li.className = `msg ${role}`; li.innerHTML = html; alog.append(li); alog.scrollTop = alog.scrollHeight; return li; };
  const STOP = new Set('the and you your are for with can how what does this that have about from will just its into there them they who why when which che come cosa con dei del della delle gli per sono una uno non più sul sulla nel nella tuo tuoi tua mio miei mia alla dal dalla'.split(' '));
  const keys = (s) => (s.toLowerCase().match(/[a-zà-ù]{3,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5)); // 5-letter stems: "templates" meets "template"
  const faq = $$('.faq-list details').map((d) => { const q = $('summary', d).textContent, a = $('p', d).textContent; return { q, a, kq: new Set(keys(q)), ka: new Set(keys(a)) }; });
  const faqA = (i) => esc((faq[i]?.a || '').replace(/^(Yes|Sì)\.\s*/, '')); // answers that open with "Yes." read oddly out of their question
  const names = Object.values(THEMES).map((t) => t.name);
  const INTENTS = [
    [/^\s*(hi|hey|hello|ciao|yo)\b/i, () => T('Hi. Ask me about the templates, the agent, or where your data lives.')],
    [/\b(is|are)\b.*\b(agent|ai|bot|chat)\b.*\breal\b|\b(agent|ai|bot)\b.*\breal\b|\b(agente|ia|bot)\b.*\b(vero|reale|finto)\b/i, () => T('I answer from the FAQ on this page. In the app, the agent runs on a built-in planner by default, and a Claude-powered mode is in testing.')],
    [/\b(price|prices|cost|costs|pay|paid|money|subscription|free|prezzo|prezzi|costo|costa|gratis|gratuito|gratuiti|pagare|abbonamento)\b/i, () => faqA(0)],
    [/(which|what|list|show|how many|quali|elenco|mostra|quanti).*(template|theme|modell|tem[ai]\b)/i, () => T('There are {n}: {names}. {a}', { n: names.length, names: esc(names.join(', ')), a: faqA(0) })],
    [/\b(download|install|windows|mac|macos|linux|replace|scarica|scaricare|installa|installare|sostituisce|sostituire)\b/i, () => faqA(1)],
    [/\b(open|try|start|launch|apri|aprire|provare|prova|avvia)\b[^?.]*\bapp\b|\bhow (do i|to) (get|use)\b[^?.]*\bapp\b/i, () => T('Open the app at <a href="/app/">/app</a>. Press Ctrl+Space (Option+Space on a Mac) and describe the desktop you want.')],
  ];
  function answer(text) {
    for (const [re, fn] of INTENTS) if (re.test(text)) return fn();
    const k = keys(text); let best = null, top = 0;
    for (const f of faq) { const s = k.reduce((n, w) => n + (f.kq.has(w) ? 2 : f.ka.has(w) ? 1 : 0), 0); if (s > top) { top = s; best = f; } }
    return top >= 2 ? esc(best.a) : T("I don't know that one yet. Try asking about templates, the agent, your data or the price. For anything else, the team answers in the Discord.");
  }
  let busy = false;
  function send(text) {
    text = text.trim().slice(0, 200);
    if (!text || busy) return false;
    busy = true; add('user', esc(text));
    const typing = add('ai typing', TYPING);
    setTimeout(() => { typing.remove(); add('ai', answer(text)); busy = false; cloudFx?.nod(); }, RM() ? 120 : 450);
    return true;
  }
  $('#ap-chips').innerHTML = ['Are the templates free?', 'Is the agent real?', 'Where is my data?'].map((c) => `<button type="button">${T(c)}</button>`).join('');
  $('#ap-chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) send(b.textContent); });
  $('#ap-form').addEventListener('submit', (e) => { e.preventDefault(); if (send(input.value)) input.value = ''; }); // keep the text if a reply is still coming

  const api = { onChange: null, isOpen: () => panel.classList.contains('is-open') };
  api.toggle = (open = !api.isOpen()) => {
    if (open === api.isOpen()) return;
    panel.classList.toggle('is-open', open); dock.setAttribute('aria-expanded', String(open));
    if (open) dock.classList.remove('is-tucked');
    if (open) { cloudFx?.hop(); if (!alog.children.length) add('ai', T("Hi, I'm the {brand} cloud. Ask me anything about the app.", { brand: esc(BRAND) })); setTimeout(() => input.focus({ preventScroll: true }), 80); }
    const hadFocus = panel.contains(document.activeElement);
    api.onChange?.(); // may make the dock inert (footer on screen, or flying home)
    if (!open && hadFocus) (dock.inert ? $('#main') : dock).focus({ preventScroll: true });
  };
  $('.ap-close', panel).addEventListener('click', () => api.toggle(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.toggle(false); });
  return api;
})();

/* ---------- the cloud mascot travels with you: hero → corner (agent chat) → final section, and back ----------
   One fixed element does every flight (FLIP: it stands in for the big clouds while it flies).
   A flight = crouch, leap along an arc, stretch with speed, squint, puff trail, squash on landing.
   Every flight starts from where the cloud is right now, with its current velocity, so it can be redirected mid-air. */
(() => {
  const hero = $('.hero'), wrap = $('.hero-cloud'), big = $('.cloud-hero'), fin = $('.cloud-final'), dock = $('.agent-dock');
  if (!hero || !wrap || !big || !dock) return;
  const bob = $('.dock-bob', dock), de = document.documentElement, perch = $('.cloud-perch'), devices = $('.devices');
  const trail = document.createElement('div'); trail.className = 'cloud-trail'; trail.setAttribute('aria-hidden', 'true'); document.body.append(trail);
  const hint = document.createElement('div'); hint.className = 'dock-hint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = T('Hi! Ask me anything'); document.body.append(hint);

  // where each home is on screen right now: centre (px) and size relative to the dock
  function rest() { const cs = getComputedStyle(dock); return { x: de.clientWidth - parseFloat(cs.right) - dock.offsetWidth / 2, y: de.clientHeight - parseFloat(cs.bottom) - dock.offsetHeight / 2 }; }
  function home(m) {
    if (m === 'dock') { const r = rest(); return { x: r.x, y: r.y, s: 1, r: 0 }; }
    const el = homeEl(m), b = el.getBoundingClientRect();
    if (m === 'hero') { // the scroll animation also scales and tilts the hero cloud
      const mx = new DOMMatrixReadOnly(getComputedStyle(wrap).transform);
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: (big.offsetWidth * Math.hypot(mx.a, mx.b)) / dock.offsetWidth, r: Math.atan2(mx.b, mx.a) * 180 / Math.PI };
    }
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: b.width / dock.offsetWidth, r: 0 };
  }
  const homeEl = (m) => (m === 'hero' ? big : m === 'stage' ? perch : fin);

  let mode = 'hero', fly = null, raf = 0, hinted = false, hintTimer = 0;
  const cur = { x: 0, y: 0, s: 1, r: 0, vx: 0, vy: 0, t: 0 };
  const show = () => { // who is visible: the big clouds only while the cloud is at home there
    const flying = !!fly;
    big.style.opacity = mode === 'hero' && !flying ? '' : '0';
    if (fin) fin.style.opacity = mode === 'final' && !flying ? '' : '0';
    if (perch) perch.style.opacity = mode === 'stage' && !flying ? '1' : '0';
    dock.style.opacity = flying || mode === 'dock' ? '1' : '0';
    dock.classList.toggle('is-flying', flying);
    dock.classList.toggle('is-docked', mode === 'dock' && !flying);
    dock.inert = !(mode === 'dock' && !flying);
    if (flying || mode !== 'dock') dock.classList.remove('is-tucked'); // flights measure from the untucked spot
  };
  function place(x, y, s, r, st = 0, ang = 0, q = 0) {
    const p = rest();
    dock.style.transform = `translate3d(${x - p.x}px, ${y - p.y}px, 0) rotate(${r}deg) rotate(${ang}rad) scale(${1 + st}, ${1 - st * 0.55}) rotate(${-ang}rad) scale(${s * (1 + q)}, ${s * (1 - q)})`;
  }

  function puff(x, y, size, vx, vy) {
    if (trail.childElementCount > 36) return;
    const el = document.createElement('i'); el.style.width = el.style.height = `${size}px`; trail.append(el);
    const jx = (Math.random() - 0.5) * size * 0.8 - vx * 40, jy = (Math.random() - 0.5) * size * 0.8 - vy * 40 - 10;
    el.animate([
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(0.55)`, opacity: 0.95 },
      { transform: `translate(${x + jx}px, ${y + jy}px) translate(-50%, -50%) scale(1.35)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }).onfinish = () => el.remove();
  }
  const fx = (frames, ms, easing = 'ease-out') => { if (!RM()) bob.animate(frames, { duration: ms, easing }); };
  const land = () => fx([{ transform: 'scale(1.24, 0.76)' }, { transform: 'scale(0.92, 1.09)', offset: 0.4 }, { transform: 'scale(1.04, 0.97)', offset: 0.7 }, { transform: 'none' }], 620);
  cloudFx = {
    hop: () => fx([{ transform: 'none' }, { transform: 'translateY(2px) scale(1.1, 0.88)', offset: 0.15 }, { transform: 'translateY(-16px) scale(0.93, 1.08)', offset: 0.45 }, { transform: 'scale(1.1, 0.9)', offset: 0.75 }, { transform: 'none' }], 580),
    nod: () => fx([{ transform: 'none' }, { transform: 'translateY(4px) scale(1.05, 0.95)', offset: 0.4 }, { transform: 'none' }], 380),
  };
  function hintOn(on) {
    clearTimeout(hintTimer); hint.classList.toggle('is-on', on);
    if (on) { hinted = true; hintTimer = setTimeout(() => hint.classList.remove('is-on'), 4500); }
  }
  hint.addEventListener('click', () => { hintOn(false); agentChat?.toggle(true); });

  const settle = () => { if (!fly) Object.assign(cur, home(mode), { vx: 0, vy: 0, t: performance.now() }); };
  function go(to) {
    if (to === mode && !fly) return;
    settle();
    hintOn(false);
    mode = to;
    if (RM()) { fly = null; dock.style.transform = ''; show(); return; } // reduced motion: swap in place, no flight
    launch();
  }
  function launch(onLand) {
    const E = home(mode), dist = Math.hypot(E.x - cur.x, E.y - cur.y), moving = Math.hypot(cur.vx, cur.vy) > 0.25;
    fly = { t0: performance.now(), D: Math.min(1250, Math.max(760, 640 + dist * 0.35)), A: moving ? 0 : 0.14, // crouch only from a standstill
      x0: cur.x, y0: cur.y, s0: cur.s, r0: cur.r, vx0: cur.vx, vy0: cur.vy, lastPuff: 0, onLand };
    show();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    if (!fly) return;
    const f = fly, E = home(mode), u = Math.min(1, (now - f.t0) / f.D);
    const m = Math.max(0, (u - f.A) / (1 - f.A)); // flight progress after the crouch
    const e = 0.5 * m + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * m)); // half linear: launches and lands with some speed
    // arc: a cubic Bézier that leaves along the current velocity, lifts, and drops onto the target from above
    const dx = E.x - f.x0, dy = E.y - f.y0, lift = Math.min(Math.hypot(dx, dy) * 0.45, 320), T = f.D * (1 - f.A) / 3;
    const p1x = f.x0 + f.vx0 * T, p1y = f.y0 + f.vy0 * T - lift, p2x = E.x - dx * 0.15, p2y = E.y - lift * 0.6;
    const a = 1 - e, x = a * a * a * f.x0 + 3 * a * a * e * p1x + 3 * a * e * e * p2x + e * e * e * E.x;
    const y = a * a * a * f.y0 + 3 * a * a * e * p1y + 3 * a * e * e * p2y + e * e * e * E.y;
    const g = E.s < f.s0 ? 1 - (1 - m) * (1 - m) : m * m; // shrink early when leaving, grow late when arriving
    const s = f.s0 + (E.s - f.s0) * g;
    const dt = Math.max(1, now - cur.t), vx = (x - cur.x) / dt, vy = (y - cur.y) / dt, speed = Math.hypot(vx, vy);
    Object.assign(cur, { x, y, s, vx, vy, t: now, r: f.r0 + (E.r - f.r0) * e });
    const crouch = u < f.A ? Math.sin((Math.PI / 2) * (u / f.A)) * 0.17 : 0;
    const st = Math.min(speed * 0.16, 0.28), tilt = Math.max(-18, Math.min(18, vx * 11));
    place(x, y + crouch * dock.offsetHeight * s * 0.25, s, cur.r + tilt, st, Math.atan2(vy, vx), crouch);
    if (speed > 0.25 && now - f.lastPuff > 34) { f.lastPuff = now; puff(x - vx * 12, y - vy * 12 + dock.offsetHeight * s * 0.15, Math.max(14, Math.min(130, dock.offsetWidth * s * 0.42)), vx, vy); }
    if (u < 1) { raf = requestAnimationFrame(frame); return; }
    fly = null; Object.assign(cur, E, { vx: 0, vy: 0 });
    if (mode === 'stage') { perch.animate([{ scale: '1.22 0.8' }, { scale: '0.93 1.08', offset: 0.4 }, { scale: '1.03 0.98', offset: 0.7 }, { scale: '1' }], { duration: 560, easing: 'ease-out' }); f.onLand?.(); }
    dock.style.transform = mode === 'dock' ? '' : dock.style.transform;
    show();
    if (mode === 'dock') { land(); if (!hinted && !agentChat?.isOpen()) setTimeout(() => mode === 'dock' && !fly && hintOn(true), 500); }
  }

  // which home the scroll position asks for; the gaps between the in/out lines stop it ping-ponging at an edge
  function want() {
    const y = scrollY, out = hero.offsetHeight * 0.28;
    let w = mode === 'hero' ? (y > out ? 'dock' : 'hero') : (y < out * 0.6 ? 'hero' : 'dock');
    if (w === 'dock' && fin && !agentChat?.isOpen()) {
      const top = fin.getBoundingClientRect().top;
      if (mode === 'final' ? top < innerHeight * 0.8 : top < innerHeight * 0.62) w = 'final';
    }
    if (w === 'dock' && devices && perch && !agentChat?.isOpen()) { // perch on the devices while they fill the middle of the screen
      const r = devices.getBoundingClientRect(), h = innerHeight;
      if (mode === 'stage' ? r.top < h * 0.85 && r.bottom > h * 0.2 : r.top < h * 0.7 && r.bottom > h * 0.45) w = 'stage';
    }
    return w;
  }
  function check() { const w = want(); if (w !== mode) { if (w === 'hero') agentChat?.toggle(false); go(w); } }
  let sq = 0; // at most one check per frame, however many scroll events arrive
  addEventListener('scroll', () => { if (!sq) sq = requestAnimationFrame(() => { sq = 0; check(); }); }, { passive: true });
  addEventListener('resize', () => { if (!fly && mode === 'dock') dock.style.transform = ''; check(); });
  mode = want(); show(); // a reload mid-page starts at the right home, without a flight
  if (agentChat) agentChat.onChange = () => { if (agentChat.isOpen()) hintOn(false); check(); show(); };
  dock.addEventListener('click', () => agentChat?.toggle());
  // the devices section asks the cloud to hop to another screen: move() shifts the perch, the cloud flies there
  cloudStage = {
    here: () => mode === 'stage',
    hop(move, onLand) {
      if (mode !== 'stage' || RM()) { move(); onLand?.(); return; }
      settle(); move(); launch(onLand);
    },
  };
})();

/* ---------- hero stage: the cloud types a request and the stock desktop builds itself; pills repaint it from where you tap ---------- */
(() => {
  const screen = $('.hs-screen'), walls = $('.hs-walls'), name = $('.hs-name'), tile = $('.h1-tile'), picker = $('.hs-picker'), say = $('.c2-text'), ask = $('.hs-ask-text');
  const ids = Object.keys(THEMES); if (!screen || !walls || !ids.length) return;
  const ASK = { 'midnight-city': 'cozy rainy night, coding', 'cloud-nine': 'pink clouds, time to write', 'lofi-room': 'warm room, lo-fi playing',
    'ink-paper': 'ink painting, deep focus', 'study-os': 'quiet dawn, exam week', arena: 'neon green, game night', 'catppuccin-mocha': 'soft mocha, late-night code' };
  const SPRING = CSS.supports('transition-timing-function', 'linear(0, 1)') ? 'linear(0, 0.036, 0.127, 0.251, 0.388, 0.527, 0.656, 0.771, 0.866, 0.943, 1, 1.041, 1.066, 1.08, 1.084, 1.081, 1.073, 1.063, 1.051, 1.04, 1.029, 1.019, 1.011, 1.005, 1, 0.997, 0.995, 0.993, 0.993, 0.994, 0.996, 0.998, 1)' : 'cubic-bezier(0.34, 1.4, 0.64, 1)'; // older Safari has no linear(): a plain overshoot instead
  const OUT = 'cubic-bezier(0.2, 0.75, 0.1, 1)';
  let at = Math.max(0, ids.indexOf('midnight-city')), z = 0, run = 0, timer = 0, chosen = false, built = false, held = false;
  const thumb = (i) => `url("${THEMES[ids[i]].wall.replace('/wall-', '/thumb-')}")`; // 240 px thumbnails for the tile and the pills
  const imgs = ids.map((id, i) => {
    const im = document.createElement('img'); im.alt = ''; im.decoding = 'async';
    if (i === at) { im.fetchPriority = 'high'; im.src = THEMES[id].wall; }
    walls.append(im); return im;
  });
  const pills = ids.map((id, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-pick';
    b.innerHTML = '<i></i>'; b.append(THEMES[id].name); b.style.setProperty('--acc', THEMES[id].accent);
    b.addEventListener('click', () => { // their pick stays: the slideshow stops, and the new world spreads from the button they tapped
      chosen = true; clearInterval(timer);
      const s = screen.getBoundingClientRect(), p = b.getBoundingClientRect();
      paint(i, `${Math.min(100, Math.max(0, ((p.left + p.width / 2 - s.left) / s.width) * 100)).toFixed(1)}% 100%`);
    });
    picker?.append(b); return b;
  });
  const load = (i) => { if (!imgs[i].src) imgs[i].src = THEMES[ids[i]].wall; pills[i].firstChild.style.backgroundImage = thumb(i); };
  const ready = (i) => { load(i); return imgs[i].decode().catch(() => {}); };
  const set = (i) => {
    const t = THEMES[ids[i]]; at = i;
    pills.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    name.textContent = t.name; if (tile) tile.style.backgroundImage = thumb(i);
    screen.style.setProperty('--hs-acc', t.accent); screen.style.setProperty('--hs-win', t.win); screen.style.setProperty('--hs-text', t.text);
    screen.setAttribute('aria-label', T('A desktop in the {name} template', { name: t.name }));
    const im = imgs[i]; im.style.zIndex = ++z; im.classList.add('seen'); return im;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // the request is typed into the desktop's own command bar (and the cloud's bubble, while it is on screen)
  const type = async (text, id) => {
    const full = T(text), out = [ask, say?.offsetParent && say].filter(Boolean);
    screen.classList.add('asking'); out.forEach((o) => { o.classList.add('typing'); o.textContent = ''; });
    for (const ch of full) { if (id !== run) return; out.forEach((o) => (o.textContent += ch)); await sleep(34); }
    await sleep(260); out.forEach((o) => o.classList.remove('typing'));
    if (say) say.textContent = `“${full}”`;
  };
  const fx = (el, frames, o) => el.animate(frames, { fill: 'backwards', ...o });
  async function paint(i, origin = '94% 0%') {
    const id = ++run;
    screen.getAnimations({ subtree: true }).forEach((a) => a.cancel()); // anything mid-flight jumps to where it was going
    screen.classList.remove('asking'); [ask, say].forEach((o) => o?.classList.remove('typing'));
    if (RM()) { set(i); screen.classList.add('built'); built = true; if (say) say.textContent = `“${T(ASK[ids[i]])}”`; return; }
    await Promise.all([Promise.race([ready(i), sleep(2500)]), type(ASK[ids[i]], id)]); // a stalled wallpaper never leaves the desktop half built
    if (id !== run) return;
    const first = !built; built = true; screen.classList.remove('asking');
    fx(set(i), [{ clipPath: `circle(0% at ${origin})` }, { clipPath: `circle(150% at ${origin})` }], { duration: first ? 1100 : 950, easing: OUT });
    const dock = $$('.hs-dock i', screen);
    if (first) { // the first time, every piece of the desktop arrives in turn
      screen.classList.add('built');
      fx($('.hs-clock', screen), [{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(8px)' }, {}], { duration: 700, delay: 320, easing: OUT });
      fx($('.hs-term', screen), [{ opacity: 0, transform: 'translate(16%, 12%) scale(0.5)' }, {}], { duration: 850, delay: 460, easing: SPRING });
      fx($('.hs-note', screen), [{ opacity: 0, transform: 'translate(-18%, 14%) scale(0.5)' }, {}], { duration: 850, delay: 600, easing: SPRING });
      dock.forEach((d, k) => fx(d, [{ transform: 'scale(0)' }, {}], { duration: 700, delay: 760 + k * 70, easing: SPRING }));
      fx(name, [{ opacity: 0, transform: 'translateY(8px)' }], { duration: 500, delay: 1150, easing: OUT });
    } else { // a repaint: the windows take the new colours and the dock hops in a wave
      $$('.hs-win', screen).forEach((w, k) => fx(w, [{ transform: 'scale(0.96)' }, {}], { duration: 700, delay: 140 + k * 80, easing: SPRING }));
      dock.forEach((d, k) => d.animate([{ transform: 'none' }, { transform: 'translateY(-34%)' }, { transform: 'none' }], { duration: 520, delay: 180 + k * 55, easing: 'ease-out' }));
    }
  }
  if (tile) tile.style.backgroundImage = thumb(at);
  pills[at].setAttribute('aria-pressed', 'true'); load(at);
  // the other wallpapers wait for the page to finish loading, so they never slow the first paint
  addEventListener('load', () => ids.forEach((_, k) => load(k)), { once: true });
  if (RM()) { paint(at); return; } // reduced motion: the finished desktop, no typing; the pills still work
  const next = () => { if (!chosen && !held && !document.hidden) paint((at + 1) % ids.length); };
  // the slideshow waits while someone is pointing at or tabbing through the pills (WCAG 2.2.2)
  picker?.addEventListener('pointerenter', () => (held = true)); picker?.addEventListener('pointerleave', () => (held = false));
  picker?.addEventListener('focusin', () => (held = true)); picker?.addEventListener('focusout', () => (held = false));
  new IntersectionObserver(([e]) => {
    clearInterval(timer); if (!e.isIntersecting) return;
    if (!built && !run) paint(at);
    if (!chosen) timer = setInterval(next, 6500);
  }, { threshold: 0.35 }).observe(screen);
})();

/* ---------- inside the app: tabs switch the real app screen (all images load together, so a switch never waits) ---------- */
(() => {
  const tabs = $$('.in-tab'), shots = $$('.in-shots img'), panel = $('#in-panel');
  if (!tabs.length || tabs.length !== shots.length) return;
  // decode every screen as soon as it arrives, so the first switch to a page doesn't stall on a 2560 px image
  shots.forEach((s) => (s.complete ? s.decode() : s.addEventListener('load', () => s.decode(), { once: true }))?.catch?.(() => {}));
  const pick = (i, focus) => {
    tabs.forEach((t, k) => { const on = k === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    shots.forEach((s, k) => { s.classList.toggle('on', k === i); if (k === i) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true'); });
    panel.setAttribute('aria-labelledby', tabs[i].id);
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('pointerdown', (e) => { if (e.button === 0) pick(i); }); // answer on press, not release
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', (e) => {
      const n = tabs.length, to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); pick((to + n) % n, true);
    });
  });
})();

/* ---------- every screen: one template on a PC and a Mac (phones come later); a theme change ripples out from the screen the cloud sits on ---------- */
(() => {
  const box = $('.devices'), picker = $('.ev-picker'), perch = $('.cloud-perch');
  if (!box || !picker || !THEMES['midnight-city']) return;
  // lead with the visitor's own device: it takes the first slot (and the cloud's first perch)
  const LEAD = { macos: ['mac', 'pc'] }[DEVICE];
  if (LEAD) { box.dataset.lead = LEAD[0]; LEAD.forEach((k) => box.append($(`.dev-${k}`, box))); }
  if (DEVICE === 'windows' || DEVICE === 'macos') { const cap = $('.dev:first-of-type figcaption', box) || $('.dev figcaption', box); cap.append(` (${T('Your device').toLowerCase()})`); }
  const screens = $$('.screen', box), ids = Object.keys(THEMES);
  const day = () => T('Sunday 6 December'), time = () => '21:40'; // same moment as the desktop thumbnails
  const phone = (t, os) => `<span class="ph" data-os="${os || ''}" style="background-image:url(${t.mid});--win:${t.win};--acc:${t.accent};--txt:${t.text}">
    <span class="ph-st">${time()}<span><i></i><i></i></span></span><span class="ph-wg">${time()}<small>${day()}</small></span>
    <span class="ph-grid">${'<b></b>'.repeat(8)}</span><span class="ph-dock">${'<b></b>'.repeat(4)}</span><i class="ph-home"></i></span>`;
  const layer = (sc, t) => { const l = document.createElement('div'); l.className = 'lay'; l.innerHTML = sc.dataset.kind === 'phone' ? phone(t, sc.dataset.os) : thumb(t, t.wall); sc.append(l); return l; };

  let at = 0, cur = 'midnight-city'; // at = which device the cloud sits on
  function place() { // perch = top centre of that device's screen, in the box's own coordinates
    const b = box.getBoundingClientRect(), s = screens[at].getBoundingClientRect();
    perch.style.setProperty('--px', `${s.left - b.left + s.width / 2}px`); perch.style.setProperty('--py', `${s.top - b.top}px`);
  }
  function paint(id, animate = true) {
    const t = THEMES[id]; cur = id;
    $$('.ev-pill', picker).forEach((p) => { const on = p.dataset.id === id; p.setAttribute('aria-checked', String(on)); p.tabIndex = on ? 0 : -1; });
    box.setAttribute('aria-label', T('Concept: {name} on a Windows PC and a Mac', { name: t.name }));
    screens.forEach((sc, i) => {
      const l = layer(sc, t), old = [...sc.children].filter((c) => c !== l && c.classList.contains('lay'));
      if (!animate) { old.forEach((o) => o.remove()); return; }
      // the wave starts under the cloud and spreads sideways to the other screens
      const o = i === at ? '50% 0%' : i > at ? '0% 45%' : '100% 45%', d = Math.abs(i - at) * 130;
      const a = RM() ? l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })
        : l.animate([{ clipPath: `circle(0% at ${o})` }, { clipPath: `circle(150% at ${o})` }], { duration: 760, delay: d, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)', fill: 'backwards' });
      a.onfinish = () => old.forEach((x) => x.remove());
    });
  }
  picker.innerHTML = ids.map((id) => `<button class="ev-pill" type="button" role="radio" data-id="${id}" aria-checked="false" tabindex="-1" style="--acc:${THEMES[id].accent}"><i></i>${THEMES[id].name}</button>`).join('');
  let touched = false;
  const stop = () => { touched = true; };
  picker.addEventListener('focusin', stop); picker.addEventListener('pointerenter', stop); // never change the selection under someone's focus or pointer
  const say = $('.ev-say');
  const pick = (id) => { touched = true; if (id !== cur) { !RM() && cloudStage?.here() && perch.animate([{ scale: '1' }, { scale: '1.12 0.86', offset: 0.3 }, { scale: '0.95 1.06', offset: 0.65 }, { scale: '1' }], { duration: 420, easing: 'ease-out' }); paint(id); if (say) say.textContent = T('{name} on every device', { name: THEMES[id].name }); } };
  picker.addEventListener('click', (e) => { const b = e.target.closest('.ev-pill'); if (b) pick(b.dataset.id); });
  picker.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // Alt+Arrow is the browser's Back/Forward
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const i = ids.indexOf(cur), next = e.key === 'Home' ? ids[0] : e.key === 'End' ? ids.at(-1) : ids[(i + d + ids.length) % ids.length];
    pick(next); $(`.ev-pill[data-id="${next}"]`, picker).focus();
  });

  // autoplay while the devices are on screen, until the visitor picks one: the cloud hops to the next screen and splashes the next template
  let seen = false, timer = 0;
  const tick = () => {
    if (touched || !seen || document.hidden || RM()) return;
    const next = ids[(ids.indexOf(cur) + 1) % ids.length];
    cloudStage?.here() ? cloudStage.hop(() => { at = (at + 1) % screens.length; place(); }, () => !touched && paint(next)) : paint(next);
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; clearInterval(timer); if (seen && !RM()) timer = setInterval(tick, 3800); }, { threshold: 0.4 }).observe(box);
  addEventListener('resize', place);
  paint(cur, false); place();
})();

/* ---------- cursor: the pointer itself is a small glass cloud ----------
   It sits centred on the pointer (the click lands where the cloud is); it leans and looks the way you move,
   grows a little and squints over anything clickable, squishes while pressed and puffs on click, and leaves a soft cloud trail.
   Mouse and trackpad only; touch, pens and reduced motion keep the system cursor. Text fields keep the I-beam. */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || RM()) return;
  const HOT = 'a, button, summary, label, select, [role="radio"], .agent-dock', TEXT = 'input, textarea, [contenteditable="true"]';
  const MOVE = spring(0.22, 0.72), GROW = spring(0.3, 0.62);
  let cur, eyes, on = false, raf = 0, hot = false, text = false, down = false;
  const p = { x: 0, y: 0 }, r = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0 }; // r only trails p to measure motion: the cloud itself sits on p
  function build() {
    cur = document.createElement('div'); cur.className = 'cur-cloud'; cur.setAttribute('aria-hidden', 'true');
    // the app icon's cloud, drawn small: a blue rim (the shapes stroked), glass on top, one highlight
    const S = '<rect x="4" y="13" width="30" height="13" rx="6.5"/><circle cx="11.5" cy="14" r="7.5"/><circle cx="19.5" cy="9" r="8.5"/><circle cx="27" cy="14.5" r="7"/>';
    cur.innerHTML = `<svg viewBox="0 0 38 28" aria-hidden="true" focusable="false"><defs><linearGradient id="curG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".97"/><stop offset="1" stop-color="#d4e7ff" stop-opacity=".88"/></linearGradient></defs>`
      + `<g fill="none" stroke="rgba(37,99,235,.55)" stroke-width="2.2" stroke-linejoin="round">${S}</g><g fill="url(#curG)">${S}</g>`
      + `<ellipse cx="16" cy="5.4" rx="4.2" ry="1.8" fill="#fff" transform="rotate(-18 16 5.4)"/></svg><span class="cur-eyes"><i></i><i></i></span>`;
    eyes = cur.lastElementChild;
    document.body.append(cur);
    Object.assign(r, p); document.documentElement.classList.add('has-cursor');
  }
  // the trail: soft puffs peel off behind the cloud as it moves, drift on with a little of its speed, rise like cloud in a
  // slow wind and dissolve. A pool of 24 reused divs, at most one every 45 ms, so each fades out fully before it is used again.
  const WISPS = 24, wisps = [], cl = (v, m) => Math.max(-m, Math.min(m, v));
  let wi = 0, lx = NaN, ly = 0, lt = 0, qx = 0, qy = 0, qt = 0; // l: the last puff; q: the pointer's previous move
  function wisp(now) {
    // the pointer's own speed over its last move (the cloud's spring lags, and would point puffs the wrong way on a turn)
    const dt = Math.max(1, now - qt) / 1000, vx = (p.x - qx) / dt, vy = (p.y - qy) / dt, sp = Math.hypot(vx, vy);
    if (sp < 120) return; // a slow nudge leaves no trail
    let d = wisps[wi];
    if (!d) { d = wisps[wi] = document.createElement('div'); d.className = 'cur-wisp'; d.setAttribute('aria-hidden', 'true'); document.body.append(d); }
    wi = (wi + 1) % WISPS;
    d.getAnimations().forEach((a) => a.cancel());
    const ux = vx / sp, uy = vy / sp, j = (Math.random() - 0.5) * 9, s = Math.min(1.25, 0.65 + sp / 3000), tilt = (Math.random() - 0.5) * 0.6;
    const x = p.x - ux * 13 - uy * j, y = p.y - uy * 13 + ux * j; // behind the tail, a little to either side
    d.animate([{ transform: `translate3d(${x}px, ${y}px, 0) rotate(${tilt}rad) scale(${s * 0.5})`, opacity: 0.9 },
      { transform: `translate3d(${x + cl(vx * 0.05, 36) + 5}px, ${y + cl(vy * 0.05, 36) - 14}px, 0) rotate(${tilt * 1.6}rad) scale(${s * 1.5})`, opacity: 0 }],
      { duration: 850 + Math.random() * 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
  const paintVis = () => { cur.style.opacity = on && !text ? '' : '0'; };
  function show(v) { if (on === v) return; on = v; paintVis(); }
  function frame(now) {
    const dt = Math.min(0.032, (now - (frame.t || now)) / 1000) || 0.016; frame.t = now;
    const ts = (hot ? 1.16 : 1) * (down ? 0.86 : 1);
    r.vx += (MOVE.k * (p.x - r.x) - MOVE.c * r.vx) * dt; r.vy += (MOVE.k * (p.y - r.y) - MOVE.c * r.vy) * dt;
    r.vs += (GROW.k * (ts - r.s) - GROW.c * r.vs) * dt;
    r.x += r.vx * dt; r.y += r.vy * dt; r.s += r.vs * dt;
    const speed = Math.hypot(r.vx, r.vy), st = Math.min(speed / 5000, 0.14), lean = Math.max(-0.22, Math.min(0.22, r.vx / 3200));
    cur.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${lean}rad) scale(${r.s * (1 + st)}, ${r.s * (1 - st * 0.6)})`; // centred on the pointer
    eyes.style.transform = `translate(${cl(r.vx / 300, 3)}px, ${cl(r.vy / 300, 2.4)}px)`; // looking where it is going
    const still = speed < 2 && Math.abs(p.x - r.x) < 0.3 && Math.abs(p.y - r.y) < 0.3 && Math.abs(ts - r.s) < 0.002 && Math.abs(r.vs) < 0.01;
    raf = still ? 0 : requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) { frame.t = 0; raf = requestAnimationFrame(frame); } };
  function aim(t) {
    const h = !!t?.closest?.(HOT), x = !!t?.closest?.(TEXT);
    if (h !== hot || x !== text) { hot = h; text = x; cur.classList.toggle('is-hot', hot); paintVis(); kick(); }
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') { if (cur) { show(false); document.documentElement.classList.remove('has-cursor'); } return; }
    p.x = e.clientX; p.y = e.clientY;
    if (!cur) build(); else document.documentElement.classList.add('has-cursor');
    show(true); aim(e.target); kick();
    if (Number.isNaN(lx)) { lx = qx = p.x; ly = qy = p.y; lt = qt = e.timeStamp; }
    else if (Math.hypot(p.x - lx, p.y - ly) > 18 && e.timeStamp - lt > 45) { if (!text && !RM()) wisp(e.timeStamp); lx = p.x; ly = p.y; lt = e.timeStamp; }
    qx = p.x; qy = p.y; qt = e.timeStamp;
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && cur) { down = true; kick(); } }, { passive: true });
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse' || !cur) return;
    down = false; kick();
    if (text) return;
    for (let i = 0; i < 5; i++) { // a little burst of cloud puffs where you clicked
      const d = document.createElement('div'); d.className = 'cur-puff'; d.setAttribute('aria-hidden', 'true'); document.body.append(d);
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + (Math.random() - 0.5) * 0.5, dist = 18 + Math.random() * 10, s = 0.7 + Math.random() * 0.5;
      d.animate([{ transform: `translate3d(${p.x}px, ${p.y}px, 0) scale(${s * 0.4})`, opacity: 0.95 },
        { transform: `translate3d(${p.x + Math.cos(a) * dist}px, ${p.y + Math.sin(a) * dist}px, 0) scale(${s})`, opacity: 0 }],
        { duration: 560, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }).onfinish = () => d.remove();
    }
  }, { passive: true });
  document.addEventListener('pointerout', (e) => { if (!e.relatedTarget) { lx = NaN; if (cur) show(false); } }); // back in, the trail starts afresh
  addEventListener('pointercancel', () => { down = false; if (cur) kick(); });
  addEventListener('blur', () => { down = false; if (cur) show(false); });
})();

/* ---------- start ---------- */
$('.pv-clock').textContent = new Date().toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' });
$$('.pv-win').forEach((w) => w.setAttribute('aria-hidden', 'true')); // decorative mock; the caption names the theme
applyTheme(STOCK); syncRadios(null); placeWindows();

/* ---------- phones: the docked cloud tucks away while you read down, and comes back when you scroll up ---------- */
(() => {
  const dock = $('.agent-dock'), narrow = matchMedia('(max-width: 960px)');
  if (!dock) return;
  let lastY = scrollY, q = 0;
  narrow.addEventListener('change', () => dock.classList.remove('is-tucked'));
  addEventListener('scroll', () => {
    if (q) return;
    q = requestAnimationFrame(() => {
      q = 0;
      const y = scrollY, dy = y - lastY;
      if (Math.abs(dy) < 8) return; // ignore jitter
      lastY = y;
      const tuck = narrow.matches && dy > 0 && dock.classList.contains('is-docked') && !agentChat?.isOpen() && !dock.contains(document.activeElement);
      dock.classList.toggle('is-tucked', tuck);
      if (tuck) $('.dock-hint')?.classList.remove('is-on');
    });
  }, { passive: true });
})();
