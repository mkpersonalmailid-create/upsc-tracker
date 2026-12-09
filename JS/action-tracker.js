/* ============================================
   SMART ACTION & VIEW TRACKER
   ============================================ */
(function () {
  'use strict';

  // 1. Supabase में डेटा भेजने वाला फंक्शन (यह ब्लॉक के अंदर है)
  function logActivity(type, data) {
    if (typeof supa !== 'undefined' && typeof state !== 'undefined' && state.user) {
      // अगर एडमिन है, तो ट्रैक मत करो
      if (state.profile && state.profile.is_admin === true) return;

      supa
        .from('user_activity')
        .insert({
          user_id: state.user.id,
          event_type: type,
          event_data: data,
        })
        .then(() => {})
        .catch((err) => console.warn('[Tracker] Failed to log:', err));
    }
  }

  // 2. पेज बदलने (Navigation) को ट्रैक करें
  document.addEventListener('click', function (e) {
    const navItem = e.target.closest('.nav-item');
    if (navItem) {
      const viewName = navItem.dataset.view || navItem.innerText.trim();
      if (viewName) {
        logActivity('view_change', { view: viewName });
      }
    }
  });

  // 3. अलग-अलग एक्शन्स को ट्रैक करें (Smart Click Detection)
  document.addEventListener('click', function (e) {
    const btn = e.target.closest('button, .btn, .cat-chip');
    if (!btn) return;

    const text = (btn.innerText || '').toLowerCase();
    const id = (btn.id || '').toLowerCase();

    let actionName = null;

    // टाइमर
    if (text.includes('start session') || text.includes('start timer') || text.includes('▶ start')) {
      actionName = 'Timer Started';
    }
    // नोट्स
    else if (
      text.includes('save note') ||
      text.includes('add note') ||
      text.includes('create note') ||
      id.includes('note')
    ) {
      actionName = 'Note Created';
    }
    // कैलेंडर
    else if (
      text.includes('save event') ||
      text.includes('add event') ||
      id.includes('calendar') ||
      id.includes('event')
    ) {
      actionName = 'Calendar Event Added';
    }
    // पार्टनर रिक्वेस्ट
    else if (text.includes('send request') || text.includes('find now') || id.includes('partner')) {
      actionName = 'Partner Action';
    }
    // अपग्रेड
    else if (text.includes('upgrade') || text.includes('choose plan') || text.includes('₹99')) {
      actionName = 'Upgrade Clicked';
    }
    // सिलेबस / रिवीज़न
    else if (id.includes('syllabus') || id.includes('revision') || text.includes('mark as done')) {
      actionName = 'Syllabus/Revision Updated';
    }

    if (actionName) {
      logActivity('action', { action: actionName });
    }
  });

  console.log('✅ [Action Tracker] Loaded & Tracking');
})();
