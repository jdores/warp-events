/**
 * JSON success response helper.
 */
export function jsonResponse<T>(data: T, status = 200): Response {
  return new Response(
    JSON.stringify({ success: true, data }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    }
  );
}

/**
 * JSON error response helper.
 */
export function jsonError(message: string, status = 400): Response {
  return new Response(
    JSON.stringify({ success: false, error: message }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    }
  );
}

/**
 * HTML response helper.
 */
export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html;charset=UTF-8" },
  });
}
