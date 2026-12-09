export interface ParsedAiDeepLink {
  isAiCapture: boolean;
  text: string | null;
  from: 'clipboard' | null;
  source: string | null;
  autoSave: boolean;
}

function safeDecode(val: string): string {
  try {
    return decodeURIComponent(val.replace(/\+/g, ' '));
  } catch {
    return val;
  }
}

/**
 * Parses both production URLs (`coinly://ai-capture?...`)
 * and Expo Go URLs (`exp://192.168.1.10:8081/--/ai-capture?...`).
 */
export function parseCoinlyDeepLink(url: string | null | undefined): ParsedAiDeepLink | null {
  if (!url || typeof url !== 'string') return null;

  const qIdx = url.indexOf('?');
  const pathPart = (qIdx >= 0 ? url.slice(0, qIdx) : url).toLowerCase();
  const queryPart = qIdx >= 0 ? url.slice(qIdx + 1) : '';

  const normalizedPath = pathPart
    .replace(/^coinly:\/\//, '')
    .replace(/^exp:\/\/[^/]+\/--\//, '')
    .replace(/^https?:\/\/[^/]+\//, '')
    .replace(/^\/+/, '');

  if (!normalizedPath.startsWith('ai-capture')) {
    return null;
  }

  const params: Record<string, string> = {};
  if (queryPart) {
    for (const pair of queryPart.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      if (eq === -1) {
        params[safeDecode(pair)] = '';
      } else {
        const k = safeDecode(pair.slice(0, eq));
        const v = safeDecode(pair.slice(eq + 1));
        params[k] = v;
      }
    }
  }

  const autoSaveRaw = (params.autoSave ?? '').toLowerCase();
  const autoSave = autoSaveRaw === '1' || autoSaveRaw === 'true' || autoSaveRaw === 'yes';

  return {
    isAiCapture: true,
    text: params.text ? params.text : null,
    from: params.from === 'clipboard' ? 'clipboard' : null,
    source: params.source ? params.source : null,
    autoSave,
  };
}
