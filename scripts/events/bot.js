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

// 🤖 Trigger words
const triggers = [
  "bot",
  "বট",
  "বটটা",
  "বটরে",
  "বটের"
];

const cooldown = new Map();

module.exports = {
  config: {
    name: "botVoiceReply",
    version: "2.0",
    author: "Hamim Developer",
    category: "fun"
  },

  onStart: async function () {},

  onChat: async function ({ event, message }) {
    try {
      if (!event.body || !event.isGroup) return;

      const text = event.body.toLowerCase().trim();
      const words = text.split(/[\s,!?।.]+/);

      if (!words.some(word => triggers.includes(word)))
        return;

      const id = event.senderID;
      const now = Date.now();

      if (now - (cooldown.get(id) || 0) < 3000)
        return;

      cooldown.set(id, now);

      // 🎲 Random Voice URL
      const voiceUrl =
        voices[Math.floor(Math.random() * voices.length)];

      const cacheDir = path.join(__dirname, "cache");

      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      const unique =
        `${Date.now()}_${Math.random().toString(36).slice(2)}`;

      const videoPath = path.join(
        cacheDir,
        `ego_${unique}.mp4`
      );

      const audioPath = path.join(
        cacheDir,
        `ego_${unique}.mp3`
      );

      try {
        // ⬇️ Download voice
        const response = await axios.get(voiceUrl, {
          responseType: "arraybuffer",
          timeout: 25000,
          maxContentLength: 15 * 1024 * 1024
        });

        fs.writeFileSync(videoPath, response.data);

        // 🎙️ MP4 থেকে Audio MP3
        await exec("ffmpeg", [
          "-y",
          "-i", videoPath,
          "-vn",
          "-c:a", "libmp3lame",
          "-q:a", "4",
          audioPath
        ], {
          timeout: 30000
        });

        // 📩 Voice Reply
        await message.reply({
          attachment: fs.createReadStream(audioPath)
        });

        console.log(
          "[EGO BOT] 🎙️ Random Voice Sent Successfully"
        );

      } finally {
        setTimeout(() => {
          if (fs.existsSync(videoPath))
            fs.unlinkSync(videoPath);

          if (fs.existsSync(audioPath))
            fs.unlinkSync(audioPath);
        }, 60000);
      }

    } catch (error) {
      console.log(
        "[EGO VOICE ERROR]",
        error.message
      );
    }
  }
};
