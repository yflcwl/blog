import { http } from './http'

export interface UploadImageResponse {
  url: string
}

export function uploadImage(file: File) {
  const form = new FormData()
  form.append('file', file)
  return http.post<UploadImageResponse>('/api/admin/uploads', form)
}
