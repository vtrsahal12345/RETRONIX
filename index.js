const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
} = require("discord.js");

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId || !guildId) {
  console.error("Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID in environment variables.");
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Send a green RETRONIX announcement to one channel.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("Where to send the announcement")
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("message")
        .setDescription("Your announcement text")
        .setRequired(true)
        .setMaxLength(4000)
    ),

  new SlashCommandBuilder()
    .setName("announce-all")
    .setDescription("Send a green RETRONIX announcement to every text channel the bot can access.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(option =>
      option
        .setName("message")
        .setDescription("Your announcement text")
        .setRequired(true)
        .setMaxLength(4000)
    ),
].map(command => command.toJSON());

const rest = new REST({ version: "10" }).setToken(token);

async function registerCommands() {
  await rest.put(
    Routes.applicationGuildCommands(clientId, guildId),
    { body: commands }
  );
  console.log("RETRONIX slash commands registered.");
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once("ready", () => {
  console.log(`🟢 RETRONIX is online as ${client.user.tag}`);
});

function makeEmbed(message, sender) {
  return new EmbedBuilder()
    .setColor(0x22c55e)
    .setAuthor({ name: "RETRONIX OFFICIAL" })
    .setDescription(message)
    .setFooter({ text: `RETRONIX • Posted by ${sender}` })
    .setTimestamp();
}

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: "❌ Only server administrators can use this command.",
      ephemeral: true,
    });
  }

  const message = interaction.options.getString("message", true);
  const embed = makeEmbed(message, interaction.user.username);

  if (interaction.commandName === "announce") {
    const channel = interaction.options.getChannel("channel", true);

    if (!channel.isTextBased() || !channel.send) {
      return interaction.reply({
        content: "❌ Please choose a text channel.",
        ephemeral: true,
      });
    }

    try {
      await channel.send({ embeds: [embed] });
      return interaction.reply({
        content: `🟢 Announcement sent to ${channel}.`,
        ephemeral: true,
      });
    } catch (error) {
      console.error(error);
      return interaction.reply({
        content: "❌ I couldn't send there. Check that RETRONIX has View Channel, Send Messages, and Embed Links permissions.",
        ephemeral: true,
      });
    }
  }

  if (interaction.commandName === "announce-all") {
    await interaction.deferReply({ ephemeral: true });

    const channels = interaction.guild.channels.cache.filter(channel =>
      [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)
    );

    let sent = 0;
    let failed = 0;

    for (const channel of channels.values()) {
      try {
        const permissions = channel.permissionsFor(client.user);
        if (
          !permissions ||
          !permissions.has(PermissionFlagsBits.ViewChannel) ||
          !permissions.has(PermissionFlagsBits.SendMessages) ||
          !permissions.has(PermissionFlagsBits.EmbedLinks)
        ) {
          failed++;
          continue;
        }

        await channel.send({ embeds: [embed] });
        sent++;
      } catch (error) {
        console.error(`Could not send in #${channel.name}:`, error.message);
        failed++;
      }
    }

    return interaction.editReply(
      `🟢 RETRONIX announcement broadcast complete.\nSent: **${sent}** channels\nSkipped/failed: **${failed}** channels`
    );
  }
});

(async () => {
  try {
    await registerCommands();
    await client.login(token);
  } catch (error) {
    console.error("Bot startup failed:", error);
    process.exit(1);
  }
})();
