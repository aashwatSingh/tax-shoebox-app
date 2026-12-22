// Shared CORS / response helpers for Supabase Edge Functions.
// Edge Functions are called from the React Native app, which doesn't
// strictly need CORS, but we set them anyway in case we hit functions
// from a web admin tool or curl during testing.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, { status });
}

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  return null;
}

/**
 * Logs an unexpected failure and answers 500 without details, which could
 * name tables or columns. Both webhook senders retry a 500.
 */
export function withServerErrors(
  name: string,
  handle: (req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    try {
      return await handle(req);
    } catch (error) {
      console.error(`[${name}]`, error);
      return errorResponse('Something went wrong', 500);
    }
  };
}
