import prism from "prism-media";
import mp3 from "mp3-duration";
import { createReadStream, readFileSync } from "node:fs";
import { Readable } from "node:stream";
import AudioMixer from "audio-mixer";
import NanoTimer from "nanotimer";

import { Bot } from "./DiscordBot.ts";
import { Connection } from "./Connection.ts";
import { PlayTryResult } from "./VoiceAudioPlayer.ts";

/** See AudioPlayer.downloadTicket()/isCancelled(). */
export interface DownloadTicket {
    connection: Connection;
    stopEpoch: number;
}


export class AudioPlayer {
    bot: Bot;
    constructor(bot: Bot) {
        this.bot = bot;
    }

    mixRate = 10;
    sizePerBuffer = 48000 * 16 * 2 / 8 / this.mixRate;

    /**
     * @deprecated
     */
    _createAudioStream(soundFilePath: string) {
        const audioStream = createReadStream(soundFilePath);
        const transcoder = new prism.FFmpeg({
            args: [
                '-i', '-',
                '-f', 's16le',
                '-ar', '48000',
                '-ac', '2'
            ],
        });
        const opusEncoder = new prism.opus.Encoder({
            rate: 48000,
            channels: 2,
            frameSize: 960
        });

        audioStream.pipe(transcoder as any).pipe(opusEncoder);
      
        return opusEncoder;
    }

    /**
     * @deprecated
     */
    async _startSoundPlay(connection: Connection, soundFilePath: string, callback?: () => void): Promise<boolean> {
        let buffer = readFileSync(soundFilePath);
        let time = await mp3(buffer);

        let audioStream = new Readable();
        audioStream.push(buffer);
        audioStream.push(null);

        console.log(`Duration ${time} s`)

        const transcoder = new prism.FFmpeg({
            args: [
                '-i', '-',
                '-f', 's16le',
                '-ar', '48000',
                '-ac', '2'
            ],
        });

        var input = new AudioMixer.Input({
            channels: 2,
            sampleRate: 48000,
            volume: 100,
            bitDepth: 16,
            clearInterval: 250
        })
        
        audioStream.on('data', (chunk) => {
            transcoder.write(chunk);
        });

        let buff = transcoder.read(this.sizePerBuffer * 10) || Buffer.alloc(0);
        input.write(buff);
        
        
        let dataDoser = new NanoTimer();
        dataDoser.setInterval(() => {
            buff = transcoder.read(this.sizePerBuffer) || Buffer.alloc(0);
            input.write(buff);
            console.log(buff.length)
        }, "", 1000 / this.mixRate + 'm');

        setTimeout(() => {
            dataDoser.clearInterval();
            console.log("Callback")
            transcoder.emit("end");
            input.emit("end");
            if (callback) {
                callback();
            }
        }, time * 1000)

        return true;
    }

    /**
     * @deprecated
     * Mixed play sound
     */
    async _playSound(guildId: string, sound: string): Promise<boolean> {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return false;
        }
        await this._startSoundPlay(connection, `./storage/${sound}.mp3`, () => {
            console.log(`Sound ${sound} played`);
        })
        return true;
    }


    playSound(guildId: string, sound: string, isSong?: boolean): PlayTryResult {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return PlayTryResult.Error;
        }

        console.log(`Playing ${sound} to ${guildId}`);
        let path = this.bot.fileWorker.getFilePath(sound);
        console.log(`Sound path: ${path}`);
        if (isSong) {
            return connection.player.playSong(path);
        } else {
            return connection.player.playSound(path);
        }
    }

    skipSong(guildId: string) {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return false;
        }

        return connection.player.skipSong();
    }

    toggleLoop(guildId: string): boolean | null {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return null;
        }
        return connection.player.toggleLoop();
    }

    /**
     * Stop the music: current song, queue and loop are dropped and pipe mode
     * (random sounds) is cancelled, but the bot STAYS in the voice channel.
     * Use quit() to make it leave.
     */
    stop(guildId: string) {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return false;
        }

        this.cancelPipeMode(connection);
        connection.stopEpoch = (connection.stopEpoch ?? 0) + 1;
        connection.player.stop();
        return true;
    }

    /** Stop the music (see stop()) and disconnect the bot from the voice channel. */
    quit(guildId: string) {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return false;
        }

        this.stop(guildId);
        connection.connection.destroy();
        return true;
    }

    /**
     * Snapshot taken before a long download that will be played afterwards.
     * Hand it to isCancelled() when the download has finished.
     */
    downloadTicket(guildId: string): DownloadTicket | null {
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return null;
        }
        return { connection, stopEpoch: connection.stopEpoch ?? 0 };
    }

    /** True when a stop/quit (or a disconnect) happened since the ticket was issued. */
    isCancelled(ticket: DownloadTicket) {
        const current = this.bot.connections.get(ticket.connection.guildId);
        return current !== ticket.connection || (ticket.connection.stopEpoch ?? 0) !== ticket.stopEpoch;
    }

    private cancelPipeMode(connection: Connection) {
        if (connection.pipeMode) {
            clearTimeout(connection.pipeMode.timer);
            connection.pipeMode = undefined;
        }
    }

    /**
     * @deprecated
     */
    playSoundSampler(guildId: string, sound: string): boolean{
        let connection = this.bot.connections.get(guildId || "");
        if (!connection) {
            return false;
        }

        return true;
    }
}
