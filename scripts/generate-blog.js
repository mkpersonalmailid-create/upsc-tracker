// scripts/generate-blog.js
// ─────────────────────────────────────────────────────────────
// Daily UPSC blog generator.
//   * Alternates between MICRO static topics and CURRENT AFFAIRS
//   * Every post is labelled GS-I / II / III / IV
//   * OpenRouter web search is switched on so facts come from live sources
//   * Unsplash hero image is downloaded to images/blog/ (workflow must commit it)
// Single self-contained file. Nothing else needs to be created.
// ─────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
/* ═══════════════════════════════════════════════════════════
   CONFIG
   ═══════════════════════════════════════════════════════════ */
const API_KEY = process.env.OPENROUTER_API_KEY;

// Models are tried in this order. Override without editing code:
//   BLOG_MODELS="deepseek/deepseek-chat,google/gemini-2.5-flash"
// Check the exact IDs on https://openrouter.ai/models if a model stops working.
const MODELS = (
  process.env.BLOG_MODELS || 'deepseek/deepseek-chat,google/gemini-2.5-flash,qwen/qwen3.6-plus-preview:free'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// OpenRouter web search plugin (real sources, needed for current affairs).
// Set WEB_SEARCH=0 in the workflow to switch off (cheaper, but less accurate).
const USE_WEB = process.env.WEB_SEARCH !== '0';

const MAX_ATTEMPTS = 4;
const NOW = new Date();
const TODAY = NOW.toISOString().split('T')[0];
const UTM = 'utm_source=upsc_study_tracker&utm_medium=referral';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ═══════════════════════════════════════════════════════════
   PART 1: SITE CHROME (navbar, footer, theme CSS). Unchanged design.
   ═══════════════════════════════════════════════════════════ */
const SITE = 'https://upscstudytracker.co.in';
const LOGO_URL = 'https://i.ibb.co/vxGqtDqg/upsc-study-tracker-logo-1.png';

/* Base page CSS (the big <style> block of the old buildHtmlTemplate) */
const BASE_CSS = `
*{margin:0;padding:0;box-sizing:border-box}
:root{--bg:#08040F;--bg-2:#0F0818;--card:#141024;--card-2:#1C1630;--border:rgba(255,255,255,.06);--border-2:rgba(255,255,255,.12);--text:#FFF;--text-2:#A99BC7;--text-3:#645682;--pink:#EC4899;--purple:#A855F7;--amber:#FBBF24;--emerald:#34D399;--grad-1:linear-gradient(135deg,#8B5CF6,#EC4899)}
body{font-family:'Inter',system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);line-height:1.75;font-size:16.5px;-webkit-font-smoothing:antialiased;overflow-x:hidden}
body::before{content:'';position:fixed;inset:0;pointer-events:none;z-index:0;background:radial-gradient(circle at 15% 20%,rgba(168,85,247,.12),transparent 45%),radial-gradient(circle at 85% 80%,rgba(236,72,153,.10),transparent 45%)}
a{color:var(--purple);text-decoration:none;font-weight:600}
a:hover{color:var(--pink);text-decoration:underline}
.container{max-width:780px;margin:0 auto;padding:0 20px;position:relative;z-index:1}

/* ═══ UNIFIED NAVBAR ═══ */
.navbar{position:fixed;top:0;left:0;right:0;z-index:100;padding:18px 0;background:rgba(8,4,15,.5);backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);border-bottom:1px solid transparent;transition:all .4s cubic-bezier(0.32,0.72,0,1)}
.navbar.scrolled{background:rgba(8,4,15,.88);border-bottom-color:var(--border);padding:12px 0;box-shadow:0 8px 32px rgba(0,0,0,.4)}
.nav-wrap{max-width:1400px;margin:0 auto;padding:0 32px}
.nav-inner{display:flex;justify-content:space-between;align-items:center;max-width:none;padding:0}
.nav-logo{display:flex;align-items:center;gap:12px;font-weight:800;font-size:1.05rem;color:var(--text);transition:transform .3s cubic-bezier(0.34,1.56,0.64,1);text-decoration:none}
.nav-logo:hover{transform:scale(1.02)}
.nav-logo img{width:38px;height:38px;border-radius:11px;box-shadow:0 4px 14px rgba(168,85,247,.4)}
.nav-links{display:flex;align-items:center;gap:32px}
.nav-links a{font-size:.9rem;color:var(--text-2);font-weight:600;transition:color .25s;text-decoration:none;position:relative}
.nav-links a:not(.nav-cta):hover{color:var(--text)}
.nav-cta{background:var(--grad-1);color:#fff!important;padding:11px 22px;border-radius:12px;font-weight:800;font-size:.86rem;box-shadow:0 6px 20px rgba(168,85,247,.4);transition:all .3s cubic-bezier(0.34,1.56,0.64,1);text-decoration:none}
.nav-cta:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(236,72,153,.55);filter:brightness(1.08)}
@media(max-width:860px){.nav-links a:not(.nav-cta){display:none}}

/* ═══ ARTICLE ═══ */
.article{padding:150px 0 80px;position:relative;z-index:1}
.breadcrumb{font-size:.82rem;color:var(--text-3);margin-bottom:20px}
.breadcrumb a{color:var(--text-2);font-weight:500}
h1{font-size:clamp(1.9rem,4.5vw,2.8rem);font-weight:900;letter-spacing:-.03em;line-height:1.15;margin-bottom:18px;background:linear-gradient(135deg,#fff 0%,#C4B5FD 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
.meta{display:flex;gap:18px;font-size:.82rem;color:var(--text-3);margin-bottom:32px;padding-bottom:24px;border-bottom:1px solid var(--border);flex-wrap:wrap}
.meta span{display:inline-flex;align-items:center;gap:6px}

h2{font-size:1.5rem;font-weight:800;letter-spacing:-.02em;margin:40px 0 16px;line-height:1.3;color:var(--text)}
h3{font-size:1.15rem;font-weight:700;margin:28px 0 12px;color:var(--text)}
p{margin-bottom:18px;color:var(--text-2);font-size:1.02rem}
ul,ol{margin:16px 0 20px 24px;color:var(--text-2)}
li{margin-bottom:10px;line-height:1.7}
strong{color:var(--text);font-weight:700}
blockquote{background:linear-gradient(135deg,rgba(168,85,247,.08),rgba(236,72,153,.05));border-left:4px solid var(--purple);padding:18px 24px;border-radius:10px;margin:24px 0;color:var(--text-2);font-style:italic}

table{width:100%;border-collapse:collapse;margin:24px 0;font-size:.92rem;display:block;overflow-x:auto}
th,td{border:1px solid var(--border-2);padding:10px 14px;text-align:left;color:var(--text-2)}
th{background:var(--card-2);color:var(--text)}

.callout{background:linear-gradient(135deg,rgba(168,85,247,.1),rgba(236,72,153,.06));border:1px solid rgba(168,85,247,.3);border-left:4px solid var(--purple);border-radius:12px;padding:20px 24px;margin:28px 0;color:var(--text-2)}
.callout strong{color:var(--purple)}

.cta-box{background:linear-gradient(135deg,rgba(251,191,36,.12),rgba(236,72,153,.08));border:1px solid rgba(251,191,36,.35);border-radius:16px;padding:32px 28px;margin:40px 0;text-align:center}
.cta-box h3{margin:0 0 10px;font-size:1.3rem;color:var(--text)}
.cta-box p{margin-bottom:20px;color:var(--text-2)}
.cta-btn{display:inline-block;background:var(--grad-1);color:#fff;padding:14px 32px;border-radius:12px;font-weight:800;font-size:.95rem;box-shadow:0 8px 24px rgba(168,85,247,.4);transition:all .25s;text-decoration:none}
.cta-btn:hover{transform:translateY(-2px);box-shadow:0 12px 32px rgba(236,72,153,.5);color:#fff;text-decoration:none}

.read-next{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:24px;margin:30px 0;position:relative;z-index:1}
.read-next a{color:var(--text-2);font-weight:600;font-size:.95rem;transition:.2s}
.read-next a:hover{color:var(--purple);padding-left:4px}

.faq{margin:40px 0}
.faq-item{background:var(--card);border:1px solid var(--border);border-radius:12px;margin-bottom:12px;overflow:hidden;transition:.25s}
.faq-item:hover{border-color:var(--border-2)}
.faq-q{padding:18px 22px;font-weight:700;font-size:.95rem;cursor:pointer;display:flex;justify-content:space-between;align-items:center;color:var(--text);user-select:none}
.faq-q::after{content:'+';font-size:1.4rem;color:var(--text-3);transition:.3s}
.faq-item.open .faq-q::after{transform:rotate(45deg);color:var(--purple)}
.faq-a{padding:0 22px;max-height:0;overflow:hidden;transition:.3s;color:var(--text-2);font-size:.92rem}
.faq-item.open .faq-a{padding:0 22px 20px;max-height:600px}

/* ═══ UNIFIED FOOTER ═══ */
footer{padding:80px 32px 32px;border-top:1px solid var(--border);background:var(--bg-2);position:relative;z-index:1;margin-top:100px;text-align:left}
.footer-wrap{max-width:1400px;margin:0 auto}
.footer-grid{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:60px;margin-bottom:56px}
@media(max-width:768px){.footer-grid{grid-template-columns:1fr 1fr;gap:40px}}
.footer-brand img{width:48px;height:48px;border-radius:12px;margin-bottom:16px;box-shadow:0 6px 18px rgba(168,85,247,.35)}
.footer-brand p{color:var(--text-3);font-size:.88rem;max-width:300px;line-height:1.7;margin-bottom:20px}
.footer-social{display:flex;gap:10px;flex-wrap:wrap}
.footer-social a{width:40px;height:40px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;color:var(--text-2);transition:all .3s cubic-bezier(0.34,1.56,0.64,1);margin:0}
.footer-social a svg{width:18px;height:18px;fill:currentColor}
.footer-social a:hover{background:var(--grad-1);color:#fff;border-color:transparent;transform:translateY(-3px) scale(1.05);box-shadow:0 10px 28px rgba(168,85,247,.45)}
.footer-col h4{font-size:.78rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--text);margin-bottom:20px}
.footer-col a{display:block;color:var(--text-3);font-size:.88rem;margin-bottom:12px;transition:all .3s;text-decoration:none}
.footer-col a:hover{color:var(--purple);transform:translateX(4px);text-decoration:none}
.footer-bottom{padding-top:32px;border-top:1px solid var(--border);text-align:center;color:var(--text-3);font-size:.83rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center}
@media(max-width:600px){.footer-bottom{justify-content:center;text-align:center}}

@media(max-width:600px){
  body{font-size:15.5px}
  h1{font-size:1.65rem}
  h2{font-size:1.25rem}
  .article{padding:130px 0 60px}
  .cta-box{padding:24px 20px}
  .nav-cta{padding:8px 14px;font-size:.78rem}
  .read-next{padding:18px}
}
`;

/* ═══════════════════════════════════════════════════════════
   SHARED NAVBAR + FOOTER
   ═══════════════════════════════════════════════════════════ */

const NAVBAR_HTML = `<nav class="navbar" id="navbar">
  <div class="nav-wrap">
    <div class="nav-inner">
          <button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Open menu" onclick="var d=document.getElementById('mobileDrawer'),b=document.getElementById('mobileDrawerBackdrop');if(d&&b){var o=d.classList.toggle('open');b.classList.toggle('open',o);document.body.style.overflow=o?'hidden':'';}">☰</button>
          <a href="/" class="nav-logo">
        <img src="${LOGO_URL}" alt="UPSC Study Tracker">
        <span>UPSC Study Tracker</span>
      </a>
      <div class="nav-links">
        <a href="/">Home</a>
            <a href="/#how">How it works</a>
        <a href="/#pricing">Pricing</a>
  <a href="/#comparison">Compare</a>
            <a href="/blog/" class="active">Blog</a>
        <div class="nav-dropdown">
          <button type="button" class="nav-dropdown-trigger" aria-expanded="false">Features <span class="nav-badge-new">NEW</span> ▾</button>
          <div class="nav-dropdown-menu">
                <a href="/?tab=home#preview"><strong>Home Command Center</strong></a>
                <a href="/?tab=study#preview"><strong>Study Timer &amp; PiP</strong></a>
                <a href="/?tab=dashboard#preview"><strong>Live Dashboard</strong></a>
                <a href="/?tab=calendar#preview"><strong>Study Calendar</strong></a>
                <a href="/?tab=analytics#preview"><strong>Deep Work Analytics</strong></a>
                <a href="/#partner"><strong>Study With Partner <span class="nav-badge-new">NEW</span></strong></a>
                <a href="/?tab=insights#preview"><strong>Smart Insights</strong></a>
                <a href="/#features"><strong>Syllabus, Revision &amp; Tests</strong></a>
              </div>
        </div>
        <a href="/#faq">FAQ</a>
        <button type="button" class="theme-toggle" id="themeToggle" aria-label="Toggle light/dark theme" title="Toggle theme"></button>
        <a href="/auth.html" class="nav-cta">LOGIN/SIGN UP →</a>
      </div>
    </div>
  </div>
</nav>`;

const FOOTER_HTML = `<footer>
  <div class="footer-wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <img src="${LOGO_URL}" alt="Logo">
        <p>The all-in-one study tracker for serious UPSC aspirants. Track, analyze, and crack UPSC with data.</p>
        <div class="footer-social">
          <a href="https://wa.me/?text=Check%20out%20UPSC%20Study%20Tracker%3A%20https%3A%2F%2Fupscstudytracker.co.in" target="_blank" rel="noopener" title="WhatsApp"><svg viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></a>
          <a href="https://twitter.com/intent/tweet?url=https%3A%2F%2Fupscstudytracker.co.in&text=Free%20UPSC%20Study%20Tracker" target="_blank" rel="noopener" title="X"><svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>
          <a href="https://t.me/share/url?url=https%3A%2F%2Fupscstudytracker.co.in&text=Free%20UPSC%20Study%20Tracker" target="_blank" rel="noopener" title="Telegram"><svg viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></a>
          <a href="https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fupscstudytracker.co.in" target="_blank" rel="noopener" title="LinkedIn"><svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>
          <a href="https://www.reddit.com/submit?url=https%3A%2F%2Fupscstudytracker.co.in&title=Free%20UPSC%20Study%20Tracker" target="_blank" rel="noopener" title="Reddit"><svg viewBox="0 0 24 24"><path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.688-.561-1.249-1.249-1.249zm-5.466 3.321a.32.32 0 0 0-.217.062c-.005.005-.041.037-.041.074 0 .035.031.078.043.091.82.816 2.192 1.066 3.431 1.066 1.24 0 2.61-.25 3.432-1.066.012-.013.043-.056.043-.091 0-.037-.036-.069-.041-.074a.32.32 0 0 0-.217-.062.352.352 0 0 0-.143.036c-.729.329-1.585.487-2.533.487-.947 0-1.803-.158-2.533-.487a.352.352 0 0 0-.143-.036z"/></svg></a>
        </div>
      </div>
      <div class="footer-col">
        <h4>Product</h4>
        <a href="/auth.html">App</a>
        <a href="/#features">Features</a>
        <a href="/#pricing">Pricing</a>
        <a href="/#faq">FAQ</a>
      </div>
      <div class="footer-col">
        <h4>Resources</h4>
        <a href="/blog/">Blog</a>
        <a href="/blog/">Beginner's Guide</a>
        <a href="/blog/">Book List</a>
      </div>
      <div class="footer-col">
        <h4>Company</h4>
        <a href="/about.html">About</a>
        <a href="/contact.html">Contact</a>
        <a href="/privacy.html">Privacy</a>
        <a href="/terms.html">Terms</a>
      </div>
    </div>
    <div class="footer-bottom">
      <div>© 2026 UPSC Study Tracker · Built with ❤️ for aspirants</div>
      <div>Made in India 🇮🇳</div>
    </div>
  </div>
</footer>`;

/* ═══════════════════════════════════════════════════════════
   SHARED HEAD EXTRAS (theme stylesheet + mobile drawer CSS)
   ═══════════════════════════════════════════════════════════ */

const THEME_OVERRIDES_CSS = `
<link rel="stylesheet" href="/CSS/website-theme.css" />
<style>
  .container{max-width:1180px!important;width:100%!important;padding:0 24px!important}
  @media(max-width:640px){.container{padding:0 16px!important}}
  .theme-toggle{margin-left:20px!important;margin-right:26px!important}
  .theme-toggle::before{content:"Dark Theme"!important;color:var(--text-2,#a99bc7)}
  html[data-theme="light"] .theme-toggle::before{content:"Light Theme"!important;color:#475569}
  html[data-theme="light"]{--text:#0f172a;--text-2:#334155;--text-3:#475569;--bg:#f8fafc;--bg-2:#f1f5f9;--card:#ffffff;--card-2:#f1f5f9;--border:rgba(15,23,42,0.08)}
  html[data-theme="light"] .nav-logo,html[data-theme="light"] .nav-links a:not(.nav-cta),html[data-theme="light"] .nav-dropdown-trigger,html[data-theme="light"] h1,html[data-theme="light"] h2,html[data-theme="light"] h3,html[data-theme="light"] h4,html[data-theme="light"] strong,html[data-theme="light"] b{color:#0f172a!important}
  html[data-theme="light"] p,html[data-theme="light"] li,html[data-theme="light"] .footer-brand p,html[data-theme="light"] .footer-col a,html[data-theme="light"] .footer-bottom{color:#334155!important}
  html[data-theme="light"] th{background:#f1f5f9!important;color:#0f172a!important}
  html[data-theme="light"] td{color:#334155!important}
  html[data-theme="light"] h1,html[data-theme="light"] .article-title{color:#0f172a!important;-webkit-text-fill-color:#0f172a!important}
  .cta-box{border-radius:20px!important;padding:32px 28px!important;border:1px solid rgba(168,85,247,0.28)!important;box-shadow:0 16px 40px rgba(139,92,246,0.14)!important;backdrop-filter:blur(14px)}
  .cta-box a,.cta-box .cta-btn,html[data-theme="light"] .cta-box a{color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;background:linear-gradient(135deg,#8b5cf6,#ec4899)!important;padding:12px 26px!important;border-radius:12px!important;font-weight:700!important;box-shadow:0 8px 24px rgba(168,85,247,0.35)!important;display:inline-flex!important;align-items:center!important;gap:8px!important;transition:transform .2s ease,box-shadow .2s ease!important}
  .cta-box a:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(236,72,153,0.45)!important;text-decoration:none!important}
</style>
<style id="mobile-drawer-responsive-css">
  .mobile-menu-btn{display:none;align-items:center;justify-content:center;width:38px;height:38px;border-radius:10px;border:1px solid var(--border-2,rgba(255,255,255,0.14));background:rgba(168,85,247,0.12);color:var(--text,#fff);font-size:1.2rem;cursor:pointer;flex-shrink:0;margin-right:8px}
  html[data-theme="light"] .mobile-menu-btn{color:#0f172a;border-color:rgba(15,23,42,0.15);background:rgba(15,23,42,0.05)}
  .mobile-drawer-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);z-index:998;opacity:0;visibility:hidden;transition:opacity .25s ease,visibility .25s ease}
  .mobile-drawer-backdrop.open{opacity:1;visibility:visible}
  .mobile-drawer{position:fixed;top:0;left:0;bottom:0;width:280px;max-width:82vw;background:var(--bg-2,#0f0818);border-right:1px solid var(--border-2,rgba(255,255,255,0.12));z-index:999;transform:translateX(-100%);transition:transform .28s cubic-bezier(0.32,0.72,0,1);display:flex;flex-direction:column;padding:20px 18px;overflow-y:auto;box-shadow:8px 0 32px rgba(0,0,0,0.45)}
  .mobile-drawer.open{transform:translateX(0)}
  html[data-theme="light"] .mobile-drawer{background:#ffffff;border-right-color:rgba(15,23,42,0.1);box-shadow:8px 0 32px rgba(15,23,42,0.12)}
  .mobile-drawer-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;margin-bottom:12px;border-bottom:1px solid var(--border,rgba(255,255,255,0.08))}
  .mobile-drawer-close{width:34px;height:34px;border-radius:9px;border:1px solid var(--border-2,rgba(255,255,255,0.14));background:transparent;color:var(--text,#fff);font-size:1.1rem;cursor:pointer}
  html[data-theme="light"] .mobile-drawer-close{color:#0f172a;border-color:rgba(15,23,42,0.15)}
  .mobile-drawer a{display:flex;align-items:center;justify-content:space-between;padding:11px 12px;border-radius:10px;font-size:0.95rem;font-weight:600;color:var(--text-2,#a99bc7);text-decoration:none;transition:background .15s,color .15s}
  .mobile-drawer a:hover{background:rgba(168,85,247,0.14);color:var(--text,#fff)}
  html[data-theme="light"] .mobile-drawer a{color:#334155}
  html[data-theme="light"] .mobile-drawer a:hover{background:rgba(124,58,237,0.08);color:#0f172a}
  @media(max-width:960px){
    .mobile-menu-btn{display:inline-flex!important}
    .nav-wrap{padding:0 14px!important}
    .nav-logo{font-size:0.92rem!important;gap:8px!important;white-space:nowrap!important}
    .nav-logo span{white-space:nowrap!important}
    .nav-logo img{width:30px!important;height:30px!important}
    .nav-links{gap:8px!important;justify-content:flex-end!important}
    .nav-links a:not(.nav-cta),.nav-dropdown{display:none!important}
    .nav-cta{padding:8px 13px!important;font-size:0.78rem!important;border-radius:10px!important;white-space:nowrap!important}
    .theme-toggle{margin-left:0!important}
    .wrap,.container,main{padding-left:16px!important;padding-right:16px!important}
  }
</style>
<style id="mobile-v2-polish">
  .nav-links{flex:1!important;display:flex!important;align-items:center!important;gap:4px!important}
  .nav-links>a:first-child{margin-left:auto!important}
  .nav-links .theme-toggle{margin-left:auto!important;margin-right:26px!important}
  .nav-links .nav-dropdown-menu a,.nav-links .nav-dropdown-menu a:first-child{margin-left:0!important;display:block!important;text-align:left!important}
  .read-next,.cta-box{max-width:1132px!important;width:calc(100% - 32px)!important;margin-left:auto!important;margin-right:auto!important;border-radius:20px!important}

  html,body{overflow-x:hidden!important;max-width:100%!important}
  .navbar{position:fixed!important;top:0!important;left:0!important;right:0!important;width:100%!important;z-index:1000!important}
  .nav-logo,.nav-logo:hover,.nav-logo *{animation:none!important;transition:none!important}

  @media(max-width:960px){
    .nav-links,.nav-links .theme-toggle,.nav-links .nav-cta{display:none!important}
    .nav-inner{position:relative!important;justify-content:center!important;min-height:42px!important}
    .mobile-menu-btn{position:absolute!important;left:0!important;top:50%!important;transform:translateY(-50%)!important;margin-right:0!important}
    .nav-logo,.nav-logo:hover{text-transform:uppercase!important;letter-spacing:0.04em!important;font-size:1rem!important;justify-content:center!important;animation:none!important;transform:none!important;transition:none!important}.nav-logo img{width:34px!important;height:34px!important}
  }
  @media(max-width:768px){
    .demo-window,.demo-window>*,.demo-body,.demo-stage,.demo-frame,.mock-frame{height:auto!important;min-height:0!important;aspect-ratio:auto!important}
    .demo-window img,.demo-frame img,.mock-frame img{width:100%!important;height:auto!important;max-height:none!important;object-fit:contain!important;display:block!important}
    #features .bento,.bento,.feat-grid,.features-grid{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;overflow-x:auto!important;scroll-snap-type:x mandatory!important;gap:14px!important;padding:8px 4px 14px!important;-webkit-overflow-scrolling:touch}
    #features .bento>*,.bento-item,.bento-item.large,.bento-item.wide,.feat-grid>*,.features-grid>*{flex:0 0 82%!important;min-width:82%!important;max-width:82%!important;width:82%!important;grid-column:auto!important;scroll-snap-align:start!important}
    .pricing-grid,.plans-grid{display:flex!important;overflow-x:auto!important;scroll-snap-type:x mandatory!important;gap:16px!important;padding:8px 4px 14px!important;-webkit-overflow-scrolling:touch}
    .pricing-grid>*,.plans-grid>*{flex:0 0 85%!important;scroll-snap-align:center!important}
  }
  @media(max-width:640px){
    .footer-grid{grid-template-columns:repeat(3,1fr)!important;gap:24px 12px!important;text-align:left!important}
    .footer-brand{grid-column:1/-1!important;text-align:center!important}
    .footer-brand img{margin-left:auto!important;margin-right:auto!important}
    .footer-brand p{max-width:100%!important;margin-left:auto!important;margin-right:auto!important}
    .footer-social{justify-content:center!important}
  }
  .drawer-theme-btn{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:8px;padding:11px 12px;border-radius:10px;border:1px solid var(--border-2,rgba(255,255,255,0.14));background:rgba(168,85,247,0.1);color:var(--text,#fff);font-size:0.92rem;font-weight:600;cursor:pointer;font-family:inherit}
  html[data-theme="light"] .drawer-theme-btn{color:#0f172a;border-color:rgba(15,23,42,0.14);background:rgba(15,23,42,0.04)}
</style>`;

const MOBILE_DRAWER_HTML = `<div class="mobile-drawer-backdrop" id="mobileDrawerBackdrop" onclick="var d=document.getElementById('mobileDrawer'),b=document.getElementById('mobileDrawerBackdrop');if(d)d.classList.remove('open');if(b)b.classList.remove('open');document.body.style.overflow='';"></div>
<aside class="mobile-drawer" id="mobileDrawer" aria-label="Mobile Navigation">
  <div class="mobile-drawer-head">
    <strong style="font-size:0.95rem;">UPSC Study Tracker</strong>
    <button type="button" class="mobile-drawer-close" id="mobileDrawerClose" aria-label="Close menu" onclick="var d=document.getElementById('mobileDrawer'),b=document.getElementById('mobileDrawerBackdrop');if(d)d.classList.remove('open');if(b)b.classList.remove('open');document.body.style.overflow='';">✕</button>
  </div>
  <a href="/">Home</a>
            <a href="/#how">How it works</a>
  <a href="/#pricing">Pricing</a>
  <a href="/blog/">Blog</a>
  <a href="/#features">Features</a>
  <a href="/#faq">FAQ</a>
  <a href="/about.html">About</a>
  <a href="/contact.html">Contact</a>
  <button type="button" class="drawer-theme-btn" id="drawerThemeBtn" onclick="var r=document.documentElement,n=r.getAttribute('data-theme')==='light'?'dark':'light';n==='light'?r.setAttribute('data-theme','light'):r.removeAttribute('data-theme');try{localStorage.setItem('upsc_website_theme',n);}catch(e){}var l=document.getElementById('drawerThemeLabel');if(l)l.textContent=n==='light'?'Light':'Dark';"><span>🌓 Switch Theme</span><span id="drawerThemeLabel" style="font-size:0.8rem;opacity:0.8;">Dark</span></button>
  <a href="/auth.html" style="margin-top:12px;justify-content:center;background:linear-gradient(135deg,#8b5cf6,#ec4899);color:#fff!important;">LOGIN / SIGN UP →</a>
</aside>`;

const MOBILE_DRAWER_JS = `<script>
(function(){
  var btn=document.getElementById("mobileMenuBtn");
  var drawer=document.getElementById("mobileDrawer");
  var backdrop=document.getElementById("mobileDrawerBackdrop");
  var closeBtn=document.getElementById("mobileDrawerClose");
  if(!btn||!drawer||!backdrop)return;
  function openD(){drawer.classList.add("open");backdrop.classList.add("open");document.body.style.overflow="hidden";}
  function closeD(){drawer.classList.remove("open");backdrop.classList.remove("open");document.body.style.overflow="";}
  if(closeBtn)closeBtn.addEventListener("click",closeD);
  drawer.querySelectorAll("a").forEach(function(a){a.addEventListener("click",closeD);});
})();
</script>`;

/* ═══════════════════════════════════════════════════════════
   PART 2: TOPIC LIBRARY (add or edit topics here)
   ═══════════════════════════════════════════════════════════ */
const GS_META = {
  GS1: { short: 'GS-I', paper: 'Indian Heritage and Culture, History, Geography and Society' },
  GS2: { short: 'GS-II', paper: 'Polity, Governance, Social Justice and International Relations' },
  GS3: {
    short: 'GS-III',
    paper: 'Economy, Agriculture, Science and Technology, Environment, Security and Disaster Management',
  },
  GS4: { short: 'GS-IV', paper: 'Ethics, Integrity and Aptitude' },
};

const IMAGE_QUERIES = {
  GS1: [
    'india heritage architecture',
    'himalaya mountains landscape',
    'ancient temple india',
    'monsoon clouds india',
    'old map vintage',
  ],
  GS2: [
    'parliament building india',
    'supreme court india',
    'indian flag',
    'constitution law book',
    'government office india',
  ],
  GS3: [
    'indian farm fields',
    'indian forest wildlife',
    'solar panels',
    'mumbai skyline',
    'laboratory research',
    'ocean conservation',
  ],
  GS4: [
    'books reading desk',
    'chess board strategy',
    'scales of justice',
    'helping hands community',
    'thinking person silhouette',
  ],
  default: ['study books education'],
};

// Naya function: Topic ke title se keywords nikal kar image dhundhega
function getImageQuery(topic) {
  const title = topic.title.toLowerCase();

  // Specific keyword matching
  if (title.includes('high seas') || title.includes('marine')) return 'ocean sea marine life';
  if (title.includes('climate') || title.includes('monsoon')) return 'climate change weather clouds';
  if (title.includes('space') || title.includes('isro') || title.includes('satellite'))
    return 'space rocket launch isro';
  if (title.includes('agriculture') || title.includes('farmer')) return 'indian farmer agriculture field';
  if (title.includes('economy') || title.includes('market')) return 'stock market economy finance';
  if (title.includes('parliament') || title.includes('constitution')) return 'indian parliament constitution';
  if (title.includes('defence') || title.includes('army')) return 'indian army defence';
  if (title.includes('cyber') || title.includes('digital')) return 'cyber security technology';

  // Agar kuch match nahi hua, toh GS paper ke default queries use karein
  const queries = IMAGE_QUERIES[topic.gs] || IMAGE_QUERIES.default;
  return queries[Math.floor(Math.random() * queries.length)];
}

const rows = [
  /* ───────── GS-I: Geography ───────── */
  [
    'Walker Circulation and How El Niño Disrupts It',
    'GS1',
    'Geography',
    'normal Walker cell, Pacific pressure and sea surface temperature shifts in El Niño and La Niña, Niño 3.4 region, Southern Oscillation Index, link to Indian summer monsoon',
  ],
  [
    'Indian Ocean Dipole and the Dipole Mode Index',
    'GS1',
    'Geography',
    'definition, positive and negative phases, western and eastern poles, how DMI is calculated, interaction with ENSO, effect on India and other regions',
  ],
  [
    'Western Disturbances and Their Role in Rabi Rainfall',
    'GS1',
    'Geography',
    'origin, path, season, effect on north India, wheat, snowfall in the Himalaya, difference from monsoon and cyclones',
  ],
  [
    'Jet Streams and the Burst of the Indian Monsoon',
    'GS1',
    'Geography',
    'subtropical westerly jet shift, tropical easterly jet, Somali jet, role in onset, link to Tibetan plateau heating',
  ],
  [
    'Active and Break Spells of the Indian Monsoon',
    'GS1',
    'Geography',
    'monsoon trough movement, causes of breaks, effect on kharif crops, Himalayan foothills in break phase',
  ],
  [
    'Temperature Inversion: Types and Effects',
    'GS1',
    'Geography',
    'normal lapse rate, radiation and valley inversions, effect on fog, smog, agriculture, Indian examples',
  ],
  [
    'Rain Shadow Effect with Indian Examples',
    'GS1',
    'Geography',
    'orographic rainfall, Western Ghats windward and leeward, rainfall contrasts, Himalayan examples',
  ],
  [
    'Why the Bay of Bengal Gets More Cyclones Than the Arabian Sea',
    'GS1',
    'Geography',
    'sea surface temperature, wind shear, coastline shape, Coriolis effect, seasons of cyclones, IMD naming',
  ],
  [
    'Tsunami Formation and the Indian Tsunami Early Warning System',
    'GS1',
    'Geography',
    'causes, subduction zones, 2004 event, INCOIS role, buoys and tide gauges',
  ],
  [
    'Western Ghats and Eastern Ghats Compared',
    'GS1',
    'Geography',
    'continuity, height, rivers, rainfall, biodiversity, major peaks and gaps',
  ],
  [
    'Gondwana Coalfields and the Mineral Belts of Peninsular India',
    'GS1',
    'Geography',
    'Gondwana rock system, major coalfields by river valley, mineral belts, quality of coal',
  ],
  [
    'Thermohaline Circulation and Why It Matters for Climate',
    'GS1',
    'Geography',
    'density driven flow, deep water formation, Atlantic overturning, link to climate change',
  ],
  [
    'Black Soil, Red Soil and Laterite Compared',
    'GS1',
    'Geography',
    'parent rock, colour reasons, moisture retention, crops, regions, problems',
  ],
  [
    'Ocean Salinity: Factors and Distribution',
    'GS1',
    'Geography',
    'evaporation, precipitation, river inflow, latitudinal pattern, examples of high and low salinity seas',
  ],
  [
    'Urban Heat Island: Causes and Mitigation',
    'GS1',
    'Geography',
    'surface materials, lack of vegetation, anthropogenic heat, Indian cities, mitigation measures',
  ],

  /* ───────── GS-I: History ───────── */
  [
    'Subsidiary Alliance and Doctrine of Lapse Compared',
    'GS1',
    'Modern History',
    'Wellesley and Dalhousie, terms, states affected, effect on Indian rulers',
  ],
  [
    'Permanent Settlement, Ryotwari and Mahalwari Systems Compared',
    'GS1',
    'Modern History',
    'who paid revenue, regions, introducers, effects on peasants and agriculture',
  ],
  [
    'Poona Pact 1932 and the Communal Award',
    'GS1',
    'Modern History',
    'background, Gandhi and Ambedkar, seat arrangements, significance',
  ],
  [
    'Montagu-Chelmsford Reforms and Dyarchy',
    'GS1',
    'Modern History',
    'Government of India Act 1919, provincial subjects, reserved and transferred, limits',
  ],
  [
    'Lahore Congress 1929 and the Purna Swaraj Resolution',
    'GS1',
    'Modern History',
    'context, Nehru Report, resolution, 26 January, road to Civil Disobedience',
  ],
  [
    'Indian National Army and the Red Fort Trials',
    'GS1',
    'Modern History',
    'formation phases, leaders, trials, public reaction, effect on British position',
  ],
  [
    'Gandhi-Irwin Pact and the Second Round Table Conference',
    'GS1',
    'Modern History',
    'terms of pact, Karachi session, conference outcome, why it failed',
  ],
  [
    'Tripartite Struggle for Kannauj',
    'GS1',
    'Ancient and Medieval History',
    'Palas, Pratiharas, Rashtrakutas, phases and outcome',
  ],
  [
    'Sangam Age: Polity and Economy',
    'GS1',
    'Ancient History',
    'three kingdoms, assemblies, trade with Rome, literature',
  ],
  [
    'Ashokan Edicts: Types, Languages and Scripts',
    'GS1',
    'Ancient History',
    'rock, pillar and minor edicts, scripts used, key messages, locations',
  ],
  [
    'Dholavira and the Water Management of the Harappans',
    'GS1',
    'Ancient History',
    'site in Gujarat, reservoirs, stepped structures, UNESCO status, planning features',
  ],
  [
    'Uttaramerur Inscriptions and Chola Local Self-Government',
    'GS1',
    'Medieval History',
    'village assemblies, qualifications, committees, selection method',
  ],
  [
    'Wood Despatch of 1854 and Western Education in India',
    'GS1',
    'Modern History',
    'recommendations, universities, grants in aid, vernacular education',
  ],
  [
    'Santhal Rebellion and the Munda Ulgulan',
    'GS1',
    'Modern History',
    'causes, leaders, region, outcome, tenancy laws that followed',
  ],
  [
    'Satyashodhak Samaj and Jyotiba Phule',
    'GS1',
    'Modern History',
    'aims, education work, critique of caste, comparison with other reform bodies',
  ],
  [
    'Integration of Princely States: Role of V P Menon and Sardar Patel',
    'GS1',
    'Post-Independence',
    'Instrument of Accession, Junagadh, Hyderabad, Kashmir, integration methods',
  ],
  [
    'States Reorganisation Commission 1956',
    'GS1',
    'Post-Independence',
    'Fazl Ali commission, recommendations, linguistic reorganisation, Act of 1956',
  ],
  [
    'Bhoodan and Gramdan Movements',
    'GS1',
    'Post-Independence',
    'Vinoba Bhave, origin, scale, limits, link to land reform',
  ],

  /* ───────── GS-I: Art and Culture ───────── */
  [
    'Rock-Cut Architecture: Ajanta, Ellora and Elephanta',
    'GS1',
    'Art and Culture',
    'religion and period of each site, key features, patrons, differences',
  ],
  [
    'Gandhara, Mathura and Amaravati Schools of Sculpture',
    'GS1',
    'Art and Culture',
    'materials, influences, features, patrons, ways to tell them apart',
  ],
  [
    'Odissi, Kuchipudi and Mohiniyattam: Origins and Features',
    'GS1',
    'Art and Culture',
    'region, themes, costume, music, notable features',
  ],
  [
    'Warkari Tradition and the Bhakti Saints of Maharashtra',
    'GS1',
    'Art and Culture',
    'Pandharpur, saints, abhangas, social message',
  ],
  [
    'Madhubani, Warli and Pattachitra: Folk Paintings Compared',
    'GS1',
    'Art and Culture',
    'region, materials, themes, GI status where relevant',
  ],
  [
    'Dhrupad and Khayal: Hindustani Vocal Forms',
    'GS1',
    'Art and Culture',
    'structure, themes, instruments, patronage, decline and revival',
  ],

  /* ───────── GS-I: Society ───────── */
  [
    'Census Concepts: Census Town, Urban Agglomeration and Outgrowth',
    'GS1',
    'Society',
    'definitions, criteria, examples, why the distinctions matter',
  ],
  [
    'Demographic Dividend and the Age Structure of India',
    'GS1',
    'Society',
    'dependency ratio, working age population, conditions to benefit, state differences',
  ],
  [
    'Internal Migration in India: Push and Pull Factors',
    'GS1',
    'Society',
    'major streams, causes, effects on source and destination, policy issues',
  ],
  [
    'Secularism in India and the Western Model Compared',
    'GS1',
    'Society',
    'principled distance, constitutional provisions, key judgments, differences',
  ],

  /* ───────── GS-II: Polity and Constitution ───────── */
  [
    'Article 21: How the Right to Life Expanded',
    'GS2',
    'Polity',
    'procedure established by law, due process reading, rights read into Article 21, landmark cases',
  ],
  [
    'Article 32 and Article 226: Writ Jurisdiction Compared',
    'GS2',
    'Polity',
    'scope, who can approach, discretion, fundamental right status, differences',
  ],
  [
    'Article 356 and the S R Bommai Judgment',
    'GS2',
    'Polity',
    'grounds, safeguards laid down, judicial review, secularism as basic structure',
  ],
  [
    'Article 142 and the Idea of Complete Justice',
    'GS2',
    'Polity',
    'scope, notable uses, criticism, limits set by the court',
  ],
  [
    'Ordinance Making Power Under Articles 123 and 213',
    'GS2',
    'Polity',
    'conditions, life of an ordinance, judicial review, misuse debate',
  ],
  [
    'Money Bill and Financial Bill Compared',
    'GS2',
    'Polity',
    'Article 110 and 117, Rajya Sabha role, Speaker certificate, categories of financial bills',
  ],
  [
    'Speaker Role and Disqualification Under the Tenth Schedule',
    'GS2',
    'Polity',
    'grounds, Speaker as tribunal, Kihoto Hollohan, timelines, reform proposals',
  ],
  [
    'Delimitation Commission and Article 82',
    'GS2',
    'Polity',
    'composition, freeze on seats, constitutional amendments, finality of orders',
  ],
  [
    'Inter-State Council and Zonal Councils',
    'GS2',
    'Polity',
    'Article 263, composition, functions, difference between the two',
  ],
  [
    'Puttaswamy Judgment and the Right to Privacy',
    'GS2',
    'Polity',
    'nine judge bench, reasoning, tests for restriction, later impact',
  ],
  [
    'Maneka Gandhi Case: From Procedure Established by Law to Due Process',
    'GS2',
    'Polity',
    'earlier A K Gopalan position, change of reading, linkage of Articles 14, 19 and 21',
  ],
  [
    'Creamy Layer and the Indra Sawhney Judgment',
    'GS2',
    'Polity',
    '50 percent ceiling, exclusion of creamy layer, scope, later developments',
  ],
  [
    'EWS Reservation and the 103rd Constitutional Amendment',
    'GS2',
    'Polity',
    'articles inserted, criteria, Supreme Court verdict, debate on ceiling',
  ],
  [
    'Women Reservation Act 2023: Provisions and Implementation Questions',
    'GS2',
    'Polity',
    'seats covered, link to census and delimitation, rotation, duration',
  ],
  [
    'Simultaneous Elections: Constitutional Hurdles and Committee Recommendations',
    'GS2',
    'Polity',
    'high level committee report, articles needing amendment, federalism concerns, current legislative status',
  ],
  [
    'Lokpal and Lokayuktas Act 2013: Structure and Limits',
    'GS2',
    'Governance',
    'composition, jurisdiction, selection, status of appointments',
  ],
  [
    'Digital Personal Data Protection Act 2023: Key Provisions',
    'GS2',
    'Governance',
    'data principal rights, data fiduciary duties, consent, exemptions, Data Protection Board',
  ],
  [
    'Governor Discretionary Powers: Article 163 and Judicial Views',
    'GS2',
    'Polity',
    'situations of discretion, key judgments, assent to bills, controversies',
  ],
  [
    'Parliamentary Privileges: Articles 105 and 194',
    'GS2',
    'Polity',
    'collective and individual privileges, codification debate, breach and contempt',
  ],
  [
    'Rajya Sabha Special Powers: Articles 249 and 312',
    'GS2',
    'Polity',
    'conditions, resolution requirement, duration, examples',
  ],
  [
    'Collegium System and the NJAC Judgment',
    'GS2',
    'Polity',
    'three Judges cases, memorandum of procedure, 99th Amendment, 2015 verdict',
  ],
  [
    'National Commission for Backward Classes and Article 338B',
    'GS2',
    'Social Justice',
    '102nd Amendment, powers, earlier statutory body, composition',
  ],

  /* ───────── GS-II: Governance and Social Justice ───────── */
  [
    'PM JANMAN and the Particularly Vulnerable Tribal Groups',
    'GS2',
    'Social Justice',
    'who PVTGs are, mission components, ministry, challenges of implementation',
  ],
  [
    'Mission Karmayogi and Civil Services Capacity Building',
    'GS2',
    'Governance',
    'objectives, iGOT platform, competency framework, institutions',
  ],
  ['DAY-NRLM and Self-Help Groups', 'GS2', 'Governance', 'structure, bank linkage, aims, results and gaps'],
  [
    'Poshan Abhiyaan: Aims and Targets',
    'GS2',
    'Social Justice',
    'stunting and anaemia targets, convergence, technology use, limits',
  ],

  /* ───────── GS-II: International Relations ───────── */
  [
    'Indus Waters Treaty: Provisions and Disputes',
    'GS2',
    'International Relations',
    'eastern and western rivers, Permanent Indus Commission, neutral expert, current status of treaty',
  ],
  [
    'BIMSTEC and Why India Prioritises It Over SAARC',
    'GS2',
    'International Relations',
    'members, sectors, secretariat, reasons for shift',
  ],
  [
    'Chabahar Port and the International North South Transport Corridor',
    'GS2',
    'International Relations',
    'route, partners, strategic value, sanctions issues',
  ],
  [
    'India Middle East Europe Economic Corridor: Objectives and Hurdles',
    'GS2',
    'International Relations',
    'announcement, partners, route, challenges',
  ],
  [
    'International Solar Alliance: Structure and Aims',
    'GS2',
    'International Relations',
    'launch, headquarters, framework agreement, programmes',
  ],
  [
    'Nuclear Suppliers Group and India Membership Question',
    'GS2',
    'International Relations',
    'waiver of 2008, criteria, objections, India position',
  ],
  [
    'WTO and the Public Stockholding Dispute',
    'GS2',
    'International Relations',
    'Agreement on Agriculture, peace clause, MSP procurement, India position',
  ],
  [
    'MTCR, Wassenaar and the Australia Group: Export Control Regimes',
    'GS2',
    'International Relations',
    'purpose of each, India membership status, benefits',
  ],

  /* ───────── GS-III: Economy ───────── */
  [
    'Repo Rate, Standing Deposit Facility and the Liquidity Corridor',
    'GS3',
    'Economy',
    'policy corridor, role of SDF and MSF, how liquidity is managed',
  ],
  ['CRR and SLR as Liquidity Tools', 'GS3', 'Economy', 'definitions, legal basis, effects on lending, how they differ'],
  [
    'Headline Inflation and Core Inflation Compared',
    'GS3',
    'Economy',
    'CPI components, exclusions in core, why central banks watch core',
  ],
  [
    'Fiscal, Revenue and Primary Deficit Explained',
    'GS3',
    'Economy',
    'formulas, what each shows, Indian budget examples',
  ],
  [
    'FRBM Act and the Debt Anchor',
    'GS3',
    'Economy',
    'origin, targets, escape clause, N K Singh committee recommendations',
  ],
  [
    'Current Account Deficit and Its Financing',
    'GS3',
    'Economy',
    'components, causes, how it is financed, difference from fiscal deficit',
  ],
  [
    'Special Economic Zones and National Investment and Manufacturing Zones',
    'GS3',
    'Economy',
    'legal basis, incentives, differences, performance issues',
  ],
  [
    'Production Linked Incentive Schemes: Design and Gaps',
    'GS3',
    'Economy',
    'sectors, incentive logic, eligibility, concerns',
  ],
  [
    'How MSP Is Fixed: Role of CACP',
    'GS3',
    'Agriculture',
    'cost concepts A2 plus FL and C2, crops covered, recommendation process',
  ],
  [
    'Nutrient Based Subsidy and Fertiliser Policy',
    'GS3',
    'Agriculture',
    'urea versus NBS, distortions, direct benefit transfer plans',
  ],
  [
    'PM Fasal Bima Yojana: Design and Implementation Issues',
    'GS3',
    'Agriculture',
    'premium rates, coverage, claim settlement problems',
  ],
  ['Sagarmala and Bharatmala Compared', 'GS3', 'Infrastructure', 'objectives, components, agencies, differences'],
  [
    'One Nation One Ration Card and PDS Reforms',
    'GS3',
    'Economy',
    'portability, technology, National Food Security Act coverage, challenges',
  ],
  [
    'Digital Public Infrastructure: UPI and Account Aggregators',
    'GS3',
    'Economy',
    'architecture, regulator, role in inclusion, risks',
  ],
  [
    'Insolvency and Bankruptcy Code: Process and Institutions',
    'GS3',
    'Economy',
    'NCLT, resolution professional, committee of creditors, timelines',
  ],
  ['Open Market Operations and Operation Twist', 'GS3', 'Economy', 'tools, purpose, effect on yields and liquidity'],

  /* ───────── GS-III: Environment ───────── */
  [
    'Carbon Credit Trading Scheme in India',
    'GS3',
    'Environment',
    'legal basis, intensity targets, institutions, difference from offset markets',
  ],
  [
    'Coral Reefs and Bleaching',
    'GS3',
    'Environment',
    'conditions for growth, zooxanthellae, causes of bleaching, Indian reef areas',
  ],
  [
    'Montreal Protocol and the Kigali Amendment',
    'GS3',
    'Environment',
    'substances covered, phase-down, India obligations',
  ],
  [
    'Biological Diversity Act 2002: Access and Benefit Sharing',
    'GS3',
    'Environment',
    'three tier structure, NBA, benefit sharing, 2023 amendment',
  ],
  ['Eco-Sensitive Zones Around Protected Areas', 'GS3', 'Environment', 'purpose, legal basis, extent, court orders'],
  [
    'Forest Rights Act 2006: Community Forest Resource Rights',
    'GS3',
    'Environment',
    'rights recognised, gram sabha role, implementation gaps',
  ],
  ['Compensatory Afforestation and CAMPA', 'GS3', 'Environment', 'principle, fund use, 2016 Act, criticism'],
  [
    'Mangroves: Distribution and Ecological Services',
    'GS3',
    'Environment',
    'major mangrove regions, adaptations, coastal protection, threats',
  ],
  [
    'Plastic Waste Rules and Extended Producer Responsibility',
    'GS3',
    'Environment',
    'rules, producer duties, bans, enforcement challenges',
  ],
  [
    'Green Hydrogen Mission: Targets and Challenges',
    'GS3',
    'Environment',
    'objectives, production routes, costs, demand sectors',
  ],
  [
    'Loss and Damage Fund Under the Climate Negotiations',
    'GS3',
    'Environment',
    'origin, decisions, contributors, disputes',
  ],

  /* ───────── GS-III: Science and Technology ───────── */
  [
    'Gaganyaan: Objectives and Preparatory Missions',
    'GS3',
    'Science and Technology',
    'crew module, test flights, launch vehicle, human rating',
  ],
  ['Aditya-L1 and the Lagrange Point L1', 'GS3', 'Science and Technology', 'what L1 is, payloads, objectives'],
  [
    'CRISPR Gene Editing and Governance Issues',
    'GS3',
    'Science and Technology',
    'mechanism basics, uses, ethical and regulatory concerns, Indian rules',
  ],
  [
    'mRNA Vaccines and Conventional Vaccines Compared',
    'GS3',
    'Science and Technology',
    'working principle, advantages, storage, limits',
  ],
  [
    'National Quantum Mission: Aims and Verticals',
    'GS3',
    'Science and Technology',
    'budget, goals, qubit basics, application areas',
  ],
  [
    'India Semiconductor Mission and the Fab Question',
    'GS3',
    'Science and Technology',
    'incentive scheme, fab versus OSAT, challenges',
  ],
  [
    'Deepfakes and the Legal Gaps in India',
    'GS3',
    'Science and Technology',
    'technology basics, relevant laws, platform duties, proposals',
  ],
  [
    'Critical Minerals and the National Critical Mineral Mission',
    'GS3',
    'Science and Technology',
    'list of minerals, import dependence, mission aims',
  ],
  [
    'GM Crops in India: Bt Cotton and the GM Mustard Debate',
    'GS3',
    'Science and Technology',
    'regulator, approvals, arguments, court cases',
  ],

  /* ───────── GS-III: Security and Disaster Management ───────── */
  ['AFSPA: Provisions and the Debate', 'GS3', 'Internal Security', 'areas, powers, key judgment, review committees'],
  [
    'PMLA 2002: Key Provisions and Supreme Court Rulings',
    'GS3',
    'Internal Security',
    'offence of laundering, attachment, bail conditions, 2022 judgment',
  ],
  [
    'IT Act 2000 and Common Cyber Offences',
    'GS3',
    'Internal Security',
    'key sections, intermediary rules, CERT-In, gaps',
  ],
  [
    'Line of Actual Control and Line of Control Compared',
    'GS3',
    'Internal Security',
    'origin, neighbours, sectors, management differences',
  ],
  [
    'Sendai Framework for Disaster Risk Reduction',
    'GS3',
    'Disaster Management',
    'priorities, targets, India alignment',
  ],
  [
    'Urban Flooding: Causes and Remedies',
    'GS3',
    'Disaster Management',
    'drainage, encroachment, impermeable surfaces, sponge city ideas',
  ],
  [
    'Himalayan Landslides: Causes and Mitigation',
    'GS3',
    'Disaster Management',
    'geology, rainfall, road building, mitigation steps',
  ],
  [
    'Glacial Lake Outburst Floods in the Himalaya',
    'GS3',
    'Disaster Management',
    'formation, triggers, recorded events, monitoring',
  ],
  [
    'NDMA and State Authorities Under the Disaster Management Act 2005',
    'GS3',
    'Disaster Management',
    'structure, functions, funds, 2025 amendments if any',
  ],
  ['Coastal Regulation Zone Notification 2019', 'GS3', 'Environment', 'zones, restrictions, changes from 2011 rules'],

  /* ───────── GS-IV: Ethics ───────── */
  [
    'Emotional Intelligence and Its Five Components',
    'GS4',
    'Ethics',
    'Goleman model, each component, use in administration, short example',
  ],
  ['Conscience as a Source of Ethical Guidance', 'GS4', 'Ethics', 'meaning, limits, role in dilemmas, example'],
  ['Conflict of Interest in Public Service', 'GS4', 'Ethics', 'types, examples, how to manage, case approach'],
  [
    'Nolan Committee Seven Principles of Public Life',
    'GS4',
    'Ethics',
    'each principle, use in answers, relevance in India',
  ],
  ['Kohlberg Stages of Moral Development', 'GS4', 'Ethics', 'three levels six stages, examples, criticism'],
  [
    'Kant Categorical Imperative in Case Studies',
    'GS4',
    'Ethics',
    'formulations, duty based reasoning, limits, applying it to a case',
  ],
  [
    'Gandhian Ethics: Ahimsa, Satyagraha and Trusteeship',
    'GS4',
    'Ethics',
    'core ideas, relevance to governance, how to cite',
  ],
  [
    'Rawls Theory of Justice and the Veil of Ignorance',
    'GS4',
    'Ethics',
    'original position, two principles, use in policy cases',
  ],
  [
    'Code of Ethics and Code of Conduct Compared',
    'GS4',
    'Ethics',
    'nature, enforceability, examples in civil services',
  ],
  [
    'A Framework to Resolve Ethical Dilemmas',
    'GS4',
    'Ethics',
    'stakeholders, options, consequences, rules and values, worked example',
  ],
  [
    'Attitude: Components and the ABC Model',
    'GS4',
    'Ethics',
    'affective, behavioural, cognitive parts, functions, change of attitude',
  ],
  [
    'Cognitive Dissonance and Attitude Change',
    'GS4',
    'Ethics',
    'Festinger idea, examples in public life, resolution routes',
  ],
  ['Aristotle Doctrine of the Mean', 'GS4', 'Ethics', 'virtue as a mean, examples, use in answers'],
  [
    'Whistleblowers Protection Act 2014 and Ethical Courage',
    'GS4',
    'Ethics',
    'provisions, gaps, ethical angle, case use',
  ],
  [
    'Impartiality and Non-Partisanship in Civil Services',
    'GS4',
    'Ethics',
    'meaning, conduct rules, typical case settings',
  ],
  [
    'Ethics in Governance: Second ARC Recommendations',
    'GS4',
    'Ethics',
    'report on ethics in governance, key suggestions',
  ],
];

const TOPICS = rows.map(([title, gs, area, focus]) => ({ title, gs, area, focus }));

const SEO_KEYWORDS = [
  'UPSC 2027',
  'UPSC 2028',
  'UPSC prelims tracker',
  'UPSC study app',
  'best UPSC app',
  'UPSC preparation',
  'UPSC current affairs',
  'UPSC syllabus',
  'UPSC prelims strategy',
  'UPSC mains answer writing',
  'UPSC time management',
  'UPSC revision plan',
  'UPSC mock tests',
  'UPSC optional subject',
  'UPSC study material',
  'UPSC daily current affairs',
  'UPSC exam pattern',
  'UPSC coaching free',
  'UPSC notes',
  'UPSC previous year questions',
  'UPSC study tracker',
  'UPSC preparation app',
  'UPSC 2026',
  'UPSC 2029',
  'UPSC 2030',
];

/* ═══════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════ */
function topicToSlug(topic) {
  return topic
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function safeJson(obj) {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function stripTags(html) {
  return String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(html) {
  const t = stripTags(html);
  return t ? t.split(' ').length : 0;
}

function getSection(html, startHeading, endHeading) {
  const startTag = `<h2>${startHeading}</h2>`;
  const start = html.indexOf(startTag);
  if (start === -1) return '';
  const from = start + startTag.length;
  const end = endHeading ? html.indexOf(`<h2>${endHeading}</h2>`, from) : -1;
  return end === -1 ? html.slice(from) : html.slice(from, end);
}

function gsLabel(topic) {
  const m = GS_META[topic.gs];
  return m ? m.short : 'GS';
}

/* ═══════════════════════════════════════════════════════════
   EXISTING POSTS (used topics, read next)
   ═══════════════════════════════════════════════════════════ */
function listPostFiles() {
  try {
    if (!fs.existsSync('blog')) return [];
    return fs.readdirSync('blog').filter((f) => f.endsWith('.html') && f !== 'index.html' && !f.startsWith('index-'));
  } catch (e) {
    console.warn('⚠️ Could not read blog folder:', e.message);
    return [];
  }
}

function getUsedTopicSlugs() {
  return listPostFiles().map((f) => f.replace(/-\d{8}\.html$/, '').toLowerCase());
}

function readPostMeta(file) {
  try {
    const c = fs.readFileSync(path.join('blog', file), 'utf8');
    const t = c.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    const g = c.match(/<meta name="upsc-gs" content="(GS[1-4])"/i);
    return {
      slug: file.replace('.html', ''),
      title: t ? t[1].trim() : file.replace('.html', '').replace(/-/g, ' '),
      gs: g ? g[1] : null,
      date: (file.match(/-(\d{8})\.html$/) || [])[1] || '0',
    };
  } catch (e) {
    return { slug: file.replace('.html', ''), title: file.replace('.html', ''), gs: null, date: '0' };
  }
}

function getRecentPosts(limit = 40, excludeSlug = '') {
  return listPostFiles()
    .filter((f) => f !== `${excludeSlug}.html`)
    .map((f) => ({ f, d: (f.match(/-(\d{8})\.html$/) || [])[1] || '0' }))
    .sort((a, b) => b.d.localeCompare(a.d))
    .slice(0, limit)
    .map(({ f }) => readPostMeta(f));
}

// Prefer posts from the same GS paper, then fill with the newest others.
function getReadNext(slug, gs, limit = 3) {
  const recent = getRecentPosts(40, slug);
  const same = recent.filter((p) => p.gs === gs);
  const rest = recent.filter((p) => p.gs !== gs);
  return [...same, ...rest].slice(0, limit);
}

/* ═══════════════════════════════════════════════════════════
   TOPIC SELECTION
   ═══════════════════════════════════════════════════════════ */
function pickStaticTopic() {
  const seen = new Set();
  TOPICS.forEach((t) => {
    const s = topicToSlug(t.title);
    if (seen.has(s)) console.warn(`⚠️ Duplicate topic slug in TOPICS: ${s}`);
    seen.add(s);
  });

  const used = getUsedTopicSlugs();
  const available = TOPICS.filter((t) => !used.includes(topicToSlug(t.title)));
  if (available.length === 0) {
    console.log(`🛑 All ${TOPICS.length} topics already have a post. Add more rows in scripts/blog-topics.js`);
    return null;
  }
  console.log(`📊 ${available.length}/${TOPICS.length} static topics unused`);
  const t = available[Math.floor(Math.random() * available.length)];
  return { ...t, kind: 'static' };
}

// BLOG_KIND=static|current forces a mode. Otherwise alternate day by day.
function chooseKind() {
  const forced = (process.env.BLOG_KIND || '').toLowerCase();
  if (forced === 'static' || forced === 'current') return forced;
  const dayNum = Math.floor(Date.now() / 86400000);
  return dayNum % 2 === 0 ? 'current' : 'static';
}

/* ═══════════════════════════════════════════════════════════
   OPENROUTER REQUEST (with web search plugin)
   ═══════════════════════════════════════════════════════════ */
function extractSources(annotations) {
  if (!Array.isArray(annotations)) return [];
  const out = [];
  const seenHosts = new Set();
  for (const a of annotations) {
    const c = a && a.type === 'url_citation' ? a.url_citation || a : null;
    if (!c || !c.url || !/^https:\/\//i.test(c.url)) continue;
    let host = '';
    try {
      host = new URL(c.url).hostname.replace(/^www\./, '');
    } catch (e) {
      continue;
    }
    if (seenHosts.has(host)) continue;
    seenHosts.add(host);
    out.push({ url: c.url, title: (c.title || host).trim().slice(0, 110), host });
    if (out.length >= 5) break;
  }
  return out;
}

async function requestCompletion(prompt, opts = {}) {
  const { web = USE_WEB, maxTokens = 5000, temperature = 0.25 } = opts;
  let useWeb = web;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        console.log(`🔄 ${model} (attempt ${attempt}/3, web search: ${useWeb ? 'on' : 'off'})`);
        const body = {
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature,
          max_tokens: maxTokens,
        };
        if (useWeb) body.plugins = [{ id: 'web', max_results: 6 }];

        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${API_KEY}`,
            'HTTP-Referer': SITE,
            'X-Title': 'UPSC Tracker Blog',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(240000),
        });

        if (res.status === 429) {
          console.log('⏳ Rate limit (429). Waiting 45s...');
          await sleep(45000);
          continue;
        }
        if (res.status === 402 && useWeb) {
          console.log('💳 OpenRouter says credits are needed for web search. Retrying without web search.');
          useWeb = false;
          continue;
        }
        if (!res.ok) {
          const t = await res.text();
          throw new Error(`API ${res.status}: ${t.slice(0, 200)}`);
        }

        const data = await res.json();
        const choice = data.choices && data.choices[0];
        const text = choice && choice.message && choice.message.content;
        if (!text || !text.trim()) throw new Error('Empty response');

        console.log(`✅ Response from ${model}`);
        return {
          text,
          finishReason: choice.finish_reason || 'stop',
          sources: extractSources(choice.message.annotations),
        };
      } catch (e) {
        console.log(`❌ ${model}: ${e.message}`);
        await sleep(8000);
      }
    }
  }
  throw new Error('All models failed.');
}

/* ═══════════════════════════════════════════════════════════
   CURRENT AFFAIRS: find today's topic
   ═══════════════════════════════════════════════════════════ */
async function discoverCurrentTopic() {
  const recentTitles =
    getRecentPosts(40)
      .map((p) => `- ${p.title}`)
      .join('\n') || '- (none yet)';
  const prompt = `Today is ${TODAY}. You are the editor of a UPSC Civil Services exam preparation blog.

Search the web for ONE news development from the last 7 days that is genuinely useful for UPSC CSE (a Prelims fact or a Mains analysis angle). Prefer items from PIB, The Hindu, Indian Express, PRS India, ministries, RBI, ISRO, UN bodies or other major institutions.

Avoid: party politics and election campaigns, sports results, crime stories, celebrity news, and anything with no link to the UPSC syllabus.
Do not choose a story that overlaps with any of these titles already published:
${recentTitles}

Return ONLY one JSON object, no markdown fences, no commentary:
{"title":"...","gs":"GS1|GS2|GS3|GS4","area":"e.g. Polity, Economy, Environment, International Relations","news_date":"YYYY-MM-DD","summary":"two factual sentences on what happened","angle":"the syllabus topic it connects to"}

Rules for title: plain and specific, 85 characters or fewer, names the issue, no clickbait, no date, no word "UPSC", no colon-heavy formats.`;

  for (let i = 1; i <= 3; i++) {
    try {
      console.log(`📰 Looking for a current affairs topic (try ${i}/3)`);
      const { text } = await requestCompletion(prompt, { web: true, maxTokens: 1200, temperature: 0.3 });
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('No JSON found');
      const j = JSON.parse(m[0]);
      if (!j.title || typeof j.title !== 'string' || j.title.length < 10 || j.title.length > 110)
        throw new Error('Bad title');
      if (!GS_META[j.gs]) throw new Error(`Bad gs value: ${j.gs}`);
      const title = j.title.replace(/[\u2013\u2014]/g, '-').trim();
      if (getUsedTopicSlugs().includes(topicToSlug(title))) throw new Error('Title already used');
      return {
        title,
        gs: j.gs,
        area: String(j.area || 'Current Affairs').slice(0, 40),
        newsDate: /^\d{4}-\d{2}-\d{2}$/.test(j.news_date || '') ? j.news_date : TODAY,
        summary: String(j.summary || '').slice(0, 500),
        angle: String(j.angle || '').slice(0, 200),
        kind: 'current',
      };
    } catch (e) {
      console.log(`⚠️ Discovery failed: ${e.message}`);
    }
  }
  return null;
}

/* ═══════════════════════════════════════════════════════════
   UNSPLASH HERO IMAGE
   Root cause of "only a link, no image": images were saved to images/blog/
   on the GitHub runner but never committed. See workflow patch.
   ═══════════════════════════════════════════════════════════ */
async function fetchHeroImage(topic, slug) {
  const KEY = process.env.UNSPLASH_ACCESS_KEY;
  if (!KEY) {
    console.log('ℹ️ UNSPLASH_ACCESS_KEY not set, skipping hero image');
    return null;
  }
  const authHeaders = { Authorization: `Client-ID ${KEY}`, 'Accept-Version': 'v1' };

  try {
    const queries = IMAGE_QUERIES[topic.gs] || IMAGE_QUERIES.default;
    const query = encodeURIComponent(getImageQuery(topic));
    console.log(`🖼️ Unsplash query: "${query}"`);

    const r = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=landscape&content_filter=high&per_page=20`,
      { headers: authHeaders, signal: AbortSignal.timeout(20000) },
    );
    if (!r.ok) {
      const body = await r.text();
      console.log(`⚠️ Unsplash API failed: ${r.status} ${body.slice(0, 120)}`);
      return null;
    }
    const data = await r.json();
    const results = (data.results || []).filter((p) => p && p.urls && p.urls.regular);
    if (!results.length) {
      console.log('⚠️ Unsplash returned no photos');
      return null;
    }
    const photo = results[Math.floor(Math.random() * results.length)];

    // Unsplash API rule: ping download_location when a photo is used.
    if (photo.links && photo.links.download_location) {
      try {
        await fetch(photo.links.download_location, { headers: authHeaders, signal: AbortSignal.timeout(10000) });
      } catch (e) {
        /* tracking ping is best effort */
      }
    }

    const imgResponse = await fetch(photo.urls.regular, {
      signal: AbortSignal.timeout(30000),
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      },
    });
    if (!imgResponse.ok) {
      console.log(`⚠️ Image download failed: ${imgResponse.status}`);
      return null;
    }
    const buf = Buffer.from(await imgResponse.arrayBuffer());
    const isJpeg = buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8;
    if (buf.length < 5000 || !isJpeg) {
      console.log(`⚠️ Downloaded file is not a valid JPEG (${buf.length} bytes)`);
      return null;
    }

    fs.mkdirSync(path.join('images', 'blog'), { recursive: true });
    const fileName = `${slug}.jpg`;
    fs.writeFileSync(path.join('images', 'blog', fileName), buf);
    console.log(`🖼️ Saved images/blog/${fileName} (${(buf.length / 1024).toFixed(0)} KB)`);

    const userName = photo.user && photo.user.name ? photo.user.name : 'Unsplash';
    const userLink =
      photo.user && photo.user.links && photo.user.links.html ? photo.user.links.html : 'https://unsplash.com';
    return {
      url: `/images/blog/${fileName}`,
      ogUrl: `${SITE}/images/blog/${fileName}`,
      alt: escapeHtml(
        photo.alt_description ? `${photo.alt_description} (for ${topic.title})` : `Illustration for ${topic.title}`,
      ),
      credit: escapeHtml(userName),
      creditUrl: `${userLink}?${UTM}`,
      unsplashUrl: `https://unsplash.com/?${UTM}`,
    };
  } catch (e) {
    console.log(`⚠️ Hero image skipped: ${e.message}`);
    return null;
  }
}

/* ═══════════════════════════════════════════════════════════
   HEADINGS + PROMPT
   ═══════════════════════════════════════════════════════════ */
const H_ASKS = 'How UPSC Asks This';
const H_TRAPS = 'Common Confusions and Traps';
const H_REVISE = 'Quick Revision Points';
const H_FAQ = 'Frequently Asked Questions';

function fixedHeadings(kind) {
  return {
    0: kind === 'current' ? 'What Happened' : 'Overview',
    3: H_ASKS,
    4: H_TRAPS,
    5: H_REVISE,
    6: H_FAQ,
  };
}

function buildPrompt(topic) {
  const meta = GS_META[topic.gs];
  const isCurrent = topic.kind === 'current';
  const h0 = fixedHeadings(topic.kind)[0];

  const context = isCurrent
    ? `NEWS CONTEXT (confirm with the web search results before using): ${topic.summary} Reported around ${topic.newsDate}. Syllabus link: ${topic.angle}.`
    : `FOCUS POINTS (cues only, confirm every fact before writing it): ${topic.focus}.`;

  const sec2 = isCurrent
    ? `<h2>[Background Title]</h2> The law, policy, institution, treaty or earlier event behind the news, with the constitutional or legal basis where relevant. Use h3 subsections.`
    : `<h2>[Core Concept Title]</h2> The mechanism, provisions, features or chronology of this one subtopic. Use h3 subsections. Include one table only if the topic compares things (maximum 5 rows).`;

  const sec3 = isCurrent
    ? `<h2>[Analysis Title]</h2> Why it matters, arguments in favour, concerns against, stakeholders affected, and the link to the syllabus. Mark opinion clearly as opinion.`
    : `<h2>[Facts and Examples Title]</h2> The densest section. The specific facts a Prelims question can test, and the Indian examples, cases, article numbers, years, places or institutions a Mains answer can cite.`;

  const sec1 = isCurrent
    ? `<h2>${h0}</h2> Two short paragraphs: who did what and when, the key figures, and which type of source reported it (for example "according to PIB").`
    : `<h2>${h0}</h2> Two short paragraphs: a precise definition in one or two lines, then where it sits in the syllabus (${meta.short}, ${topic.area}) and whether it is a Prelims or Mains topic.`;

  const webLine = USE_WEB
    ? '- Web search results are attached. Base facts on them and on things you are certain about. Where results disagree or are thin, stay general.'
    : '- State only facts you are certain about.';

  return `You are a senior Indian UPSC educator writing for a UPSC CSE preparation blog. Readers are serious aspirants who want content they can use directly for revision and answer writing.

TOPIC: "${topic.title}"
SYLLABUS PLACEMENT: ${meta.short} (${meta.paper}), area: ${topic.area}
${context}
Today's date: ${TODAY}

GOAL
A tight, fact-dense note on this ONE micro topic. Do not widen into the whole chapter. Every paragraph must carry specific content: a definition, mechanism, article number, case, year, institution, scheme, number from an official source or an Indian example. Delete any sentence that is generic advice that could be pasted under any topic. No study tips, timetables, motivation, or sections about how aspirants feel.

VOICE
- Natural Indian English, clear and direct, like a good senior explaining to a junior. Simple words for hard ideas. Vary sentence length. Paragraphs of 2 to 4 sentences.
- No coaching-ad tone and no motivational tone.

NEVER USE
- These words and phrases: delve, moreover, furthermore, crucial, testament, tapestry, game-changer, "in today's fast-paced world", "in the realm of", "unlock your potential", "it is important to note", "embark on a journey", "let's dive deep", "this comprehensive guide". Avoid stock replacements too.
- The em dash or en dash as punctuation. Use commas, full stops or brackets.
- "I", "my", "me". Never invent personal stories, attempts, results, toppers, testimonials or quotes. Use the third person or "you". "We" is fine for general statements.

ACCURACY (more important than length)
${webLine}
- Verify every case name, article number, section, committee, scheme, report, year and figure. If you cannot verify something, leave it out or say it in general terms.
- Never invent statistics, dates, reports, scheme names or citations. No "studies show". No percentages about aspirants or toppers.
- For anything that changes (allocations, targets, current status of a law or treaty, latest data), say that it changes and point to the official source (PIB, the ministry, PRS India, indiacode.nic.in).
- Do not call anything a "previous year question" unless a search result confirms the exam year. Call it a practice question instead.
- Keep GS papers separate and follow the real UPSC syllabus.

PRODUCT
The page already has a call to action. Name no product, brand, website or app, and add no links.

OUTPUT FORMAT
- Output only the article body as HTML. No DOCTYPE, html, head, body, style, script or h1 tags, no markdown, no code fences, no commentary.
- Allowed tags only: h2, h3, p, ul, ol, li, strong, em, blockquote, table, thead, tbody, tr, th, td. No attributes, classes, links or images. English only.
- 700 to 1000 words, no filler.

REQUIRED STRUCTURE: exactly these 7 h2 headings in this order. Replace the two bracketed titles with specific headings for this topic (never "Section" or "Part").
${sec1}
${sec2}
${sec3}
<h2>${H_ASKS}</h2> Start with <h3>Prelims angle</h3>: one short paragraph, then a <ul> of 3 facts a statement based question could test, including the most likely wrong option trap. Then <h3>Mains angle</h3>: one practice question in UPSC style (name the directive word, for example "Discuss" or "Critically examine"), followed by an <ol> of 5 or 6 answer points, each point a full sentence with content.
<h2>${H_TRAPS}</h2> A <ul> of 4 to 6 items. Each item names two things aspirants commonly mix up and states the exact difference in one or two sentences.
<h2>${H_REVISE}</h2> A <ul> of 6 to 8 one-line facts, each complete on its own.
<h2>${H_FAQ}</h2> Exactly three real questions, each as <h3>Question?</h3> followed by <p>answer in two or three sentences</p>. The last element of the article must be that final </p>.`;
}

/* ═══════════════════════════════════════════════════════════
   SCHEMA (BlogPosting + FAQPage)
   ═══════════════════════════════════════════════════════════ */
function buildSchemaScripts({ topic, title, descriptionRaw, content, dateStr, slug, imageUrl }) {
  const blog = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description: descriptionRaw,
    articleSection: `${gsLabel(topic)} ${topic.area}`,
    image: { '@type': 'ImageObject', url: imageUrl },
    author: { '@type': 'Organization', name: 'UPSC Study Tracker' },
    publisher: {
      '@type': 'Organization',
      name: 'UPSC Study Tracker',
      logo: { '@type': 'ImageObject', url: LOGO_URL },
    },
    datePublished: dateStr,
    dateModified: dateStr,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE}/blog/${slug}.html` },
  };

  let out = `<script type="application/ld+json">\n${safeJson(blog)}\n</script>`;

  const faqSection = getSection(content, H_FAQ, null);
  const items = [...faqSection.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/gi)].map((m) => ({
    '@type': 'Question',
    name: stripTags(m[1]),
    acceptedAnswer: { '@type': 'Answer', text: stripTags(m[2]) },
  }));
  if (items.length) {
    const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items };
    out += `\n<script type="application/ld+json">\n${safeJson(faq)}\n</script>`;
  }
  return out;
}

/* ═══════════════════════════════════════════════════════════
   HTML TEMPLATE (same layout, header, footer and theme as before)
   ═══════════════════════════════════════════════════════════ */
function buildSourcesHtml(sources) {
  if (!sources || !sources.length) return '';
  const items = sources
    .map(
      (s) =>
        `<li style="margin-bottom:6px"><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener nofollow">${escapeHtml(s.title)}</a> <span style="color:var(--text-3);font-size:.82rem">(${escapeHtml(s.host)})</span></li>`,
    )
    .join('');
  return `<div class="callout"><strong>Sources consulted</strong><ul style="margin:10px 0 0 20px">${items}</ul><p style="margin:10px 0 0;font-size:.85rem">Figures and legal positions can change. Check the official source (PIB, the concerned ministry, PRS India) before quoting them in an answer.</p></div>`;
}

