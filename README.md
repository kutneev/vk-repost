# VK Repost

Small production-ready MVP service for autoposting text from a Telegram channel to a VK community.

The service receives Telegram channel updates through a webhook and publishes `channel_post.text` or `channel_post.caption` to VK with `wall.post`. Media files are intentionally not uploaded in this MVP.

## Requirements

- Node.js 18+
- Telegram bot added as an admin to the source channel
- VK token with permission to post to the target community wall
- Railway account for deployment

## Install

```bash
npm install
```

## Environment Variables

Create `.env` locally if you use an env loader or set variables in your shell/Railway:

```bash
VK_TOKEN=your_vk_access_token
VK_GROUP_ID=239229434
TELEGRAM_SECRET=your_random_telegram_webhook_secret
PORT=3000
```

`TELEGRAM_SECRET` is optional. If it is set, the service checks Telegram's `x-telegram-bot-api-secret-token` header.

## Run Locally

```bash
npm start
```

Healthcheck:

```bash
curl http://localhost:3000/
```

## Telegram Webhook

After deploying to Railway, replace the placeholders and set the webhook:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://<your-railway-domain>/telegram" \
  -d "secret_token=<TELEGRAM_SECRET>"
```

Check current webhook status:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
```

If you do not use `TELEGRAM_SECRET`, omit the `secret_token` parameter.

## Deploy to Railway

1. Push this repository to GitHub.
2. Create a new Railway project from the GitHub repository.
3. Add environment variables in Railway:
   - `VK_TOKEN`
   - `VK_GROUP_ID=239229434`
   - `TELEGRAM_SECRET`
   - `PORT` if needed, otherwise Railway will provide it automatically.
4. Deploy the service.
5. Set the Telegram webhook to `https://<your-railway-domain>/telegram`.

Railway will run:

```bash
npm install
npm start
```

## Test Post

Send a new text post to the Telegram channel where the bot is an admin:

```text
Test repost from Telegram to VK.
```

Expected logs:

```text
posted to VK with post_id <id>
```

Posts without text or caption are skipped and logged as `skipped empty post`.
