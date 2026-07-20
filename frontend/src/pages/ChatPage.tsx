import { useState, useRef, useEffect } from 'react';
import {
  Send, Bot, User, Sparkles, Loader2, MessageSquare,
  Trash2, RefreshCw, Copy, CheckCheck, Wifi, WifiOff, Plug,
  FileText, Globe
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useChatWebSocket } from '../hooks/useWebSocket';

// ─────────────────────────────────────────
// Types
// ─────────────────────────────────────────

type WSStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  source?: 'greeting' | 'search_docs' | 'web_search';
  sources?: SourceItem[];
}

interface SourceItem {
  content?: string;
  metadata?: Record<string, unknown>;
  url?: string;
  title?: string;
}

interface StatusConfig {
  color: string;
  text: string;
  icon: React.ReactNode;
  textColor: string;
  bgColor: string;
  animate: boolean;
}

// ─────────────────────────────────────────
// Constants
// ─────────────────────────────────────────

const WS_URL = 'ws://localhost:7000/chat/query';

const suggestions = [
  'What are the key findings from the Q4 report?',
  'Summarize our HR policies on remote work',
  'What are the main product roadmap milestones?',
  'Explain the financial projections for 2025',
];

// Maps backend node names to readable labels
const SOURCE_LABEL: Record<string, string> = {
  greeting: 'General Response',
  search_docs: 'Knowledge Base',
  web_search: 'Web Search',
};

// ─────────────────────────────────────────
// Component
// ─────────────────────────────────────────

