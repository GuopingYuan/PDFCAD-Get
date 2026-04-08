import React from 'react'
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom'
import { SmartReview } from './pages/SmartReview'
import './App.css'

const Nav: React.FC = () => {
  const loc = useLocation()
  const links = [
    { to: '/', label: '首页' },
    { to: '/smart-review', label: '智能审图' },
  ]
  return (
    <header style={{
      height: 64,
      background: '#001529',
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      gap: 32,
      flexShrink: 0,
    }}>
      <span style={{ color: '#fff', fontWeight: 700, fontSize: 18, letterSpacing: 1 }}>
        PDFCAD-Get
      </span>
      {links.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          style={{
            color: loc.pathname === to ? '#1677ff' : 'rgba(255,255,255,0.75)',
            textDecoration: 'none',
            fontSize: 14,
            fontWeight: loc.pathname === to ? 600 : 400,
          }}
        >
          {label}
        </Link>
      ))}
      <div style={{ flex: 1 }} />
      <button
        onClick={() => {
          const event = new CustomEvent('open-settings')
          window.dispatchEvent(event)
        }}
        style={{
          color: 'rgba(255,255,255,0.75)',
          background: 'transparent',
          border: '1px solid rgba(255,255,255,0.3)',
          borderRadius: 4,
          padding: '6px 16px',
          cursor: 'pointer',
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        ⚙️ 设置
      </button>
    </header>
  )
}

const App: React.FC = () => (
  <Router>
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <Nav />
      <main style={{ flex: 1, overflow: 'hidden' }}>
        <Routes>
          <Route
            path="/"
            element={
              <div style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 20,
                background: '#f5f5f5',
              }}>
                <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>PDFCAD-Get</h1>
                <p style={{ fontSize: 16, color: '#666', margin: 0 }}>
                  PDF 图纸智能识别与审图系统
                </p>
                <Link to="/smart-review">
                  <button style={{
                    padding: '12px 36px',
                    fontSize: 16,
                    background: '#1677ff',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}>
                    进入智能审图 →
                  </button>
                </Link>
              </div>
            }
          />
          <Route path="/smart-review" element={<SmartReview />} />
        </Routes>
      </main>
    </div>
  </Router>
)

export default App
