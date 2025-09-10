import { useState } from 'react'
import { DeliveryPlan, Message, OptimizedRoute } from '../types'

interface AgentChatProps {
  onPlanReceived: (plan: DeliveryPlan) => void
}

const AgentChat = ({ onPlanReceived }: AgentChatProps) => {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      text: input.trim(),
      isUser: true,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      const response = await fetch('/agent/optimize_routes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          input: userMessage.text,
          sessionId: 'mvp4-session'
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body')
      }

      let agentResponse = ''
      const agentMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: '',
        isUser: false,
        timestamp: new Date()
      }

      setMessages(prev => [...prev, agentMessage])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = new TextDecoder().decode(value)
        const lines = chunk.split('\n')
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              if (data.query && data.query.status && data.query.status.responses) {
                const responses = data.query.status.responses
                if (responses.length > 0 && responses[0].content) {
                  agentResponse = responses[0].content
                  
                  // Try to parse delivery plan from response
                  try {
                    const planMatch = agentResponse.match(/```json\n([\s\S]*?)\n```/)
                    if (planMatch) {
                      const planData = JSON.parse(planMatch[1])
                      if (planData.warehouse && planData.clients) {
                        onPlanReceived(planData)
                      }
                    }
                  } catch (e) {
                    console.log('Could not parse plan data:', e)
                  }
                  
                  setMessages(prev => 
                    prev.map(msg => 
                      msg.id === agentMessage.id 
                        ? { ...msg, text: agentResponse }
                        : msg
                    )
                  )
                }
              } else if (data.content) {
                agentResponse += data.content
                setMessages(prev => 
                  prev.map(msg => 
                    msg.id === agentMessage.id 
                      ? { ...msg, text: agentResponse }
                      : msg
                  )
                )
              }
            } catch (e) {
              console.log('Failed to parse line:', line, e)
            }
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: `Error: ${error instanceof Error ? error.message : 'Failed to send message'}`,
        isUser: false,
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="component-container">
      <div className="component-header">
        <h2>💬 Agent Chat</h2>
        <p>Chat with the AI agent to create delivery plans</p>
      </div>

      <div style={{ height: '500px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ 
          flex: 1, 
          overflowY: 'auto', 
          padding: '1rem', 
          border: '1px solid #e0e0e0', 
          borderRadius: '8px', 
          marginBottom: '1rem',
          background: '#fafafa'
        }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
              <p>Welcome! Ask me to create a delivery plan.</p>
              <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
                Try: "Create a delivery plan for today with 3 clients in Rabat, Sale, and Kenitra"
              </p>
            </div>
          )}
          
          {messages.map((message) => (
            <div
              key={message.id}
              style={{
                marginBottom: '1rem',
                display: 'flex',
                justifyContent: message.isUser ? 'flex-end' : 'flex-start'
              }}
            >
              <div
                style={{
                  maxWidth: '70%',
                  padding: '0.75rem 1rem',
                  borderRadius: '18px',
                  backgroundColor: message.isUser ? '#667eea' : '#f8f9fa',
                  color: message.isUser ? 'white' : '#333',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap' }}>{message.text}</div>
                <div style={{ 
                  fontSize: '0.8rem', 
                  opacity: 0.7, 
                  marginTop: '0.5rem' 
                }}>
                  {message.timestamp.toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1rem' }}>
              <div style={{
                padding: '0.75rem 1rem',
                borderRadius: '18px',
                backgroundColor: '#f8f9fa',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <div className="spinner"></div>
                <span>Agent is thinking...</span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask the agent to create a delivery plan..."
            style={{
              flex: 1,
              padding: '0.75rem',
              border: '1px solid #ddd',
              borderRadius: '8px',
              resize: 'none',
              minHeight: '80px',
              fontSize: '1rem'
            }}
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="btn btn-primary"
            style={{ alignSelf: 'flex-end', minHeight: '80px' }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  )
}

export default AgentChat
