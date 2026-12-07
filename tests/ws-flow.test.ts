import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import WebSocket from 'ws';
import type { RoomPublicState, ServerEvent } from '../src/shared/types';

let portCounter = 3411;

interface RunningServer {
  port: number;
  child: ChildProcess;
  stop: () => Promise<void>;
}

async function startServer(env: Record<string, string> = {}): Promise<RunningServer> {
  const port = portCounter++;
  const child = spawn('node', ['--import', 'tsx', 'server.ts'], {
    cwd: new URL('..', import.meta.url).pathname,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      SANKARV_PHASE_MS: '60000',
      SANKARV_BOT_DELAY_MS: '80',
      GEMINI_API_KEY: '',
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const deadline = Date.now() + 20000;
  for (;;) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error(`server on ${port} did not start`);
    await new Promise((r) => setTimeout(r, 200));
  }
  return {
    port,
    child,
    stop: async () => {
      child.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 300));
      child.kill('SIGKILL');
    },
  };
}

class TestClient {
  ws: WebSocket;
  state: RoomPublicState | null = null;
  playerId: string | null = null;
  token: string | null = null;
  errors: string[] = [];
  closed = false;
  closeCode: number | null = null;

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (data) => {
      const event = JSON.parse(data.toString()) as ServerEvent;
      if (event.type === 'session:joined') {
        this.state = event.state;
        this.playerId = event.playerId;
        this.token = event.reconnectToken;
      } else if (event.type === 'room:state') {
        this.state = event.state;
      } else if (event.type === 'error') {
        this.errors.push(event.message);
      }
    });
    ws.on('close', (code) => {
      this.closed = true;
      this.closeCode = code;
    });
  }

  static async connect(port: number): Promise<TestClient> {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    return new TestClient(ws);
  }

  send(payload: unknown): void {
    this.ws.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
  }

  async waitFor(predicate: () => boolean, label: string, timeoutMs = 15000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (predicate()) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`timeout waiting for ${label}; phase=${this.state?.phase} round=${this.state?.round} errors=${this.errors.join(' | ')}`);
  }

  async waitPhase(phase: string, timeoutMs = 15000): Promise<void> {
    await this.waitFor(() => this.state?.phase === phase, `phase ${phase}`, timeoutMs);
  }

  close(): void {
    this.ws.terminate();
  }
}

async function createRoom(port: number, name: string): Promise<TestClient> {
  const client = await TestClient.connect(port);
  client.send({ type: 'room:create', playerName: name });
  await client.waitFor(() => client.state !== null, 'room created');
  return client;
}

async function joinRoom(port: number, code: string, name: string): Promise<TestClient> {
  const client = await TestClient.connect(port);
  client.send({ type: 'room:join', roomCode: code, playerName: name });
  await client.waitFor(() => client.state !== null, 'room joined');
  return client;
}

async function startFastGame(host: TestClient): Promise<void> {
  host.send({ type: 'room:set_engine', engine: 'fast' });
  host.send({ type: 'game:start' });
  await host.waitPhase('BRIEFING');
}

