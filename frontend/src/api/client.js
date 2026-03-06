import axios from 'axios'
import config from '../config'

const client = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 30000,
})

// 知识库 API
export const listDatasets = (page = 1, limit = 20) =>
  client.get('/datasets', { params: { page, limit } })

export const createDataset = (data) =>
  client.post('/datasets', data)

export const getDataset = (id) =>
  client.get(`/datasets/${id}`)

export const updateDataset = (id, data) =>
  client.patch(`/datasets/${id}`, data)

export const deleteDataset = (id) =>
  client.delete(`/datasets/${id}`)

// 文档 API
export const listDocuments = (datasetId, page = 1, limit = 20, keyword = '') =>
  client.get(`/datasets/${datasetId}/documents`, { params: { page, limit, keyword } })

export const deleteDocument = (datasetId, documentId) =>
  client.delete(`/datasets/${datasetId}/documents/${documentId}`)

// 上传 API — 分批上传，每批 BATCH_SIZE 个文件
const BATCH_SIZE = 20

export const uploadFiles = async (datasetId, files, uploadConfig, onProgress) => {
  const total = files.length
  let completed = 0
  const allJobs = []

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = files.slice(i, i + BATCH_SIZE)
    const formData = new FormData()
    batch.forEach((file) => formData.append('files', file))
    formData.append('config', JSON.stringify(uploadConfig))

    const res = await client.post(`/datasets/${datasetId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 300000,
    })

    completed += batch.length
    if (res.data?.jobs) allJobs.push(...res.data.jobs)
    onProgress?.(completed, total)
  }

  return { data: { jobs: allJobs, total: allJobs.length } }
}

// 嵌入模型 API
export const listEmbeddingModels = () =>
  client.get('/models/embedding')

// 作业队列 API
export const getQueueStatus = () =>
  client.get('/jobs')

export default client
