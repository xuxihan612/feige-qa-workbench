export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const { url, method = 'GET', headers = {}, body: upstreamBody } = body || {};

    if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
      return new Response(
        JSON.stringify({ error: { message: '无效的目标接口地址' } }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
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
    const contentType =
      upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': contentType },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '服务端转发请求失败';
    return new Response(JSON.stringify({ error: { message } }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
}
