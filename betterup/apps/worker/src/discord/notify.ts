import dotenv from "dotenv";
dotenv.config();

console.log("✅ Message sent" ,  process.env.DISCORD_WEBHOOK_URL);


export async function sendDiscordMessage(
  content: string,
  webhookUrl = process.env.DISCORD_WEBHOOK_URL
) {
  if (!webhookUrl) {
    throw new Error("DISCORD_WEBHOOK_URL is not set");
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });

  if (!res.ok) {
    throw new Error(`Discord webhook failed`);
  }
}


