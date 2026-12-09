import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {
  CGateClient,
  groupAddress,
  levelToPercent,
  parseEvent,
  parseLevel,
  percentToLevel,
} from '../src/cgate.js';
import { normalizeConfig } from '../src/config.js';

// A fake C-Gate on localhost: no external network involved.
async function startFakeCGate() {
  const received = [];
  const eventSockets = [];
  const commandServer = net.createServer((socket) => {
    socket.write('201 Service ready: Clipsal C-Gate Version: v2.11.0\r\n');
    socket.on('data', (chunk) => {
      for (const line of chunk.toString().split('\n').filter(Boolean)) {
        received.push(line);
        if (line.startsWith('get ')) {
          socket.write(`300 ${line.split(' ')[1]}: level=128\r\n`);
        } else if (line.includes('//BAD/')) {
          socket.write('401 Bad object or device ID\r\n');
        } else {
          socket.write('200 OK.\r\n');
        }
      }
    });
  });
  const eventServer = net.createServer((socket) => eventSockets.push(socket));
  await Promise.all(
    [commandServer, eventServer].map(
      (s) => new Promise((resolve) => s.listen(0, '127.0.0.1', resolve)),
    ),
  );
  return {
    received,
    eventSockets,
    config: normalizeConfig({
      host: '127.0.0.1',
      command_port: commandServer.address().port,
      event_port: eventServer.address().port,
    }),
    close: () => {
      eventSockets.forEach((s) => s.destroy());
      commandServer.close();
      eventServer.close();
    },
  };
}

test('level conversions round-trip between 0-255 and percent', () => {
  assert.equal(levelToPercent(255), 100);
  assert.equal(levelToPercent(0), 0);
  assert.equal(percentToLevel(100), 255);
  assert.equal(percentToLevel(50), 128);
  assert.equal(percentToLevel(150), 255, 'clamped');
});

test('parseEvent understands lighting events and ignores the rest', () => {
  assert.deepEqual(parseEvent('lighting on //HOME/254/56/3  #sourceunit=8'), {
    group: 3,
    level: 255,
  });
  assert.deepEqual(parseEvent('lighting off //HOME/254/56/3'), { group: 3, level: 0 });
  assert.deepEqual(parseEvent('lighting ramp //HOME/254/56/4 128 4'), { group: 4, level: 128 });
  assert.equal(parseEvent('trigger event //HOME/254/202/1 5'), null);
  assert.equal(parseLevel('300 //HOME/254/56/1: level=200'), 200);
  assert.equal(parseLevel('200 OK'), null);
});

test('commands go to C-Gate: get, on, off, ramp, and refusals reject', async () => {
  const server = await startFakeCGate();
  const client = new CGateClient(server.config);
  try {
    assert.equal(await client.getLevel(1), 128);
    await client.setLevel(1, 255);
    await client.setLevel(1, 0);
    await client.setLevel(1, 100);
    await client.setLevel(2, 100, { dimmable: false });
    assert.deepEqual(server.received, [
      `get ${groupAddress(server.config, 1)} level`,
      'on //HOME/254/56/1',
      'off //HOME/254/56/1',
      'ramp //HOME/254/56/1 100 0s',
      'on //HOME/254/56/2',
    ]);
    const bad = new CGateClient({ ...server.config, project: 'BAD' });
    await assert.rejects(bad.setLevel(1, 255), /refused/);
    bad.close();
  } finally {
    client.close();
    server.close();
  }
});

test('events of the event port reach the callback', async () => {
  const server = await startFakeCGate();
  const client = new CGateClient(server.config);
  const events = [];
  const stop = client.startEvents((event) => events.push(event));
  try {
    while (server.eventSockets.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    server.eventSockets[0].write('lighting on //HOME/254/56/7 #sourceunit=1\n');
    server.eventSockets[0].write('lighting on //HOME/254/203/9\n');
    server.eventSockets[0].write('lighting off //HOME/254/56/7\n');
    while (events.length < 2) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.deepEqual(events, [
      { group: 7, level: 255 },
      { group: 7, level: 0 },
    ]);
  } finally {
    stop();
    server.close();
  }
});

test('an unreachable C-Gate rejects the command', async () => {
  const client = new CGateClient(normalizeConfig({ command_port: 1 }));
  await assert.rejects(client.getLevel(1));
  client.close();
});
