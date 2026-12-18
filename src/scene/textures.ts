import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { createSeededRandom } from '../utils/random'

export function createGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128)
    gradient.addColorStop(0, 'rgba(255, 252, 236, 1)')
    gradient.addColorStop(0.14, 'rgba(255, 243, 205, 0.76)')
    gradient.addColorStop(0.36, 'rgba(168, 204, 255, 0.3)')
    gradient.addColorStop(0.66, 'rgba(84, 126, 226, 0.08)')
    gradient.addColorStop(1, 'rgba(20, 40, 100, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export function createNoiseTexture(
  size = 256,
  seed = 1337,
  repeatX = 3,
  repeatY = 3,
  contrast = 1,
) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (context) {
    const image = context.createImageData(size, size)
    const random = createSeededRandom(seed)
    for (let index = 0; index < size * size; index += 1) {
      const value = Math.max(0, Math.min(255, 128 + (random() - 0.5) * 150 * contrast))
      image.data[index * 4] = value
      image.data[index * 4 + 1] = value
      image.data[index * 4 + 2] = value
      image.data[index * 4 + 3] = 255
    }
    context.putImageData(image, 0, 0)
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeatX, repeatY)
  texture.needsUpdate = true
  return texture
}

