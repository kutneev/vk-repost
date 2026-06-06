# VK Repost

Small production-ready MVP service for autoposting text from a Telegram channel to a VK community and a personal LinkedIn profile.

The service receives Telegram channel updates through a webhook and publishes `channel_post.text` or `channel_post.caption` to VK with `wall.post` and to LinkedIn with the Posts API. Media files are intentionally not uploaded in this MVP.

## Requirements

- Node.js 18+
- Telegram bot added as an admin to the source channel
- VK token with permission to post to the target community wall
- LinkedIn OAuth access token with permission to publish posts for the authorized user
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
LINKEDIN_ACCESS_TOKEN=your_linkedin_access_token
LINKEDIN_AUTHOR_URN=urn:li:person:your_person_id
LINKEDIN_VERSION=202605
PORT=3000
```

`TELEGRAM_SECRET` is optional. If it is set, the service checks Telegram's `x-telegram-bot-api-secret-token` header.

`LINKEDIN_VERSION` defaults to `202605` if it is not set.

LinkedIn text posts are skipped when the text is longer than 3000 characters. VK publishing still runs for the same Telegram post.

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

## LinkedIn Manual Check

Use this request to verify that your LinkedIn token, author URN, and API version work before testing Telegram:

```bash
curl -i -X POST "https://api.linkedin.com/rest/posts" \
  -H "Authorization: Bearer <LINKEDIN_ACCESS_TOKEN>" \
  -H "LinkedIn-Version: 202605" \
  -H "X-Restli-Protocol-Version: 2.0.0" \
  -H "Content-Type: application/json" \
  --data '{
    "author": "urn:li:person:your_person_id",
    "commentary": "Manual LinkedIn API test post.",
    "visibility": "PUBLIC",
    "distribution": {
      "feedDistribution": "MAIN_FEED",
      "targetEntities": [],
      "thirdPartyDistributionChannels": []
    },
    "lifecycleState": "PUBLISHED",
    "isReshareDisabledByAuthor": false
  }'
```

A successful response should have HTTP status `201`. LinkedIn often returns the created post identifier in the `x-restli-id` or `location` response header.

## Deploy to Railway

1. Push this repository to GitHub.
2. Create a new Railway project from the GitHub repository.
3. Add environment variables in Railway:
   - `VK_TOKEN`
   - `VK_GROUP_ID=239229434`
   - `TELEGRAM_SECRET`
   - `LINKEDIN_ACCESS_TOKEN`
   - `LINKEDIN_AUTHOR_URN`
   - `LINKEDIN_VERSION=202605`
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
Test repost from Telegram to VK and LinkedIn.
```

Expected logs:

```text
posted to VK with post_id <id>
posted to LinkedIn with id <id>
```

Posts without text or caption are skipped and logged as `skipped empty post`.

## Troubleshooting

`401` from LinkedIn usually means `LINKEDIN_ACCESS_TOKEN` is missing, expired, malformed, or was issued for a different LinkedIn app.

`403` from LinkedIn usually means the token does not have the required publishing permission or the app/user is not allowed to publish through the Posts API.

`FIELD_LENGTH_TOO_LONG` means LinkedIn rejected the text length. The service skips LinkedIn automatically when text is longer than 3000 characters and logs `skipped LinkedIn: text too long`.

VK and LinkedIn publishing are independent. If one social network returns an error, the service logs it, still returns HTTP `200` to Telegram, and does not block the other social network.
