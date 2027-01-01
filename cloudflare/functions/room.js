export function onRequest({request,env}) {
  const {origin}=new URL(request.url);
  if (request.headers.get('Upgrade')?.toLowerCase()!=='websocket') return new Response('WebSocket required',{status:426});
  if (request.headers.get('Origin')!==origin) return new Response('Origin mismatch',{status:403});
  const protocol=request.headers.get('Sec-WebSocket-Protocol');
  if (!/^dlht\.[0-9a-f]{64}$/.test(protocol)) return new Response('Room required',{status:400});
  if (!env.ROOMS) return new Response('Room service unavailable',{status:503});
  // 预览站点、正式域名和不同的房间分别隔离。
  const id=env.ROOMS.idFromName(origin+'/'+protocol);
  return env.ROOMS.get(id).fetch(request);
}
