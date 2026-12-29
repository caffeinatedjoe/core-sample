// Public device-flow defaults. Not secrets. Empty Settings fields mean these.

export const DEFAULT_GITHUB_CLIENT_ID = 'Ov23lizuhJTotSxVdYiS';
export const DEFAULT_GITHUB_RELAY = 'https://core-sample-github-relay.coffey-core-sample.workers.dev';

export function resolveGithubConfig({ clientId = '', relay = '' } = {}) {
  const id = typeof clientId === 'string' ? clientId.trim() : '';
  const url = typeof relay === 'string' ? relay.trim() : '';
  return {
    clientId: id || DEFAULT_GITHUB_CLIENT_ID,
    relay: url || DEFAULT_GITHUB_RELAY,
  };
}
