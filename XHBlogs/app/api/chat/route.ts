import { siteConfig } from '../../../siteConfig';

const hits = new Map<string, number[]>();
const minute = 60_000;
const json = (body: object, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' },
});

function allowed(ip: string) {
  const cutoff = Date.now() - minute;
  if (hits.size >= 2048) {
    for (const [key, times] of hits) {
      if (times[times.length - 1] <= cutoff) hits.delete(key);
    }
    if (!hits.has(ip) && hits.size >= 2048) return false;
  }
  const recent = (hits.get(ip) || []).filter(t => t > cutoff);
  if (recent.length >= 5) return false;
  hits.set(ip, [...recent, Date.now()]);
  return true;
}

export async function GET() {
  return json({ enabled: Boolean(process.env.DEEPSEEK_API_KEY?.trim()), model: 'deepseek-flash' });
}

export async function POST(request: Request) {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) return json({ error: '聊天暂未开放' }, 503);
  if (!request.headers.get('content-type')?.includes('application/json')) return json({ error: '需要 JSON' }, 415);
  const input = await request.json().catch(() => null);
  const message = typeof input?.message === 'string' ? input.message.trim() : '';
  if (!message || Array.from(message).length > 500) return json({ error: '请输入 1 到 500 字' }, 400);
  const ip = process.env.VERCEL ? request.headers.get('x-forwarded-for')?.split(',')[0].trim() : 'local';
  if (!allowed(ip || 'unknown')) return json({ error: '请稍后再聊' }, 429);
  const config = siteConfig.deepseekConfig;
  const role = input.pet === 'coal' ? '你的角色是暹罗猫煤球，偶尔用喵作语气词。' : '你的角色是 DeepSeek 大肥鱼，喜欢海洋和冒泡，不用猫的口头禅。';
  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'deepseek-flash', stream: false, thinking: { type: 'disabled' },
        messages: [{ role: 'system', content: config.systemPrompt + '\n' + role }, { role: 'user', content: message }],
        max_tokens: Math.min(150, Math.max(1, Math.round(config.maxOutputTokens))),
        temperature: Math.min(2, Math.max(0, config.temperature)),
      }),
    });
    if (response.status === 429) return json({ error: '请稍后再聊' }, 429);
    if (!response.ok) return json({ error: '聊天服务暂不可用' }, 502);
    const reply = (await response.json()).choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) return json({ error: '暂时没有回复' }, 502);
    return json({ reply: reply.trim() });
  } catch (error) {
    return json({ error: '聊天服务暂不可用' }, error instanceof Error && error.name === 'TimeoutError' ? 504 : 502);
  }
}
