import axios from 'axios'

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 180000, // 180秒超时(3分钟),首次 OCR 可能需要更长时间
  headers: {
    'Content-Type': 'application/json',
  },
})

// 正在进行的请求，用于去重
const pendingRequests = new Map<string, AbortController>()

// 生成请求唯一键
function generateReqKey(config: any) {
  return `${config.method}-${config.url}-${JSON.stringify(config.params)}`
}

apiClient.interceptors.request.use(
  (config) => {
    // 对 GET 请求进行去重（相同请求同时发起时取消旧的）
    if (config.method === 'get') {
      const reqKey = generateReqKey(config)
      if (pendingRequests.has(reqKey)) {
        const controller = pendingRequests.get(reqKey)
        controller?.abort()
      }
      const controller = new AbortController()
      config.signal = controller.signal
      pendingRequests.set(reqKey, controller)
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

apiClient.interceptors.response.use(
  (response) => {
    const config = response.config
    if (config.method === 'get') {
      const reqKey = generateReqKey(config)
      pendingRequests.delete(reqKey)
    }
    return response
  },
  async (error) => {
    const config = error.config
    if (config?.method === 'get') {
      const reqKey = generateReqKey(config)
      pendingRequests.delete(reqKey)
    }

    // 网络错误或超时时自动重试（仅 GET 请求，最多 3 次）
    if (
      config &&
      config.method === 'get' &&
      (error.code === 'ECONNABORTED' || error.message?.includes('timeout') || !error.response) &&
      (config._retryCount || 0) < 3
    ) {
      config._retryCount = (config._retryCount || 0) + 1
      console.warn(`API 请求失败，第 ${config._retryCount} 次重试...`, config.url)
      await new Promise(resolve => setTimeout(resolve, 1000 * config._retryCount)) // 延迟重试
      return apiClient(config)
    }

    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

export default apiClient
