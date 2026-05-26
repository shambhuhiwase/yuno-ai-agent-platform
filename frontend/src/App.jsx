import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Bot, GitBranch, Activity, MessageSquare, Settings
} from 'lucide-react'
import Dashboard from './pages/Dashboard'
import Agents from './pages/Agents'
import Workflows from './pages/Workflows'
import Monitor from './pages/Monitor'
import Chat from './pages/Chat'

const NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard'  },
  { to: '/agents',    icon: Bot,             label: 'Agents'     },
  { to: '/workflows', icon: GitBranch,       label: 'Workflows'  },
  { to: '/monitor',   icon: Activity,        label: 'Monitor'    },
  { to: '/chat',      icon: MessageSquare,   label: 'Chat'       },
]

function Sidebar() {
  return (
    <aside className="w-56 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🤖</span>
          <div>
            <p className="font-bold text-white text-sm leading-tight">Yuno Agents</p>
            <p className="text-xs text-slate-500">AI Orchestration</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-800 text-xs text-slate-600">
        v1.0.0 · LangGraph + GPT-4o
      </div>
    </aside>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex h-screen overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/"          element={<Dashboard />} />
            <Route path="/agents"    element={<Agents />} />
            <Route path="/workflows" element={<Workflows />} />
            <Route path="/monitor"   element={<Monitor />} />
            <Route path="/chat"      element={<Chat />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
