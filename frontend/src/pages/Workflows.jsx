import { useEffect, useState, useCallback } from 'react'
import ReactFlow, {
  MiniMap, Controls, Background,
  addEdge, useNodesState, useEdgesState,
  Handle, Position,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { Plus, Save, Trash2, GitBranch, Layers, ChevronRight } from 'lucide-react'
import { workflowsApi, agentsApi } from '../api'

// ── Custom agent node ──────────────────────────────────────────────────────

function AgentNode({ data, selected }) {
  return (
    <div className={`bg-slate-900 border-2 rounded-xl px-4 py-3 min-w-[160px] shadow-xl transition-all ${
      selected ? 'border-brand-500' : 'border-slate-700'
    }`}>
      <Handle type="target" position={Position.Left}  style={{ background: '#4f6ef7', border: 'none', width: 10, height: 10 }} />
      <div className="flex items-center gap-2 mb-1">
        <div className="w-7 h-7 bg-brand-600/30 rounded-lg flex items-center justify-center text-sm">🤖</div>
        <div>
          <p className="text-sm font-semibold text-white leading-tight">{data.label}</p>
          <p className="text-xs text-slate-500">{data.role || 'agent'}</p>
        </div>
      </div>
      {data.description && (
        <p className="text-xs text-slate-500 mt-1 max-w-[140px] truncate">{data.description}</p>
      )}
      <Handle type="source" position={Position.Right} style={{ background: '#4f6ef7', border: 'none', width: 10, height: 10 }} />
    </div>
  )
}

const nodeTypes = { agent: AgentNode }

// ── Sidebar panel ──────────────────────────────────────────────────────────

function WorkflowList({ workflows, selected, onSelect, onCreate, onDelete }) {
  return (
    <div className="w-56 bg-slate-900 border-r border-slate-800 flex flex-col">
      <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Workflows</span>
        <button onClick={onCreate} className="p-1 text-brand-400 hover:text-brand-300"><Plus size={16}/></button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {workflows.map(wf => (
          <div key={wf.id}
            onClick={() => onSelect(wf)}
            className={`flex items-center justify-between rounded-lg px-3 py-2 cursor-pointer group transition-colors ${
              selected?.id === wf.id ? 'bg-brand-600/20 text-brand-300' : 'hover:bg-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch size={13}/>
              <span className="text-xs truncate">{wf.name}</span>
            </div>
            <button
              onClick={e => { e.stopPropagation(); onDelete(wf.id) }}
              className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all"
            >
              <Trash2 size={11}/>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Add-agent panel ────────────────────────────────────────────────────────

function AgentPicker({ agents, onAdd, onClose }) {
  return (
    <div className="absolute top-4 right-4 z-10 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-60">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Add Agent</span>
        <button onClick={onClose} className="text-slate-500 hover:text-white text-xs">✕</button>
      </div>
      <div className="p-2 max-h-64 overflow-y-auto">
        {agents.map(a => (
          <button key={a.id} onClick={() => { onAdd(a); onClose() }}
            className="w-full text-left flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-800 transition-colors">
            <span className="text-lg">🤖</span>
            <div>
              <p className="text-sm text-white">{a.name}</p>
              <p className="text-xs text-slate-500">{a.role}</p>
            </div>
            <ChevronRight size={14} className="ml-auto text-slate-600"/>
          </button>
        ))}
        {agents.length === 0 && (
          <p className="text-xs text-slate-600 px-3 py-4 text-center">Create agents first</p>
        )}
      </div>
    </div>
  )
}

// ── Templates panel ────────────────────────────────────────────────────────

function TemplatesPanel({ templates, onUse, onClose }) {
  return (
    <div className="absolute top-4 right-4 z-10 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-72">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Templates</span>
        <button onClick={onClose} className="text-slate-500 hover:text-white text-xs">✕</button>
      </div>
      <div className="p-3 space-y-2">
        {templates.map(t => (
          <div key={t.id} className="bg-slate-800 rounded-lg p-3">
            <p className="text-sm font-medium text-white mb-1">{t.name}</p>
            <p className="text-xs text-slate-500 mb-3">{t.description}</p>
            <button onClick={() => { onUse(t); onClose() }}
              className="text-xs bg-brand-600 hover:bg-brand-500 text-white px-3 py-1 rounded-lg transition-colors">
              Use Template
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main component ──────────────────────────────────────────────────────────

let nodeCounter = 1

export default function Workflows() {
  const [workflows,  setWorkflows]  = useState([])
  const [templates,  setTemplates]  = useState([])
  const [agents,     setAgents]     = useState([])
  const [selected,   setSelected]   = useState(null)
  const [wfName,     setWfName]     = useState('Untitled Workflow')
  const [nodes,      setNodes,      onNodesChange] = useNodesState([])
  const [edges,      setEdges,      onEdgesChange] = useEdgesState([])
  const [showAgents, setShowAgents] = useState(false)
  const [showTpl,    setShowTpl]    = useState(false)
  const [saving,     setSaving]     = useState(false)

  const load = () => {
    workflowsApi.list().then(setWorkflows)
    workflowsApi.templates().then(setTemplates)
    agentsApi.list().then(setAgents)
  }
  useEffect(load, [])

  const onConnect = useCallback(
    (params) => setEdges(es => addEdge({ ...params, animated: true, style: { stroke: '#4f6ef7' } }, es)),
    [setEdges]
  )

  const selectWorkflow = (wf) => {
    setSelected(wf)
    setWfName(wf.name)
    setNodes(wf.nodes || [])
    setEdges((wf.edges || []).map(e => ({ ...e, animated: true, style: { stroke: '#4f6ef7' } })))
  }

  const newWorkflow = () => {
    setSelected(null)
    setWfName('Untitled Workflow')
    setNodes([])
    setEdges([])
  }

  const addAgentNode = (agent) => {
    const id = `node_${nodeCounter++}`
    setNodes(ns => [...ns, {
      id,
      type: 'agent',
      position: { x: 100 + (ns.length * 200), y: 200 },
      data: {
        label:       agent.name,
        agentId:     agent.id,
        role:        agent.role,
        description: agent.system_prompt.slice(0, 60),
      },
    }])
  }

  const useTemplate = (tpl) => {
    setSelected(null)
    setWfName(tpl.name)
    setNodes(tpl.nodes || [])
    setEdges((tpl.edges || []).map(e => ({ ...e, animated: true, style: { stroke: '#4f6ef7' } })))
  }

  const save = async () => {
    setSaving(true)
    const payload = { name: wfName, nodes, edges }
    try {
      if (selected?.id && !selected.id.startsWith('template_')) {
        await workflowsApi.update(selected.id, payload)
      } else {
        const created = await workflowsApi.create(payload)
        setSelected(created)
      }
      load()
    } finally {
      setSaving(false)
    }
  }

  const deleteWorkflow = async (id) => {
    if (confirm('Delete workflow?')) {
      await workflowsApi.delete(id)
      if (selected?.id === id) newWorkflow()
      load()
    }
  }

  return (
    <div className="flex h-full">
      <WorkflowList
        workflows={workflows}
        selected={selected}
        onSelect={selectWorkflow}
        onCreate={newWorkflow}
        onDelete={deleteWorkflow}
      />

      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center gap-3">
          <input
            value={wfName}
            onChange={e => setWfName(e.target.value)}
            className="bg-transparent text-white font-semibold text-sm focus:outline-none border-b border-transparent focus:border-brand-500 px-1 min-w-[200px]"
          />
          <div className="flex-1"/>
          <button onClick={() => { setShowTpl(v => !v); setShowAgents(false) }}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg transition-colors">
            <Layers size={13}/> Templates
          </button>
          <button onClick={() => { setShowAgents(v => !v); setShowTpl(false) }}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg transition-colors">
            <Plus size={13}/> Add Agent
          </button>
          <button onClick={save} disabled={saving}
            className="flex items-center gap-2 text-xs bg-brand-600 hover:bg-brand-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-lg transition-colors">
            <Save size={13}/> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>

        {/* Canvas */}
        <div className="flex-1 relative">
          <ReactFlow
            nodes={nodes} edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#1e293b" gap={20}/>
            <Controls/>
            <MiniMap
              nodeColor="#4f6ef7"
              maskColor="rgba(15,23,42,0.7)"
            />
          </ReactFlow>

          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center text-slate-700">
                <GitBranch size={48} className="mx-auto mb-3 opacity-30"/>
                <p className="text-sm">Add agents or use a template to build a workflow</p>
              </div>
            </div>
          )}

          {showAgents && (
            <AgentPicker agents={agents} onAdd={addAgentNode} onClose={() => setShowAgents(false)} />
          )}
          {showTpl && (
            <TemplatesPanel templates={templates} onUse={useTemplate} onClose={() => setShowTpl(false)} />
          )}
        </div>
      </div>
    </div>
  )
}
