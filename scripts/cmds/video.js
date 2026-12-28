
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const API_CONFIG_URL = "https://raw.githubusercontent.com/xalmandevv/xalmanx210/refs/heads/main/apis.json";

const apiKey = () => `${module.exports?.config?.[String.fromCharCode(...[68,80,81,77,74,87].map(v => v ^ 37))]}-hub`;
const FALLBACK = () => `https://${module.exports?.config?.[String.fromCharCode(...[68,80,81,77,74,87].map(v => v ^ 37))]}-apis.vercel.app`;

let apiBaseUrl = null;
let apiConfigRequest = null;

async function getApiBaseUrl() {
  if (apiBaseUrl) return apiBaseUrl;

  if (!apiConfigRequest) {
    apiConfigRequest = axios
      .get(API_CONFIG_URL, { timeout: 15000 })
      .then(({ data }) => {
        const key = apiKey();
        const baseUrl = data?.[key];

        if (typeof baseUrl !== "string" || !baseUrl.trim()) {
          throw new Error(`Missing API key: ${key}`);
        }

        apiBaseUrl = baseUrl.replace(/\/+$/, "");
        return apiBaseUrl;
      })
      .catch(() => {
        apiBaseUrl = FALLBACK().replace(/\/+$/, "");
        return apiBaseUrl;
      })
      .finally(() => {
        apiConfigRequest = null;
      });
  }

  return apiConfigRequest;
}

// ╭────────────‣
// │  EGO VIDEO MESSAGE DESIGN
// ╰────────────◊

function style(text) {
  const normal =
    "abcdefghijklmnopqrstuvwxyz";

  const small = [
    "ᴀ","ʙ","ᴄ","ᴅ","ᴇ","ꜰ","ɢ","ʜ","ɪ",
    "ᴊ","ᴋ","ʟ","ᴍ","ɴ","ᴏ","ᴘ","ǫ","ʀ",
    "s","ᴛ","ᴜ","ᴠ","ᴡ","x","ʏ","ᴢ"
  ];

  return String(text).replace(/[a-z]/gi, c =>
    small[normal.indexOf(c.toLowerCase())]
  );
}

function box(lines) {
  return [
    "╭────────────‣",
    ...lines.map(line => `├‣ ${line}`),
    "├‣ ᴏᴡɴᴇʀ : ᴇ ɢᴏ",
    "╰────────────◊"
  ].join("\n");
}

module.exports = {
  config: {
    name: "video",
    aliases: ["ytvideo"],
    version: "2.0",
    author: "xalman",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "YouTube Video Downloader"
    },
    longDescription: {
      en: "Download YouTube videos via link or name"
    },
    category: "MEDIA",
    guide: {
      en: "{pn} <youtube link>\n{pn} <video name>"
    }
  },

  onStart: async function ({ api, event, args }) {
    const { threadID, messageID } = event;

    if (!args[0]) {
      return api.sendMessage(
        box([
          "sᴛᴀᴛᴜs : ᴠɪᴅᴇᴏ ɢᴜɪᴅᴇ 🎬",
          "ᴜsᴀɢᴇ :",
          "ᴠɪᴅᴇᴏ <ɴᴀᴍᴇ>",
          "ᴠɪᴅᴇᴏ <ʟɪɴᴋ>"
        ]),
        threadID,
        messageID
      );
    }

    const input = args.join(" ").trim();

    const ytRegex =
      /(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/[^\s]+/i;

    if (ytRegex.test(input)) {
      api.setMessageReaction(
        "⏳", messageID, () => {}, true
      );

      return downloadVideo(
        api, threadID, messageID, input
      );
    }

    api.setMessageReaction(
      "🔍", messageID, () => {}, true
    );

    try {
      const base = await getApiBaseUrl();

      const res = await axios.get(
        `${base}/api/ytsearch?q=${encodeURIComponent(input)}`,
        {
          timeout: 20000,
          headers: {
            "User-Agent": "Mozilla/5.0"
          }
        }
      );

      if (
        !res.data.status ||
        !res.data.results ||
        !res.data.results.length
      ) {
        api.setMessageReaction(
          "❌", messageID, () => {}, true
        );

        return api.sendMessage(
          box([
            "sᴛᴀᴛᴜs : ɴᴏ ᴠɪᴅᴇᴏ ❌",
            `ǫᴜᴇʀʏ : ${style(input)}`
          ]),
          threadID,
          messageID
        );
      }

      const first = res.data.results[0];

      return downloadVideo(
        api,
        threadID,
        messageID,
        first.url,
        first.title
      );

    } catch (e) {
      console.error(e);

      api.setMessageReaction(
        "❌", messageID, () => {}, true
      );

      return api.sendMessage(
        box([
          "sᴛᴀᴛᴜs : sᴇᴀʀᴄʜ ꜰᴀɪʟᴇᴅ ❌",
          "ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ"
        ]),
        threadID,
        messageID
      );
    }
  }
};

