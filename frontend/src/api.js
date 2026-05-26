import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const agentsApi = {
  list:   ()           => api.get('/agents/').then(r => r.data),
  get:    (id)         => api.get(`/agents/${id}`).then(r => r.data),
  create: (data)       => api.post('/agents/', data).then(r => r.data),
  update: (id, data)   => api.put(`/agents/${id}`, data).then(r => r.data),
  delete: (id)         => api.delete(`/agents/${id}`),
}

export const workflowsApi = {
  list:      ()         => api.get('/workflows/').then(r => r.data),
  templates: ()         => api.get('/workflows/templates').then(r => r.data),
  get:       (id)       => api.get(`/workflows/${id}`).then(r => r.data),
  create:    (data)     => api.post('/workflows/', data).then(r => r.data),
  update:    (id, data) => api.put(`/workflows/${id}`, data).then(r => r.data),
  delete:    (id)       => api.delete(`/workflows/${id}`),
}

export const executionsApi = {
  list:     ()     => api.get('/executions/').then(r => r.data),
  get:      (id)   => api.get(`/executions/${id}`).then(r => r.data),
  messages: (id)   => api.get(`/executions/${id}/messages`).then(r => r.data),
  run:      (data) => api.post('/executions/', data).then(r => r.data),
  delete:   (id)   => api.delete(`/executions/${id}`),
}

export const channelsApi = {
  status: () => api.get('/channels/status').then(r => r.data),
  tools:  () => api.get('/channels/tools').then(r => r.data),
}

export default api
