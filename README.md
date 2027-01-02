# @schedurly/n8n-nodes-schedurly

Schedule and publish social media posts from your n8n workflows with [Schedurly](https://schedurly.com). Save drafts, schedule posts to any connected channel, upload images and videos, read channel analytics, and start workflows when a post publishes or fails.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger](#trigger) · [Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

On n8n Cloud, open the nodes panel, search for **Schedurly** and install it.

On a self-hosted n8n, go to **Settings > Community Nodes**, select **Install**, and enter `@schedurly/n8n-nodes-schedurly`. See the n8n [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) for details.

## Credentials

The nodes use a Schedurly API key. API access requires an active Schedurly plan.

1. In Schedurly, open **API & integrations**.
2. Create an API key and copy it. Schedurly shows it once.
3. In n8n, create a **Schedurly API** credential and paste the key.

A key acts in the workspace where you created it. To post from another workspace, create a key while that workspace is selected.

## Operations

### Post

- **Create:** save a draft, or schedule a post to one or more channels. Add a media ID, platform settings for YouTube, Pinterest, Instagram and TikTok, and per-channel settings such as the Discord or Slack channel. Choosing **Schedule** publishes at the time you set. A time without an offset uses the workflow timezone.
- **Get:** a post with its publishing status and the published URL for each channel.
- **Get Many:** your drafts and scheduled posts, newest first.
- **Cancel:** cancel a draft or scheduled post before publishing starts. A post already published on a social platform is not deleted.

Every create request carries an idempotency key. If n8n retries an item in the same execution, Schedurly returns the original post instead of creating a second one. Set your own key under **Additional Fields** to make repeats safe across executions, for example the ID of the record that started the workflow.

### Media

- **Upload:** upload an image (JPEG, PNG or WebP, up to 20 MB) or a video (MP4 or MOV, up to your plan limit) from a binary field. Videos need their duration in seconds. The output `id` is the media ID for **Post > Create**.
- **Get Many:** images and videos in your media library.

### Channel

- **Get Many:** your connected social accounts and their IDs.
- **Get Publishing Options:** the settings a channel needs before you post to it, such as YouTube privacy, TikTok consent, or the Discord and Slack channels you can post in.
- **Get Pinterest Boards:** board IDs for a connected Pinterest account.
- **Get Analytics:** performance metrics for the last 7, 30 or 90 days, where the platform supports it.

### Account

- **Get:** your plan and the permissions of the API key.

## Trigger

**Schedurly Trigger** starts a workflow when a post is published to a channel, when it fails, or both. A post to three channels sends three events.

When you activate the workflow, the node registers its webhook URL with Schedurly and stores the signing secret in the workflow. Each request is checked with an HMAC-SHA256 signature and a five-minute timestamp window, and requests that fail the check are rejected. Deactivating the workflow removes the webhook from Schedurly.

The trigger needs an API key that can write posts. A read-only key cannot register or remove the webhook.

Example event:

```json
{
	"id": "stable-delivery-id",
	"type": "post.published",
	"createdAt": "2026-12-05T12:00:00.000Z",
	"data": {
		"postId": "publishing-log-id",
		"status": "published",
		"channelId": "connected-account-id",
		"platform": "x",
		"postUrl": "https://x.com/example/status/123"
	}
}
```

Schedurly delivers to public HTTPS URLs on port 443. n8n Cloud works as is. A self-hosted n8n needs a public HTTPS address, such as a reverse proxy or tunnel, with `WEBHOOK_URL` set to it. Each workspace can have up to five webhooks, and every active Schedurly Trigger uses one.

## Example workflows

**Schedule a post from a new spreadsheet row**

1. **Google Sheets Trigger:** a row is added with text, an image URL and a publish time.
2. **HTTP Request:** download the image as binary data.
3. **Schedurly > Media > Upload:** upload the image.
4. **Schedurly > Post > Create:** choose your channels, set **Text** to the row's text, **Mode** to **Schedule**, **Publish At** to the row's time, and **Media ID** to `{{ $json.id }}`.

**Share every published post in Slack**

1. **Schedurly Trigger:** event **Post Published**.
2. **Slack > Send Message:** `New post on {{ $json.data.platform }}: {{ $json.data.postUrl }}`.

**Get alerted when a post fails**

1. **Schedurly Trigger:** event **Post Failed**.
2. **Gmail > Send:** include `{{ $json.data.platform }}` and `{{ $json.data.postId }}`, then check the channel connection in Schedurly.

## Compatibility

The node uses the host's `n8n-workflow` peer. Its npm package has no runtime dependencies.

For local development, use Node.js 24 and pnpm 11.25.0. The workspace pins apply only to the development tools. Run these checks from the repository root.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm audit --audit-level low
pnpm run lint
pnpm run build
pnpm test
```

## Resources

- [Schedurly](https://schedurly.com)
- [Schedurly for n8n](https://schedurly.com/integrations/n8n)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## License

[MIT](LICENSE.md)
