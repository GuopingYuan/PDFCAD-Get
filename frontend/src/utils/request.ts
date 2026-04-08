import axios from 'axios'
import { message } from 'antd'

const request = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

request.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

request.interceptors.response.use(
  (response) => {
    const data = response.data
    if (data.code !== 0 && data.code !== 200) {
      message.error(data.message || '请求失败')
      return Promise.reject(new Error(data.message))
    }
    return data.data
  },
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      // token 失效或无权限 → 清除本地状态，跳回登录页
      const msg = error.response?.data?.message || (error.response?.status === 401 ? 'token已过期，请重新登录' : '无访问权限，请重新登录')
      message.error(msg)
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      setTimeout(() => { window.location.href = '/login' }, 1500)
    } else if (error.code === 'ECONNABORTED' || !error.response) {
      message.error('无法连接到服务器，请确认后端服务已启动')
      console.error('[网络错误]', error.message)
    } else {
      const status = error.response.status
      const msg = error.response?.data?.message || error.response?.data?.error || `请求失败(${status})`
      message.error(msg)
      console.error(`[HTTP ${status}]`, error.config?.url, error.response?.data)
    }
    return Promise.reject(error)
  }
)

export default request
