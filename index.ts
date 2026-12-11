import { withSupabase } from 'npm:@supabase/server@1';

const ALLOWED_ORIGIN = 'https://tokotoko10210w.github.io';

function corsHeaders(origin: string): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': 'application/json',
    },
  });
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

// The wrapper validates that the request carries this Supabase project's
// publishable key. The function never uses a secret key or reads user rows.
const protectedHandler = withSupabase(
  { auth: 'publishable' },
  async (req: Request) => {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, ALLOWED_ORIGIN);
    }

    try {
      const payload = await req.json();
      const firstName = typeof payload?.first_name === 'string' ? payload.first_name.trim() : '';
      const lastName = typeof payload?.last_name === 'string' ? payload.last_name.trim() : '';
      const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';

      if (
        !firstName || firstName.length > 60 ||
        !lastName || lastName.length > 60 ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return jsonResponse({ error: 'Invalid registration data' }, 400, ALLOWED_ORIGIN);
      }

      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      const emailFrom = Deno.env.get('EMAIL_FROM');

      if (!resendApiKey || !emailFrom) {
        console.error('Missing RESEND_API_KEY or EMAIL_FROM secret.');
        return jsonResponse({ error: 'Email service is not configured' }, 503, ALLOWED_ORIGIN);
      }

      const safeFirstName = escapeHtml(firstName);
      const safeLastName = escapeHtml(lastName);

      // Send ONLY to the email address entered by the registering user.
      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [email],
          subject: 'მადლობა CEPCOM-ზე რეგისტრაციისთვის!',
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:30px;color:#20283b;line-height:1.7">
              <h1><span style="color:#ed4f9b">CEP</span><span style="color:#438cf4">COM</span></h1>
              <h2>მადლობა რეგისტრაციისთვის, ${safeFirstName} ${safeLastName}!</h2>
              <p>შენი რეგისტრაცია CEPCOM-ზე წარმატებით მივიღეთ.</p>
              <p>მოხარულები ვართ, რომ შემოგვიერთდი!</p>
              <p>CEPCOM-ის გუნდი</p>
            </div>
          `,
          text: `გამარჯობა, ${firstName} ${lastName}! მადლობა CEPCOM-ზე რეგისტრაციისთვის. შენი რეგისტრაცია წარმატებით მივიღეთ. CEPCOM-ის გუნდი`,
        }),
      });

      if (!resendResponse.ok) {
        const providerMessage = await resendResponse.text();
        console.error('Resend API error:', providerMessage);
        return jsonResponse(
          { error: 'The email provider could not send the message' },
          502,
          ALLOWED_ORIGIN,
        );
      }

      const result = await resendResponse.json();
      return jsonResponse({ success: true, emailId: result.id ?? null }, 200, ALLOWED_ORIGIN);
    } catch (error) {
      console.error('CEPCOM email function error:', error);
      return jsonResponse({ error: 'Could not send the thank-you email' }, 500, ALLOWED_ORIGIN);
    }
  },
);

export default {
  fetch: async (req: Request): Promise<Response> => {
    const origin = req.headers.get('origin') || '';

    if (origin !== ALLOWED_ORIGIN) {
      return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders(origin) });
    }

    const result = await protectedHandler(req);
    const headers = new Headers(result.headers);
    Object.entries(corsHeaders(origin)).forEach(([key, value]) => headers.set(key, value));

    return new Response(result.body, {
      status: result.status,
      statusText: result.statusText,
      headers,
    });
  },
};
