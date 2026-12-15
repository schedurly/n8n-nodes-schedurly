import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes } from 'n8n-workflow';

import { pathSegment, schedurlyApiRequest } from '../Schedurly/GenericFunctions';

const TOLERANCE_SECONDS = 300;

interface WebhookState {
	webhookId?: string;
	webhookSecret?: string;
}

function sameEvents(a: unknown, b: string[]) {
	return Array.isArray(a) && a.length === b.length && b.every((event) => a.includes(event));
}

export function verifySignature(
	secret: string,
	id: string,
	timestamp: string,
	rawBody: string,
	signature: string,
	now = Date.now(),
) {
	if (!/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS)
		return false;
	const expected = `v1=${createHmac('sha256', secret).update(`${id}.${timestamp}.${rawBody}`).digest('hex')}`;
	const a = Buffer.from(expected);
	const b = Buffer.from(signature);
	return a.length === b.length && timingSafeEqual(a, b);
}

export class SchedurlyTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Schedurly Trigger',
		name: 'schedurlyTrigger',
		icon: { light: 'file:../../icons/schedurly.svg', dark: 'file:../../icons/schedurly.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when Schedurly publishes a post or a post fails',
		defaults: { name: 'Schedurly Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'schedurlyApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{
						name: 'Post Failed',
						value: 'post.failed',
						description: 'A post could not be published to a channel',
					},
					{
						name: 'Post Published',
						value: 'post.published',
						description: 'A post was published to a channel',
					},
				],
				default: ['post.published'],
				description: 'Each channel of a post sends its own event',
			},
			{
				displayName:
					'Use a key with webhooks:read and webhooks:write permissions. Schedurly sends events to public HTTPS URLs only. A local n8n needs a public HTTPS address, such as a tunnel, to receive them.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const state = this.getWorkflowStaticData('node') as WebhookState;
				const url = this.getNodeWebhookUrl('default') as string;
				const events = this.getNodeParameter('events') as string[];
				const response = await schedurlyApiRequest.call(this, 'GET', '/webhooks');
				const items = (response.items as IDataObject[]) ?? [];
				const urlHash = createHash('sha256').update(new URL(url).href).digest('hex');
				const matches = (item: IDataObject) => item.urlHash === urlHash || item.url === url;
				const current = items.find((item) => item.id === state.webhookId);
				if (current && matches(current) && current.enabled && sameEvents(current.events, events) && state.webhookSecret)
					return true;
				// The secret is shown only once, so an endpoint for this URL without a stored secret is replaced.
				for (const item of items.filter((entry) => matches(entry) || entry.id === state.webhookId))
					await schedurlyApiRequest.call(this, 'DELETE', `/webhooks/${pathSegment(item.id)}`);
				delete state.webhookId;
				delete state.webhookSecret;
				return false;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const state = this.getWorkflowStaticData('node') as WebhookState;
				const url = this.getNodeWebhookUrl('default') as string;
				const events = this.getNodeParameter('events') as string[];
				const response = await schedurlyApiRequest.call(this, 'POST', '/webhooks', { url, events });
				const item = response.item as IDataObject | undefined;
				if (!item?.id || typeof response.secret !== 'string')
					throw new NodeApiError(this.getNode(), response as never, {
						message: 'Schedurly did not return a webhook subscription',
					});
				state.webhookId = item.id as string;
				state.webhookSecret = response.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const state = this.getWorkflowStaticData('node') as WebhookState;
				if (state.webhookId) {
					try {
						await schedurlyApiRequest.call(this, 'DELETE', `/webhooks/${pathSegment(state.webhookId)}`);
					} catch (error) {
						// Already removed in Schedurly. Any other failure leaves the subscription in place.
						if ((error as NodeApiError).httpCode !== '404') return false;
					}
				}
				delete state.webhookId;
				delete state.webhookSecret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const state = this.getWorkflowStaticData('node') as WebhookState;
		const request = this.getRequestObject() as unknown as { rawBody?: Buffer; body: IDataObject };
		const headers = this.getHeaderData() as IDataObject;
		const id = String(headers['webhook-id'] ?? '');
		const timestamp = String(headers['webhook-timestamp'] ?? '');
		const signature = String(headers['webhook-signature'] ?? '');
		const rawBody = request.rawBody ? request.rawBody.toString('utf8') : JSON.stringify(request.body);

		if (!state.webhookSecret || !id || !verifySignature(state.webhookSecret, id, timestamp, rawBody, signature)) {
			const response = this.getResponseObject();
			response.status(401).send('Invalid signature').end();
			return { noWebhookResponse: true };
		}

		const events = this.getNodeParameter('events') as string[];
		const body = request.body;
		if (typeof body.type !== 'string' || !events.includes(body.type)) return {};
		return { workflowData: [this.helpers.returnJsonArray(body)] };
	}
}