test('full 4-client game reaches resolution and rematch keeps cumulative scores', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  const code = host.state!.code;
  const guests = [
    await joinRoom(server.port, code, 'سارة'),
    await joinRoom(server.port, code, 'كريم'),
    await joinRoom(server.port, code, 'منى'),
  ];
  const clients = [host, ...guests];
  await host.waitFor(() => host.state!.players.filter((p) => !p.isBot).length === 4, '4 humans seated');

  await startFastGame(host);
  for (const c of clients) c.send({ type: 'game:ready_investigate' });
  await host.waitPhase('INVESTIGATION');

  for (let round = 1; round <= 6; round++) {
    for (const c of clients) {
      const clue = c.state!.caseData!.clues.find((cl) => !cl.locked && cl.discoveredById === null);
      if (clue) {
        c.send({ type: 'clue:inspect', clueId: clue.id });
        await c.waitFor(
          () => c.state!.caseData!.clues.find((cl) => cl.id === clue.id)?.detail !== null,
          'clue detail visible'
        );
        c.send({ type: 'clue:share', clueId: clue.id });
      }
      const suspect = c.state!.caseData!.suspects[0];
      c.send({
        type: 'suspect:interrogate',
        suspectId: suspect.id,
        question: suspect.suggestedQuestions[0],
        presetIndex: 0,
      });
    }
    host.send({ type: 'chat:send', text: `جولة ${round}: شاركوا الأدلة` });
    for (const c of clients) c.send({ type: 'round:ready_advance' });
    if (round < 6) {
      await host.waitFor(() => host.state!.round === round + 1, `round ${round + 1}`);
    }
  }

  await host.waitPhase('ACCUSATION');
  const suspectId = host.state!.caseData!.suspects[0].id;
  const weapon = host.state!.caseData!.candidateWeapons[0];
  const motive = host.state!.caseData!.candidateMotives[0];
  for (const c of clients) c.send({ type: 'game:accuse', culpritId: suspectId, weapon, motive });

  await host.waitPhase('RESOLUTION');
  const resolution = host.state!.resolution!;
  assert.equal(resolution.playerResults.length, 4);
  assert.ok(resolution.awards.length >= 1, 'awards exist');
  assert.equal(resolution.timeline.length, 7, '6 twists + final truth');
  assert.ok(
    resolution.playerResults.some((r) => r.breakdown.discovery > 0),
    'discovery points awarded'
  );
  assert.ok(
    resolution.playerResults.some((r) => r.totalScore > 0),
    'cumulative scores recorded'
  );

  host.send({ type: 'game:play_again' });
  await host.waitPhase('BRIEFING');
  assert.ok(
    host.state!.players.some((p) => p.totalScore > 0),
    'cumulative scores survive rematch'
  );
  for (const c of clients) c.close();
});

test('solo human with bots completes a full game', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المحقق المنفرد');
  assert.equal(host.state!.players.filter((p) => p.isBot).length, 3, 'bots fill seats');

  await startFastGame(host);
  host.send({ type: 'game:ready_investigate' });
  await host.waitPhase('INVESTIGATION');

  for (let round = 1; round <= 6; round++) {
    await new Promise((r) => setTimeout(r, 500)); // let bots act
    host.send({ type: 'round:ready_advance' });
    if (round < 6) {
      await host.waitFor(() => host.state!.round === round + 1, `round ${round + 1}`, 20000);
    }
  }
  await host.waitPhase('ACCUSATION', 20000);
  const suspectId = host.state!.caseData!.suspects[0].id;
  host.send({
    type: 'game:accuse',
    culpritId: suspectId,
    weapon: host.state!.caseData!.candidateWeapons[0],
    motive: host.state!.caseData!.candidateMotives[0],
  });
  await host.waitPhase('RESOLUTION', 20000);
  assert.equal(host.state!.resolution!.playerResults.length, 4);
  assert.ok(
    host.state!.resolution!.playerResults.some((r) => r.isBot && r.breakdown.discovery > 0),
    'bots discovered clues'
  );
  host.close();
});

test('rematch generates a completely fresh story: no shared suspect names, new victim', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المحقق المنفرد');

  async function playFullGame(): Promise<{ names: string[]; victim: string; title: string }> {
    await host.waitPhase('BRIEFING');
    const briefing = host.state!.caseData!;
    const snapshot = {
      names: briefing.suspects.map((s) => s.name),
      victim: briefing.victimName,
      title: briefing.title,
    };
    host.send({ type: 'game:ready_investigate' });
    await host.waitPhase('INVESTIGATION');
    for (let round = 1; round <= 6; round++) {
      await new Promise((r) => setTimeout(r, 400)); // let bots act
      host.send({ type: 'round:ready_advance' });
      if (round < 6) {
        await host.waitFor(() => host.state!.round === round + 1, `round ${round + 1}`, 20000);
      }
    }
    await host.waitPhase('ACCUSATION', 20000);
    host.send({
      type: 'game:accuse',
      culpritId: host.state!.caseData!.suspects[0].id,
      weapon: host.state!.caseData!.candidateWeapons[0],
      motive: host.state!.caseData!.candidateMotives[0],
    });
    await host.waitPhase('RESOLUTION', 20000);
    return snapshot;
  }

  await startFastGame(host);
  const first = await playFullGame();
  host.send({ type: 'game:play_again' });
  const second = await playFullGame();

  const shared = second.names.filter((n) => first.names.includes(n));
  assert.deepEqual(shared, [], `rematch reuses suspect names: ${shared.join('، ')}`);
  assert.notEqual(second.victim, first.victim, 'rematch reuses the victim');
  assert.notDeepEqual(
    [...second.names].sort(),
    [...first.names].sort(),
    'rematch reuses the suspect name set',
  );
  host.close();
});

