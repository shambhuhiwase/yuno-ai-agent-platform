import { useEffect, useRef, useState } from 'react'
import { Send, Bot, User, Loader2, GitBranch } from 'lucide-react'
import { workflowsApi, executionsApi } from '../api'

function Message({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
        isUser ? 'bg-brand-600' : 'bg-slate-700'
      }`}>
        {isUser ? <User size={14}/> : <Bot size={14}/>}
      </div>
      <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
        isUser
          ? 'bg-brand-600 text-white rounded-tr-none'
          : 'bg-slate-800 text-slate-200 rounded-tl-none'
      }`}>
        {msg.content}
      </div>
    </div>
  )
}

export default function Chat() {
  const [workflows, setWorkflows]   = useState([])
  const [selected,  setSelected]    = useState('')
  const [messages,  setMessages]    = useState([])
  const [input,     setInput]       = useState('')
  const [loading,   setLoading]     = useState(false)
  const bottomRef                   = useRef(null)

  useEffect(() => {
    workflowsApi.list().then(wfs => {
      setWorkflows(wfs)
      if (wfs.length > 0) setSelected(wfs[0].id)
    })
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async () => {
    if (!input.trim() || !selected || loading) return

    const userMsg = { role: 'user', content: input.trim() }
    setMessages(m => [...m, userMsg])
    setInput('')
    setLoading(true)

    try {
      const result = await executionsApi.run({
        workflow_id:    selected,
        input_message:  userMsg.content,
        source_channel: 'web',
      })

      setMessages(m => [...m, {
        role:    'assistant',
        content: result.output_message || '(No response)',
      }])
    } catch (e) {
      setMessages(m => [...m, {
        role:    'assistant',
        content: `❌ Error: ${e.response?.data?.detail || e.message}`,
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center gap-4">
        <Bot size={20} className="text-brand-400"/>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">Chat with Agents</p>
          <p className="text-xs text-slate-500">Messages are routed through the selected workflow</p>
        </div>
        <div className="flex items-center gap-2">
          <GitBranch size={14} className="text-slate-500"/>
          <select
            value={selected}
            onChange={e => setSelected(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-500"
          >
            {workflows.length === 0 && <option value="">No workflows yet</option>}
            {workflows.map(wf => (
              <option key={wf.id} value={wf.id}>{wf.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-700">
            <Bot size={48} className="mb-3 opacity-20"/>
            <p className="text-sm">Start a conversation with your agents</p>
            <p className="text-xs mt-1 text-slate-600">
              {workflows.length === 0
                ? 'Create a workflow first, then come back here.'
                : `Using workflow: ${workflows.find(w => w.id === selected)?.name}`
              }
            </p>
          </div>
        )}
        {messages.map((msg, i) => <Message key={i} msg={msg}/>)}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-700 flex items-center justify-center">
              <Bot size={14}/>
            </div>
            <div className="bg-slate-800 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-brand-400"/>
              <span className="text-sm text-slate-400">Agents thinking…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef}/>
      </div>

      {/* Input */}
      <div className="bg-slate-900 border-t border-slate-800 p-4">
        <div className="flex gap-3">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder={selected ? "Send a message… (Enter to send)" : "Select a workflow first"}
            disabled={!selected || loading}
            rows={2}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-brand-500 resize-none disabled:opacity-50"
          />
          <button
            onClick={send}
            disabled={!input.trim() || !selected || loading}
            className="bg-brand-600 hover:bg-brand-500 disabled:opacity-40 text-white rounded-xl px-4 flex items-center justify-center transition-colors"
          >
            {loading ? <Loader2 size={18} className="animate-spin"/> : <Send size={18}/>}
          </button>
        </div>
        <p className="text-xs text-slate-700 mt-2 text-center">
          This triggers a real LangGraph workflow. Check the Monitor tab for live logs.
        </p>
      </div>
    </div>
  )
}
