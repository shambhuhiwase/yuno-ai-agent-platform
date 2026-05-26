import { useEffect, useState } from 'react'
import { Plus, Trash2, Edit3, Bot, Save, X, Wrench } from 'lucide-react'
import { agentsApi, channelsApi } from '../api'

const MODELS = ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo']
const DEFAULT_AGENT = {
  name: '', role: 'assistant',
  system_prompt: 'You are a helpful assistant.',
  model: 'gpt-4o-mini', tools: [], temperature: 0.7,
  max_iterations: 10, memory_enabled: true,
  telegram_enabled: false, slack_enabled: false,
  guardrails: {}, skills: [],
}

function AgentModal({ agent, tools, onSave, onClose }) {
  const [form, setForm] = useState(agent || DEFAULT_AGENT)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const toggleTool = (name) =>
    set('tools', form.tools.includes(name)
      ? form.tools.filter(t => t !== name)
      : [...form.tools, name])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-semibold text-white">{agent ? 'Edit Agent' : 'New Agent'}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X size={18}/></button>
        </div>
        <div className="p-6 space-y-4">
          {/* Name + Role */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Name</label>
              <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Researcher" />
            </div>
            <div>
              <label className="label">Role</label>
              <input className="input" value={form.role} onChange={e => set('role', e.target.value)} placeholder="researcher" />
            </div>
          </div>

          {/* System prompt */}
          <div>
            <label className="label">System Prompt</label>
            <textarea
              className="input h-28 resize-none"
              value={form.system_prompt}
              onChange={e => set('system_prompt', e.target.value)}
              placeholder="You are a research assistant that searches the web…"
            />
          </div>

          {/* Model + Temperature */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Model</label>
              <select className="input" value={form.model} onChange={e => set('model', e.target.value)}>
                {MODELS.map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Temperature ({form.temperature})</label>
              <input type="range" min="0" max="2" step="0.1" value={form.temperature}
                onChange={e => set('temperature', parseFloat(e.target.value))}
                className="w-full accent-brand-500 mt-2" />
            </div>
          </div>

          {/* Max iterations */}
          <div>
            <label className="label">Max Iterations</label>
            <input type="number" className="input w-32" min={1} max={50}
              value={form.max_iterations} onChange={e => set('max_iterations', parseInt(e.target.value))} />
          </div>

          {/* Tools */}
          <div>
            <label className="label flex items-center gap-1"><Wrench size={13}/> Tools</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {tools.map(t => (
                <button key={t.name}
                  onClick={() => toggleTool(t.name)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                    form.tools.includes(t.name)
                      ? 'bg-brand-600 border-brand-600 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-3 gap-3">
            {[
              ['memory_enabled',   'Memory'],
              ['telegram_enabled', 'Telegram'],
              ['slack_enabled',    'Slack'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer bg-slate-800/50 rounded-lg p-3">
                <input type="checkbox" checked={form[key]} onChange={e => set(key, e.target.checked)}
                  className="accent-brand-500 w-4 h-4" />
                <span className="text-sm text-slate-300">{label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="px-6 py-4 border-t border-slate-800 flex justify-end gap-3">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => onSave(form)} className="btn-primary flex items-center gap-2">
            <Save size={14}/> Save Agent
          </button>
        </div>
      </div>

      <style>{`
        .label { @apply text-xs font-medium text-slate-400 mb-1 block; }
        .input { @apply w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500; }
        .btn-primary { @apply bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors; }
        .btn-secondary { @apply bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium px-4 py-2 rounded-lg transition-colors; }
      `}</style>
    </div>
  )
}

function AgentCard({ agent, onEdit, onDelete }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-600/20 rounded-xl flex items-center justify-center">
            <Bot size={18} className="text-brand-400" />
          </div>
          <div>
            <p className="font-semibold text-white">{agent.name}</p>
            <p className="text-xs text-slate-500 capitalize">{agent.role}</p>
          </div>
        </div>
        <div className="flex gap-1">
          <button onClick={() => onEdit(agent)} className="p-1.5 text-slate-500 hover:text-brand-400 rounded">
            <Edit3 size={14}/>
          </button>
          <button onClick={() => onDelete(agent.id)} className="p-1.5 text-slate-500 hover:text-red-400 rounded">
            <Trash2 size={14}/>
          </button>
        </div>
      </div>
      <p className="text-xs text-slate-500 mb-3 line-clamp-2">{agent.system_prompt}</p>
      <div className="flex flex-wrap gap-1 mb-3">
        {(agent.tools || []).map(t => (
          <span key={t} className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">{t}</span>
        ))}
      </div>
      <div className="flex items-center gap-3 text-xs text-slate-600">
        <span>{agent.model}</span>
        {agent.telegram_enabled && <span className="text-blue-400">📱 Telegram</span>}
        {agent.memory_enabled    && <span className="text-green-400">🧠 Memory</span>}
      </div>
    </div>
  )
}

export default function Agents() {
  const [agents, setAgents]   = useState([])
  const [tools, setTools]     = useState([])
  const [modal, setModal]     = useState(null) // null | 'new' | agent_obj
  const [loading, setLoading] = useState(true)

  const load = () => {
    setLoading(true)
    agentsApi.list()
      .then(a => setAgents(a))
      .catch(() => {})
    channelsApi.tools()
      .then(t => { console.log('tools:', t); setTools(t) })
      .catch(e => console.error('tools error:', e))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const handleSave = async (form) => {
    if (modal && modal.id) {
      await agentsApi.update(modal.id, form)
    } else {
      await agentsApi.create(form)
    }
    setModal(null)
    load()
  }

  const handleDelete = async (id) => {
    if (confirm('Delete this agent?')) {
      await agentsApi.delete(id)
      load()
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Agents</h1>
          <p className="text-slate-400 mt-1">Create and configure your AI agents</p>
        </div>
        <button onClick={() => setModal('new')} className="flex items-center gap-2 bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          <Plus size={16}/> New Agent
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-slate-500">Loading…</div>
      ) : agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-slate-600">
          <Bot size={40} className="mb-3 opacity-30"/>
          <p>No agents yet. Create your first one!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map(a => (
            <AgentCard key={a.id} agent={a} onEdit={setModal} onDelete={handleDelete} />
          ))}
        </div>
      )}

      {modal && (
        <AgentModal
          agent={modal === 'new' ? null : modal}
          tools={tools}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}