test('disconnect of the last unready player does not stall the phase', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  host.send({ type: 'room:set_bots', enabled: false });
  const guest = await joinRoom(server.port, host.state!.code, 'الضيف');
  await startFastGame(host);
  host.send({ type: 'game:ready_investigate' });
  await new Promise((r) => setTimeout(r, 200));
  guest.close(); // last unready player leaves
  await host.waitPhase('INVESTIGATION', 5000);
  host.close();
});

test('phase timer auto-advances when nobody readies up', async (t) => {
  const server = await startServer({ SANKARV_PHASE_MS: '2500' });
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  await startFastGame(host);
  await host.waitPhase('INVESTIGATION', 8000);
  host.close();
});

test('malformed messages get Arabic errors and never crash the server', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  host.send({ type: 'chat:send' }); // missing text (crashed the old server)
  host.send({ type: 'suspect:interrogate', suspectId: 'suspect-1' }); // missing question
  host.send('this is not json');
  host.send({ type: 'totally:unknown' });
  await host.waitFor(() => host.errors.length >= 4, 'four Arabic errors');
  const health = await fetch(`http://127.0.0.1:${server.port}/api/health`);
  assert.equal(health.ok, true, 'server still alive');
  host.send({ type: 'chat:send', text: 'رسالة صالحة بعد الأخطاء' });
  await host.waitFor(
    () => host.state!.chat.some((m) => m.text.includes('رسالة صالحة')),
    'valid chat still works'
  );
  host.close();
});

test('reconnect hijack is rejected; legitimate reconnect rotates the token', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  const guest = await joinRoom(server.port, host.state!.code, 'الضيف');
  const guestId = guest.playerId!;
  const guestToken = guest.token!;

  const attacker = await TestClient.connect(server.port);
  attacker.send({
    type: 'room:reconnect',
    roomCode: host.state!.code,
    playerId: guestId,
    reconnectToken: 'forged-token',
  });
  await attacker.waitFor(() => attacker.errors.length >= 1, 'hijack rejected');
  assert.ok(attacker.errors[0].includes('تعذر استعادة'));
  attacker.close();

  // Legitimate reconnect: guest drops and returns with the secret token.
  guest.close();
  await new Promise((r) => setTimeout(r, 300));
  const returning = await TestClient.connect(server.port);
  returning.send({
    type: 'room:reconnect',
    roomCode: host.state!.code,
    playerId: guestId,
    reconnectToken: guestToken,
  });
  await returning.waitFor(() => returning.playerId === guestId, 'reconnect accepted');
  assert.notEqual(returning.token, guestToken, 'token rotated');

  // The old token no longer works.
  const stale = await TestClient.connect(server.port);
  stale.send({
    type: 'room:reconnect',
    roomCode: host.state!.code,
    playerId: guestId,
    reconnectToken: guestToken,
  });
  await stale.waitFor(() => stale.errors.length >= 1, 'stale token rejected');
  stale.close();
  returning.close();
  host.close();
});

test('future clues leak no titles, hints, or details in round 1 payloads', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  await startFastGame(host);
  host.send({ type: 'game:ready_investigate' });
  await host.waitPhase('INVESTIGATION');
  const future = host.state!.caseData!.clues.filter((c) => c.roundAvailable > 1);
  assert.ok(future.length >= 12);
  for (const clue of future) {
    assert.equal(clue.locked, true);
    assert.equal(clue.title, 'دليل لم يُكشف بعد');
    assert.equal(clue.detail, null);
  }
  host.close();
});

