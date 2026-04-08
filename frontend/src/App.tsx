import { Routes, Route, Navigate, useParams } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout'
import ProjectListPage from './pages/projects/ProjectListPage'
import ProjectDetailPage from './pages/projects/ProjectDetailPage'
import DrawingSetPage from './pages/drawings/DrawingSetPage'
import ReviewPage from './pages/review/ReviewPage'
import QuantitiesPage from './pages/quantities/QuantitiesPage'
import SettingsPage from './pages/settings/SettingsPage'
import LoginPage from './pages/auth/LoginPage'
import PrivateRoute from './components/auth/PrivateRoute'
import './App.css'

/** 通过路由参数自动提取 projectId 的包装组件 */
function DrawingSetPageRoute() {
  const { projectId } = useParams<{ projectId: string }>()
  return <DrawingSetPage projectId={Number(projectId) || 0} />
}
function ReviewPageRoute() {
  const { projectId } = useParams<{ projectId: string }>()
  return <ReviewPage projectId={Number(projectId) || 0} />
}
function QuantitiesPageRoute() {
  const { projectId } = useParams<{ projectId: string }>()
  return <QuantitiesPage projectId={Number(projectId) || 0} />
}

function App() {
  return (
    <Routes>
      {/* 登录页（公开路由） */}
      <Route path="/login" element={<LoginPage />} />

      {/* 受保护的路由，未登录自动跳转到 /login */}
      <Route
        path="/"
        element={
          <PrivateRoute>
            <MainLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Navigate to="/projects" replace />} />
        <Route path="projects" element={<ProjectListPage />} />
        <Route path="projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="projects/:projectId/drawings" element={<DrawingSetPageRoute />} />
        <Route path="projects/:projectId/review" element={<ReviewPageRoute />} />
        <Route path="projects/:projectId/quantities" element={<QuantitiesPageRoute />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  )
}

export default App
