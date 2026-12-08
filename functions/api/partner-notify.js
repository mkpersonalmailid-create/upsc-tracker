export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload = await request.json();
    const { type, record, old_record } = payload;

    // हम सिर्फ तभी काम करेंगे जब रिक्वेस्ट 'pending' से 'rejected' या 'removed' हुई हो
    if (
      type === 'UPDATE' &&
      (record.status === 'rejected' || record.status === 'removed') &&
      old_record?.status === 'pending'
    ) {
      // 1. जिसने रिजेक्ट किया है, उसका नाम निकालें (ताकि नोटिफिकेशन में नाम आए)
      const partnerRes = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${record.partner_id}&select=name`, {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      });
      const partnerData = await partnerRes.json();
      const partnerName = partnerData.length > 0 ? partnerData[0].name : 'The user';

      // 2. Requester (जिसने रिक्वेस्ट भेजी थी) के लिए डैशबोर्ड में नोटिफिकेशन डालें
      const insertRes = await fetch(`${env.SUPABASE_URL}/rest/v1/user_notifications`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          user_id: record.requester_id,
          title: 'Study Partner Request Declined',
          message: `${partnerName} has declined your study partner request. Don't worry, keep looking!`,
          type: 'warning',
          link_view: 'partner',
          read: false,
        }),
      });

      if (!insertRes.ok) {
        const err = await insertRes.text();
        return new Response(`Insert failed: ${err}`, { status: 200 });
      }

      return new Response('Notification inserted, no email sent.', { status: 200 });
    }

    return new Response('No action needed', { status: 200 });
  } catch (error) {
    return new Response(`Error: ${error.message}`, { status: 200 });
  }
}