test('accusations are validated and locked once submitted', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  host.send({ type: 'room:set_bots', enabled: false });
  const guest = await joinRoom(server.port, host.state!.code, 'الضيف');
  await startFastGame(host);
  host.send({ type: 'game:force_advance' }); // -> INVESTIGATION
  await host.waitPhase('INVESTIGATION');
  for (let i = 0; i < 6; i++) {
    host.send({ type: 'game:force_advance' });
    await new Promise((r) => setTimeout(r, 150));
  }
  await host.waitPhase('ACCUSATION');

  const weapon = host.state!.caseData!.candidateWeapons[0];
  const motive = host.state!.caseData!.candidateMotives[0];
  host.send({ type: 'game:accuse', culpritId: 'suspect-999', weapon, motive });
  await host.waitFor(() => host.errors.length >= 1, 'invalid accusation rejected');
  assert.equal(host.state!.players.find((p) => p.id === host.playerId)!.hasAccused, false);

  const first = host.state!.caseData!.suspects[0].id;
  const second = host.state!.caseData!.suspects[1].id;
  host.send({ type: 'game:accuse', culpritId: first, weapon, motive });
  await host.waitFor(
    () => host.state!.players.find((p) => p.id === host.playerId)!.hasAccused,
    'first accusation locked in'
  );
  host.send({ type: 'game:accuse', culpritId: second, weapon, motive });
  await host.waitFor(() => host.errors.length >= 2, 'overwrite rejected');

  guest.send({ type: 'game:accuse', culpritId: first, weapon, motive });
  await host.waitPhase('RESOLUTION');
  const hostResult = host.state!.resolution!.playerResults.find((r) => r.playerId === host.playerId)!;
  assert.equal(hostResult.accusation.culpritId, first, 'first accusation stands');
  host.close();
  guest.close();
});

test('oversized payload closes only the offending connection', async (t) => {
  const server = await startServer();
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  host.send('x'.repeat(200_000));
  await host.waitFor(() => host.closed, 'oversized connection closed', 5000);
  const health = await fetch(`http://127.0.0.1:${server.port}/api/health`);
  assert.equal(health.ok, true, 'server still alive');
  const fresh = await createRoom(server.port, 'محقق جديد');
  assert.ok(fresh.state!.code.length === 6);
  fresh.close();
});

async function waitAiFailure(client: TestClient, attempts = 1): Promise<void> {
  await client.waitFor(
    () =>
      client.state!.aiFailure !== null &&
      client.state!.aiFailure.attempts >= attempts &&
      !client.state!.isGenerating,
    `aiFailure decision state (attempts >= ${attempts})`,
    90000
  );
}

test('AI failure awaits host decision: no auto fast switch, retry fails again, approval starts fast search', { timeout: 240000 }, async (t) => {
  const server = await startServer({ GEMINI_API_KEY: 'dummy-invalid-key-for-fallback-test' });
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  const guest = await joinRoom(server.port, host.state!.code, 'ضيفة');
  await host.waitFor(
    () => host.state!.players.filter((p) => !p.isBot).length === 2,
    'two humans seated'
  );

  host.send({ type: 'game:start' }); // engine defaults to ai
  await waitAiFailure(host);

  // The game must NOT have started and the engine must NOT have switched.
  assert.equal(host.state!.phase, 'LOBBY');
  assert.equal(host.state!.caseData, null);
  assert.equal(host.state!.caseEngine, 'ai');
  assert.equal(host.state!.aiFailure!.canRetry, true);
  assert.equal(host.state!.aiFailure!.source, 'start');
  assert.ok(host.state!.aiFailure!.message.length > 5, 'Arabic reason present');
  assert.ok(
    !host.state!.aiFailure!.message.includes('dummy-invalid-key'),
    'no raw provider/key material in the message'
  );
  // Non-host players see the pending decision too.
  await guest.waitFor(() => guest.state!.aiFailure !== null, 'guest sees pending decision');
  assert.equal(guest.state!.phase, 'LOBBY');

  // Non-host retry/approve attempts are rejected by the server.
  const guestErrorsBefore = guest.errors.length;
  guest.send({ type: 'game:retry_ai_generation' });
  guest.send({ type: 'game:approve_fast_search' });
  await guest.waitFor(() => guest.errors.length >= guestErrorsBefore + 2, 'non-host decisions rejected');
  assert.ok(host.state!.aiFailure, 'decision still pending after non-host attempts');
  assert.equal(host.state!.caseEngine, 'ai');

  // Plain start cannot bypass the decision.
  const hostErrorsBefore = host.errors.length;
  host.send({ type: 'game:start' });
  await host.waitFor(() => host.errors.length > hostErrorsBefore, 'start blocked during decision');
  assert.equal(host.state!.phase, 'LOBBY');

  // Host retry re-runs AI generation and lands back in the decision state.
  host.send({ type: 'game:retry_ai_generation' });
  await waitAiFailure(host, 2);
  assert.equal(host.state!.phase, 'LOBBY');
  assert.equal(host.state!.caseEngine, 'ai');
  assert.equal(host.state!.caseData, null);

  // Only explicit approval switches to fast search and starts the game.
  host.send({ type: 'game:approve_fast_search' });
  await host.waitPhase('BRIEFING', 30000);
  assert.equal(host.state!.caseEngine, 'fast');
  assert.equal(host.state!.aiFailure, null);
  assert.ok(host.state!.caseData, 'procedural case generated after approval');
  assert.ok(
    host.state!.notice?.includes('البحث السريع'),
    `approval notice present: ${host.state!.notice}`
  );
  host.close();
  guest.close();
});

