export async function picbed<T>(route: string, method='GET', body?: FormData | object): Promise<T> {
  const config = await (await fetch('/backend_config.json', {cache:'no-store'})).json()
  if (config.previewOnly || !Number(config.api_port)) throw Error('请在本机控制台中操作')
  const form = body instanceof FormData
  const response = await fetch('http://127.0.0.1:' + Number(config.api_port) + '/api/picbed/' + route, {
    method, cache:'no-store',
    headers:{'X-Blog-Manager':'picbed', ...(body && !form ? {'Content-Type':'application/json'} : {})},
    body: form ? body : body ? JSON.stringify(body) : undefined
  })
  const value = await response.json()
  if (!response.ok || value.success === false) throw Error(value.detail || value.message || '操作没有完成')
  return value
}

export async function stagePicture(file: File, publish=false) {
  const data = new FormData()
  data.set('file',file)
  data.set('publish', String(publish))
  return (await picbed<{url:string}>('upload','POST',data)).url
}
