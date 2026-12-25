const els = {
  status: document.getElementById('status'),
  door: document.getElementById('door'),
  doorPanel: document.getElementById('doorPanel'),
  btnOpen: document.getElementById('btnOpen'),
  btnClose: document.getElementById('btnClose'),
  apiEndpoint: document.getElementById('apiEndpoint'),
  autoClose: document.getElementById('autoClose'),
};

let isOpen = false;
let endpoint = null;
let autoCloseSec = 0;
let pollTimer = null;
let closeTimer = null;

function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) {}
}

function loadSettings() {
  const storedEndpoint = storageGet('gerbang.endpoint');
  if (storedEndpoint) els.apiEndpoint.value = storedEndpoint;
  const storedAuto = storageGet('gerbang.autoClose');
  if (storedAuto !== null) els.autoClose.value = storedAuto;
  endpoint = els.apiEndpoint.value.trim() || null;
  const parsed = parseInt(els.autoClose.value, 10);
  autoCloseSec = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function saveEndpoint() {
  const value = els.apiEndpoint.value.trim();
  storageSet('gerbang.endpoint', value);
  endpoint = value || null;
  if (endpoint) startPolling();
}

function saveAutoClose() {
  storageSet('gerbang.autoClose', els.autoClose.value);
  const parsed = parseInt(els.autoClose.value, 10);
  autoCloseSec = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function applyOpen(next) {
  if (next === isOpen) return;
  isOpen = next;
  els.door.classList.toggle('open', next);
  els.status.classList.toggle('open', next);
  els.status.textContent = next ? 'Gerbang Terbuka' : 'Gerbang Tertutup';
  els.btnOpen.disabled = next;
  els.btnClose.disabled = !next;
  if (next && autoCloseSec > 0) {
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      applyOpen(false);
    }, autoCloseSec * 1000);
  } else if (!next) {
    window.clearTimeout(closeTimer);
  }
  if (endpoint) apiAction(next);
}

function apiAction(next) {
  if (!endpoint) return;
  const base = endpoint.replace(/\/+$/, '');
  const url = base + (next ? '/open' : '/close');
  fetch(url, { method: 'POST' }).catch(() => {});
  startPolling();
}

function startPolling() {
  if (pollTimer || !endpoint) return;
  pollTimer = window.setInterval(async () => {
    try {
      if (!endpoint) return;
      const base = endpoint.replace(/\/+$/, '');
      const res = await fetch(base + '/status');
      if (!res.ok) return;
      const data = await res.json();
      let open = null;
      if (typeof data === 'object' && data !== null) {
        if (typeof data.open === 'boolean') open = data.open;
        else if (typeof data.state === 'string') open = data.state.toLowerCase() === 'open';
        else if (typeof data.status === 'string') open = data.status.toLowerCase() === 'open';
      }
      if (open !== null && open !== isOpen) applyOpen(open);
    } catch (e) {
    }
  }, 2000);
}

let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  
  const installBtn = document.createElement('button');
  installBtn.textContent = 'Pasang Aplikasi';
  installBtn.id = 'btnInstall';
  installBtn.className = 'btn';
  document.querySelector('.controls').appendChild(installBtn);
  
  installBtn.addEventListener('click', () => {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        installBtn.remove();
      }
      deferredPrompt = null;
    });
  });
});

function init() {
  loadSettings();
  els.apiEndpoint.addEventListener('input', saveEndpoint);
  els.autoClose.addEventListener('input', saveAutoClose);
  els.autoClose.addEventListener('change', saveAutoClose);
  els.btnOpen.addEventListener('click', () => applyOpen(true));
  els.btnClose.addEventListener('click', () => applyOpen(false));
  els.status.textContent = 'Gerbang Tertutup';
  els.status.classList.add('closed');
  els.btnOpen.disabled = false;
  els.btnClose.disabled = true;
  if (endpoint) startPolling();
}


init();
