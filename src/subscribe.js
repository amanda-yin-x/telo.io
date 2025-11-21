import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function handleSubscribe(req, res) {
  const email = (req.body?.email || "").trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: "Valid email required" });
  }
  try {
    await prisma.subscription.upsert({
      where: { email },
      update: {},
      create: { email },
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to subscribe" });
  }
}
