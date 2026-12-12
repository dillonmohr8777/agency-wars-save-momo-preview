// Each shot has a matching still for reduced motion or when video cannot play.
// A movie never gates a checkpoint or captures controls.
const clips = new Set(['cafe', 'bridge', 'commons', 'syndicate', 'underground', 'champion'])
export function shot(layer, name, options, loop = false) {
  const root = './assets/cinema/'
  const plate = document.createElement('div')
  plate.className = 'plate'
  plate.ariaHidden = 'true'
  plate.style.backgroundImage = 'url("' + root + name + '.webp")'
  layer.classList.add('cinematic')
  layer.prepend(plate)
  if (
    !clips.has(name) ||
    !options.scenes ||
    options.still ||
    (options.small && navigator.connection?.saveData)
  )
    return null
  const video = document.createElement('video')
  if (!video.canPlayType('video/mp4')) return null
  video.muted = true
  video.defaultMuted = true
  video.loop = loop
  video.playsInline = true
  video.disablePictureInPicture = true
  video.preload = 'auto'
  video.setAttribute('playsinline', '')
  video.addEventListener('playing', () => video.classList.add('on'), { once: true })
  video.addEventListener('error', () => video.remove(), { once: true })
  video.src = root + name + '.mp4'
  plate.append(video)
  video.play().catch(() => video.remove())
  return video
}
export function clearShot(layer) {
  const plate = layer.querySelector('.plate')
  if (!plate) return
  const video = plate.querySelector('video')
  if (video) {
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
  plate.remove()
  layer.classList.remove('cinematic')
}
