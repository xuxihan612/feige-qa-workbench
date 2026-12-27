export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Method Not Allowed' } });
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { url, method = 'GET', headers = {}, body: upstreamBody } = body;

    if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
      res.status(400).json({ error: { message: '无效的目标接口地址' } });
      return;
    }

    const forwardHeaders = {};
    if (typeof headers.Authorization === 'string') {
      forwardHeaders.Authorization = headers.Authorization;
    }
    if (typeof headers['Content-Type'] === 'string') {
      forwardHeaders['Content-Type'] = headers['Content-Type'];
    }

    const upstream = await fetch(url, {
      method: method === 'POST' ? 'POST' : 'GET',
      headers: forwardHeaders,
      body: method === 'POST' ? upstreamBody : undefined,
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    res.status(upstream.status).send(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : '服务端转发请求失败';
    res.status(502).json({ error: { message } });
  }
}