export default function ChatPage() {
  useAuth();
  const { showToast } = useToast();

  const [messages, setMessages]     = useState<Message[]>([]);
  const [input, setInput]           = useState('');
  const [waiting, setWaiting]       = useState(false);
  const [statusText, setStatusText] = useState('Processing your request...');
  const [copiedId, setCopiedId]     = useState<string | null>(null);

  // Holds sources until the matching answer arrives
  const pendingSources = useRef<SourceItem[]>([]);
  const pendingQueryRef = useRef<string | null>(null);
  const messagesEndRef  = useRef<HTMLDivElement>(null);
  const textareaRef     = useRef<HTMLTextAreaElement>(null);

  const { status, connect, disconnect, sendMessage, lastMessage } =
    useChatWebSocket(WS_URL);

  // ── Auto-connect on mount ──────────────
  useEffect(() => {
    connect();
    return () => disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Handle incoming WebSocket messages ─
  useEffect(() => {
    if (!lastMessage) return;

    switch (lastMessage.type) {

      // Node is streaming a status update (from get_stream_writer)
      case 'status': {
        setWaiting(true);
        if (typeof lastMessage.content === 'string') {
          // "thinking" is our own initial status — keep generic text
          setStatusText(
            lastMessage.content === 'thinking'
              ? 'Processing your request...'
              : lastMessage.content           // e.g. "Understanding the User Intent"
          );
        }
        break;
      }

      // Final answer from the workflow
      case 'answer': {
        setWaiting(false);
        setStatusText('Processing your request...');
        pendingQueryRef.current = null;

        const content =
          typeof lastMessage.content === 'string'
            ? lastMessage.content
            : JSON.stringify(lastMessage.content);

        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: 'assistant',
            content,
            timestamp: new Date(),
            source: lastMessage.source as Message['source'],
            // Attach any sources that arrived before the answer
            sources: pendingSources.current.length
              ? [...pendingSources.current]
              : undefined,
          },
        ]);

        // Clear pending sources after attaching
        pendingSources.current = [];
        break;
      }

      // Source documents / web results
      case 'sources': {
        const raw = lastMessage.content;
        if (Array.isArray(raw)) {
          pendingSources.current = raw as SourceItem[];
        } else if (typeof raw === 'string') {
          try {
            const parsed = JSON.parse(raw);
            pendingSources.current = Array.isArray(parsed) ? parsed : [];
          } catch {
            pendingSources.current = [];
          }
        }
        break;
      }

      // Error from workflow or server
      case 'error': {
        setWaiting(false);
        setStatusText('Processing your request...');
        pendingQueryRef.current = null;
        pendingSources.current  = [];

        const errContent =
          typeof lastMessage.content === 'string'
            ? lastMessage.content
            : 'An unknown error occurred.';

        showToast('error', 'Error', errContent);
        setMessages((prev) => [
          ...prev,
          {
            id: generateId(),
            role: 'assistant',
            content: `⚠️ ${errContent}`,
            timestamp: new Date(),
          },
        ]);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage]);

  // ── Connection status toasts ───────────
  useEffect(() => {
    if (status === 'connected') {
      showToast('success', 'Connected', 'WebSocket connection established.');
    } else if (status === 'error') {
      showToast('error', 'Connection Error', 'Failed to connect to the server.');
      setWaiting(false);
    } else if (status === 'disconnected' && messages.length > 0) {
      showToast('info', 'Disconnected', 'Connection lost. Attempting to reconnect...');
      setWaiting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // ── Auto-scroll ────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, waiting]);

  // ─────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────

  const generateId = () => Math.random().toString(36).substr(2, 9);

  const adjustTextarea = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
  };

  const copyMessage = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast('success', 'Copied', 'Message copied to clipboard.');
  };

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  // ─────────────────────────────────────────
  // Send handler
  // ─────────────────────────────────────────

  const handleSend = (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText || waiting) return;

    if (status !== 'connected') {
      showToast('error', 'Not Connected', 'Please wait for the connection or click Reconnect.');
      return;
    }

    const userMsg: Message = {
      id: generateId(),
      role: 'user',
      content: messageText,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    pendingSources.current  = [];
    pendingQueryRef.current = userMsg.id;
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    sendMessage(messageText);
  };

  const clearChat = () => {
    setMessages([]);
    showToast('info', 'Chat Cleared', 'Conversation history has been cleared.');
  };

  const handleReconnect = () => {
    disconnect();
    setTimeout(() => connect(), 300);
  };

  // ─────────────────────────────────────────
  // Sub-components
  // ─────────────────────────────────────────

  // Connection status badge
  const StatusBadge = () => {
    const configMap: Record<WSStatus, StatusConfig> = {
      connected: {
        color: 'bg-emerald-400',
        text: 'Connected',
        icon: <Wifi className="w-3 h-3" />,
        textColor: 'text-emerald-600',
        bgColor: 'bg-emerald-50',
        animate: true,
      },
      connecting: {
        color: 'bg-amber-400',
        text: 'Connecting...',
        icon: <Loader2 className="w-3 h-3 animate-spin" />,
        textColor: 'text-amber-600',
        bgColor: 'bg-amber-50',
        animate: true,
      },
      disconnected: {
        color: 'bg-slate-400',
        text: 'Disconnected',
        icon: <WifiOff className="w-3 h-3" />,
        textColor: 'text-slate-500',
        bgColor: 'bg-slate-100',
        animate: false,
      },
      error: {
        color: 'bg-red-400',
        text: 'Connection Error',
        icon: <WifiOff className="w-3 h-3" />,
        textColor: 'text-red-600',
        bgColor: 'bg-red-50',
        animate: false,
      },
    };

    const config = configMap[status];

    return (
      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${config.bgColor}`}>
        <div className="relative">
          <div className={`w-1.5 h-1.5 rounded-full ${config.color}`} />
          {config.animate && (
            <div className={`absolute inset-0 w-1.5 h-1.5 rounded-full ${config.color} animate-ping`} />
          )}
        </div>
        <span className={`text-[10px] font-medium ${config.textColor} flex items-center gap-1`}>
          {config.icon}
          {config.text}
        </span>
      </div>
    );
  };

  // Source pill shown below assistant message
  const SourceBadge = ({ source }: { source?: string }) => {
    if (!source) return null;
    const label = SOURCE_LABEL[source] ?? source;
    const isWeb = source === 'web_search';
    return (
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
          isWeb
            ? 'bg-sky-50 text-sky-600'
            : 'bg-violet-50 text-violet-600'
        }`}
      >
        {isWeb
          ? <Globe className="w-2.5 h-2.5" />
          : <FileText className="w-2.5 h-2.5" />
        }
        {label}
      </span>
    );
  };

  // Collapsible sources list shown below assistant message
  const SourcesList = ({ sources }: { sources?: SourceItem[] }) => {
    const [open, setOpen] = useState(false);
    if (!sources || sources.length === 0) return null;

    return (
      <div className="mt-1.5">
        <button
          onClick={() => setOpen((o) => !o)}
          className="text-[10px] text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors"
        >
          <FileText className="w-3 h-3" />
          {open ? 'Hide' : 'Show'} {sources.length} source{sources.length > 1 ? 's' : ''}
        </button>

        {open && (
          <div className="mt-1.5 space-y-1.5">
            {sources.map((src, i) => (
              <div
                key={i}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-600"
              >
                {/* Web search result */}
                {src.url && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-500 hover:underline font-medium block truncate"
                  >
                    {src.title ?? src.url}
                  </a>
                )}
                {/* Document chunk */}
                {src.metadata?.source && (
                  <p className="text-slate-400 font-medium mb-0.5">
                    📄 {String(src.metadata.source)}
                  </p>
                )}
                {src.content && (
                  <p className="text-slate-500 leading-relaxed line-clamp-2">
                    {src.content}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ─────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────

  return (
    <div className="flex flex-col h-screen bg-slate-50">

      {/* ── Header ───────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-md shadow-violet-200">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-slate-900 font-bold text-base">AI Knowledge Assistant</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <StatusBadge />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(status === 'disconnected' || status === 'error') && (
            <button
              onClick={handleReconnect}
              className="flex items-center gap-2 text-indigo-500 hover:text-indigo-700 text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-indigo-50 transition-all border border-indigo-200"
            >
              <Plug className="w-3.5 h-3.5" />
              Reconnect
            </button>
          )}
          {messages.length > 0 && (
            <button
              onClick={clearChat}
              className="flex items-center gap-2 text-slate-400 hover:text-red-500 text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {/* ── Connection banners ────────────── */}
      {(status === 'disconnected' || status === 'error') && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 text-amber-600" />
          <span className="text-xs text-amber-700 font-medium">
            {status === 'error'
              ? 'Connection failed. Check if the server is running.'
              : 'Disconnected from server.'}
          </span>
          <button
            onClick={handleReconnect}
            className="text-xs text-amber-700 underline hover:text-amber-900 font-semibold ml-1"
          >
            Retry
          </button>
        </div>
      )}

      {status === 'connecting' && (
        <div className="bg-indigo-50 border-b border-indigo-200 px-6 py-2.5 flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
          <span className="text-xs text-indigo-700 font-medium">
            Establishing WebSocket connection...
          </span>
        </div>
      )}

      {/* ── Messages ─────────────────────── */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {messages.length === 0 ? (

          /* Empty state */
          <div className="flex flex-col items-center justify-center h-full text-center space-y-6">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-xl shadow-indigo-200">
              <Sparkles className="w-10 h-10 text-white" />
            </div>
            <div>
              <h2 className="text-slate-900 font-bold text-xl">Ask me anything</h2>
              <p className="text-slate-400 text-sm mt-2 max-w-sm">
                I can answer questions based on your uploaded documents and knowledge base.
              </p>
            </div>
            <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-3">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSend(s)}
                  disabled={status !== 'connected'}
                  className="text-left px-4 py-3 bg-white rounded-xl border border-slate-200 text-slate-600 text-xs hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-all hover:shadow-md group disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-200 disabled:hover:bg-white disabled:hover:text-slate-600 disabled:hover:shadow-none"
                >
                  <div className="flex items-start gap-2">
                    <MessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-slate-400 group-hover:text-indigo-500" />
                    {s}
                  </div>
                </button>
              ))}
            </div>
          </div>

        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {/* Assistant avatar */}
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-violet-200 mt-1">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}

                <div className="max-w-[70%] group relative">
                  {/* Bubble */}
                  <div
                    className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-tr-sm'
                        : 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Metadata row (time + copy + source badge) */}
                  <div
                    className={`flex items-center gap-2 mt-1 flex-wrap ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span className="text-[10px] text-slate-400">
                      {formatTime(msg.timestamp)}
                    </span>

                    {/* Source badge — only for assistant */}
                    {msg.role === 'assistant' && (
                      <SourceBadge source={msg.source} />
                    )}

                    <button
                      onClick={() => copyMessage(msg.id, msg.content)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-300 hover:text-slate-500"
                    >
                      {copiedId === msg.id ? (
                        <CheckCheck className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>

                  {/* Collapsible sources — only for assistant */}
                  {msg.role === 'assistant' && (
                    <SourcesList sources={msg.sources} />
                  )}
                </div>

                {/* User avatar */}
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 flex items-center justify-center flex-shrink-0 mt-1">
                    <User className="w-4 h-4 text-slate-500" />
                  </div>
                )}
              </div>
            ))}

            {/* ── Thinking / streaming indicator ── */}
            {waiting && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-violet-200">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-indigo-500 animate-spin flex-shrink-0" />
                    {/* ✅ Dynamic status text from workflow nodes */}
                    <span className="text-slate-400 text-sm">{statusText}</span>
                  </div>
                  {/* Animated dots to indicate streaming */}
                  <div className="flex items-center gap-1 mt-2 ml-6">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-300 animate-bounce [animation-delay:0ms]" />
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-300 animate-bounce [animation-delay:150ms]" />
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-300 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* ── Input Area ───────────────────── */}
      <div className="bg-white border-t border-slate-200 px-6 py-4 flex-shrink-0">
        <div
          className={`flex items-end gap-3 bg-slate-50 border rounded-2xl p-3 transition-all ${
            status !== 'connected'
              ? 'border-slate-200 opacity-60'
              : 'border-slate-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/10'
          }`}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => { setInput(e.target.value); adjustTextarea(); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              status !== 'connected'
                ? 'Waiting for connection...'
                : 'Ask a question about your documents... (Enter to send, Shift+Enter for new line)'
            }
            disabled={status !== 'connected'}
            className="flex-1 bg-transparent text-sm text-slate-700 placeholder-slate-400 outline-none resize-none min-h-[24px] max-h-[120px] leading-relaxed disabled:cursor-not-allowed"
            rows={1}
          />
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => {
                setInput('');
                if (textareaRef.current) textareaRef.current.style.height = 'auto';
              }}
              className={`text-slate-300 hover:text-slate-500 transition-colors ${
                !input ? 'opacity-0 pointer-events-none' : ''
              }`}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || waiting || status !== 'connected'}
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-all shadow-md shadow-indigo-200 hover:-translate-y-0.5 active:translate-y-0"
            >
              {waiting
                ? <Loader2 className="w-4 h-4 text-white animate-spin" />
                : <Send className="w-4 h-4 text-white" />
              }
            </button>
          </div>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">
          AI responses are based on your indexed documents. Results may vary.
        </p>
      </div>
    </div>
  );
}