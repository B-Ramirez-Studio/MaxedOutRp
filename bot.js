const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID;
const SERVER_IP = process.env.SERVER_IP || "192.154.226.208";
const SERVER_PORT = process.env.SERVER_PORT || "30125";
const SERVER_NAME = process.env.SERVER_NAME || "MAXEDOUTRP";
const UPDATE_SECONDS = Number(process.env.UPDATE_SECONDS || 60);

let statusMessageId = null;

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function getServerStatus() {
  const dynamicUrl = `http://${SERVER_IP}:${SERVER_PORT}/dynamic.json`;
  const playersUrl = `http://${SERVER_IP}:${SERVER_PORT}/players.json`;

  try {
    const dynamic = await fetchJson(dynamicUrl);
    let players = [];

    try {
      players = await fetchJson(playersUrl);
    } catch {
      players = [];
    }

    return {
      online: true,
      clients: dynamic.clients ?? 0,
      maxClients: dynamic.sv_maxclients ?? "Unknown",
      hostname: dynamic.hostname || SERVER_NAME,
      players
    };
  } catch {
    return {
      online: false,
      clients: 0,
      maxClients: "Unknown",
      hostname: SERVER_NAME,
      players: []
    };
  }
}

async function updateStatus() {
  const channel = await client.channels.fetch(CHANNEL_ID);
  const status = await getServerStatus();

  const embed = new EmbedBuilder()
    .setTitle(`${SERVER_NAME} Server Status`)
    .setColor(status.online ? 0x00ff66 : 0xff0000)
    .addFields(
      {
        name: "Status",
        value: status.online ? "🟢 Online" : "🔴 Offline / Unreachable",
        inline: true
      },
      {
        name: "Players",
        value: `${status.clients}/${status.maxClients}`,
        inline: true
      },
      {
        name: "Direct Connect",
        value: `\`connect ${SERVER_IP}:${SERVER_PORT}\``,
        inline: false
      }
    )
    .setFooter({ text: `Updates every ${UPDATE_SECONDS} seconds` })
    .setTimestamp();

  if (status.online && status.players.length > 0) {
    const names = status.players
      .slice(0, 10)
      .map((p) => `• ${p.name}`)
      .join("\n");

    embed.addFields({
      name: "Players Online",
      value: names,
      inline: false
    });
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Join FiveM")
      .setStyle(ButtonStyle.Link)
      .setURL(`https://cfx.re/join/${SERVER_IP}:${SERVER_PORT}`)
  );

  if (statusMessageId) {
    try {
      const oldMessage = await channel.messages.fetch(statusMessageId);
      await oldMessage.edit({ embeds: [embed], components: [row] });
      return;
    } catch {
      statusMessageId = null;
    }
  }

  const msg = await channel.send({ embeds: [embed], components: [row] });
  statusMessageId = msg.id;
}

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);
  await updateStatus();
  setInterval(updateStatus, UPDATE_SECONDS * 1000);
});

client.login(TOKEN);
