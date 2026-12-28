
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const API_CONFIG_URL = "https://raw.githubusercontent.com/xalmandevv/xalmanx210/refs/heads/main/apis.json";

const apiKey = () =>
  `${module.exports?.config?.[
    String.fromCharCode(
      ...[68,80,81,77,74,87].map(v => v ^ 37)
    )
  ]}-hub`;

const FALLBACK = () =>
  `https://${module.exports?.config?.[
    String.fromCharCode(
      ...[68,80,81,77,74,87].map(v => v ^ 37)
    )
  ]}-apis.vercel.app`;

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

        if (
          typeof baseUrl !== "string" ||
          !baseUrl.trim()
        ) {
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

module.exports = {
  config: {
    name: "s",
    version: "5.0",
    author: "xalman",
    countDown: 5,
    role: 0,
    shortDescription: "Search and auto download MP3",
    longDescription: "Search songs and download first result",
    category: "MEDIA",
    guide: "{p}s <song name or YouTube link>"
  },

  onStart: async function ({ api, event, args }) {
    const {
      threadID,
      messageID,
      messageReply
    } = event;

    let query = args.join(" ");

    if (messageReply?.body) {
      const match = messageReply.body.match(
        /(https?:\/\/[^\s]+)/
      );

      if (match?.[0]?.includes("youtu")) {
        const base =
          `${await getApiBaseUrl()}/api`;

        return downloadAudio(
          api, threadID, messageID,
          match[0], base
        );
      }
    }

    if (!query) {
      return api.sendMessage(
        "❌ Please provide a song name or YouTube link.",
        threadID,
        messageID
      );
    }

    try {
      const BASE_URL =
        `${await getApiBaseUrl()}/api`;

      if (query.includes("youtu")) {
        return downloadAudio(
          api, threadID, messageID,
          query, BASE_URL
        );
      }

      const { data } = await axios.get(
        `${BASE_URL}/ytsearch?q=${encodeURIComponent(query)}`
      );

      const results = data.results;

      if (!results || results.length === 0) {
        return api.sendMessage(
          "❌ No songs found.",
          threadID,
          messageID
        );
      }

      const first = results[0];

      return downloadAudio(
        api,
        threadID,
        messageID,
        first.url,
        BASE_URL,
        first.duration
      );

    } catch (err) {
      console.log(err);

      return api.sendMessage(
        "⚠️ Search failed.",
        threadID,
        messageID
      );
    }
  }
};

async function downloadAudio(
  api,
  threadID,
  messageID,
  url,
  baseUrl,
  duration = "N/A"
) {
  let waitMsg;
  let tempFilePath = null;

  try {
    waitMsg = await api.sendMessage(
      "⏳ Processing Eɢᴏ Pʀᴏᴄᴇssɪɴɢ Aᴜᴅɪᴏ ...",
      threadID
    );

    const { data } = await axios.get(
      `${baseUrl}/ytmp3?url=${encodeURIComponent(url)}`
    );

    if (!data.success || !data.url) {
      try {
        await api.unsendMessage(
          waitMsg.messageID, threadID
        );
      } catch {}

      return api.sendMessage(
        "❌ Failed to download audio.",
        threadID,
        messageID
      );
    }

    const response = await axios({
      url: data.url,
      method: "GET",
      responseType: "arraybuffer"
    });

    tempFilePath = path.join(
      __dirname,
      `temp_${Date.now()}.mp3`
    );

    fs.writeFileSync(
      tempFilePath,
      response.data
    );

    try {
      await api.unsendMessage(
        waitMsg.messageID, threadID
      );
    } catch {}

    return api.sendMessage(
      {
        body:
          `🎵 ${data.title || "Unknown"}\n` +
          `👤 ${data.author || "Unknown"}\n` +
          `⏱️ ${duration}`,
        attachment: fs.createReadStream(tempFilePath)
      },
      threadID,
      err => {
        if (
          tempFilePath &&
          fs.existsSync(tempFilePath)
        ) {
          try {
            fs.unlinkSync(tempFilePath);
          } catch {}
        }

        if (err) {
          return api.sendMessage(
            "⚠️ Failed to send audio.",
            threadID,
            messageID
          );
        }
      },
      messageID
    );

  } catch (err) {
    console.log(err);

    if (
      tempFilePath &&
      fs.existsSync(tempFilePath)
    ) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch {}
    }

    if (waitMsg?.messageID) {
      try {
        await api.unsendMessage(
          waitMsg.messageID, threadID
        );
      } catch {}
    }

    return api.sendMessage(
      "⚠️ Failed to process audio. The file might be too large.",
      threadID,
      messageID
    );
  }
}
