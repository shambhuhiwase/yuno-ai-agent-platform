import { useEffect, useRef, useState } from 'react'
import { Activity, Trash2, Bot, Wrench, CheckCircle, XCircle, Info } from 'lucide-react'
import { executionsApi } from '../api'

const LOG_ICONS = {
  agent_message: <Bot size={13} className="text-brand-400"/>,
  tool_call:     <Wrench size={13} className="text-orange-400"/>,
  tool_result:   <CheckCircle size={13} className="text-green-400"/>,
  info:          <Info size={13} className="text-slate-400"/>,
  complete:      <CheckCircle size={13} className="text-green-400"/>,
  error:         <XCircle size={13} className="text-red-400"/>,
}

const LOG_TEXT_COLORS = {
  agent_message: 'text-slate-200',
  tool_call:     'text-orange-300',
  tool_result:   'text-green-300',
  info:          'text-slate-400',
  complete:      'text-green-300',
  error:         'text-red-300',
}

function LogLine({ entry }) {
  return (
    <div className="flex items-start gap-3 py-1.5 border-b border-slate-800/50 last:border-0">
      <span className="text-xs text-slate-600 shrink-0 mt-0.5 font-mono">
        {new Date(entry.timestamp).toLocaleTimeString()}
      </span>
      <span className="shrink-0 mt-0.5">{LOG_ICONS[entry.type] || LOG_ICONS.info}</span>
      <div className="flex-1 min-w-0">
        <span className="text-xs text-slate-500 font-medium mr-2">[{entry.agent_name}]</span>
        <span className={`text-xs ${LOG_TEXT_COLORS[entry.type] || 'text-slate-300'} break-words`}>
          {entry.message}
        </span>
      </div>
      {entry.token_count > 0 && (
        <span className="text-xs text-slate-600 shrink-0">{entry.token_count} tok</span>
      )}
    </div>
  )
}

export default function Monitor() {
  const [logs,        setLogs]        = useState([])
  const [executions,  setExecutions]  = useState([])
  const [connected,   setConnected]   = useState(false)
  const [filter,      setFilter]      = useState('all')
  const logsEndRef   = useRef(null)
  const wsRef        = useRef(null)
  const pingRef      = useRef(null)

  // Load recent executions
  useEffect(() => {
    executionsApi.list().then(setExecutions).catch(() => {})
  }, [])

  // WebSocket connection
  useEffect(() => {
    const connect = () => {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
      const ws = new WebSocket(`${protocol}://${location.host}/ws/logs`)
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        // Keep-alive ping every 25s
        pingRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping')
        }, 25_000)
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data === 'pong') return
          setLogs(prev => [...prev.slice(-500), data]) // cap at 500 lines
        } catch {}
      }

      ws.onclose = () => {
        setConnected(false)
        clearInterval(pingRef.current)
        setTimeout(connect, 3000) // reconnect
      }

      ws.onerror = () => ws.close()
    }

    connect()
    return () => {
      wsRef.current?.close()
      clearInterval(pingRef.current)
    }
  }, [])

  // Auto-scroll
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  const filteredLogs = filter === 'all'
    ? logs
    : logs.filter(l => l.type === filter)

  const statusCounts = {
    completed: executions.filter(e => e.status === 'completed').length,
    failed:    executions.filter(e => e.status === 'failed').length,
    running:   executions.filter(e => e.status === 'running').length,
  }

  return (
    <div className="p-8 space-y-6 h-full flex flex-col">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Monitor</h1>
          <p className="text-slate-400 mt-1">Real-time agent execution logs</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}/>
          <span className="text-sm text-slate-400">{connected ? 'Live' : 'Reconnecting…'}</span>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          ['Total Executions', executions.length, 'text-brand-400'],
          ['Completed',        statusCounts.completed, 'text-green-400'],
          ['Failed',           statusCounts.failed,    'text-red-400'],
        ].map(([label, val, cls]) => (
          <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className={`text-2xl font-bold ${cls}`}>{val}</p>
            <p className="text-xs text-slate-500 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* Log viewer */}
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-xl flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-3">
          <Activity size={15} className="text-brand-400"/>
          <span className="text-sm font-medium text-white">Live Log Stream</span>
          <div className="flex gap-1 ml-auto">
            {['all', 'agent_message', 'tool_call', 'error'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`text-xs px-2 py-0.5 rounded-full transition-colors ${
                  filter === f ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-white'
                }`}>
                {f === 'all' ? 'All' : f.replace('_', ' ')}
              </button>
            ))}
          </div>
          <button onClick={() => setLogs([])} className="text-slate-600 hover:text-red-400 ml-2">
            <Trash2 size={13}/>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 font-mono">
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-700">
              <Activity size={32} className="mb-2 opacity-30"/>
              <p className="text-sm">Waiting for agent activity…</p>
              <p className="text-xs mt-1">Run a workflow from the Chat page to see logs here.</p>
            </div>
          ) : (
            <>
              {filteredLogs.map((log, i) => <LogLine key={i} entry={log}/>)}
              <div ref={logsEndRef}/>
            </>
          )}
        </div>
      </div>

      {/* Recent executions table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl">
        <div className="px-4 py-3 border-b border-slate-800">
          <span className="text-sm font-medium text-white">Recent Executions</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-500">
                <th className="px-4 py-2 text-left">ID</th>
                <th className="px-4 py-2 text-left">Input</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Channel</th>
                <th className="px-4 py-2 text-left">Tokens</th>
                <th className="px-4 py-2 text-left">Time</th>
              </tr>
            </thead>
            <tbody>
              {executions.slice(0, 10).map(ex => (
                <tr key={ex.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-2 font-mono text-slate-600">{ex.id.slice(0, 8)}…</td>
                  <td className="px-4 py-2 text-slate-300 max-w-[200px] truncate">{ex.input_message}</td>
                  <td className="px-4 py-2">
                    <span className={`px-1.5 py-0.5 rounded text-xs ${
                      ex.status === 'completed' ? 'bg-green-400/10 text-green-400' :
                      ex.status === 'failed'    ? 'bg-red-400/10 text-red-400' :
                      'bg-orange-400/10 text-orange-400'
                    }`}>{ex.status}</span>
                  </td>
                  <td className="px-4 py-2 text-slate-500 capitalize">{ex.source_channel}</td>
                  <td className="px-4 py-2 text-slate-500">{ex.token_count || '-'}</td>
                  <td className="px-4 py-2 text-slate-600">{new Date(ex.created_at).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
