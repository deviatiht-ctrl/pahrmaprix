// ============================================================
// PWA — Service Worker Registration + Install Prompt
// ============================================================

(function () {
  'use strict';

  // ===== SERVICE WORKER REGISTRATION =====
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(reg => {
          // Check for updates every 60 seconds
          setInterval(() => reg.update(), 60000);

          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            newWorker?.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdateBanner();
              }
            });
          });
        })
        .catch(() => {});
    });
  }

  // ===== INSTALL PROMPT (Android/Desktop) =====
  let deferredPrompt = null;
  const installBannerKey = 'pwa-install-dismissed';

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;

    // Don't show if user already dismissed
    if (!sessionStorage.getItem(installBannerKey)) {
      setTimeout(showInstallBanner, 2500);
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    removeInstallBanner();
  });

  function showInstallBanner() {
    if (document.getElementById('pwa-install-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'pwa-install-banner';
    banner.innerHTML = `
      <div class="pwa-banner-inner">
        <div class="pwa-banner-icon">
          <img src="/icons/icon.svg" alt="Pharma prix" width="40" height="40"/>
        </div>
        <div class="pwa-banner-text">
          <strong>Installer Pharma prix</strong>
          <span>Accédez à votre pharmacie depuis l'écran d'accueil</span>
        </div>
        <div class="pwa-banner-actions">
          <button class="pwa-btn-install" id="pwa-install-btn">Installer</button>
          <button class="pwa-btn-dismiss" id="pwa-dismiss-btn" aria-label="Fermer">✕</button>
        </div>
      </div>
    `;

    document.body.appendChild(banner);

    // Animate in
    requestAnimationFrame(() => banner.classList.add('pwa-banner-visible'));

    document.getElementById('pwa-install-btn')?.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      removeInstallBanner();
      if (outcome === 'accepted') {
        showToastPWA('Pharma prix installé avec succès !', 'success');
      }
    });

    document.getElementById('pwa-dismiss-btn')?.addEventListener('click', () => {
      sessionStorage.setItem(installBannerKey, '1');
      removeInstallBanner();
    });
  }

  function removeInstallBanner() {
    const banner = document.getElementById('pwa-install-banner');
    if (!banner) return;
    banner.classList.remove('pwa-banner-visible');
    setTimeout(() => banner.remove(), 400);
  }

  // ===== UPDATE BANNER =====
  function showUpdateBanner() {
    if (document.getElementById('pwa-update-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'pwa-update-banner';
    banner.innerHTML = `
      <div class="pwa-banner-inner">
        <div class="pwa-banner-icon" style="background:#0A2463">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div class="pwa-banner-text">
          <strong>Mise à jour disponible</strong>
          <span>Une nouvelle version de Pharma prix est prête</span>
        </div>
        <div class="pwa-banner-actions">
          <button class="pwa-btn-install" id="pwa-update-btn">Mettre à jour</button>
          <button class="pwa-btn-dismiss" id="pwa-update-dismiss" aria-label="Fermer">✕</button>
        </div>
      </div>
    `;

    document.body.appendChild(banner);
    requestAnimationFrame(() => banner.classList.add('pwa-banner-visible'));

    document.getElementById('pwa-update-btn')?.addEventListener('click', () => {
      window.location.reload();
    });
    document.getElementById('pwa-update-dismiss')?.addEventListener('click', () => {
      banner.classList.remove('pwa-banner-visible');
      setTimeout(() => banner.remove(), 400);
    });
  }

  // ===== MINI TOAST (standalone) =====
  function showToastPWA(message, type = 'info') {
    if (typeof showToast === 'function') {
      showToast(message, type);
      return;
    }
    const t = document.createElement('div');
    t.style.cssText = `
      position:fixed;bottom:90px;left:50%;transform:translateX(-50%);
      background:#0F172A;color:white;padding:10px 20px;border-radius:999px;
      font-size:0.85rem;font-weight:600;z-index:9999;white-space:nowrap;
      box-shadow:0 4px 20px rgba(0,0,0,0.3);
    `;
    t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  // ===== iOS INSTALL HINT =====
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.navigator.standalone === true;
  const iOSHintKey = 'pwa-ios-hint-shown';

  if (isIOS && !isStandalone && !localStorage.getItem(iOSHintKey)) {
    setTimeout(() => {
      const hint = document.createElement('div');
      hint.id = 'pwa-ios-hint';
      hint.innerHTML = `
        <div class="pwa-ios-inner">
          <button class="pwa-btn-dismiss" id="pwa-ios-close" aria-label="Fermer">✕</button>
          <div class="pwa-ios-icon">
            <img src="/icons/icon.svg" alt="Pharma prix" width="52" height="52"/>
          </div>
          <p><strong>Installer Pharma prix sur iPhone</strong></p>
          <p class="pwa-ios-sub">Appuyez sur <span class="pwa-ios-share">⬆</span> puis <em>« Sur l'écran d'accueil »</em></p>
          <div class="pwa-ios-arrow">▼</div>
        </div>
      `;
      document.body.appendChild(hint);
      requestAnimationFrame(() => hint.classList.add('pwa-ios-visible'));

      document.getElementById('pwa-ios-close')?.addEventListener('click', () => {
        localStorage.setItem(iOSHintKey, '1');
        hint.classList.remove('pwa-ios-visible');
        setTimeout(() => hint.remove(), 400);
      });
    }, 4000);
  }
})();

