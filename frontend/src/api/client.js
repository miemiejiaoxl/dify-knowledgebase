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

// 上传 API
export const uploadFiles = (datasetId, files, uploadConfig) => {
  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  formData.append('config', JSON.stringify(uploadConfig))
  return client.post(`/datasets/${datasetId}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  })
}

// 嵌入模型 API
export const listEmbeddingModels = () =>
  client.get('/models/embedding')

// 作业队列 API
export const getQueueStatus = () =>
  client.get('/jobs')

export default client
