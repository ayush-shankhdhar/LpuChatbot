<div align="center">
  <img src="https://img.icons8.com/?size=512&id=vBwR2b0zXg6j&format=png" alt="LPU Logo" width="120" />
  <h1>🎓 LPU Assistant AI</h1>
  <p><strong>The Official Smart Chatbot for Lovely Professional University</strong></p>

  <p>
    <a href="https://ailpu.ayushcode.space" target="_blank">
      <img src="https://img.shields.io/badge/Live_Demo-ailpu.ayushcode.space-FF8A3D?style=for-the-badge&logo=vercel" alt="Live Demo" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react" alt="React" />
    <img src="https://img.shields.io/badge/MongoDB-Green?style=flat-square&logo=mongodb" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/JWT_Auth-Red?style=flat-square&logo=json-web-tokens" alt="JWT" />
  </p>
</div>

---

## 🚀 Overview

**LPU Assistant** is a production-ready, highly specialized AI chatbot built to handle inquiries exclusively related to **Lovely Professional University (LPU)**. It acts as a comprehensive digital guide for prospective students, current students, and parents, providing instant, accurate answers about admissions, courses, fee structures, placement statistics, and campus life.

Built with modern web technologies, it features a fluid, ChatGPT-like interface with real-time text streaming, strict domain guardrails, and a multi-strategy live web search capability.

## ✨ Key Features

- **🧠 Specialized Knowledge Base:** Strictly scoped system prompting ensures the bot *only* answers LPU-related queries, politely rejecting off-topic questions.
- **⚡ Real-time Streaming (SSE):** Delivers AI responses token-by-token for a fast, responsive user experience.
- **🌐 Live Web Search Integration:** Automatically triggers a multi-strategy search tool (DDG Lite -> DDG HTML -> Direct Scrape) to fetch real-time data like current admission deadlines or recent placement news.
- **🔐 Secure Authentication:** Robust JWT-based user authentication system with secure HttpOnly cookies and encrypted passwords (Bcrypt).
- **📝 Persistent Chat History:** User conversations are saved in MongoDB, accessible via a collapsible sidebar history, allowing users to resume past chats.
- **🎨 Premium UI/UX:** A stunning dark-mode interface built with Tailwind CSS, featuring glassmorphism elements, micro-animations, and a fully functional markdown renderer (with syntax highlighting, copy buttons, and styled tables).

## 🛠️ Architecture & Tech Stack

- **Frontend:** Next.js (App Router), React 19, Tailwind CSS, `react-markdown`
- **Backend:** Next.js API Routes (Edge/Serverless), Node.js
- **Database:** MongoDB & Mongoose
- **AI Integration:** OpenAI-compatible API (`dolphin:logical` model)
- **Authentication:** JWT (JSON Web Tokens), `jose`, `bcryptjs`

## ⚙️ Local Development Setup

To run this project locally, follow these steps:

### 1. Clone the repository

```bash
git clone https://github.com/yourusername/lpu-chatbot.git
cd lpu-chatbot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory and add the following:

```env
# MongoDB Connection String
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/lpuchatbot

# JWT Secret for Auth (Generate a secure random string)
JWT_SECRET=your_super_secret_jwt_key_here

# AI Provider API Key
API_KEY=your_api_key_here
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## 🤝 Let's Connect!

I built this project to demonstrate my skills in full-stack web development, AI integration, and creating polished user experiences.

If you are a recruiter or developer looking to connect, feel free to reach out or check out the live demo at [ailpu.ayushcode.space](https://ailpu.ayushcode.space)!
