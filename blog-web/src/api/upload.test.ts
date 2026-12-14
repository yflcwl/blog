import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, setRequestHeaders } from './http'
import { uploadImage } from './upload'

describe('图片上传接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setRequestHeaders({})
  })

  it('上传图片时发送包含 file 的 FormData 并返回 url', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 0, message: 'ok', data: { url: 'https://cdn.example.com/a.png' } }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    await expect(uploadImage(file)).resolves.toEqual({ url: 'https://cdn.example.com/a.png' })

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/admin/uploads')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    const form = init.body as FormData
    expect(form.get('file')).toBe(file)
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined()
  })

  it('后端 400 时抛出带后端中文消息和 code 的 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 4001, message: '仅支持 png/jpg/webp 图片', data: null }), { status: 400 }),
      ),
    )
    const file = new File(['x'], 'a.txt', { type: 'text/plain' })

    const error = await uploadImage(file).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(4001)
    expect((error as ApiError).message).toBe('仅支持 png/jpg/webp 图片')
    expect((error as ApiError).status).toBe(400)
  })
})
