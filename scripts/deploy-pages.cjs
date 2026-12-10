// Use the exact ID returned by upload-pages-artifact. deploy-pages v5's name
// lookup can return no artifacts just after a successful upload (issue #451).
// Authentication and payload match the official Pages deployment action.
module.exports = async function deployPages({
  github, context, core, artifactId,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = Date.now,
  timeoutMs = 15 * 60 * 1000,
}) {
  if (!/^\d+$/.test(String(artifactId)) || Number(artifactId) <= 0 || !Number.isSafeInteger(Number(artifactId))) {
    throw new Error('The build did not return a valid Pages artifact ID.');
  }
  const repo = { owner: context.repo.owner, repo: context.repo.repo };
  const { data: artifact } = await github.rest.actions.getArtifact({ ...repo, artifact_id: Number(artifactId) });
  if (artifact.expired || artifact.workflow_run?.id !== context.runId) {
    throw new Error('Pages artifact is expired or belongs to a different workflow run.');
  }
  core.info(`Publishing artifact ${artifactId} (${artifact.size_in_bytes} bytes).`);
  const idToken = await core.getIDToken();
  // Never log the OIDC token or the deployment payload containing it.
  const { data: deployment } = await github.request('POST /repos/{owner}/{repo}/pages/deployments', {
    ...repo,
    artifact_id: Number(artifactId),
    pages_build_version: context.sha,
    oidc_token: idToken,
  });
  const deploymentId = deployment.id || context.sha;
  core.setOutput('page_url', deployment.page_url);
  core.info(`Pages deployment ${deploymentId} created.`);

  const started = now();
  let lastStatus = 'unknown';
  let consecutiveErrors = 0;
  const failureStates = new Set(['deployment_failed', 'deployment_content_failed', 'deployment_cancelled', 'deployment_lost']);
  try {
    while (now() - started < timeoutMs) {
      let result;
      try {
        result = await github.request('GET /repos/{owner}/{repo}/pages/deployments/{deployment_id}', {
          ...repo, deployment_id: deploymentId,
        });
        consecutiveErrors = 0;
      } catch (error) {
        if (![404, 429, 500, 502, 503, 504].includes(error.status) || ++consecutiveErrors >= 5) throw error;
        core.info(`Pages status temporarily unavailable (HTTP ${error.status}); retrying.`);
        await sleep(10000);
        continue;
      }
      lastStatus = result.data.status;
      core.info(`Pages status: ${lastStatus}`);
      if (lastStatus === 'succeed') {
        core.setOutput('status', 'succeed');
        return deployment.page_url;
      }
      if (failureStates.has(lastStatus)) {
        throw new Error(`GitHub Pages could not publish the website: ${lastStatus}. Check GitHub Pages service status and this deployment's logs.`);
      }
      await sleep(10000);
    }
    throw new Error(`GitHub Pages did not finish within 15 minutes (last status: ${lastStatus}). The app build and upload succeeded; publication is blocked in GitHub Pages.`);
  } catch (error) {
    // Release a stuck deployment so the next workflow is not left waiting for it.
    try {
      await github.request('POST /repos/{owner}/{repo}/pages/deployments/{deployment_id}/cancel', {
        ...repo, deployment_id: deploymentId,
      });
    } catch (cancelError) {
      core.warning(`Could not cancel Pages deployment ${deploymentId} (HTTP ${cancelError.status ?? 'unknown'}).`);
    }
    throw error;
  }
};