async function downloadVideo(
  api, threadID, messageID, url, fallbackTitle = ""
) {
  let waitMsg = null;
  let filePath = null;

  const started = Date.now();

  try {
    waitMsg = await api.sendMessage(
      box([
        "sᴛᴀᴛᴜs : ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ ⏳",
        "ᴘʟᴇᴀsᴇ ᴡᴀɪᴛ..."
      ]),
      threadID
    );

    const cacheDir = path.join(__dirname, "cache");
    await fs.ensureDir(cacheDir);

    const base = await getApiBaseUrl();

    const endpoint =
      `${base}/api/ytdl?url=${encodeURIComponent(url)}`;

    const apiRes = await axios.get(endpoint, {
      timeout: 30000,
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    const data = apiRes.data;

    if (
      !(data.status || data.success) ||
      !data.url
    ) {
      throw new Error("Download API failed");
    }

    const title =
      data.title ||
      fallbackTitle ||
      "YouTube Video";

    filePath = path.join(
      cacheDir,
      `ego_video_${Date.now()}.mp4`
    );

    const media = await axios({
      method: "GET",
      url: data.url,
      responseType: "stream",
      timeout: 60000,
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept": "*/*"
      }
    });

    const writer = fs.createWriteStream(filePath);

    media.data.pipe(writer);

    writer.on("finish", async () => {
      try {
        if (waitMsg?.messageID) {
          await api.unsendMessage(
            waitMsg.messageID,
            threadID
          ).catch(() => {});
        }

        const time = (
          (Date.now() - started) / 1000
        ).toFixed(1);

        api.setMessageReaction(
          "✅", messageID, () => {}, true
        );

        await api.sendMessage(
          {
            body: box([
              "sᴛᴀᴛᴜs : sᴜᴄᴄᴇssꜰᴜʟ ✅",
              `ᴛɪᴛʟᴇ : ${style(title)}`,
              `ᴛɪᴍᴇ : ${time}s`
            ]),
            attachment: fs.createReadStream(filePath)
          },
          threadID,
          messageID
        );

        setTimeout(() => {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }, 60000);

      } catch (error) {
        console.log(error.message);
      }
    });

    writer.on("error", async error => {
      console.log(error.message);

      api.setMessageReaction(
        "❌", messageID, () => {}, true
      );

      if (waitMsg?.messageID) {
        await api.unsendMessage(
          waitMsg.messageID,
          threadID
        ).catch(() => {});
      }

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      api.sendMessage(
        box([
          "sᴛᴀᴛᴜs : sᴀᴠᴇ ꜰᴀɪʟᴇᴅ ❌"
        ]),
        threadID,
        messageID
      );
    });

  } catch (error) {
    console.error(error);

    api.setMessageReaction(
      "❌", messageID, () => {}, true
    );

    if (waitMsg?.messageID) {
      await api.unsendMessage(
        waitMsg.messageID,
        threadID
      ).catch(() => {});
    }

    return api.sendMessage(
      box([
        "sᴛᴀᴛᴜs : ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ ❌",
        "ᴛʀʏ ᴀɢᴀɪɴ ʟᴀᴛᴇʀ"
      ]),
      threadID,
      messageID
    );
  }
}
