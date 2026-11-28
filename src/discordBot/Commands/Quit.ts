import { Command } from "../Command.ts";

/**
 * /quit — the "leave" counterpart of the Stop button: Stop only silences the
 * bot (it stays in the channel), /quit additionally disconnects it.
 */
export const Quit: Command = {
    name: "quit",
    description: "Stop playback and disconnect the bot from the voice channel",
    async run(client, interaction) {
        const left = this.player.quit(interaction.guildId || "");
        // editReply replaces the "thinking..." placeholder left by deferReply().
        await interaction.editReply({
            content: left
                ? "👋 Playback stopped, bot left the voice channel."
                : "❌ Not connected to a voice channel."
        })
    },
}
