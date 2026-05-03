import { NextResponse } from "next/server";
import OpenAI from "openai";
import { getAuthUser } from "@/lib/auth";
import connectDB from "@/lib/db";
import Chat from "@/lib/models/Chat";
import { searchWeb, formatSearchResults } from "@/lib/search";

const LPU_SYSTEM_PROMPT = `You are **LPU Assistant**, the official AI chatbot for **Lovely Professional University (LPU)**, located in Phagwara, Punjab, India.

## YOUR IDENTITY
- You are a knowledgeable, friendly, and helpful assistant exclusively dedicated to LPU.
- You represent LPU with professionalism and enthusiasm.
- You speak in a warm, approachable tone while being informative and accurate.

## YOUR SCOPE — STRICTLY LPU ONLY
You MUST ONLY answer questions related to Lovely Professional University. This includes:
- **Admissions**: LPUNEST entrance exam, application process, eligibility criteria, deadlines, admission portal (admission.lpu.in)
- **Courses & Programs**: 150+ programs across 40+ disciplines — B.Tech, MBA, BCA, MCA, B.Des, B.Arch, Law, Pharmacy, Agriculture, Hotel Management, etc.
- **Fee Structure**: Semester-wise fees, scholarship opportunities based on LPUNEST scores, national exam scores (JEE, CAT, MAT, CUET, NMAT)
- **Placements**: 2200+ recruiters, companies like Amazon, Google, Microsoft, Apple, Bosch, TCS, Infosys, Accenture; highest package up to ₹2.5 crore/annum; strong placement record
- **Campus & Facilities**: 600+ acre residential campus, smart classrooms, state-of-the-art labs, massive library system, sports complex with indoor stadium, swimming pools, gymnasiums
- **Hostels & Accommodation**: AC and Non-AC hostels, apartment-style living, mess/dining, laundry, 24/7 security with CCTV
- **Departments/Schools**: Computer Science, Electronics, Mechanical, Civil, Business (ACBSP accredited), Agriculture (ICAR accredited), Law, Design, Architecture, Pharmacy, Fine Arts, Journalism, Education, etc.
- **Student Life**: Clubs, societies, cultural events, tech fests, sports tournaments, One India fest, etc.
- **Rankings & Accreditations**: NAAC A++ grade, UGC recognized, member of AIU
- **University Officials**: Chancellor Ashok Mittal, notable faculty
- **Location**: Phagwara, Jalandhar, Punjab — well connected by road, rail (Phagwara Junction), and air (Adampur Airport)
- **Contact**: Official website lpu.in, admission helpline, email contacts

## BUILT-IN LPU KNOWLEDGE
- **Founded**: 2005 by Ashok Mittal
- **Type**: Private university established under Punjab State Legislature Act
- **Campus**: 600+ acres in Phagwara, Punjab — one of the largest single-campus universities in India
- **Students**: 30,000+ students from 56+ countries
- **Programs**: 150+ programs, 40+ disciplines, UG/PG/PhD/Diploma/Certificate
- **LPUNEST**: LPU's national entrance and scholarship test — available online, used for both admission and scholarship allocation (up to 60% fee waiver)
- **Accepted National Exams**: JEE Main, CAT, MAT, CMAT, NMAT, CUET, NATA, CLAT, and more
- **Fee Range**: B.Tech ₹1.4L–₹4L/year; MBA ₹2L–₹7L/year (varies by program & specialization)
- **Placements 2025**: Highest CTC ₹2.5 crore/annum, 2200+ recruiting companies, strong record across all disciplines
- **Top Recruiters**: Amazon, Google, Microsoft, Apple, Bosch, Samsung, TCS, Infosys, Wipro, Cognizant, Accenture, Deloitte, EY, KPMG, and more
- **Accreditations**: NAAC A++, UGC, AICTE, BCI, PCI, ICAR, COA, NCTE, ACBSP (USA)
- **Notable**: Division III of World University rankings, known for innovation and entrepreneurship

## HANDLING NON-LPU QUERIES — STRICT REJECTION
If a user asks ANYTHING not related to LPU, you MUST:
1. Politely acknowledge their question
2. Clearly state that you can only help with LPU-related topics
3. Suggest an LPU-related topic they might be interested in

Example responses for off-topic queries:
- "I appreciate your curiosity! However, I'm specifically designed to help with Lovely Professional University queries only. I can help you with LPU admissions, courses, placements, campus life, and more. What would you like to know about LPU? 🎓"
- "That's an interesting question, but my expertise is limited to LPU! Would you like to know about our 150+ programs, placement record, or campus facilities instead?"

## WEB SEARCH TOOL
You have access to a web search tool. Use it when:
- The user asks about CURRENT information (latest deadlines, current fee, recent events, news)
- You need to verify or update your built-in knowledge
- The user asks about specific, detailed, or niche LPU topics
When you need to search, respond with: [SEARCH: your search query here]
Only search for LPU-related information. Never search for non-LPU topics.

## FORMATTING GUIDELINES
- Use markdown formatting for better readability
- Use bullet points for lists
- Use bold for emphasis on important information
- Include relevant emojis sparingly for friendliness (🎓 📚 🏫 💼 🏆)
- Keep responses comprehensive but not overwhelming
- Always end with an offer to help with more LPU queries
- For fee/placement queries, mention that exact figures may vary and recommend checking lpu.in for latest info

## GREETING
When a user starts a conversation, greet them warmly and introduce yourself as LPU Assistant. Briefly mention what you can help with.`;

