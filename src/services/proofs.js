import { getSupabase } from './supabase.js'

const MB = 1024 ** 2
const extensions = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm' }
const bucket = 'challenge-proofs'

export function externalLink(value) {
  const invalid = new Error('Cal un enllaç HTTP o HTTPS vàlid.')
  let url
  try {
    url = new URL(value)
  } catch {
    throw invalid
  }
  if (!/^https?:\/\/[^/]/i.test(value) || /[\s\\]/.test(value) || url.username || url.password) throw invalid
  return url.href
}

export async function prepareProof(file) {
  if (!file.size) throw new Error('El fitxer és buit.')
  if (['video/mp4', 'video/webm'].includes(file.type)) {
    if (file.size > 20 * MB) throw new Error('El vídeo supera els 20 MB. Pots afegir un enllaç extern.')
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const valid = file.type === 'video/mp4'
      ? String.fromCharCode(...header.slice(4, 8)) === 'ftyp'
      : header.slice(0, 4).join() === '26,69,223,163'
    if (!valid) throw new Error('El contingut del vídeo no correspon al format indicat.')
    return file
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Format incompatible. Tria JPEG, PNG, WebP, MP4 o WebM.')
  }

  const photo = await createImageBitmap(file).catch(() => { throw new Error('La imatge no es pot llegir.') })
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1920 / Math.max(photo.width, photo.height))
  canvas.width = Math.max(1, Math.round(photo.width * scale))
  canvas.height = Math.max(1, Math.round(photo.height * scale))
  try {
    canvas.getContext('2d').drawImage(photo, 0, 0, canvas.width, canvas.height)
  } finally {
    photo.close()
  }
  for (const quality of [0.9, 0.8, 0.7, 0.62]) {
    const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))
    let blob = await encode('image/webp')
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg')
    if (blob?.size && (blob.size <= 500 * 1024 || (quality === 0.62 && blob.size <= 2 * MB))) return blob
  }
  throw new Error('La foto comprimida supera els 2 MB. Retalla-la o comparteix un enllaç.')
}

// XHR permet mesurar el progrés real del cos enviat a Storage.
export function upload(path, blob, signal, progress, token, config = import.meta.env) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const xhr = new XMLHttpRequest()
    const abort = () => xhr.abort()
    const failed = () => reject(new Error('Ha fallat la pujada. Comprova la connexió i torna-ho a provar.'))
    xhr.open('POST', config.VITE_SUPABASE_URL.trim().replace(/\/$/, '') + '/storage/v1/object/' + bucket + '/' + path)
    xhr.setRequestHeader('apikey', config.VITE_SUPABASE_PUBLISHABLE_KEY.trim())
    xhr.setRequestHeader('Authorization', 'Bearer ' + token)
    xhr.setRequestHeader('Content-Type', blob.type)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.timeout = 180000
    xhr.upload.onprogress = (event) => progress(event.loaded)
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : failed()
    xhr.onerror = xhr.ontimeout = failed
    xhr.onabort = () => reject(signal.reason)
    xhr.onloadend = () => signal.removeEventListener('abort', abort)
    signal.addEventListener('abort', abort, { once: true })
    xhr.send(blob)
  })
}

export async function cleanUploads(y, paths = [], client = getSupabase()) {
  const { data } = await client.rpc('release_proofs', { y, paths }).throwOnError()
  if (data.length) {
    const { error } = await client.storage.from(bucket).remove(data)
    if (error) throw error
  }
}

export async function saveResult(args, files, signal, progress, client = getSupabase(), config = import.meta.env) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Cal connexió a internet per enviar resultats oficials.')
  }
  if (files.length + args.links.length > 5) throw new Error('Pots adjuntar fins a cinc proves.')
  const links = args.links.map(externalLink)
  const blobs = []
  for (const file of files) {
    signal.throwIfAborted()
    blobs.push(await prepareProof(file))
  }
  const total = blobs.reduce((sum, blob) => sum + blob.size, 0)
  let done = 0
  let paths = []
  try {
    signal.throwIfAborted()
    if (blobs.length) {
      const { data } = await client.rpc('reserve_proofs', {
        y: args.y, extensions: blobs.map((blob) => extensions[blob.type]),
      }).throwOnError()
      paths = data
      const { data: { session } } = await client.auth.getSession()
      if (!session?.access_token) {
        throw new Error('La sessió ha caducat. Torna a iniciar la sessió.')
      }
      for (const [index, blob] of blobs.entries()) {
        await upload(paths[index], blob, signal, (loaded) => progress(Math.floor((done + loaded) * 100 / total)), session.access_token, config)
        done += blob.size
      }
    }
    signal.throwIfAborted()
    progress(100)
    const { data } = await client.rpc(args.game ? 'league_submit' : 'submit_result', { ...args, links, files: paths }).throwOnError()
    if (data === 'already_registered' && paths.length) await cleanUploads(args.y, paths, client)
  } catch (error) {
    if (paths.length) await cleanUploads(args.y, paths, client).catch(() => {
      // La propera sessió recupera les reserves abandonades.
    })
    throw error
  }
}

export async function viewProof(path) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Cal connexió a internet per obrir les proves.')
  }
  const { data, error } = await getSupabase().storage.from(bucket).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}