function buildHtmlTemplate({
  topic,
  title,
  descriptionRaw,
  description,
  content,
  dateStr,
  slug,
  readNext,
  readMins,
  hero,
  sources,
}) {
  const safeTitle = escapeHtml(title);
  const imageUrl = hero ? hero.ogUrl : LOGO_URL;
  const gsShort = gsLabel(topic);
  const areaSafe = escapeHtml(topic.area);

  const readNextList =
    readNext && readNext.length
      ? readNext
          .map((p) => `<li style="margin-bottom:10px"><a href="/blog/${p.slug}.html">→ ${p.title}</a></li>`)
          .join('')
      : '';

  const heroHtml = hero
    ? `<figure style="margin:0 0 28px"><img src="${hero.url}" alt="${hero.alt}" width="780" height="440" loading="eager" style="width:100%;height:auto;border-radius:14px" onerror="this.closest('figure').style.display='none'"><figcaption style="font-size:.75rem;color:var(--text-3);margin-top:6px">Photo by <a href="${hero.creditUrl}" rel="noopener" target="_blank">${hero.credit}</a> on <a href="${hero.unsplashUrl}" rel="noopener" target="_blank">Unsplash</a></figcaption></figure>`
    : '';

  const badge = `<span style="padding:3px 12px;border-radius:999px;background:linear-gradient(135deg,rgba(168,85,247,.18),rgba(236,72,153,.12));border:1px solid rgba(168,85,247,.35);color:var(--text);font-weight:700">🏷️ ${gsShort} · ${areaSafe}</span>`;
  const kindBadge = topic.kind === 'current' ? `<span>📰 Current Affairs</span>` : '';

  const schema = buildSchemaScripts({ topic, title, descriptionRaw, content, dateStr, slug, imageUrl });
  const keywords = escapeHtml(
    `upsc, upsc preparation, ${gsShort.toLowerCase()}, ${topic.area.toLowerCase()}, ${title.toLowerCase()}`,
  );

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${safeTitle} | UPSC Study Tracker Blog</title>
<meta name="description" content="${description}">
<meta name="keywords" content="${keywords}">
<meta name="author" content="UPSC Study Tracker">
<meta name="robots" content="index, follow">
<meta name="upsc-gs" content="${topic.gs}">
<meta name="upsc-kind" content="${topic.kind}">
<meta property="article:section" content="${gsShort} ${areaSafe}">
<meta property="article:published_time" content="${dateStr}">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="article">
<meta property="og:url" content="${SITE}/blog/${slug}.html">
<meta property="og:image" content="${imageUrl}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${imageUrl}">
<link rel="canonical" href="${SITE}/blog/${slug}.html">
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/android-chrome-192x192.png">
<link rel="icon" type="image/png" sizes="512x512" href="/android-chrome-512x512.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
${schema}
<style>${BASE_CSS}</style>
${THEME_OVERRIDES_CSS}
</head>
<body>

${NAVBAR_HTML}

<article class="article">
  <div class="container">
    <div class="breadcrumb">
      <a href="/">Home</a> › <a href="/blog/">Blog</a> › <span>${safeTitle}</span>
    </div>

    <h1>${safeTitle}</h1>

    <div class="meta">
      <span>📅 ${dateStr}</span>
      <span>⏱️ ${readMins} min read</span>
      ${badge}
      ${kindBadge}
      <span>✍️ UPSC Tracker Team</span>
    </div>

    ${heroHtml}

    ${content}

    ${buildSourcesHtml(sources)}

    <p><strong>💡 Pro Tip:</strong> Track your UPSC preparation with our free <a href="/app.html">UPSC Study Tracker app</a>, with timer, syllabus tracker, revision scheduler and PYQ tracker.</p>

        <div style="margin: 30px 0; padding: 20px; background: var(--card); border: 1px solid var(--border); border-radius: 14px;">
      <h3 style="font-size: 1rem; margin-bottom: 12px; color: var(--text);">🏷️ Trending UPSC Searches</h3>
      <div style="display: flex; flex-wrap: wrap; gap: 8px;">
        ${SEO_KEYWORDS.slice(0, 12)
          .map(
            (kw) =>
              `<span style="padding: 6px 14px; background: rgba(168,85,247,0.1); border: 1px solid rgba(168,85,247,0.3); border-radius: 20px; font-size: 0.8rem; color: var(--text-2);">#${kw.replace(/\s+/g, '')}</span>`,
          )
          .join('')}
      </div>
    </div>
    
    <div class="read-next">
      <h3 style="margin:0 0 16px;font-size:1.1rem;color:var(--text)">📚 Read Next</h3>
      <ul style="list-style:none;margin:0;padding:0">
        ${readNextList}
      </ul>
    </div>

    <div class="cta-box">
      <h3>🎯 Start Tracking Your UPSC Prep Today</h3>
      <p>Free UPSC Study Tracker: timer, syllabus, revisions, PYQs, all in one place.</p>
      <a href="/app.html" class="cta-btn">🚀 Start Free Now</a>
    </div>
  </div>
</article>

${FOOTER_HTML}

<script>
/* FAQ toggle */
document.querySelectorAll('.faq-item').forEach(item => {
  item.querySelector('.faq-q').addEventListener('click', () => {
    const wasOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
  });
});

/* Navbar scroll state */
(function(){
  var navbar = document.getElementById('navbar');
  if (!navbar) return;
  var ticking = false;
  window.addEventListener('scroll', function(){
    if (!ticking) {
      requestAnimationFrame(function(){
        navbar.classList.toggle('scrolled', window.scrollY > 40);
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
})();
</script>

<script src="/JS/website-theme.js"></script>

${MOBILE_DRAWER_HTML}
${MOBILE_DRAWER_JS}
</body>
</html>`;
}

/* ═══════════════════════════════════════════════════════════
   CLEANING + QUALITY CONTROL
   ═══════════════════════════════════════════════════════════ */
function sanitizeContent(raw) {
  let content = String(raw)
    .replace(/^```html\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  if (content.includes('<body')) {
    const match = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (match) content = match[1];
  }
  content = content.replace(/<head[\s\S]*?<\/head>/gi, '');
  content = content.replace(/<style[\s\S]*?<\/style>/gi, '');
  content = content.replace(/<script[\s\S]*?<\/script>/gi, '');
  content = content.replace(/<!DOCTYPE[^>]*>/gi, '');
  content = content.replace(/<\/?(html|head|body)[^>]*>/gi, '');

  const firstH2 = content.search(/<h2[\s>]/i);
  if (firstH2 > 0) content = content.slice(firstH2);

  content = content
    .replace(/\s*(?:\u2014|&mdash;|&#8212;|&#x2014;)\s*/gi, ', ')
    .replace(/\s+\u2013\s+/g, ', ')
    .replace(/,\s*,/g, ',');

  return content.trim();
}

const AP = "['\u2019]";

const BANNED_PHRASES = [
  /\bdelv(?:e|es|ed|ing)\b/i,
  /\bmoreover\b/i,
  /\bfurthermore\b/i,
  new RegExp(`in today${AP}?s fast[- ]paced world`, 'i'),
  /in the realm of/i,
  /unlock(?:ing)? your (?:full )?potential/i,
  /game[- ]?changer/i,
  /it is important to note/i,
  /\btapestry\b/i,
  /\btestament\b/i,
  /\bcrucial(?:ly)?\b/i,
  /embark(?:ing)? on (?:a|your|this|the) journey/i,
  new RegExp(`let${AP}?s dive`, 'i'),
  /this comprehensive guide/i,
  /comprehensive guide will/i,
  /<p>\s*in conclusion\b/i,
];

const FIRST_PERSON_PATTERNS = [
  new RegExp(`\\bI${AP}(?:m|ve|d|ll)\\b`),
  /\bI (?:am|was|have|had|will|would|think|believe|feel|felt|remember|recall|failed|cleared|studied|started|used|learned|learnt|made|saw|met|spoke|joined|gave|attempted|know|suggest|recommend|can|did|got|took|tried|realised|realized|wrote|read|prepared|appeared|scored|quit|left|cried|panicked)\b/,
  /\b(?:my|our) (?:friend|friends|mentor|teacher|teachers|coach|colleague|batchmate|roommate|senior|brother|sister|parents|first attempt|second attempt|third attempt|journey|experience|story|struggle|preparation|result|score)\b/i,
  /\bwhen I\b/,
  /\b(?:he|she|they) told me\b/i,
  /\bas an aspirant myself\b/i,
  /\bI myself\b/,
];

const UNSUPPORTED_CLAIM_CRITICAL = [
  /\b\d{1,3}\s?(?:%|percent)\s+of\s+(?:the\s+)?(?:aspirants|candidates|toppers|students|selected)/i,
  /\b(?:most|many|majority of|all)\s+(?:the\s+)?(?:toppers|rank holders|successful candidates)\s+(?:say|said|follow|swear|recommend|use)/i,
];

const UNSUPPORTED_CLAIM_WARN = [
  /\b(?:studies|research|surveys?|data|statistics)\s+(?:show|shows|have shown|suggest|suggests|indicate|indicates|reveal|reveals)\b/i,
  /\baccording to (?:a|an|one) (?:recent |latest )?(?:study|survey|report|analysis)\b/i,
];

// Signs the writer drifted into generic advice
const GENERIC_FILLER = [
  /\bstay consistent\b/i,
  /\bconsistency is key\b/i,
  /\bmake a (?:proper )?timetable\b/i,
  /\brevise regularly\b/i,
  /\bmany aspirants (?:struggle|find|feel|get)\b/i,
  /\bwhy aspirants struggle\b/i,
  /\bstay motivated\b/i,
  /\bhard work\b/i,
];

const ALLOWED_TAGS = [
  'h2',
  'h3',
  'p',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'blockquote',
  'br',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];
const BALANCED_TAGS = [
  'h2',
  'h3',
  'p',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

function validateArticle(content, finishReason, kind) {
  const critical = [];
  const warnings = [];

  if (!content || !content.trim()) {
    critical.push('The article is empty.');
    return { critical, warnings };
  }

  const words = countWords(content);
  if (words < 600) critical.push(`The article is too short (${words} words). Write 700 to 1000 words of real content.`);
  else if (words < 700 || words > 1200)
    warnings.push(`The article has ${words} words. Aim for 700 to 1000 words without filler.`);
  if (words > 1700) critical.push(`The article is far too long (${words} words). Aim for 700 to 1000 words.`);

  if (finishReason === 'length')
    critical.push('The response was cut off before the end. Write a tighter article that finishes properly.');

  if (/```/.test(content)) critical.push('Remove markdown code fences.');
  if (/<\/?(?:html|head|body|style|script|h1)\b|<!doctype/i.test(content)) {
    critical.push('Remove full-document tags and the h1 tag. Output only the article body.');
  }
  if (/^\s{0,3}#{1,6}\s/m.test(content) || /\*\*[^*\n]+\*\*/.test(content))
    critical.push('Remove markdown syntax. Use HTML tags only.');
  if (/[\u0900-\u097F]/.test(content)) critical.push('Write in English only, with no Devanagari text.');

  const tagNames = [...content.matchAll(/<\/?([a-z][a-z0-9]*)\b/gi)].map((m) => m[1].toLowerCase());
  const badTags = [...new Set(tagNames.filter((t) => !ALLOWED_TAGS.includes(t)))];
  if (badTags.length)
    critical.push(`Remove these disallowed tags: ${badTags.join(', ')}. Allowed: ${ALLOWED_TAGS.join(', ')}.`);
  if (/<[a-z][a-z0-9]*\s+[^>]*>/i.test(content))
    critical.push('Remove all HTML attributes, classes, links and images. Use plain tags only.');
  for (const t of BALANCED_TAGS) {
    const opens = (content.match(new RegExp(`<${t}>`, 'gi')) || []).length;
    const closes = (content.match(new RegExp(`</${t}>`, 'gi')) || []).length;
    if (opens !== closes) critical.push(`Unbalanced <${t}> tags (${opens} opening, ${closes} closing).`);
  }
  if (!/<\/(?:p|ol|ul|blockquote)>\s*$/i.test(content))
    critical.push('The article does not end with a complete paragraph or list.');

  const h2s = [...content.matchAll(/<h2>([\s\S]*?)<\/h2>/gi)].map((m) => m[1].trim());
  const fixed = fixedHeadings(kind);
  if (h2s.length !== 7) {
    critical.push(`Use exactly 7 h2 headings in the required order (found ${h2s.length}).`);
  } else {
    for (const [i, name] of Object.entries(fixed)) {
      if (h2s[i] !== name) critical.push(`h2 number ${Number(i) + 1} must be exactly "${name}" (found "${h2s[i]}").`);
    }
    for (const i of [1, 2]) {
      if (/[\[\]]|^section\b|^part\b/i.test(h2s[i]) || Object.values(fixed).includes(h2s[i])) {
        critical.push(`h2 number ${i + 1} must be a specific, topic-relevant title, not a placeholder.`);
      }
    }
    if (new Set(h2s.map((h) => h.toLowerCase())).size !== h2s.length) critical.push('Two h2 headings are identical.');
  }

  if (h2s.includes(H_ASKS)) {
    const asks = getSection(content, H_ASKS, H_TRAPS);
    if (!/<ol>/i.test(asks)) critical.push('"How UPSC Asks This" needs a Mains answer outline as an <ol>.');
    if (!/<h3>\s*Prelims angle\s*<\/h3>/i.test(asks) || !/<h3>\s*Mains angle\s*<\/h3>/i.test(asks)) {
      critical.push('"How UPSC Asks This" needs the h3 subsections "Prelims angle" and "Mains angle".');
    }
  }
  if (h2s.includes(H_TRAPS)) {
    const n = (getSection(content, H_TRAPS, H_REVISE).match(/<li>/gi) || []).length;
    if (n < 3) critical.push('"Common Confusions and Traps" must be a list of 4 to 6 specific items.');
  }
  if (h2s.includes(H_REVISE)) {
    const n = (getSection(content, H_REVISE, H_FAQ).match(/<li>/gi) || []).length;
    if (n < 5) critical.push('"Quick Revision Points" must be a list of 6 to 8 one-line facts.');
  }

  const faqSection = getSection(content, H_FAQ, null);
  const faqH3 = (faqSection.match(/<h3>/gi) || []).length;
  const faqPairs = (faqSection.match(/<h3>[\s\S]*?<\/h3>\s*<p>[\s\S]*?<\/p>/gi) || []).length;
  if (h2s.includes(H_FAQ) && (faqH3 !== 3 || faqPairs !== 3)) {
    critical.push('The FAQ section needs exactly three questions, each an h3 followed by one p answer.');
  }

  const foundBanned = BANNED_PHRASES.map((re) => (content.match(re) || [null])[0]).filter(Boolean);
  if (foundBanned.length) {
    critical.push(
      `Remove these banned phrases and do not replace them with similar stock phrases: ${[...new Set(foundBanned.map((s) => s.replace(/<p>\s*/i, '').trim()))].join(', ')}.`,
    );
  }
  if (/[\u2014]|&mdash;/.test(content)) critical.push('Remove em dashes.');

  const personalHits = FIRST_PERSON_PATTERNS.map((re) => (content.match(re) || [null])[0]).filter(Boolean);
  if (personalHits.length) {
    critical.push(
      `Remove all personal narratives or fabricated experiences (found: "${personalHits.slice(0, 3).join('", "')}"). Use objective third-person writing.`,
    );
  }

  const claimHits = UNSUPPORTED_CLAIM_CRITICAL.map((re) => (content.match(re) || [null])[0]).filter(Boolean);
  if (claimHits.length)
    critical.push(`Remove unsupported statistics or claims about toppers and aspirants (found: "${claimHits[0]}").`);
  const warnClaims = UNSUPPORTED_CLAIM_WARN.map((re) => (content.match(re) || [null])[0]).filter(Boolean);
  if (warnClaims.length)
    warnings.push(`Avoid vague appeals to unnamed studies or surveys (found: "${warnClaims[0]}").`);

  const generic = GENERIC_FILLER.map((re) => (content.match(re) || [null])[0]).filter(Boolean);
  if (generic.length)
    warnings.push(
      `Remove generic study advice and filler (found: "${generic.slice(0, 3).join('", "')}"). Replace with topic facts.`,
    );

  // Specificity: a useful note has many years, numbers, article and section references
  const specifics = (
    content.match(
      /\b(?:1[0-9]{3}|20[0-9]{2})\b|\b[Aa]rticles? \d+|\b[Ss]ections? \d+|\b\d+(?:\.\d+)?\s?(?:%|per cent|percent|km|crore|lakh)\b/g,
    ) || []
  ).length;
  if (specifics < 5)
    warnings.push('Too few concrete facts (years, article or section numbers, figures). Add verified specifics.');

  const percentCount = (content.match(/\d\s?%/g) || []).length;
  if (percentCount > 6) warnings.push('Too many percentage figures. Keep only figures you are certain are accurate.');

  const paras = [...content.matchAll(/<p>([\s\S]*?)<\/p>/gi)].map((m) => stripTags(m[1]).toLowerCase());
  const seenParas = new Set();
  let dupPara = false;
  for (const p of paras) {
    if (p.length > 30 && seenParas.has(p)) dupPara = true;
    seenParas.add(p);
  }
  if (dupPara) critical.push('The article repeats a paragraph. Every paragraph must be different.');

  const productMentions = (content.match(/study tracker|upscstudytracker|upsc tracker/gi) || []).length;
  if (productMentions > 0)
    critical.push('Do not mention any product or tracker. The page already has a call to action.');
  if (
    /start free now|try (?:it )?(?:free|now)|sign up (?:for|now|today)|download (?:our|the) app|our (?:free )?(?:app|tool|platform)/i.test(
      content,
    )
  ) {
    critical.push('Remove promotional language. The page already has a call to action.');
  }

  const longParas = paras.filter((p) => (p.match(/[.!?](?:\s|$)/g) || []).length > 5).length;
  if (longParas > 2) warnings.push('Several paragraphs are too long. Keep paragraphs to 2 to 4 sentences.');

  return { critical, warnings };
}

function buildCorrection(issues) {
  return `A previous draft of this article was rejected for these problems:
${issues.map((i) => `- ${i}`).join('\n')}

Write the complete article again from the beginning. Fix every problem, keep the exact required structure, and follow all the rules above. Output only the article body HTML.`;
}

function makeDescription(content, topic) {
  const m = content.match(/<p>([\s\S]*?)<\/p>/i);
  let d = m ? stripTags(m[1]) : '';
  if (d.length > 155) {
    d =
      d
        .slice(0, 155)
        .replace(/\s+\S*$/, '')
        .trim() + '...';
  }
  if (!d) d = `${topic.title}: ${gsLabel(topic)} ${topic.area} notes for UPSC aspirants.`;
  return d;
}

/* ═══════════════════════════════════════════════════════════
   MAIN App
   ═══════════════════════════════════════════════════════════ */
async function main() {
  try {
    if (!API_KEY) throw new Error('OPENROUTER_API_KEY environment variable is not set.');

    const kind = chooseKind();
    console.log(`🎯 Mode: ${kind}`);

    let topic = null;
    if (kind === 'current') {
      topic = await discoverCurrentTopic();
      if (!topic) console.log('↩️ Falling back to a static topic.');
    }
    if (!topic) topic = pickStaticTopic();
    if (!topic) return;

    const dateStr = TODAY;
    const slug = `${topicToSlug(topic.title)}-${dateStr.replace(/-/g, '')}`;
    const filePath = path.join('blog', `${slug}.html`);
    if (fs.existsSync(filePath)) {
      console.log(`ℹ️ ${filePath} already exists. Nothing to do.`);
      return;
    }

    console.log(`📝 Topic: ${topic.title}  [${gsLabel(topic)} | ${topic.area} | ${topic.kind}]`);
    console.log(`📁 Target: ${filePath}`);

    const readNext = getReadNext(slug, topic.gs, 3);
    const PROMPT = buildPrompt(topic);

    let prompt = PROMPT;
    let best = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      console.log(`✍️ Generation attempt ${attempt}/${MAX_ATTEMPTS}`);
      const result = await requestCompletion(prompt);
      const candidate = sanitizeContent(result.text);
      const { critical, warnings } = validateArticle(candidate, result.finishReason, topic.kind);

      console.log(`🔎 Quality check: ${critical.length} critical, ${warnings.length} warnings`);
      critical.forEach((c) => console.log(`   ✖ ${c}`));
      warnings.forEach((w) => console.log(`   ⚠ ${w}`));

      const better =
        !best ||
        critical.length < best.critical.length ||
        (critical.length === best.critical.length && warnings.length < best.warnings.length);
      if (better) best = { content: candidate, critical, warnings, sources: result.sources };

      if (critical.length === 0 && (warnings.length === 0 || attempt >= 2)) break;
      prompt = PROMPT + '\n\n' + buildCorrection(critical.concat(warnings));
    }

    if (!best || best.critical.length > 0) {
      throw new Error(
        `Article failed quality checks after ${MAX_ATTEMPTS} attempts, so nothing was published. Remaining problems: ${
          best ? best.critical.join(' | ') : 'no usable output'
        }`,
      );
    }
    if (best.warnings.length > 0) console.log('⚠️ Publishing with minor style warnings (see above).');

    const content = best.content;
    const readMins = Math.max(3, Math.round(countWords(content) / 200));
    const hero = await fetchHeroImage(topic, slug);

    const descriptionRaw = makeDescription(content, topic);
    const description = escapeHtml(descriptionRaw);

    const finalHtml = buildHtmlTemplate({
      topic,
      title: topic.title,
      descriptionRaw,
      description,
      content,
      dateStr,
      slug,
      readNext,
      readMins,
      hero,
      sources: best.sources,
    });

    if (!fs.existsSync('blog')) fs.mkdirSync('blog');
    fs.writeFileSync(filePath, finalHtml, 'utf8');
    console.log(`✅ Blog post created: ${filePath}`);
    console.log(
      `📄 Size: ${(finalHtml.length / 1024).toFixed(1)} KB | words: ${countWords(content)} | sources: ${best.sources.length} | image: ${hero ? 'yes' : 'no'}`,
    );
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { validateArticle, buildHtmlTemplate, buildPrompt, sanitizeContent, topicToSlug, extractSources };
