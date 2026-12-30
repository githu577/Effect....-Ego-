const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const exec = promisify(execFile);

// 🎙️ EGO BOT — 9 VOICE URL
const voices = [
  "https://files.catbox.moe/ke1c6a.mp4",
  "https://files.catbox.moe/7mh4kb.mp4",
  "https://files.catbox.moe/r37gxy.mp4",
  "https://files.catbox.moe/o6d8k8.mp4",
  "https://files.catbox.moe/0kyu7h.mp4",
  "https://files.catbox.moe/2nete1.mp4",
  "https://files.catbox.moe/e0zumz.mp4",
  "https://files.catbox.moe/oq4swc.mp4",
  "https://files.catbox.moe/t9z8so.mp4"
];

// 🤖 Exact call words (no prefix)
const triggers = ["bot", "বট", "বটটা", "বটরে", "বটের"];

const cooldown = new Map();
const COOLDOWN_MS = 3000;

// 🔁 Sequential loop: 0 -> 1 -> ... -> 8 -> 0
let voiceIndex = 0;

function getNextVoiceUrl() {
  const nextUrl = voices[voiceIndex];
  voiceIndex = (voiceIndex + 1) % voices.length;
  return nextUrl;
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

async function convertToMp3(videoPath, audioPath) {
  let ffmpegBin = "ffmpeg";
  try {
    ffmpegBin = require("ffmpeg-static");
  } catch (_) {}

  await exec(
    ffmpegBin,
    ["-y", "-i", videoPath, "-vn", "-c:a", "libmp3lame", "-q:a", "4", audioPath],
    { timeout: 30000 }
  );
}

function isExactBotCall(rawText) {
  const cleaned = rawText
    .toLowerCase()
    .trim()
    .replace(/^[!.,?।"'`()\[\]{}:;/-]+|[!.,?।"'`()\[\]{}:;/-]+$/g, "");
  return triggers.includes(cleaned);
}

module.exports = {
  config: {
    name: "bot",
    aliases: ["botVoiceReply"],
    version: "2.5",
    author: "Hamim Developer",
    countDown: 3,
    role: 0,
    category: "fun"
  },

  onStart: async function () {},

  onChat: async function ({ event, message, api }) {
    try {
      if (!event?.body) return;

      const botId = api?.getCurrentUserID ? String(api.getCurrentUserID()) : null;
      const senderId = String(event.senderID);

      // ❌ Bot nijer message-e voice dibe na
      if (botId && senderId === botId) return;

      // ❌ Bot nijer reply-e kichu asleo voice dibe na
      const replySenderId = event.messageReply?.senderID
        ? String(event.messageReply.senderID)
        : null;
      if (botId && replySenderId === botId) return;

      // ✅ Shudhu bot / বট daklei trigger
      if (!isExactBotCall(event.body)) return;

      const now = Date.now();
      if (now - (cooldown.get(senderId) || 0) < COOLDOWN_MS) return;
      cooldown.set(senderId, now);

      const voiceUrl = getNextVoiceUrl();
      const cacheDir = path.join(__dirname, "cache");
      if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

      const unique = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const videoPath = path.join(cacheDir, `ego_${unique}.mp4`);
      const audioPath = path.join(cacheDir, `ego_${unique}.mp3`);
      let attachmentPath = videoPath;

      try {
        const response = await axios.get(voiceUrl, {
          responseType: "arraybuffer",
          timeout: 25000,
          maxContentLength: 15 * 1024 * 1024,
          headers: { "User-Agent": "Mozilla/5.0" }
        });

        fs.writeFileSync(videoPath, Buffer.from(response.data));

        try {
          await convertToMp3(videoPath, audioPath);
          if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 0) {
            attachmentPath = audioPath;
          }
        } catch (ffErr) {
          console.log("[EGO VOICE FFmpeg FALLBACK]", ffErr.message);
          attachmentPath = videoPath;
        }

        const replyToId = event.messageReply?.messageID || event.messageID;
        const stream = fs.createReadStream(attachmentPath);

        if (api && typeof api.sendMessage === "function") {
          await new Promise((resolve, reject) => {
            api.sendMessage(
              { attachment: stream },
              event.threadID,
              (err) => (err ? reject(err) : resolve()),
              replyToId
            );
          });
        } else {
          await message.reply({ attachment: stream });
        }
      } finally {
        setTimeout(() => {
          safeUnlink(videoPath);
          safeUnlink(audioPath);
        }, 15000);
      }
    } catch (error) {
      console.log("[EGO VOICE ERROR]", error.message);
    }
  }
};
