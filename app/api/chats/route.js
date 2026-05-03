import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import connectDB from "@/lib/db";
import Chat from "@/lib/models/Chat";

// GET /api/chats — List all chats for authenticated user
export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const chats = await Chat.find({ userId: user._id })
      .select("title createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({ chats });
  } catch (error) {
    console.error("List chats error:", error);
    return NextResponse.json(
      { error: "Failed to fetch chats" },
      { status: 500 }
    );
  }
}