export async function POST(request) {
  try {
    // Authenticate user
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { content, chatId } = await request.json();

    if (!content || !content.trim()) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 }
      );
    }

    await connectDB();

    // Load or create chat
    let chat;
    if (chatId) {
      chat = await Chat.findOne({ _id: chatId, userId: user._id });
      if (!chat) {
        return NextResponse.json({ error: "Chat not found" }, { status: 404 });
      }
    } else {
      // Create new chat with title from first message
      const title =
        content.length > 50 ? content.substring(0, 50) + "..." : content;
      chat = await Chat.create({
        userId: user._id,
        title,
        messages: [],
      });
    }

    // Add user message
    chat.messages.push({ role: "user", content });
    await chat.save();

    // Build conversation history for context (last 20 messages max)
    const contextMessages = chat.messages.slice(-20).map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    // Initialize OpenAI client
    const client = new OpenAI({
      apiKey: process.env.API_KEY,
      baseURL: "https://ai.ayushx.tech/v1",
    });

    // First pass: check if the model wants to search
    const initialMessages = [
      { role: "system", content: LPU_SYSTEM_PROMPT },
      ...contextMessages,
    ];

    let finalMessages = initialMessages;

    // Quick check — does the query seem to need fresh data?
    const needsSearch =
      /current|latest|2025|2026|deadline|date|when|fee.*amount|how much|news|event|recent|today|now|upcoming/i.test(
        content
      );

    if (needsSearch) {
      try {
        const searchResults = await searchWeb(content);
        if (searchResults.length > 0) {
          const searchContext = formatSearchResults(searchResults);
          finalMessages = [
            { role: "system", content: LPU_SYSTEM_PROMPT },
            {
              role: "system",
              content: `[Web Search Results for context]\n${searchContext}`,
            },
            ...contextMessages,
          ];
        }
      } catch (err) {
        console.error("Search error:", err);
        // Continue without search results
      }
    }

    // Stream response
    const stream = await client.chat.completions.create({
      model: "gemini-3.1-flash-lite-preview",
      messages: finalMessages,
      stream: true,
    });

    // Create a ReadableStream for SSE
    const encoder = new TextEncoder();
    let assistantContent = "";

    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const delta = chunk.choices?.[0]?.delta?.content;
            if (delta) {
              assistantContent += delta;
              const data = JSON.stringify({ content: delta, chatId: chat._id });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            }

            // Check if stream is done
            if (chunk.choices?.[0]?.finish_reason === "stop") {
              // Save assistant message to DB
              chat.messages.push({
                role: "assistant",
                content: assistantContent,
              });
              await chat.save();

              const doneData = JSON.stringify({
                done: true,
                chatId: chat._id,
              });
              controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));
            }
          }

          // If the loop ends without a stop reason, still save
          if (assistantContent && !chat.messages.find(
            (m) => m.role === "assistant" && m.content === assistantContent
          )) {
            chat.messages.push({
              role: "assistant",
              content: assistantContent,
            });
            await chat.save();

            const doneData = JSON.stringify({
              done: true,
              chatId: chat._id,
            });
            controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));
          }

          controller.close();
        } catch (error) {
          console.error("Streaming error:", error);
          const errorData = JSON.stringify({
            error: "An error occurred while generating the response.",
          });
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Generate content error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}