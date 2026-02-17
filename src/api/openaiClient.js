// Simple OpenAI client using fetch (no openai npm package needed)
// NOTE: Exposing your API key in the browser is NOT safe for production.
// For production: create a small backend endpoint that forwards this request.

export async function invokeLLM({ prompt }) {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) throw new Error('Missing VITE_OPENAI_API_KEY in .env');
  const model = import.meta.env.VITE_OPENAI_MODEL || 'gpt-4o-mini';

  async function call(messages, maxTokens = 2600) {
    const body = {
      model,
      messages,
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    };
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data;
  }

  const systemInstruction = `You are an astrophysics data visualization assistant.
Return ONLY valid compact JSON. Structure:
{
  "summary": string,
  "windows": [
    {
      "name": string,
      "type": one of ["line","heatmap","bar","timeseries"],
      "description": string,
      "bands": array of strings like ["g-band","r-band","i-band","z-band","y-band"],
      "overlayMode": boolean,
      "dataPoints": array length 20 of {"x": number 0-1, "y": number 0-100}
    }, ... up to 4 total
  ]
}
NO code fences, no commentary.`;

  const userMessage = { role: 'user', content: prompt };
  let data = await call([
    { role: 'system', content: systemInstruction },
    userMessage,
  ]);

  function debugLog(label, value) {
    console.log(label, value);
  }
  debugLog('[OpenAI raw JSON]', data);
  const choice = data.choices?.[0];
  debugLog('[finish_reason]', choice?.finish_reason);
  let content = choice?.message?.content || '';
  debugLog('[content length]', content.length);
  debugLog('[LLM raw]', content);

  function tryParse(txt) {
    try {
      return JSON.parse(txt);
    } catch {
      return null;
    }
  }
  function extractObject(raw) {
    if (!raw) return null;
    // strip code fences
    let cleaned = raw.replace(/```[a-z]*\n?|```/gi, '').trim();
    // remove stray leading text before first '{'
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first > 0) cleaned = cleaned.slice(first);
    if (last > -1 && last < cleaned.length - 1) cleaned = cleaned.slice(0, last + 1);
    // remove trailing commas
    cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');
    return tryParse(cleaned);
  }

  let obj = tryParse(content) || extractObject(content);

  // If truncated (finish_reason === 'length') or parse failed, attempt a concise retry
  if ((!obj || !obj.windows) && (choice?.finish_reason === 'length' || !obj)) {
    console.warn('[LLM parse] First attempt failed; retrying with concise request');
    const retryMsg = {
      role: 'user',
      content: 'Repeat the same intended JSON but ensure each dataPoints array has length 12 and output ONLY JSON now.',
    };
    data = await call(
      [
        { role: 'system', content: systemInstruction.replace('length 20', 'length 12') },
        userMessage,
        retryMsg,
      ],
      1200,
    );
    const choice2 = data.choices?.[0];
    console.log('[Retry finish_reason]', choice2?.finish_reason);
    content = choice2?.message?.content || '';
    console.debug('[LLM raw RETRY]', content);
    obj = tryParse(content) || extractObject(content);
  }

  if (!obj || typeof obj !== 'object') {
    console.warn('[LLM parse] Failed to parse JSON after retry; returning empty structure');
    obj = { summary: 'Unparseable model output', windows: [] };
  }
  if (!Array.isArray(obj.windows)) obj.windows = [];
  return obj;
}
