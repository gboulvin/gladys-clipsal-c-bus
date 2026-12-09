// -----------------------------------------------------------------------------
// Minimal client for C-Gate, the Clipsal server that exposes a C-Bus network.
//
// C-Gate listens on two TCP ports of the machine it runs on:
//   - the COMMAND port (20023): line-based requests, answers start with a
//     three-digit code (`200 OK`, `300 //P/254/56/1: level=255`, `4xx/5xx`
//     errors; a `-` after the code means "more lines follow");
//   - the EVENT port (20025): a stream of lines such as
//     `lighting on //HOME/254/56/3 #sourceunit=8 ...`, one per bus event.
// Everything stays on the local network: no cloud, no account.
// -----------------------------------------------------------------------------

import net from 'node:net';

export const LEVEL_MAX = 255;
const COMMAND_TIMEOUT_MS = 5000;
const RECONNECT_DELAY_MS = 5000;

/** C-Bus level (0-255) -> percent (0-100). */
export const levelToPercent = (level) => Math.round((level * 100) / LEVEL_MAX);

/** Percent (0-100) -> C-Bus level (0-255), clamped. */
export const percentToLevel = (percent) =>
  Math.round((Math.max(0, Math.min(100, percent)) * LEVEL_MAX) / 100);

/** Address of a group: `//PROJECT/NETWORK/APPLICATION/GROUP`. */
export const groupAddress = (config, group) =>
  `//${config.project}/${config.network}/${config.application}/${group}`;

/**
 * Parse a C-Gate event line. Resolves `{ group, level }` (level in 0-255) for
 * a lighting event, `null` for anything else.
 */
export function parseEvent(line) {
  const match = /^lighting\s+(on|off|ramp)\s+\/\/[^/\s]+\/\d+\/\d+\/(\d+)(?:\s+(\d+))?/i.exec(
    line.trim(),
  );
  if (!match) {
    return null;
  }
  const [, verb, group, level] = match;
  const action = verb.toLowerCase();
  if (action === 'on') {
    return { group: Number(group), level: LEVEL_MAX };
  }
  if (action === 'off') {
    return { group: Number(group), level: 0 };
  }
  return level === undefined ? null : { group: Number(group), level: Number(level) };
}

/** Extract the level of a `get ... level` answer, `null` when absent. */
export function parseLevel(answer) {
  const match = /level=(\d+)/.exec(answer);
  return match ? Number(match[1]) : null;
}

// Splits a socket stream into lines.
function lineReader(socket, onLine) {
  let buffer = '';
  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    buffer += chunk;
    let index = buffer.indexOf('\n');
    while (index !== -1) {
      onLine(buffer.slice(0, index).replace(/\r$/, ''));
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf('\n');
    }
  });
}

export class CGateClient {
  constructor(config, { logger, connect = net.createConnection } = {}) {
    this.config = config;
    this.logger = logger;
    this.connect = connect;
    this.socket = null;
    this.queue = Promise.resolve();
    this.eventSocket = null;
    this.stopped = false;
  }

  // Open the command connection and swallow the `201 Service ready` greeting.
  async ensureCommandSocket() {
    if (this.socket && !this.socket.destroyed) {
      return;
    }
    const socket = this.connect({ host: this.config.host, port: this.config.command_port });
    this.socket = socket;
    this.pending = null;
    this.lines = [];
    lineReader(socket, (line) => this.onCommandLine(line));
    socket.on('error', (err) => this.failPending(err));
    socket.on('close', () => this.failPending(new Error('C-Gate connection closed')));
    await this.readAnswer(COMMAND_TIMEOUT_MS);
  }

  onCommandLine(line) {
    this.lines.push(line);
    if (/^\d{3} /.test(line) && this.pending) {
      const { resolve } = this.pending;
      this.pending = null;
      const lines = this.lines;
      this.lines = [];
      resolve(lines);
    }
  }

  failPending(err) {
    if (this.pending) {
      const { reject } = this.pending;
      this.pending = null;
      reject(err);
    }
  }

  // Resolve the lines of the next complete answer.
  readAnswer(timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = null;
        this.socket?.destroy();
        reject(new Error('C-Gate did not answer in time'));
      }, timeoutMs);
      this.pending = {
        resolve: (lines) => {
          clearTimeout(timer);
          resolve(lines);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      };
    });
  }

  /**
   * Send one command and resolve the answer text. Commands are serialized on
   * the single connection. Rejects on a 4xx/5xx answer or a network error.
   */
  send(command) {
    const run = async () => {
      await this.ensureCommandSocket();
      const answer = this.readAnswer(COMMAND_TIMEOUT_MS);
      this.socket.write(`${command}\n`);
      const lines = await answer;
      const last = lines[lines.length - 1];
      if (Number(last.slice(0, 3)) >= 400) {
        throw new Error(`C-Gate refused "${command}": ${last}`);
      }
      return lines.join('\n');
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  /** Read the level of a group (0-255). */
  async getLevel(group) {
    const answer = await this.send(`get ${groupAddress(this.config, group)} level`);
    const level = parseLevel(answer);
    if (level === null) {
      throw new Error(`No level in the C-Gate answer for group ${group}`);
    }
    return level;
  }

  /** Set a group to a level (0-255), through a ramp (a dimmer) or on/off. */
  async setLevel(group, level, { dimmable = true } = {}) {
    const address = groupAddress(this.config, group);
    if (level <= 0) {
      return this.send(`off ${address}`);
    }
    if (level >= LEVEL_MAX || !dimmable) {
      return this.send(`on ${address}`);
    }
    return this.send(`ramp ${address} ${level} 0s`);
  }

  /**
   * Listen to the bus events. `onEvent({ group, level })` is called for every
   * lighting event of the configured network and application. Reconnects by
   * itself. Returns the function that stops everything.
   */
  startEvents(onEvent) {
    this.stopped = false;
    const prefix = `//${this.config.project}/${this.config.network}/${this.config.application}/`;
    const open = () => {
      if (this.stopped) {
        return;
      }
      const socket = this.connect({ host: this.config.host, port: this.config.event_port });
      this.eventSocket = socket;
      lineReader(socket, (line) => {
        const event = line.includes(prefix) ? parseEvent(line) : null;
        if (event) {
          onEvent(event);
        }
      });
      // 'close' always follows 'error': one reconnection path.
      socket.on('error', (err) => this.logger?.warn(`C-Gate event stream: ${err.message}`));
      socket.on('close', () => {
        if (!this.stopped) {
          this.timer = setTimeout(open, RECONNECT_DELAY_MS);
        }
      });
    };
    open();
    return () => this.close();
  }

  close() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.eventSocket?.destroy();
    this.socket?.destroy();
    this.eventSocket = null;
    this.socket = null;
  }
}
