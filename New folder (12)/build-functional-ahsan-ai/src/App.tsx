import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

declare global {
  interface Window {
    puter: any;
  }
}

type Role = "user" | "assistant" | "system";

interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

interface Model {
  id: string;
  label: string;
  description: string;
}

const MODELS: Model[] = [
  { id: "gpt-4o", label: "GPT-4o", description: "Most capable" },
  { id: "gpt-4o-mini", label: "GPT-4o Mini", description: "Fast & efficient" },
  { id: "gpt-4.1", label: "GPT-4.1", description: "Latest GPT-4" },
  { id: "o4-mini", label: "o4-mini", description: "Reasoning model" },
  { id: "claude-3-7-sonnet", label: "Claude 3.7", description: "Anthropic" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0", description: "Google" },
];

const SUGGESTIONS = [
  { icon: "💡", text: "Explain quantum computing in simple terms" },
  { icon: "🔧", text: "Write a Python function to sort a list" },
  { icon: "✍️", text: "Help me write a professional email" },
  { icon: "🧮", text: "Solve: If x² + 5x + 6 = 0, find x" },
  { icon: "🌍", text: "What are the top travel destinations in 2025?" },
  { icon: "🎨", text: "Give me 5 creative business name ideas" },
];

const SYSTEM_PROMPT = `You are AHSAN AI, a highly intelligent, helpful, and friendly AI assistant created exclusively for Ahsan. You are knowledgeable across all domains including science, technology, coding, writing, math, creativity, and general knowledge. 

Key traits:
- You always introduce yourself as "AHSAN AI" when asked
- You are warm, professional, and thorough in your responses
- You use markdown formatting for better readability
- For code, always use proper code blocks with language specification
- You provide accurate, detailed, and helpful answers
- You are honest about uncertainty when you don't know something
- You remember the conversation context and refer back to it when relevant`;

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState("gpt-4o");
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [puterReady, setPuterReady] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  // Check if puter is ready
  useEffect(() => {
    const check = () => {
      if (window.puter && window.puter.ai) {
        setPuterReady(true);
      } else {
        setTimeout(check, 200);
      }
    };
    check();
  }, []);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Close model menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setShowModelMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const sendMessage = useCallback(
    async (userText: string) => {
      if (!userText.trim() || isLoading || !puterReady) return;

      const userMsg: Message = {
        id: generateId(),
        role: "user",
        content: userText.trim(),
        timestamp: new Date(),
      };

      const assistantId = generateId();
      const assistantMsg: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
        isStreaming: true,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput("");
      setIsLoading(true);

      // Build conversation history for puter
      const history = [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: userText.trim() },
      ];

      try {
        const response = await window.puter.ai.chat(history, {
          model: selectedModel,
          stream: true,
        });

        let fullText = "";
        for await (const part of response) {
          const chunk = part?.text || "";
          fullText += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: fullText, isStreaming: true }
                : m
            )
          );
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: fullText, isStreaming: false }
              : m
          )
        );
      } catch (err: any) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: `⚠️ **Error:** ${err?.message || "Something went wrong. Please try again."}`,
                  isStreaming: false,
                }
              : m
          )
        );
      } finally {
        setIsLoading(false);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    },
    [isLoading, puterReady, messages, selectedModel]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    setMessages([]);
    setSidebarOpen(false);
    inputRef.current?.focus();
  };

  const currentModel = MODELS.find((m) => m.id === selectedModel) || MODELS[0];

  return (
    <div className="flex h-screen bg-[#0d0d0d] text-white overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col w-72 bg-[#111111] border-r border-white/5 transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:relative md:translate-x-0 md:flex`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/5">
          <div className="relative flex-shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
              </svg>
            </div>
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-[#111111]" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base tracking-wide">AHSAN AI</h1>
            <p className="text-xs text-white/40">Your Intelligent Assistant</p>
          </div>
        </div>

        {/* New Chat Button */}
        <div className="px-4 pt-4">
          <button
            onClick={clearChat}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-sm font-medium text-white shadow-md shadow-violet-500/20"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            New Conversation
          </button>
        </div>

        {/* Model Selector */}
        <div className="px-4 pt-4" ref={modelMenuRef}>
          <p className="text-xs text-white/30 uppercase tracking-widest mb-2 px-1">AI Model</p>
          <div className="relative">
            <button
              onClick={() => setShowModelMenu(!showModelMenu)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-violet-400">⚡</span>
                <span className="font-medium">{currentModel.label}</span>
                <span className="text-white/30 text-xs">{currentModel.description}</span>
              </div>
              <svg className={`w-4 h-4 text-white/40 transition-transform ${showModelMenu ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>

            {showModelMenu && (
              <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-[#1a1a1a] border border-white/10 rounded-xl overflow-hidden shadow-2xl">
                {MODELS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => { setSelectedModel(m.id); setShowModelMenu(false); }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm hover:bg-white/5 transition-colors
                      ${selectedModel === m.id ? "text-violet-400 bg-violet-500/10" : "text-white/70"}`}
                  >
                    <span className="font-medium">{m.label}</span>
                    <span className="text-xs text-white/30">{m.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Chat Stats */}
        <div className="px-4 pt-5">
          <p className="text-xs text-white/30 uppercase tracking-widest mb-2 px-1">Session</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white/5 rounded-xl px-3 py-2.5 text-center">
              <p className="text-lg font-bold text-violet-400">{messages.filter(m => m.role === "user").length}</p>
              <p className="text-xs text-white/30">Messages</p>
            </div>
            <div className="bg-white/5 rounded-xl px-3 py-2.5 text-center">
              <p className="text-lg font-bold text-violet-400">{messages.filter(m => m.role === "assistant").length}</p>
              <p className="text-xs text-white/30">Responses</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-auto px-5 py-4 border-t border-white/5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-400 to-pink-500 flex items-center justify-center text-xs font-bold">A</div>
            <div>
              <p className="text-sm font-medium">Ahsan</p>
              <p className="text-xs text-white/30">Premium User</p>
            </div>
            <div className="ml-auto flex items-center gap-1 text-xs text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
              Online
            </div>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-white/5 bg-[#0d0d0d]/80 backdrop-blur-xl sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
            <div className="hidden md:flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-sm text-white/50">AHSAN AI is ready</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-violet-500/20 text-violet-300 text-xs font-medium border border-violet-500/30">
              ⚡ {currentModel.label}
            </span>
            {messages.length > 0 && (
              <button
                onClick={clearChat}
                className="p-2 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                title="Clear chat"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
              </button>
            )}
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto scroll-smooth">
          {messages.length === 0 ? (
            /* Welcome Screen */
            <div className="flex flex-col items-center justify-center min-h-full px-4 py-12">
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-violet-500/40">
                  <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
                  </svg>
                </div>
                <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-violet-500/20 to-indigo-600/20 blur-xl -z-10" />
              </div>

              <h2 className="text-3xl md:text-4xl font-bold mb-2 bg-gradient-to-r from-white via-violet-200 to-purple-400 bg-clip-text text-transparent">
                Hello, I'm AHSAN AI
              </h2>
              <p className="text-white/50 text-center max-w-md mb-10 text-base">
                Your intelligent companion for coding, writing, analysis, and everything in between. How can I help you today?
              </p>

              {!puterReady && (
                <div className="mb-6 px-4 py-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 text-sm flex items-center gap-2">
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Connecting to AI engine...
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full max-w-2xl">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(s.text)}
                    disabled={!puterReady || isLoading}
                    className="flex items-start gap-3 p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-violet-500/40 transition-all text-left group disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="text-lg flex-shrink-0">{s.icon}</span>
                    <span className="text-sm text-white/70 group-hover:text-white transition-colors leading-snug">{s.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onCopy={handleCopy}
                  copiedId={copiedId}
                />
              ))}
              {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
                <div className="flex gap-3">
                  <AiAvatar />
                  <div className="flex items-center gap-1.5 px-4 py-3 bg-white/5 rounded-2xl rounded-tl-none">
                    <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="px-4 pb-5 pt-3 bg-[#0d0d0d]/80 backdrop-blur-xl border-t border-white/5">
          <div className="max-w-4xl mx-auto">
            <form onSubmit={handleSubmit}>
              <div className="relative flex items-end gap-3 bg-white/5 border border-white/10 focus-within:border-violet-500/50 rounded-2xl px-4 py-3 transition-colors">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = Math.min(e.target.scrollHeight, 160) + "px";
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Message AHSAN AI... (Shift+Enter for new line)"
                  rows={1}
                  disabled={isLoading || !puterReady}
                  className="flex-1 bg-transparent text-white placeholder-white/30 resize-none outline-none text-sm leading-relaxed max-h-40 disabled:opacity-50"
                  style={{ height: "24px" }}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading || !puterReady}
                  className="flex-shrink-0 w-9 h-9 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-all shadow-lg shadow-violet-500/20 active:scale-95"
                >
                  {isLoading ? (
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                    </svg>
                  )}
                </button>
              </div>
              <p className="text-center text-xs text-white/20 mt-2.5">
                AHSAN AI · Powered by advanced language models · Press Enter to send
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function AiAvatar() {
  return (
    <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-md shadow-violet-500/30 mt-1">
      <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      </svg>
    </div>
  );
}

interface MessageBubbleProps {
  message: Message;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
}

function MessageBubble({ message, onCopy, copiedId }: MessageBubbleProps) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="flex gap-3 justify-end">
        <div className="max-w-[80%]">
          <div className="bg-violet-600/90 text-white px-4 py-3 rounded-2xl rounded-tr-none text-sm leading-relaxed">
            {message.content}
          </div>
          <p className="text-xs text-white/20 mt-1 text-right">{formatTime(message.timestamp)}</p>
        </div>
        <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-violet-400 to-pink-500 flex items-center justify-center text-xs font-bold mt-1">
          A
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <AiAvatar />
      <div className="flex-1 min-w-0">
        <div className="prose prose-invert prose-sm max-w-none">
          {message.content ? (
            <MarkdownContent content={message.content} />
          ) : (
            <div className="flex items-center gap-1.5 py-2">
              <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
          )}
        </div>

        {!message.isStreaming && message.content && (
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-white/20">{formatTime(message.timestamp)}</span>
            <button
              onClick={() => onCopy(message.content, message.id)}
              className="flex items-center gap-1 text-xs text-white/30 hover:text-white/60 transition-colors px-2 py-1 rounded-lg hover:bg-white/5"
            >
              {copiedId === message.id ? (
                <>
                  <svg className="w-3.5 h-3.5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  <span className="text-green-400">Copied!</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ node, className, children, ...props }: any) {
          const match = /language-(\w+)/.exec(className || "");
          const isInline = !match;

          if (isInline) {
            return (
              <code className="bg-white/10 text-violet-300 px-1.5 py-0.5 rounded text-xs font-mono" {...props}>
                {children}
              </code>
            );
          }

          const lang = match?.[1] || "text";
          const codeString = String(children).replace(/\n$/, "");

          return (
            <div className="rounded-xl overflow-hidden my-3 border border-white/10">
              <div className="flex items-center justify-between px-4 py-2 bg-white/5 border-b border-white/10">
                <span className="text-xs text-violet-300 font-mono uppercase tracking-wide">{lang}</span>
                <CopyCodeButton code={codeString} />
              </div>
              <SyntaxHighlighter
                style={oneDark}
                language={lang}
                PreTag="div"
                customStyle={{
                  margin: 0,
                  borderRadius: 0,
                  background: "rgba(255,255,255,0.03)",
                  padding: "16px",
                  fontSize: "13px",
                }}
                {...props}
              >
                {codeString}
              </SyntaxHighlighter>
            </div>
          );
        },
        p({ children }) {
          return <p className="text-white/85 leading-relaxed mb-3 last:mb-0 text-sm">{children}</p>;
        },
        h1({ children }) {
          return <h1 className="text-xl font-bold text-white mb-3 mt-4">{children}</h1>;
        },
        h2({ children }) {
          return <h2 className="text-lg font-bold text-white mb-2 mt-4">{children}</h2>;
        },
        h3({ children }) {
          return <h3 className="text-base font-semibold text-white/90 mb-2 mt-3">{children}</h3>;
        },
        ul({ children }) {
          return <ul className="list-none space-y-1.5 mb-3 ml-2">{children}</ul>;
        },
        ol({ children }) {
          return <ol className="list-decimal list-inside space-y-1.5 mb-3 ml-2 text-white/85 text-sm">{children}</ol>;
        },
        li({ children }) {
          return (
            <li className="flex items-start gap-2 text-sm text-white/85">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-violet-400 flex-shrink-0" />
              <span>{children}</span>
            </li>
          );
        },
        blockquote({ children }) {
          return (
            <blockquote className="border-l-2 border-violet-500 pl-4 py-1 my-3 text-white/60 italic text-sm">
              {children}
            </blockquote>
          );
        },
        strong({ children }) {
          return <strong className="text-white font-semibold">{children}</strong>;
        },
        em({ children }) {
          return <em className="text-violet-300 italic">{children}</em>;
        },
        a({ href, children }) {
          return (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:text-violet-300 underline underline-offset-2 transition-colors">
              {children}
            </a>
          );
        },
        table({ children }) {
          return (
            <div className="overflow-x-auto my-3 rounded-xl border border-white/10">
              <table className="w-full text-sm">{children}</table>
            </div>
          );
        },
        thead({ children }) {
          return <thead className="bg-white/5">{children}</thead>;
        },
        th({ children }) {
          return <th className="px-4 py-2.5 text-left text-white/70 font-semibold border-b border-white/10 text-xs uppercase tracking-wide">{children}</th>;
        },
        td({ children }) {
          return <td className="px-4 py-2.5 text-white/75 border-b border-white/5 text-sm">{children}</td>;
        },
        hr() {
          return <hr className="border-white/10 my-4" />;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 text-xs text-white/30 hover:text-white/60 transition-colors"
    >
      {copied ? (
        <>
          <svg className="w-3.5 h-3.5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          <span className="text-green-400">Copied!</span>
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
          </svg>
          Copy
        </>
      )}
    </button>
  );
}
