import express from 'express';

const app = express();
const port = process.env.PORT || 3000;
const vkToken = process.env.VK_TOKEN;
const vkGroupId = process.env.VK_GROUP_ID;
const telegramSecret = process.env.TELEGRAM_SECRET;
const linkedInAccessToken = process.env.LINKEDIN_ACCESS_TOKEN;
const linkedInAuthorUrn = process.env.LINKEDIN_AUTHOR_URN;
const linkedInVersion = process.env.LINKEDIN_VERSION || '202605';
const vkApiVersion = '5.199';
const linkedInMaxTextLength = 3000;

app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.type('text/plain').send('OK');
});

app.post('/telegram', async (req, res) => {
  try {
    if (telegramSecret) {
      const receivedSecret = req.get('x-telegram-bot-api-secret-token');

      if (receivedSecret !== telegramSecret) {
        console.error('Telegram secret mismatch');
        return res.sendStatus(200);
      }
    }

    const update = req.body;
    const post = update?.channel_post;

    if (!post) {
      console.log('skipped non-channel update');
      return res.sendStatus(200);
    }

    const text = cleanText(post.text || post.caption || '');

    if (!text) {
      console.log('skipped empty post', { message_id: post.message_id });
      return res.sendStatus(200);
    }

    try {
      await postToVk({
        text,
        messageId: post.message_id
      });
    } catch (error) {
      console.error('VK API error', error);
    }

    try {
      await postToLinkedIn({ text });
    } catch (error) {
      console.error('LinkedIn API error', error);
    }
  } catch (error) {
    console.error('Telegram webhook error', error);
  }

  res.sendStatus(200);
});

app.use((error, req, res, next) => {
  console.error('Request error', error);

  if (req.path === '/telegram') {
    return res.sendStatus(200);
  }

  next(error);
});

if (process.argv[1] === new URL(import.meta.url).pathname) {
  app.listen(port, () => {
    console.log(`VK repost service listening on port ${port}`);
  });
}

function cleanText(value) {
  return value
    .replace(/[ \t]+$/gm, '')
    .trim();
}

async function postToVk({ text, messageId }) {
  if (!vkToken || !vkGroupId) {
    throw new Error('VK_TOKEN and VK_GROUP_ID are required');
  }

  const params = new URLSearchParams({
    access_token: vkToken,
    v: vkApiVersion,
    owner_id: `-${vkGroupId}`,
    from_group: '1',
    message: text,
    guid: `tg_channel_post_${messageId}`
  });

  const response = await fetch('https://api.vk.com/method/wall.post', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded'
    },
    body: params
  });

  const payload = await response.json();

  if (!response.ok || payload.error) {
    console.error('VK API error', payload.error || payload);
    return;
  }

  console.log('posted to VK with post_id', payload.response?.post_id);
}

async function postToLinkedIn({ text }) {
  if (text.length > linkedInMaxTextLength) {
    console.log('skipped LinkedIn: text too long', { length: text.length });
    return;
  }

  if (!linkedInAccessToken || !linkedInAuthorUrn) {
    throw new Error('LINKEDIN_ACCESS_TOKEN and LINKEDIN_AUTHOR_URN are required');
  }

  const response = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${linkedInAccessToken}`,
      'LinkedIn-Version': linkedInVersion,
      'X-Restli-Protocol-Version': '2.0.0',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      author: linkedInAuthorUrn,
      commentary: text,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: []
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false
    })
  });

  const responseText = await response.text();
  const postId = response.headers.get('x-restli-id') || response.headers.get('location');
  const payload = parseJson(responseText);

  if (response.status !== 201) {
    console.error('LinkedIn API error', {
      status: response.status,
      body: payload || responseText
    });
    return;
  }

  console.log('posted to LinkedIn with id', postId || payload?.id || payload);
}

function parseJson(value) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export { app, cleanText, postToLinkedIn, postToVk };
