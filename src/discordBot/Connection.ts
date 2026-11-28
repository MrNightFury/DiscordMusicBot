import { AudioResource, VoiceConnection } from "@discordjs/voice";
import { SendableChannels, TextBasedChannel } from "discord.js";
import { VoiceAudioPlayer } from "./VoiceAudioPlayer.ts";


export interface PipeMode {
    sound: string,
    timer: NodeJS.Timeout
}

export interface Connection {
    guildId: string;
    player: VoiceAudioPlayer;
    connection: VoiceConnection;
    resource?: AudioResource;
    pipeMode?: PipeMode;
    aloneDisconnectTimer?: NodeJS.Timeout;
    lastCommandChannel?: SendableChannels;
    /**
     * Bumped by every stop/quit. Commands that download a track before playing
     * it compare the value they saw before the download with the current one:
     * a mismatch means the user pressed Stop while the download was running and
     * the finished download must not start playing.
     */
    stopEpoch?: number;
}
