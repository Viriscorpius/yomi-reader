const test = require('node:test');
const assert = require('node:assert/strict');
const deploy = require('./deploy-pages.cjs');

function fixture(statuses = ['deployment_queued', 'succeed']) {
  let time = 0;
  const requests = [], outputs = {}, logs = [];
  const args = {
    artifactId: '123456',
    context: { repo: { owner: 'reader', repo: 'yomi-reader' }, sha: 'commit-sha', runId: 42 },
    core: {
      async getIDToken() { return 'test-oidc-secret'; },
      info(message) { logs.push(message); }, warning(message) { logs.push(message); },
      setOutput(key, value) { outputs[key] = value; },
    },
    github: {
      rest: { actions: { async getArtifact({ artifact_id }) {
        assert.equal(artifact_id, 123456);
        return { data: { expired: false, workflow_run: { id: 42 }, size_in_bytes: 5000 } };
      } } },
      async request(route, payload) {
        requests.push({ route, payload });
        if (route === 'POST /repos/{owner}/{repo}/pages/deployments') {
          return { data: { id: 'deployment-123', page_url: 'https://reader.github.io/yomi-reader/' } };
        }
        if (route.startsWith('GET ')) {
          const status = statuses.length > 1 ? statuses.shift() : statuses[0];
          if (status instanceof Error) throw status;
          return { data: { status } };
        }
        return { data: {} };
      },
    },
    now: () => time,
    async sleep(ms) { time += ms; },
    timeoutMs: 30000,
  };
  return { args, requests, outputs, logs };
}

test('deploys the uploader ID without listing artifacts and waits for success', async () => {
  const f = fixture();
  assert.equal(await deploy(f.args), 'https://reader.github.io/yomi-reader/');
  assert.equal(f.requests[0].payload.artifact_id, 123456);
  assert.equal(f.requests[0].payload.oidc_token, 'test-oidc-secret');
  assert.equal(f.outputs.status, 'succeed');
  assert.ok(f.requests.every(({ route }) => !route.includes('artifacts')));
  assert.ok(f.logs.every((message) => !message.includes('test-oidc-secret')));
});

test('rejects missing IDs and artifacts from a different workflow before deploying', async () => {
  const f = fixture();
  await assert.rejects(deploy({ ...f.args, artifactId: '' }), /valid Pages artifact ID/);
  f.args.context.runId = 99;
  await assert.rejects(deploy(f.args), /different workflow run/);
  assert.equal(f.requests.length, 0);
});

test('retries temporary status errors without creating duplicate deployments', async () => {
  const f = fixture([Object.assign(new Error('temporary'), { status: 503 }), 'succeed']);
  await deploy(f.args);
  assert.equal(f.requests.filter(({ route }) => route === 'POST /repos/{owner}/{repo}/pages/deployments').length, 1);
});

test('reports terminal publication errors and cancels the deployment', async () => {
  const f = fixture(['deployment_content_failed']);
  await assert.rejects(deploy(f.args), /deployment_content_failed/);
  assert.ok(f.requests.at(-1).route.endsWith('/cancel'));
});

test('bounds stalled publishing and cancels it with a useful error', async () => {
  const f = fixture(['syncing_files']);
  await assert.rejects(deploy(f.args), /last status: syncing_files/);
  assert.ok(f.requests.at(-1).route.endsWith('/cancel'));
});
