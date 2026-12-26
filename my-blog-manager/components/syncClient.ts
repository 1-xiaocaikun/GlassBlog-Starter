type Conflict = { name: string, fingerprint: string, diff: string }

function choose(c: Conflict): Promise<string> {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog')
    dialog.style.cssText = 'margin:auto;padding:24px;border-radius:20px;max-width:90vw;background:#f4faf8;color:#143b39'
    const title = document.createElement('h2')
    title.textContent = '版本冲突 · ' + c.name
    const help = document.createElement('p')
    help.textContent = '选择同步时保留的版本。manager 为电脑管理器，site 为网站工作目录。'
    const pre = document.createElement('pre')
    pre.style.cssText = 'white-space:pre-wrap;overflow:auto;max-height:50vh;margin:16px 0;background:white;padding:12px'
    pre.textContent = c.diff
    dialog.append(title, help, pre)
    for (const [key, text] of Object.entries({remote:'采用 GitHub',manager:'采用电脑稿',site:'采用网站目录',cancel:'暂不处理'})) {
      const button = document.createElement('button')
      button.textContent = text
      button.style.cssText = 'padding:8px 14px;border:1px solid #366;margin:4px;border-radius:8px;cursor:pointer'
      button.onclick = () => dialog.close(key)
      dialog.append(button)
    }
    dialog.onclose = () => { resolve(dialog.returnValue); dialog.remove() }
    document.body.append(dialog)
    dialog.showModal()
  })
}

export async function syncClient(url: string, blogPath: string, mode: 'source' | 'content' | 'pull' = 'source') {
  const resolutions: Record<string, string> = {}
  let deletionKey = ""
  while (true) {
    const response = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({blogPath, resolutions, mode, deletionKey}) })
    const data = await response.json()
    if (data.deletionKey && data.deletions?.length) {
      if (!window.confirm('即将从网站删除以下内容，请核对后确认：\n'+data.deletions.join('\n'))) {
        return {success:false,message:'已取消，未发布'}
      }
      deletionKey = data.deletionKey
      continue
    }
    if (!data.conflict) return data
    const result = await choose(data.conflict)
    if (!result || result === 'cancel') return {success:false, message:'已保留各版本，未同步'}
    resolutions[data.conflict.fingerprint] = result
  }
}
