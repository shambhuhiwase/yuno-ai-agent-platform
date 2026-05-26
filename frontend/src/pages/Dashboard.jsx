import { useEffect, useState } from 'react'
import { Bot, GitBranch, Activity, Zap, CheckCircle, XCircle, Clock } from 'lucide-react'
import { agentsApi, workflowsApi, executionsApi, channelsApi } from '../api'

function StatCard({ icon: Icon, label, value, color = 'brand' }) {
  const colors = {
    brand:  'from-brand-600/20 to-brand-600/5 border-brand-600/30',
    green:  'from-green-600/20 to-green-600/5 border-green-600/30',
    orange: 'from-orange-600/20 to-orange-600/5 border-orange-600/30',
    red:    'from-red-600/20 to-red-600/5 border-red-600/30',
  }
  const iconColors = {
    brand: 'text-brand-400', green: 'text-green-400',
    orange: 'text-orange-400', red: 'text-red-400'
  }
  return (
    <div className={`bg-gradient-to-br ${colors[color]} border rounded-xl p-5`}>
      <div className="flex items-center justify-between mb-3">
        <Icon size={20} className={iconColors[color]} />
        <span className={`text-3xl font-bold ${iconColors[color]}`}>{value}</span>
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    completed: ['text-green-400 bg-green-400/10', <CheckCircle size={12} />, 'Completed'],
    failed:    ['text-red-400 bg-red-400/10',     <XCircle size={12} />,     'Failed'],
    running:   ['text-orange-400 bg-orange-400/10', <Activity size={12} />,  'Running'],
    pending:   ['text-slate-400 bg-slate-400/10',   <Clock size={12} />,     'Pending'],
  }
  const [cls, icon, label] = map[status] || map.pending
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {icon} {label}
    </span>
  )
}

export default function Dashboard() {
  const [agents, setAgents] = useState([])
  const [workflows, setWorkflows] = useState([])
  const [executions, setExecutions] = useState([])
  const [channelStatus, setChannelStatus] = useState({})

  useEffect(() => {
    agentsApi.list().then(setAgents).catch(() => {})
    workflowsApi.list().then(setWorkflows).catch(() => {})
    executionsApi.list().then(setExecutions).catch(() => {})
    channelsApi.status().then(setChannelStatus).catch(() => {})
  }, [])

  const completed = executions.filter(e => e.status === 'completed').length
  const failed    = executions.filter(e => e.status === 'failed').length
  const totalTokens = executions.reduce((s, e) => s + (e.token_count || 0), 0)

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400 mt-1">Overview of your AI agent platform</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Bot}        label="Agents"            value={agents.length}     color="brand"  />
        <StatCard icon={GitBranch}  label="Workflows"         value={workflows.length}  color="brand"  />
        <StatCard icon={CheckCircle} label="Completed Runs"   value={completed}         color="green"  />
        <StatCard icon={XCircle}    label="Failed Runs"       value={failed}            color="red"    />
      </div>

      {/* Channel status */}
      <div className="bg-slate-900 rounded-xl border border-slate-800 p-5">
        <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
          <Zap size={16} className="text-brand-400" /> Channel Integrations
        </h2>
        <div className="grid grid-cols-3 gap-4">
          {Object.entries(channelStatus).map(([name, info]) => (
            <div key={name} className="flex items-center gap-3 bg-slate-800/50 rounded-lg p-3">
              <div className={`w-2 h-2 rounded-full ${info.enabled ? 'bg-green-400' : 'bg-slate-600'}`} />
              <div>
                <p className="text-sm font-medium text-white capitalize">{name}</p>
                <p className="text-xs text-slate-500">{info.status}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent executions */}
      <div className="bg-slate-900 rounded-xl border border-slate-800">
        <div className="px-5 py-4 border-b border-slate-800">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Activity size={16} className="text-brand-400" /> Recent Executions
          </h2>
        </div>
        <div className="divide-y divide-slate-800">
          {executions.slice(0, 8).map(ex => (
            <div key={ex.id} className="px-5 py-3 flex items-center gap-4">
              <StatusBadge status={ex.status} />
              <p className="flex-1 text-sm text-slate-300 truncate">{ex.input_message}</p>
              <span className="text-xs text-slate-500 capitalize">{ex.source_channel}</span>
              <span className="text-xs text-slate-600">
                {new Date(ex.created_at).toLocaleString()}
              </span>
            </div>
          ))}
          {executions.length === 0 && (
            <p className="px-5 py-8 text-center text-slate-600 text-sm">
              No executions yet. Run a workflow from the Chat page!
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
