(function () {
  'use strict';

  function getDeviceType() {
    const ua = navigator.userAgent;
    if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
      return 'tablet';
    }
    if (
      /Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)
    ) {
      return 'mobile';
    }
    return 'desktop';
  }

  async function trackPWAStatus() {
    if (typeof state === 'undefined' || !state.user || !state.user.id) return;

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    const device = getDeviceType();
    let pushStatus = false;

    if ('Notification' in window && Notification.permission === 'granted') {
      pushStatus = true;
    }

    try {
      await supa
        .from('profiles')
        .update({
          app_installed: !!isStandalone,
          device_type: device,
          push_enabled: pushStatus,
        })
        .eq('id', state.user.id);
    } catch (e) {
      console.warn('[PWA Tracker] Error:', e);
    }
  }

  let checkInterval = setInterval(() => {
    if (typeof state !== 'undefined' && state.user) {
      clearInterval(checkInterval);
      trackPWAStatus();
    }
  }, 1000);
})();