test('starting AI without a configured key surfaces the decision message instead of switching engines', { timeout: 60000 }, async (t) => {
  const server = await startServer(); // GEMINI_API_KEY is empty by default
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  host.send({ type: 'game:start' }); // engine defaults to ai, no key configured
  await waitAiFailure(host);
  assert.equal(host.state!.phase, 'LOBBY');
  assert.equal(host.state!.caseEngine, 'ai');
  assert.ok(
    host.state!.aiFailure!.message.includes('مفتاح'),
    `no-key reason: ${host.state!.aiFailure!.message}`
  );
  host.send({ type: 'game:approve_fast_search' });
  await host.waitPhase('BRIEFING', 30000);
  assert.equal(host.state!.caseEngine, 'fast');
  host.close();
});

test('host migration during a pending AI decision lets the new host approve fast search', { timeout: 180000 }, async (t) => {
  const server = await startServer({ GEMINI_API_KEY: 'dummy-invalid-key-for-fallback-test' });
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  const guest = await joinRoom(server.port, host.state!.code, 'الوريثة');
  await host.waitFor(
    () => host.state!.players.filter((p) => !p.isBot).length === 2,
    'two humans seated'
  );
  host.send({ type: 'game:start' });
  await waitAiFailure(host);

  host.close();
  await guest.waitFor(
    () => guest.state!.players.find((p) => p.id === guest.playerId)?.isHost === true,
    'guest inherited host seat',
    10000
  );
  assert.ok(guest.state!.aiFailure, 'decision state survives host migration');

  guest.send({ type: 'game:approve_fast_search' });
  await guest.waitPhase('BRIEFING', 30000);
  assert.equal(guest.state!.caseEngine, 'fast');
  assert.equal(guest.state!.aiFailure, null);
  guest.close();
});

test('AI failure on rematch awaits host decision instead of auto-switching', { timeout: 180000 }, async (t) => {
  const server = await startServer({ GEMINI_API_KEY: 'dummy-invalid-key-for-fallback-test' });
  t.after(() => server.stop());
  const host = await createRoom(server.port, 'المضيف');
  const guest = await joinRoom(server.port, host.state!.code, 'ضيفة');
  const clients = [host, guest];
  await host.waitFor(
    () => host.state!.players.filter((p) => !p.isBot).length === 2,
    'two humans seated'
  );

  // Play a quick fast game to resolution.
  await startFastGame(host);
  for (const c of clients) c.send({ type: 'game:ready_investigate' });
  await host.waitPhase('INVESTIGATION');
  for (let round = 1; round <= 6; round++) {
    for (const c of clients) c.send({ type: 'round:ready_advance' });
    if (round < 6) {
      await host.waitFor(() => host.state!.round === round + 1, `round ${round + 1}`);
    }
  }
  await host.waitPhase('ACCUSATION');
  const suspectId = host.state!.caseData!.suspects[0].id;
  const weapon = host.state!.caseData!.candidateWeapons[0];
  const motive = host.state!.caseData!.candidateMotives[0];
  for (const c of clients) c.send({ type: 'game:accuse', culpritId: suspectId, weapon, motive });
  await host.waitPhase('RESOLUTION');

  // Rematch with AI creative generation: failure must park in the decision
  // state on the resolution screen, keeping the previous results visible.
  host.send({ type: 'room:set_engine', engine: 'ai' });
  host.send({ type: 'game:play_again' });
  await waitAiFailure(host);
  assert.equal(host.state!.phase, 'RESOLUTION');
  assert.equal(host.state!.aiFailure!.source, 'rematch');
  assert.equal(host.state!.caseEngine, 'ai');
  assert.ok(host.state!.resolution, 'previous resolution still visible during decision');

  host.send({ type: 'game:approve_fast_search' });
  await host.waitPhase('BRIEFING', 30000);
  assert.equal(host.state!.caseEngine, 'fast');
  assert.equal(host.state!.aiFailure, null);
  assert.ok(host.state!.caseData, 'new procedural case after approval');
  host.close();
  guest.close();
});
