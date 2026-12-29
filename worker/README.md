# GitHub device-flow relay

This Worker forwards two GitHub URLs and nothing else:

- `https://github.com/login/device/code`
- `https://github.com/login/oauth/access_token`

It has no client secret and it does not log requests. Browsers on `https://joecoffey.me` are the only allowed origin. A local page is rejected.

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

`wrangler deploy` prints the Worker URL, like `https://core-sample-github-relay.<account>.workers.dev`. Core Sample ships with the public relay and client id already set. You only need Settings → GitHub → Advanced if you deploy your own Worker or OAuth app. Do not add a path to the relay origin.

The OAuth app's client secret is not used. Do not put it in `wrangler.toml` or in the app.

## GitHub OAuth app

GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.

- Application name: `Core Sample`
- Homepage URL: `https://joecoffey.me/core-sample/`
- Authorization callback URL: `https://joecoffey.me/core-sample/`

The device flow does not open the callback. GitHub still requires one. After creating the app, enable **Enable Device Flow**. Leave the client secret where GitHub shows it.

In the installed app: Notes → GitHub → Connect. Sign-in uses the built-in client id and relay unless you set overrides under Advanced.
