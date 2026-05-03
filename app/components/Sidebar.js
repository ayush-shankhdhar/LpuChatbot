"use client";

export default function Sidebar({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  user,
  onLogout,
  collapsed,
  onToggle,
}) {
  return (
    <>
      {/* Mobile overlay */}
      {!collapsed && (
        <div
          className="sidebar-overlay"
          onClick={onToggle}
          style={{ display: "none" }}
          id="sidebar-overlay"
        />
      )}

      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`} id="sidebar">
        {/* Header */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <div className="sidebar-brand-icon">🎓</div>
            <span className="sidebar-brand-text">LPU Assistant</span>
          </div>
          <button className="btn-new-chat" onClick={onNewChat} id="new-chat-btn">
            ＋ New Chat
          </button>
        </div>

        {/* Chat List */}
        <div className="sidebar-chats">
          {chats.length === 0 && (
            <p
              style={{
                textAlign: "center",
                color: "var(--text-muted)",
                fontSize: "0.8rem",
                padding: "2rem 1rem",
              }}
            >
              No conversations yet.
              <br />
              Start chatting about LPU!
            </p>
          )}
          {chats.map((chat) => (
            <div
              key={chat._id}
              className={`chat-list-item ${
                chat._id === activeChatId ? "active" : ""
              }`}
              onClick={() => onSelectChat(chat._id)}
            >
              <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                💬
              </span>
              <span className="chat-list-item-title">{chat.title}</span>
              <button
                className="chat-list-item-delete"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteChat(chat._id);
                }}
                title="Delete chat"
              >
                🗑
              </button>
            </div>
          ))}
        </div>

        {/* Footer — User Info */}
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user?.username?.charAt(0).toUpperCase() || "U"}
            </div>
            <span className="sidebar-username">{user?.username || "User"}</span>
            <button
              className="btn-logout"
              onClick={onLogout}
              title="Sign out"
              id="logout-btn"
            >
              ⏻
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
