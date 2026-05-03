"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import ChatMessage from "./components/ChatMessage";
import Sidebar from "./components/Sidebar";

const SUGGESTIONS = [
  "What courses does LPU offer in Computer Science?",
  "Tell me about LPU placements and top recruiters",
  "How do I apply through LPUNEST?",
  "What are the hostel and campus facilities?",
];

export default function Home() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const router = useRouter();

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, scrollToBottom]);

  // Check auth
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
        } else {
          router.push("/login");
        }
      } catch {
        router.push("/login");
      } finally {
        setAuthLoading(false);
      }
    };
    checkAuth();
  }, [router]);

  // Load chat list
  const loadChats = useCallback(async () => {
    try {
      const res = await fetch("/api/chats");
      const data = await res.json();
      if (data.chats) setChats(data.chats);
    } catch (err) {
      console.error("Failed to load chats:", err);
    }
  }, []);

  useEffect(() => {
    if (user) loadChats();
  }, [user, loadChats]);

  // Load a specific chat
  const loadChat = async (chatId) => {
    try {
      const res = await fetch(`/api/chats/${chatId}`);
      const data = await res.json();
      if (data.chat) {
        setActiveChatId(chatId);
        setMessages(data.chat.messages || []);
      }
    } catch (err) {
      console.error("Failed to load chat:", err);
    }
  };

  // New chat
  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setStreamingContent("");
  };

  // Delete chat
  const handleDeleteChat = async (chatId) => {
    try {
      await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
      if (activeChatId === chatId) {
        setActiveChatId(null);
        setMessages([]);
      }
      loadChats();
    } catch (err) {
      console.error("Failed to delete chat:", err);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } catch {
      router.push("/login");
    }
  };

  // Send message
  const sendMessage = async (messageText) => {
    const content = messageText || input.trim();
    if (!content || sending) return;

    setInput("");
    setSending(true);
    setStreamingContent("");

    // Add user message optimistically
    const userMessage = { role: "user", content, createdAt: new Date() };
    setMessages((prev) => [...prev, userMessage]);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      const res = await fetch("/api/generatecontent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, chatId: activeChatId }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to generate response");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.error) {
                throw new Error(data.error);
              }

              if (data.content) {
                accumulated += data.content;
                setStreamingContent(accumulated);
              }

              if (data.done) {
                // Update chatId if this was a new chat
                if (data.chatId && !activeChatId) {
                  setActiveChatId(data.chatId);
                }

                // Finalize: move streaming content to messages
                setMessages((prev) => [
                  ...prev,
                  {
                    role: "assistant",
                    content: accumulated,
                    createdAt: new Date(),
                  },
                ]);
                setStreamingContent("");
                loadChats();
              }
            } catch (parseErr) {
              // Skip malformed JSON lines
              if (parseErr.message !== "Failed to generate response") {
                // Ignore parse errors from partial chunks
              } else {
                throw parseErr;
              }
            }
          }
        }
      }

      // Safety net: if stream ended without done signal
      if (accumulated && !streamingContent) {
        // Already handled
      } else if (accumulated) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: accumulated, createdAt: new Date() },
        ]);
        setStreamingContent("");
        loadChats();
      }
    } catch (err) {
      console.error("Send error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "I apologize, but I encountered an error. Please try again. If the issue persists, check your connection.",
          createdAt: new Date(),
        },
      ]);
      setStreamingContent("");
    } finally {
      setSending(false);
    }
  };

  // Handle textarea auto-resize and Enter key
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTextareaInput = (e) => {
    setInput(e.target.value);
    // Auto-resize
    e.target.style.height = "auto";
    e.target.style.height = Math.min(e.target.scrollHeight, 150) + "px";
  };

  // Loading state
  if (authLoading) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-primary)",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "linear-gradient(135deg, var(--lpu-orange), var(--lpu-gold))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.5rem",
              margin: "0 auto 1rem",
            }}
          >
            🎓
          </div>
          <div className="spinner" style={{ margin: "0 auto" }} />
        </div>
      </div>
    );
  }

  const activeChat = chats.find((c) => c._id === activeChatId);

  return (
    <div className="chat-layout">
      {/* Sidebar */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={loadChat}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        user={user}
        onLogout={handleLogout}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Chat Area */}
      <div className="chat-main">
        {/* Top Bar */}
        <div className="chat-topbar">
          <button
            className="btn-toggle-sidebar"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            id="toggle-sidebar"
          >
            ☰
          </button>
          <span className="chat-topbar-title">
            {activeChat ? activeChat.title : "New Chat"}
          </span>
        </div>

        {/* Messages */}
        <div className="chat-messages">
          {messages.length === 0 && !streamingContent ? (
            <div className="chat-empty">
              <div className="chat-empty-icon">🎓</div>
              <h2 className="chat-empty-title">Welcome to LPU Assistant</h2>
              <p className="chat-empty-subtitle">
                Your AI-powered guide to Lovely Professional University. Ask me
                anything about admissions, courses, placements, campus life, and
                more!
              </p>
              <div className="chat-suggestions">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    className="chat-suggestion"
                    onClick={() => sendMessage(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, i) => (
                <ChatMessage key={i} message={msg} />
              ))}

              {/* Streaming message */}
              {streamingContent && (
                <ChatMessage
                  message={{ role: "assistant", content: streamingContent }}
                />
              )}

              {/* Typing indicator */}
              {sending && !streamingContent && (
                <div className="typing-indicator">
                  <div
                    className="message-avatar"
                    style={{
                      background: "linear-gradient(135deg, var(--lpu-orange), var(--lpu-gold))",
                      color: "white",
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.85rem",
                    }}
                  >
                    🎓
                  </div>
                  <div className="typing-dots">
                    <div className="typing-dot" />
                    <div className="typing-dot" />
                    <div className="typing-dot" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input */}
        <div className="chat-input-area">
          <div className="chat-input-wrapper">
            <textarea
              ref={textareaRef}
              className="chat-textarea"
              placeholder="Ask anything about LPU..."
              value={input}
              onChange={handleTextareaInput}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={sending}
              id="chat-input"
            />
            <button
              className="btn-send"
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending}
              id="send-btn"
            >
              {sending ? (
                <div className="spinner" />
              ) : (
                "➤"
              )}
            </button>
          </div>
          <p className="chat-input-hint">
            LPU Assistant can only answer queries related to Lovely Professional
            University
          </p>
        </div>
      </div>
    </div>
  );
}
