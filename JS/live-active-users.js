/* ═══════════════════════════════════════════════════════════════
   UPSC TRACKER — Live Active Users Widget (Standalone Fixed)
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  console.log('[live-active] loaded');

  let intervalId = null;
  let observer = null;

  /* ─── inject CSS once ─── */
  function injectCSS() {
    if (document.getElementById('anpLiveCSS')) return;
    const s = document.createElement('style');
    s.id = 'anpLiveCSS';
    s.textContent = `
      @keyframes anpLivePulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50%      { opacity: .55; transform: scale(1.25); }
      }
      .anp-live-card {
        background: linear-gradient(135deg, rgba(16,185,129,.12), rgba(52,211,153,.05), rgba(168,85,247,.08));
        border: 1px solid rgba(16,185,129,.35);
        border-radius: 12px; padding: 12px;
        position: relative; overflow: hidden;
        width: 100%; box-sizing: border-box; margin-top: 10px;
      }
      .anp-live-card::before {
        content: ''; position: absolute; top: -40px; right: -40px;
        width: 160px; height: 160px;
        background: radial-gradient(circle, rgba(16,185,129,.25), transparent 65%);
        pointer-events: none;
      }
      .anp-live-head {
        display: flex; align-items: center; gap: 8px;
        margin-bottom: 12px; padding-bottom: 8px;
        border-bottom: 1px dashed var(--border, rgba(255,255,255,.1));
      }
      .anp-live-head-icon {
        width: 28px; height: 28px; border-radius: 8px;
        background: linear-gradient(135deg, rgba(16,185,129,.25), rgba(52,211,153,.12));
        border: 1px solid rgba(16,185,129,.45);
        display: flex; align-items: center; justify-content: center;
        font-size: .85rem; flex-shrink: 0;
      }
      .anp-live-head-title { font-size: .82rem; font-weight: 800; color: var(--text, #fff); line-height: 1.2; }
      .anp-live-head-sub { font-size: .64rem; color: var(--text-3, #888); margin-top: 1px; }
      .anp-live-grid {
        display: grid; grid-template-columns: 1.2fr 1fr 1fr 1fr;
        gap: 10px; margin-bottom: 12px;
      }
      @media (max-width: 640px) { .anp-live-grid { grid-template-columns: 1fr 1fr; } }
      .anp-live-cell {
        padding: 14px; background: var(--card-2, rgba(255,255,255,.03));
        border: 1px solid var(--border, rgba(255,255,255,.08));
        border-radius: 12px; min-width: 0;
      }
      .anp-live-cell.live {
        background: rgba(16,185,129,.15); border-color: rgba(16,185,129,.45);
      }
      .anp-live-lbl {
        font-size: .58rem; font-weight: 800; letter-spacing: .08em;
        text-transform: uppercase; color: var(--text-3, #888); margin-bottom: 4px;
      }
      .anp-live-cell.live .anp-live-lbl { color: #34D399; }
      .anp-live-val {
        font-size: clamp(1.2rem, 2.8vw, 1.9rem);
        font-weight: 900; color: var(--text, #fff); line-height: 1.1;
      }
      .anp-live-sub { font-size: .66rem; color: var(--text-3, #888); margin-top: 3px; }
      .anp-live-dot {
        display: inline-block; width: 8px; height: 8px; border-radius: 50%;
        background: #34D399; box-shadow: 0 0 8px #34D399;
        animation: anpLivePulse 1.5s infinite; margin-right: 6px;
        vertical-align: middle;
      }
      .anp-live-names {
        padding: 10px 12px; background: var(--card-2, rgba(255,255,255,.03));
        border: 1px solid var(--border, rgba(255,255,255,.08));
        border-radius: 10px;
      }
      .anp-live-names-lbl {
        font-size: .62rem; font-weight: 800; letter-spacing: .06em;
        text-transform: uppercase; color: var(--text-3, #888); margin-bottom: 6px;
      }
      .anp-live-names-list { display: flex; flex-wrap: wrap; gap: 6px; }
      .anp-live-chip {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 4px 10px; background: rgba(16,185,129,.12);
        border: 1px solid rgba(16,185,129,.35); border-radius: 20px;
        font-size: .7rem; color: var(--text-2, #ccc);
      }
      .anp-live-empty {
        padding: 14px; text-align: center; color: var(--text-3, #888);
        font-size: .78rem; background: var(--card-2, rgba(255,255,255,.03));
        border: 1px dashed var(--border, rgba(255,255,255,.08));
        border-radius: 10px;
      }
    `;
    document.head.appendChild(s);
  }

  /* ─── html escape ─── */
  function esc(s) {
    return String(s == null ? '' : s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }

  /* ─── build the card html ─── */
  function buildHtml(profiles) {
    const now = Date.now();
    const inMin = (p, mins) => p.last_seen && now - new Date(p.last_seen).getTime() < mins * 60000;

    const last5 = profiles.filter((p) => inMin(p, 5));
    const last15 = profiles.filter((p) => inMin(p, 15));
    const last60 = profiles.filter((p) => inMin(p, 60));

    const mob5 = last5.filter((p) => p.device_type === 'mobile').length;
    const desk5 = last5.filter((p) => p.device_type === 'desktop').length;
    const tab5 = last5.filter((p) => p.device_type === 'tablet').length;

    return `
      <div class="anp-live-card" id="anpLiveCard">
        <div class="anp-live-head">
          <div class="anp-live-head-icon">🟢</div>
          <div style="flex:1;min-width:0">
            <div class="anp-live-head-title">Live Active Users</div>
            <div class="anp-live-head-sub">Auto-refreshes every 30 seconds</div>
          </div>
        </div>

        <div class="anp-live-grid">
          <div class="anp-live-cell live">
            <div class="anp-live-lbl"><span class="anp-live-dot"></span>Live Now (5 min)</div>
            <div class="anp-live-val">${last5.length}</div>
            <div class="anp-live-sub">users online</div>
          </div>
          <div class="anp-live-cell">
            <div class="anp-live-lbl">Last 15 min</div>
            <div class="anp-live-val" style="color:#14B8A6">${last15.length}</div>
            <div class="anp-live-sub">users active</div>
          </div>
          <div class="anp-live-cell">
            <div class="anp-live-lbl">Last 1 hour</div>
            <div class="anp-live-val" style="color:#A855F7">${last60.length}</div>
            <div class="anp-live-sub">users active</div>
          </div>
          <div class="anp-live-cell">
            <div class="anp-live-lbl">Device Mix (5m)</div>
            <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px">
              <div style="font-size:.72rem;color:var(--text-2,#ccc)">📱 Mobile <strong style="color:var(--text,#fff);float:right">${mob5}</strong></div>
              <div style="font-size:.72rem;color:var(--text-2,#ccc)">💻 Desktop <strong style="color:var(--text,#fff);float:right">${desk5}</strong></div>
              <div style="font-size:.72rem;color:var(--text-2,#ccc)">📟 Tablet <strong style="color:var(--text,#fff);float:right">${tab5}</strong></div>
            </div>
          </div>
        </div>

        ${
          last5.length > 0
            ? `<div class="anp-live-names">
                <div class="anp-live-names-lbl">🟢 Currently Online</div>
                <div class="anp-live-names-list">
                  ${last5
                    .slice(0, 20)
                    .map(
                      (p) => `<span class="anp-live-chip">
                        <span style="width:6px;height:6px;border-radius:50%;background:#34D399;box-shadow:0 0 6px #34D399"></span>
                        ${esc(p.name || p.email || 'User')}
                      </span>`,
                    )
                    .join('')}
                  ${
                    last5.length > 20
                      ? `<span style="font-size:.7rem;color:var(--text-3,#888);align-self:center">+${last5.length - 20} more</span>`
                      : ''
                  }
                </div>
              </div>`
            : `<div class="anp-live-empty">😴 Koi bhi user last 5 minutes me online nahi hai</div>`
        }
      </div>
    `;
  }

  /* ─── fetch + render ─── */
  async function refresh(container) {
    if (!container || !document.body.contains(container)) return;
    try {
      // FIX: window.supa hata kar direct supa use kiya
      const { data, error } = await supa.from('profiles').select('id, name, email, last_seen, device_type');
      if (error) throw error;
      if (!container || !document.body.contains(container)) return;
      const temp = document.createElement('div');
      temp.innerHTML = buildHtml(data || []).trim();
      const oldCard = container.querySelector('#anpLiveCard');
      if (oldCard && temp.firstElementChild) {
        oldCard.replaceWith(temp.firstElementChild);
      }
    } catch (e) {
      console.warn('[live-active] refresh err', e);
    }
  }

  /* ─── inject card into Overview tab ─── */
  function tryInject() {
    // Only inject on Overview tab — detect via a known KPI label
    const kpiGrid = Array.from(document.querySelectorAll('.anp-kpi-grid')).find((el) =>
      el.textContent.includes('Total Users'),
    );
    if (!kpiGrid) return false;

    // Already injected? bail.
    if (document.getElementById('anpLiveCard') && kpiGrid.parentElement.querySelector('#anpLiveCard')) return true;

    // Parent wrap — insert after the KPI grid
    const wrap = kpiGrid.parentElement; // .anp-wrap
    if (!wrap) return false;

    const holder = document.createElement('div');
    holder.id = 'anpLiveHolder';
    holder.style.width = '100%';
    holder.innerHTML =
      '<div class="anp-live-card" id="anpLiveCard" style="padding:20px;text-align:center;color:var(--text-3)">Loading live users…</div>';

    // Insert right after kpiGrid
    if (kpiGrid.nextSibling) wrap.insertBefore(holder, kpiGrid.nextSibling);
    else wrap.appendChild(holder);

    // First fetch
    refresh(holder);

    // Start refresh interval
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(() => {
      if (!document.body.contains(holder)) {
        clearInterval(intervalId);
        intervalId = null;
        return;
      }
      refresh(holder);
    }, 30000);

    return true;
  }

  /* ─── watch DOM for overview being rendered ─── */
  function startObserver() {
    if (observer) observer.disconnect();
    observer = new MutationObserver(() => {
      tryInject();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Also try immediately (in case overview is already rendered)
    tryInject();
  }

  /* ─── boot ─── */
  function boot() {
    // FIX: window.supa check hata kar safe check lagaya hai
    let isSupaLibReady = false;
    try {
      isSupaLibReady = typeof supa !== 'undefined';
    } catch (e) {}

    if (!isSupaLibReady) {
      setTimeout(boot, 500);
      return;
    }
    injectCSS();
    startObserver();
    console.log('[live-active] ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
