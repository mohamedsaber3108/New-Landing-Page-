/* USAM PWA Kit. Build replaces platform helpers and CSS; no framework/runtime dependencies. */
(function (window, document) {
  'use strict';
  if (window.USAMPWA) return;
  /* Used by the builder, browser runtime and tests. Keep capability decisions independent of UA hints. */
function detectPlatform(ua, platform = '', touchPoints = 0) {
  const ios = /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
  const android = /Android/i.test(ua);
  const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|Bytedance|; wv\)/i.test(ua);
  let browser = 'other';
  if (/EdgiOS|EdgA|Edg\//i.test(ua)) browser = 'edge';
  else if (/SamsungBrowser/i.test(ua)) browser = 'samsung';
  else if (/OPR\/|OPiOS|Opera/i.test(ua)) browser = 'opera';
  else if (/FxiOS|Firefox/i.test(ua)) browser = 'firefox';
  else if (/CriOS|Chrome|Chromium/i.test(ua)) browser = 'chrome';
  else if (/Safari/i.test(ua)) browser = 'safari';
  return { ios, android, inApp, browser, mac: !ios && /Mac/i.test(platform || ua) };
}

function instructionKey(platform, hasPrompt, secure, embedded) {
  if (!secure) return 'insecure';
  if (embedded || platform.inApp) return 'inApp';
  if (hasPrompt) return 'native';
  if (platform.ios) return 'ios';
  if (platform.android && platform.browser === 'firefox') return 'androidFirefox';
  if (platform.android) return 'android';
  if (platform.mac && platform.browser === 'safari') return 'macSafari';
  if (['chrome', 'edge', 'opera'].includes(platform.browser)) return 'desktop';
  return 'generic';
}

  const STYLES = ":host{all:initial;color-scheme:dark;position:fixed;inset:auto 0 0 auto;z-index:2147483000;font-family:system-ui,-apple-system,BlinkMacSystemFont,\"Segoe UI\",Tahoma,Arial,sans-serif;font-size:16px;line-height:1.65;color:var(--ink);--ink:#f3f7fa;--muted:#bcc9d3;--panel:#1c2938;--line:#3c4e60;--accent:#148b88;--on-accent:#fff;--surface:#10222b;-webkit-text-size-adjust:100%}\n:host([data-theme=light]){color-scheme:light;--ink:#142b33;--muted:#4f6470;--panel:#fff;--line:#d2dfe3;--surface:#f0f6f6}\n*{box-sizing:border-box}button,a{-webkit-tap-highlight-color:transparent}button{font:inherit;cursor:pointer}button:disabled{cursor:wait;opacity:.65}button:focus-visible,a:focus-visible{outline:3px solid #ffc968;outline-offset:4px}button{min-height:44px}a{color:inherit}svg{width:22px;height:22px;flex-shrink:0;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}img{object-fit:contain}[hidden]{display:none!important}\n.panel{position:fixed;inset:auto 20px calc(20px + env(safe-area-inset-bottom,0px)) auto;width:min(430px,calc(100vw - 32px));max-height:calc(100vh - 40px - env(safe-area-inset-bottom,0px) - env(safe-area-inset-top,0px));max-height:calc(100dvh - 40px - env(safe-area-inset-bottom,0px) - env(safe-area-inset-top,0px));overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:24px;box-shadow:0 24px 100px #0005;animation:arrive .28s ease-out;overscroll-behavior:contain}\n[dir=rtl] .panel{inset-inline-start:20px;inset-inline-end:auto;text-align:right}\n.head{display:flex;align-items:center;gap:14px;padding:22px;background:var(--accent);color:var(--on-accent);border-radius:23px 23px 0 0}.app-icon{width:56px;height:56px;flex-shrink:0;border-radius:16px;background:#ffffff20;padding:5px}.head-text{flex:1;min-width:0}.head h2{font-size:20px;line-height:1.45;margin:0;font-weight:750;overflow-wrap:anywhere}.subtitle{font-size:14px;line-height:1.6;margin:3px 0 0;overflow-wrap:anywhere}.close{color:inherit;border:0;background:transparent;width:44px;min-width:44px;border-radius:50%;margin-inline-end:-9px;align-self:flex-start}.close:hover{background:#ffffff20}\n.body{padding:22px}.intro{font-size:16px;margin:0 0 17px;line-height:1.85}.steps{margin:0;padding-inline-start:25px;color:var(--muted);font-size:14px}.steps li{padding-inline-start:5px;margin:8px 0;line-height:1.85}.steps strong{color:var(--ink);font-weight:650}.hint{font-size:13px;color:var(--muted);line-height:1.85;margin:14px 0 0}.features{display:flex;flex-wrap:wrap;gap:10px 17px;margin-top:20px;padding-top:16px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}.features span{display:inline-flex;align-items:center;gap:6px}.features svg{width:16px;height:16px}\n.primary{display:flex;align-items:center;justify-content:center;gap:9px;background:var(--accent);color:var(--on-accent);border:0;border-radius:13px;width:100%;padding:12px 15px;font-weight:700;margin-top:18px}.primary:hover{filter:brightness(1.1)}.secondary{border:1px solid var(--line);color:var(--ink);background:var(--surface);border-radius:12px;padding:9px 15px}.secondary:hover{filter:brightness(1.1)}.status{font-size:13px;line-height:1.8;color:var(--muted);margin:12px 0 0;overflow-wrap:anywhere}\n.launcher{position:fixed;inset:auto 20px calc(20px + env(safe-area-inset-bottom,0px)) auto;display:flex;align-items:center;gap:9px;border:1px solid var(--line);border-radius:99px;padding:10px 18px;background:var(--panel);color:var(--ink);box-shadow:0 8px 30px #0003;font-size:14px;font-weight:650}.launcher svg{color:var(--ink)}[dir=rtl] .launcher{inset-inline-start:20px;inset-inline-end:auto}.notices{position:fixed;top:calc(14px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:min(480px,calc(100vw - 32px));display:grid;gap:8px}.notice{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:14px;background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 40px #0003;color:var(--ink);font-size:13px;line-height:1.7}.notice button{font-size:13px;white-space:nowrap;padding:6px 12px}.update-close{border:0;background:transparent;color:var(--ink);min-width:40px;padding:3px!important}.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n@keyframes arrive{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}\n@media(max-width:520px){.panel{inset-inline:16px!important;bottom:calc(16px + env(safe-area-inset-bottom,0px));width:auto;border-radius:22px}.head{padding:19px}.body{padding:19px}.launcher{bottom:calc(16px + env(safe-area-inset-bottom,0px));inset-inline-end:16px}.head h2{font-size:19px}}\n@media(prefers-reduced-motion:reduce){.panel{animation:none}}\n@media(forced-colors:active){.panel,.launcher,.notice,.primary{border:1px solid ButtonText}.head{background:Canvas;color:CanvasText}}\n";
  const script = document.currentScript;
  const defaultConfigURL = new URL('config.json', script?.src || location.href).href;
  let pendingPrompt = null, current = null, starting = null, lifecycle = 0;
  window.addEventListener('beforeinstallprompt', event => {
    if (!current && !starting) return;
    event.preventDefault();
    pendingPrompt = event;
    current?.refresh();
    emit('install-available');
  });
  window.addEventListener('appinstalled', () => {
    pendingPrompt = null;
    current?.markInstalled();
    emit('installed');
  });
  function emit(type, detail = {}) {
    window.dispatchEvent(new CustomEvent('usam-pwa:' + type, { detail }));
  }
  const ICONS = {
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5"/>',
    bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
    offline: '<path d="m3 3 18 18M2 8a17 17 0 0 1 3-2m4-1a17 17 0 0 1 13 3M5 12a12 12 0 0 1 3-2m6 0a12 12 0 0 1 5 2m-11 4a6 6 0 0 1 6-1M12 20h.01"/>',
    shield: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6z"/><path d="m8 12 3 3 5-6"/>'
  };
  const svg = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
  const TEXT = {
    en: {
      title:'Install App', subtitle: name => name + ' on your device', intro:'Your platform. One tap away.',
      install:'Install app', guide:'How to install', close:'Remind me later', launcher:'Get the app',
      fast:'Quick access', standalone:'App window', secure:'HTTPS', offlineFeature:'Offline fallback',
      copy:'Copy site link', copied:'Link copied. Open it in your browser.', copyFailed:'Copy the address from your browser and open it in Safari or Chrome.',
      offline:'You are offline. Live content needs a connection.', update:'A new version is ready.', updateButton:'Update & reload', updateDismiss:'Keep working',
      installing:'Complete the installation in your browser.', accepted:'Installation requested. Your browser will finish it.', dismissed:'You can install later from this panel or your browser menu.',
      failed:'That action could not be completed. Try again or use the browser menu.', denied:'Notifications are blocked. Change permission in your browser settings.',
      push:'Enable notifications', pushOK:'Notifications enabled.', pushOff:'Notifications disabled.', pushUnsupported:'Notifications are unavailable here. On iPhone/iPad, install and open the web app first.',
      pushNotConfigured:'Notifications need server configuration for this website.', insecure:'Open this site using HTTPS to enable web app features.',
      hints:{
        native:['Install this website as an app.', 'Confirm in the browser dialog.'],
        ios:['Open Share (sometimes inside the ••• menu).','Choose Add to Home Screen.','Enable Open as Web App if shown, then tap Add.'],
        android:['Open your browser menu (⋮ or ☰).','Choose Install app or Add to Home screen, if available.','Confirm Add or Install.'],
        androidFirefox:['Open the Firefox menu.','Choose Install or Add to Home screen, if available.','Confirm to add the icon.'],
        macSafari:['Open File in Safari’s menu bar.','Choose Add to Dock, if available.','Confirm the app name and click Add.'],
        desktop:['Look for the install icon in the address bar or browser menu.','Choose Install app / Install this site as an app, if available.','Confirm the installation.'],
        inApp:['Open the menu and choose Open in browser.','Use Safari on iPhone, or Chrome / Edge on Android.','Then return here for the installation steps.'],
        generic:['Check the browser menu for Install app, Add to Home Screen, or a similar command.','If none is available, open this link in a browser that supports installation.'],
        insecure:['This page is not in a secure context.','Ask the website owner to enable HTTPS. Localhost works for development.']
      },
      fallback:'Menu names vary by browser and system. If the option is missing on iPhone, try Safari; private browsing can limit installation.',
      noDirect:'If the menu has no install option, use a supported browser or keep using the website.'
    },
    ar: {
      title:'ثبّت التطبيق', subtitle:name => name + ' على جهازك', intro:'منصتك معاك، بضغطة واحدة.',
      install:'تثبيت التطبيق', guide:'طريقة التثبيت', close:'ذكّرني لاحقًا', launcher:'ثبّت التطبيق',
      fast:'وصول سريع', standalone:'نافذة تطبيق', secure:'اتصال آمن', offlineFeature:'صفحة عند انقطاع النت',
      copy:'نسخ رابط الموقع', copied:'تم نسخ الرابط. افتحه في المتصفح.', copyFailed:'انسخ العنوان من المتصفح وافتحه في Safari أو Chrome.',
      offline:'أنت غير متصل. المحتوى المباشر يحتاج إنترنت.', update:'فيه إصدار جديد جاهز.', updateButton:'تحديث وإعادة تحميل', updateDismiss:'المتابعة حاليًا',
      installing:'كمّل التثبيت من نافذة المتصفح.', accepted:'تم طلب التثبيت. المتصفح هيكمل العملية.', dismissed:'تقدر تثبّته لاحقًا من هنا أو من قائمة المتصفح.',
      failed:'تعذّر إتمام الخطوة. جرّب تاني أو استخدم قائمة المتصفح.', denied:'الإشعارات محظورة. عدّل الإذن من إعدادات المتصفح.',
      push:'تفعيل الإشعارات', pushOK:'تم تفعيل الإشعارات.', pushOff:'تم إيقاف الإشعارات.', pushUnsupported:'الإشعارات غير متاحة هنا. على الآيفون والآيباد ثبّت تطبيق الويب وافتحه أولًا.',
      pushNotConfigured:'الإشعارات تحتاج إعداد السيرفر لهذا الموقع.', insecure:'افتح الموقع عبر HTTPS لتفعيل خصائص تطبيق الويب.',
      hints:{
        native:['ثبّت الموقع كتطبيق على جهازك.','أكّد التثبيت من نافذة المتصفح.'],
        ios:['افتح المشاركة Share؛ ممكن تلاقيها داخل قائمة •••.','اختار إضافة إلى الشاشة الرئيسية — Add to Home Screen.','فعّل فتح كتطبيق ويب Open as Web App لو ظهر، ثم اضغط إضافة Add.'],
        android:['افتح قائمة المتصفح ⋮ أو ☰.','اختار تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية لو متاحة.','أكّد باختيار إضافة أو تثبيت.'],
        androidFirefox:['افتح قائمة Firefox.','اختار تثبيت أو إضافة إلى الشاشة الرئيسية لو متاحة.','أكّد إضافة الأيقونة.'],
        macSafari:['افتح File من شريط قوائم Safari.','اختار Add to Dock لو متاحة.','راجع اسم التطبيق واضغط Add.'],
        desktop:['دور على أيقونة التثبيت في شريط العنوان أو قائمة المتصفح.','اختار تثبيت التطبيق أو تثبيت هذا الموقع كتطبيق لو متاحة.','أكّد التثبيت.'],
        inApp:['افتح القائمة واختار فتح في المتصفح.','استخدم Safari على الآيفون، أو Chrome / Edge على أندرويد.','ارجع هنا لخطوات التثبيت المناسبة.'],
        generic:['دور في قائمة المتصفح على تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.','لو الخيار مش موجود، افتح الرابط في متصفح بيدعم التثبيت.'],
        insecure:['الصفحة دي مش في اتصال آمن.','محتاج صاحب الموقع يفعّل HTTPS. للتجربة، localhost مدعوم.']
      },
      fallback:'أسماء القوائم بتختلف حسب المتصفح والنظام. لو الخيار مش ظاهر على الآيفون جرّب Safari؛ التصفح الخاص ممكن يقيّد التثبيت.',
      noDirect:'لو قائمة المتصفح مفيهاش تثبيت، جرّب متصفح بيدعمه أو كمّل استخدام الموقع عادي.'
    }
  };
  function safeURL(path) {
    const url = new URL(path, location.href);
    if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) throw new Error('PWA resources must be on the website origin');
    return url.href;
  }
  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function storageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function storageSet(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* Private/restricted storage: still render. */ } }
  function validate(config) {
    if (!config || !/^[a-z0-9-]{1,64}$/.test(config.appId) || typeof config.name !== 'string' || !config.name || config.name.length > 120) throw new Error('Invalid PWA configuration');
    for (const key of ['manifestUrl','iconUrl','workerUrl','scope']) config[key] = safeURL(config[key]);
    if (!/^#[a-f0-9]{6}$/i.test(config.themeColor)) throw new Error('themeColor must be a six-digit hex color');
    return config;
  }
  function create(config, options) {
    const language = options.lang || config.lang;
    let locale = language === 'auto' ? (/^ar/i.test(document.documentElement.lang || navigator.language) ? 'ar' : 'en') : language;
    if (!TEXT[locale]) locale = 'en';
    let t = TEXT[locale], visible = false, installed = false, registration = null, workerStatus = 'pending';
    let destroyed = false, busy = false, previousFocus = null, reloading = false, wantsReload = false;
    let updateHidden = false, updateWorker = null;
    const cleanup = [], addedNodes = [];
    const platform = detectPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    const key = 'usam-pwa:' + config.appId + ':' + new URL(config.scope).pathname + ':dismiss';
    const display = matchMedia('(display-mode: standalone)');
    const fullscreen = matchMedia('(display-mode: fullscreen)');
    function isInstalled() { return installed || display.matches || fullscreen.matches || navigator.standalone === true; }
    function listen(target, event, callback) {
      if(target.addEventListener) { target.addEventListener(event, callback); cleanup.push(() => target.removeEventListener(event, callback)); }
      else if(event==='change' && target.addListener) { target.addListener(callback); cleanup.push(()=>target.removeListener(callback)); }
    }
    function addMeta(selector, tag, attributes) {
      if (document.head.querySelector(selector)) return;
      const node = document.createElement(tag);
      Object.entries(attributes).forEach(([k,v]) => node.setAttribute(k, v));
      node.setAttribute('data-usam-pwa-owned',''); document.head.append(node); addedNodes.push(node);
    }
    const existingManifest = document.querySelector('link[rel="manifest"]');
    const manifestConflict = Boolean(existingManifest && new URL(existingManifest.href).href !== config.manifestUrl);
    if (manifestConflict) emit('conflict', { kind:'manifest', message:'Existing manifest preserved; merge it during integration.' });
    addMeta('link[rel="manifest"]','link',{rel:'manifest',href:config.manifestUrl});
    addMeta('link[rel="apple-touch-icon"]','link',{rel:'apple-touch-icon',href:config.appleIconUrl || config.iconUrl});
    addMeta('meta[name="theme-color"]','meta',{name:'theme-color',content:config.themeColor});
    addMeta('meta[name="apple-mobile-web-app-capable"]','meta',{name:'apple-mobile-web-app-capable',content:'yes'});
    addMeta('meta[name="apple-mobile-web-app-title"]','meta',{name:'apple-mobile-web-app-title',content:config.shortName || config.name});
    const host = document.createElement('usam-pwa');
    host.setAttribute('data-theme', config.theme === 'light' ? 'light' : 'dark');
    const root = host.attachShadow({mode:'open'});
    const style = element('style');
    if (options.styleNonce) style.nonce = options.styleNonce;
    const rgb = config.themeColor.slice(1).match(/../g).map(x => parseInt(x,16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
    const luminance = rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    style.textContent = STYLES + ':host{--accent:' + config.themeColor + ';--on-accent:' + (luminance > .179 ? '#071e23' : '#ffffff') + '}';
    root.append(style);
    const wrapper = element('div'); wrapper.dir = locale === 'ar' ? 'rtl' : 'ltr'; wrapper.lang = locale; root.append(wrapper);
    const notices = element('div',null,'notices'); wrapper.append(notices);
    const offline = element('div',null,'notice'); offline.setAttribute('role','status'); notices.append(offline);
    const update = element('div',null,'notice');
    const updateText = element('span');
    const updateButton = element('button',null,'secondary'); updateButton.type='button';
    const updateClose = element('button',null,'update-close'); updateClose.type='button'; updateClose.innerHTML=svg('close');
    update.append(updateText,updateButton,updateClose); notices.append(update);
    const launcher = element('button',null,'launcher'); launcher.type='button'; launcher.setAttribute('aria-expanded','false'); wrapper.append(launcher);
    const panel = element('section',null,'panel'); panel.setAttribute('role','region'); panel.setAttribute('aria-labelledby','usam-pwa-title'); panel.hidden=true;
    const head = element('div',null,'head');
    const icon = element('img',null,'app-icon'); icon.alt=''; icon.src=config.iconUrl; icon.width=56; icon.height=56;
    const headText = element('div',null,'head-text');
    const title = element('h2'); title.id='usam-pwa-title';
    const subtitle = element('p',null,'subtitle'); headText.append(title,subtitle);
    const close = element('button',null,'close'); close.type='button'; close.innerHTML=svg('close');
    head.append(icon,headText,close);
    const body = element('div',null,'body');
    const intro = element('p',null,'intro'); const steps = element('ol',null,'steps');
    const hint = element('p',null,'hint'); const action = element('button',null,'primary'); action.type='button';
    const status = element('p',null,'status'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
    const features = element('div',null,'features');
    body.append(intro,steps,hint,action,status,features); panel.append(head,body); wrapper.append(panel); document.body.append(host);
    function mode() { return instructionKey(platform, !!pendingPrompt, window.isSecureContext, window.top !== window.self); }
    function refresh() {
      if (destroyed) return;
      const state = mode();
      if (isInstalled()) visible=false;
      panel.hidden=!visible; launcher.hidden=visible || isInstalled() || config.showLauncher === false;
      launcher.setAttribute('aria-expanded', String(visible));
      launcher.innerHTML=svg('phone'); launcher.append(document.createTextNode(t.launcher));
      close.setAttribute('aria-label',t.close); title.textContent=t.title; subtitle.textContent=t.subtitle(config.name); intro.textContent=t.intro;
      steps.replaceChildren(...t.hints[state].map(text => element('li',text)));
      hint.textContent=platform.ios ? t.fallback : t.noDirect;
      action.hidden=state === 'insecure'; action.disabled=busy;
      action.innerHTML=svg(state === 'native' ? 'arrow' : 'phone');
      action.append(document.createTextNode(state === 'native' ? t.install : t.copy));
      features.replaceChildren();
      for (const [name, label] of [['bolt',t.fast],['phone',t.standalone],...(workerStatus==='active' ? [['offline',t.offlineFeature]] : []),...(window.isSecureContext ? [['shield',t.secure]] : [])]) {
        const item = element('span'); item.innerHTML=svg(name); item.append(document.createTextNode(label)); features.append(item);
      }
      offline.hidden=navigator.onLine; offline.textContent=t.offline;
      update.hidden=!registration?.waiting || updateHidden; updateText.textContent=t.update; updateButton.textContent=t.updateButton; updateClose.setAttribute('aria-label',t.updateDismiss);
    }
    function open(focus = true) {
      if (destroyed || isInstalled()) return false;
      visible=true; previousFocus=document.activeElement; refresh();
      if (focus) close.focus();
      emit('shown',{mode:mode()}); return true;
    }
    function hide(remember = true) {
      visible=false;
      if (remember) storageSet(key,Date.now() + (config.dismissDays ?? 7)*86400000);
      refresh();
      if (previousFocus?.isConnected && typeof previousFocus.focus === 'function') previousFocus.focus();
      previousFocus=null; emit('hidden');
    }
    async function install() {
      if (busy || isInstalled()) return {outcome:isInstalled()?'installed':'busy'};
      if (mode() !== 'native') { open(); return {outcome:'manual',steps:[...t.hints[mode()]]}; }
      const event = pendingPrompt; pendingPrompt=null; busy=true; status.textContent=t.installing; refresh();
      try {
        // Must occur synchronously in the user's click stack, before any await.
        const promptResult = event.prompt();
        const choice = await (event.userChoice || promptResult);
        const outcome=choice?.outcome || 'dismissed';
        status.textContent=outcome==='accepted'?t.accepted:t.dismissed;
        if(outcome==='accepted') hide(false);
        emit('install-result',{outcome}); return {outcome};
      } catch(error) { status.textContent=t.failed; emit('error',{code:'INSTALL_FAILED',message:error.message}); return {outcome:'error'}; }
      finally { busy=false; refresh(); }
    }
    async function copyLink() {
      try {
        // Deliberately excludes page query/hash (which could contain tokens).
        await navigator.clipboard.writeText(new URL(config.startUrl,location.href).href);
        status.textContent=t.copied;
      } catch { status.textContent=t.copyFailed; }
    }
    function observeWaiting() {
      if (registration.waiting && registration.waiting !== updateWorker) { updateWorker=registration.waiting; updateHidden=false; emit('update-available'); }
      refresh();
    }
    async function setupWorker() {
      if (config.serviceWorker === false) { workerStatus='disabled'; return; }
      if (!window.isSecureContext || !('serviceWorker' in navigator) || window.top !== window.self) { workerStatus='unsupported'; return; }
      try {
        const regs=await navigator.serviceWorker.getRegistrations();
        if (destroyed) return;
        const scope=config.scope;
        const conflict=regs.find(reg => (reg.scope.startsWith(scope) || scope.startsWith(reg.scope)) && [reg.active,reg.waiting,reg.installing].some(worker => worker && worker.scriptURL !== config.workerUrl));
        if (conflict) { workerStatus='conflict'; emit('conflict',{kind:'service-worker',scope:conflict.scope}); return; }
        registration=await navigator.serviceWorker.register(config.workerUrl,{scope,updateViaCache:'none'});
        if (destroyed) return;
        workerStatus=registration.active?'active':'installing';
        observeWaiting();
        function observeInstalling() {
          const worker=registration.installing;
          if(!worker) return;
          listen(worker,'statechange',()=>{
            if(worker.state==='activated') { workerStatus='active'; emit('offline-ready'); }
            if(worker.state==='redundant' && !registration.active) { workerStatus='failed'; emit('error',{code:'SW_INSTALL_FAILED'}); }
            observeWaiting();
          });
        }
        observeInstalling(); listen(registration,'updatefound',observeInstalling);
        listen(navigator.serviceWorker,'controllerchange',()=>{
          workerStatus='active'; refresh();
          if(wantsReload && !reloading) { reloading=true; location.reload(); }
        });
        listen(document,'visibilitychange',()=>{if(document.visibilityState==='visible') registration.update().catch(()=>{});});
      } catch(error) { workerStatus='failed'; emit('error',{code:'SW_REGISTRATION_FAILED',message:error.message}); }
      finally { refresh(); }
    }
    async function requestNotifications() {
      if(!config.push?.enabled || !config.push.publicKey) throw new Error(t.pushNotConfigured);
      if(!window.isSecureContext || !('Notification' in window) || !('PushManager' in window) || !registration?.active || (platform.ios && !isInstalled())) throw new Error(t.pushUnsupported);
      // Call this API ONLY from an explicit click, never on init or after arbitrary asynchronous work.
      const permission=await Notification.requestPermission();
      if(permission!=='granted') throw new Error(t.denied);
      const endpoint=safeURL(config.push.endpoint);
      const encoded=config.push.publicKey.replace(/-/g,'+').replace(/_/g,'/');
      const bytes=Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length/4)*4,'=')),c=>c.charCodeAt(0));
      const existing=await registration.pushManager.getSubscription();
      const subscription=existing || await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      try {
        const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(subscription)});
        if(!response.ok) throw new Error('Subscription server returned '+response.status);
      } catch(error) { if(!existing) await subscription.unsubscribe(); throw error; }
      emit('notifications-enabled'); return subscription.toJSON();
    }
    async function disableNotifications() {
      const sub=await registration?.pushManager.getSubscription();
      if(!sub) return false;
      const response=await fetch(safeURL(config.push.endpoint),{method:'DELETE',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});
      if(!response.ok) throw new Error('Unsubscribe server returned '+response.status);
      await sub.unsubscribe(); emit('notifications-disabled'); return true;
    }
    listen(close,'click',()=>hide()); listen(launcher,'click',()=>open());
    listen(action,'click',()=>mode()==='native'?install():copyLink());
    listen(root,'keydown',event=>{if(event.key==='Escape' && visible) {event.preventDefault();hide();}});
    listen(updateButton,'click',()=>{wantsReload=true;registration?.waiting?.postMessage({type:'USAM_PWA_ACTIVATE'});});
    listen(updateClose,'click',()=>{updateHidden=true;refresh();});
    listen(window,'online',refresh); listen(window,'offline',refresh); listen(display,'change',refresh); listen(fullscreen,'change',refresh);
    refresh(); setupWorker();
    const timer=setTimeout(()=>{if(config.autoShow!==false && options.autoShow!==false && Number(storageGet(key)||0)<Date.now()) open(false);},Math.max(0,options.showDelay ?? config.showDelay ?? 2500));
    cleanup.push(()=>clearTimeout(timer));
    return {
      open, hide, install, refresh, requestNotifications, disableNotifications,
      setLanguage(value) { if(!TEXT[value]) throw new Error('Use ar or en'); locale=value;t=TEXT[value];wrapper.dir=value==='ar'?'rtl':'ltr';wrapper.lang=value;status.textContent='';refresh(); },
      markInstalled() { installed=true;visible=false;refresh(); },
      getState:()=>({ready:true,version:'1.0.0',language:locale,mode:mode(),visible,installed:isInstalled(),nativePromptAvailable:!!pendingPrompt,secure:window.isSecureContext,online:navigator.onLine,platform:{...platform},serviceWorker:workerStatus,manifestConflict,notificationPermission:window.Notification?.permission || 'unsupported'}),
      async checkForUpdate() { await registration?.update(); return !!registration?.waiting; },
      async removeWorker() {
        // Explicit developer action; never touches another worker or its caches.
        if(!('serviceWorker' in navigator)) return false;
        const regs=await navigator.serviceWorker.getRegistrations();
        const own=regs.find(reg=>reg.scope===config.scope && [reg.active,reg.waiting,reg.installing].filter(Boolean).every(w=>w.scriptURL===config.workerUrl));
        if(!own) return false;
        await own.unregister();
        const names=await caches.keys();
        await Promise.all(names.filter(name=>name.startsWith(config.cachePrefix)).map(name=>caches.delete(name)));
        registration=null;workerStatus='disabled';refresh();return true;
      },
      destroy() { destroyed=true;cleanup.forEach(fn=>fn());host.remove();addedNodes.forEach(node=>node.remove()); }
    };
  }
  const api={
    async init(options={}) {
      if(current) return api;
      if(starting) return starting;
      const token=++lifecycle;
      starting=(async()=>{
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),10000);
        let response;
        try { response=await fetch(safeURL(options.configUrl || defaultConfigURL),{cache:'no-cache',signal:controller.signal}); }
        finally { clearTimeout(timeout); }
        if(!response.ok) throw new Error('PWA config returned '+response.status);
        const config=validate(await response.json());
        if(document.readyState==='loading') await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
        if(token!==lifecycle) return api;
        current=create(config,options);emit('ready',current.getState());return api;
      })().catch(error=>{emit('error',{code:'INIT_FAILED',message:error.message});throw error;}).finally(()=>{if(token===lifecycle) starting=null;});
      return starting;
    },
    open:()=>current?.open() || false,
    hide:remember=>current?.hide(remember),
    install:()=>current?.install() || Promise.resolve({outcome:'not-ready'}),
    setLanguage:value=>current?.setLanguage(value),
    getState:()=>current?.getState() || {ready:false},
    checkForUpdate:()=>current?.checkForUpdate() || Promise.resolve(false),
    requestNotifications:()=>current ? current.requestNotifications() : Promise.reject(new Error('Initialize PWA first')),
    disableNotifications:()=>current?.disableNotifications() || Promise.resolve(false),
    removeWorker:()=>current?.removeWorker() || Promise.resolve(false),
    destroy() { lifecycle++;current?.destroy();current=null;starting=null;pendingPrompt=null; }
  };
  window.USAMPWA=Object.freeze(api);
  if(script?.hasAttribute('data-auto')) api.init().catch(error=>console.error('[USAM PWA]',error.message));
})(window, document);
