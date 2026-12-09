import { createHash } from 'node:crypto';
import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { accountOperations } from './descriptions/AccountDescription';
import { channelFields, channelOperations } from './descriptions/ChannelDescription';
import { mediaFields, mediaOperations } from './descriptions/MediaDescription';
import { postFields, postOperations } from './descriptions/PostDescription';
import {
	pathSegment,
	schedurlyApiRequest,
	schedurlyApiRequestAllItems,
	toScheduleDate,
} from './GenericFunctions';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{16,128}$/;
const FILE_TYPES: Record<string, string> = {
	'image/jpeg': 'image/jpeg',
	'image/jpg': 'image/jpeg',
	'image/png': 'image/png',
	'image/webp': 'image/webp',
	'video/mp4': 'video/mp4',
	'video/quicktime': 'video/quicktime',
};

function parseJson(this: IExecuteFunctions, value: unknown, label: string, itemIndex: number) {
	if (value && typeof value === 'object') return value as IDataObject;
	if (typeof value !== 'string' || value.trim() === '') return {};
	try {
		const parsed: unknown = JSON.parse(value);
		if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as IDataObject;
	} catch {
		// Reported below with the field name.
	}
	throw new NodeOperationError(this.getNode(), `${label} must be a JSON object`, { itemIndex });
}

function requireId(this: IExecuteFunctions, value: string, label: string, itemIndex: number) {
	const id = value.trim();
	if (!OBJECT_ID.test(id))
		throw new NodeOperationError(this.getNode(), `${label} must be a 24-character Schedurly ID`, {
			itemIndex,
		});
	return id;
}

export class Schedurly implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Schedurly',
		name: 'schedurly',
		icon: { light: 'file:../../icons/schedurly.svg', dark: 'file:../../icons/schedurly.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Schedule and publish social media posts with Schedurly',
		defaults: { name: 'Schedurly' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'schedurlyApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Channel', value: 'channel' },
					{ name: 'Media', value: 'media' },
					{ name: 'Post', value: 'post' },
				],
				default: 'post',
			},
			...accountOperations,
			...channelOperations,
			...channelFields,
			...mediaOperations,
			...mediaFields,
			...postOperations,
			...postFields,
		],
	};

	methods = {
		loadOptions: {
			async getChannels(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const response = await schedurlyApiRequest.call(this, 'GET', '/channels');
				return ((response.channels as IDataObject[]) ?? []).map((channel) => ({
					name: `${channel.name as string} (${channel.platform as string})`,
					value: channel.id as string,
					description: channel.status ? `Status: ${channel.status as string}` : undefined,
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject | IDataObject[] = {};

				if (resource === 'account') {
					result = await schedurlyApiRequest.call(this, 'GET', '/account');
				} else if (resource === 'channel') {
					if (operation === 'getAll') {
						const response = await schedurlyApiRequest.call(this, 'GET', '/channels');
						result = (response.channels as IDataObject[]) ?? [];
					} else {
						const channelId = requireId.call(
							this,
							this.getNodeParameter('channelId', i) as string,
							'Channel',
							i,
						);
						if (operation === 'getOptions') {
							result = {
								channelId,
								...(await schedurlyApiRequest.call(this, 'GET', `/channels/${channelId}/options`)),
							};
						} else if (operation === 'getAnalytics') {
							const range = this.getNodeParameter('range', i) as number;
							result = {
								channelId,
								range,
								...(await schedurlyApiRequest.call(
									this,
									'GET',
									`/channels/${channelId}/analytics`,
									undefined,
									{ range },
								)),
							};
						} else if (operation === 'getBoards') {
							const response = await schedurlyApiRequest.call(
								this,
								'GET',
								`/channels/${channelId}/boards`,
							);
							const boards = Array.isArray(response)
								? (response as IDataObject[])
								: (response.boards as IDataObject[] | undefined) ??
									(response.items as IDataObject[] | undefined);
							result = boards ?? response;
						}
					}
				} else if (resource === 'media') {
					if (operation === 'getAll') {
						const returnAll = this.getNodeParameter('returnAll', i) as boolean;
						const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
						result = await schedurlyApiRequestAllItems.call(this, '/media', 'media', limit);
					} else if (operation === 'upload') {
						result = await uploadMedia.call(this, i);
					}
				} else if (resource === 'post') {
					if (operation === 'create') {
						result = await createPost.call(this, i);
					} else if (operation === 'get') {
						const postId = requireId.call(this, this.getNodeParameter('postId', i) as string, 'Post ID', i);
						result = await schedurlyApiRequest.call(this, 'GET', `/posts/${postId}`);
					} else if (operation === 'getAll') {
						const returnAll = this.getNodeParameter('returnAll', i) as boolean;
						const limit = returnAll ? undefined : (this.getNodeParameter('limit', i) as number);
						result = await schedurlyApiRequestAllItems.call(this, '/posts', 'posts', limit);
					} else if (operation === 'cancel') {
						const postId = requireId.call(this, this.getNodeParameter('postId', i) as string, 'Post ID', i);
						result = { postId, ...(await schedurlyApiRequest.call(this, 'DELETE', `/posts/${postId}`)) };
					}
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(result),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw error instanceof NodeApiError || error instanceof NodeOperationError
					? error
					: new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

async function createPost(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const channelIds = (this.getNodeParameter('channelIds', i) as string[]).map((id) =>
		requireId.call(this, String(id), 'Channel', i),
	);
	if (!channelIds.length)
		throw new NodeOperationError(this.getNode(), 'Choose at least one channel', { itemIndex: i });
	const content = this.getNodeParameter('content', i, '') as string;
	const mode = this.getNodeParameter('mode', i) as string;
	const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
	const platform = this.getNodeParameter('platformSettings', i, {}) as IDataObject;
	const channelSettings = this.getNodeParameter('channelSettings.channel', i, []) as IDataObject[];

	const body: IDataObject = { content, channelIds };
	if (mode === 'schedule') {
		const raw = this.getNodeParameter('scheduleDate', i) as string;
		const scheduleDate = toScheduleDate(String(raw ?? ''), this.getTimezone());
		if (!scheduleDate)
			throw new NodeOperationError(this.getNode(), 'Publish At must be a valid date and time', {
				itemIndex: i,
			});
		// Choosing Schedule is the explicit instruction to publish at this time.
		body.scheduleDate = scheduleDate;
		body.confirmPublish = true;
	}
	if (additional.mediaId) body.mediaId = requireId.call(this, String(additional.mediaId), 'Media ID', i);
	if (additional.draftId) body.draftId = requireId.call(this, String(additional.draftId), 'Draft ID', i);

	const perPlatform: IDataObject = {};
	if (platform.youtube) perPlatform.youtube = platform.youtube as IDataObject;
	if (platform.pinterest) perPlatform.pinterest = platform.pinterest as IDataObject;
	if (platform.instagram) perPlatform.instagram = platform.instagram as IDataObject;
	if (platform.tiktok)
		perPlatform.tiktok = parseJson.call(this, (platform.tiktok as IDataObject).settings, 'TikTok settings', i);
	if (Object.keys(perPlatform).length) body.perPlatform = perPlatform;

	if (channelSettings.length) {
		const socialSettings: IDataObject = {};
		for (const entry of channelSettings) {
			const channelId = requireId.call(this, String(entry.channelId ?? ''), 'Channel Settings channel', i);
			socialSettings[channelId] = parseJson.call(this, entry.settings, 'Channel settings', i);
		}
		body.socialSettings = socialSettings;
	}

	let key = String(additional.idempotencyKey ?? '').trim();
	if (key && !IDEMPOTENCY_KEY.test(key))
		throw new NodeOperationError(
			this.getNode(),
			'Idempotency Key must be 16 to 128 letters, numbers, hyphens or underscores',
			{ itemIndex: i },
		);
	// A retry of the same execution and item reuses its key, so it never creates a second post.
	if (!key)
		key = createHash('sha256')
			.update(`${this.getExecutionId()}:${this.getNode().id}:${i}`)
			.digest('hex');

	const response = await schedurlyApiRequest.call(this, 'POST', '/posts', body, undefined, {
		'Idempotency-Key': key,
	});
	return (response.post as IDataObject) ?? response;
}

async function uploadMedia(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const property = this.getNodeParameter('binaryPropertyName', i) as string;
	const options = this.getNodeParameter('options', i, {}) as IDataObject;
	const binary = this.helpers.assertBinaryData(i, property);
	const buffer = await this.helpers.getBinaryDataBuffer(i, property);
	const fileType = FILE_TYPES[(binary.mimeType ?? '').toLowerCase()];
	if (!fileType)
		throw new NodeOperationError(
			this.getNode(),
			`Schedurly accepts JPEG, PNG, WebP, MP4 and MOV files. This file is ${binary.mimeType || 'an unknown type'}.`,
			{ itemIndex: i },
		);
	const fileName = String(options.fileName || binary.fileName || `upload.${fileType.split('/')[1]}`).slice(0, 200);
	const input: IDataObject = {
		fileName,
		fileType,
		fileSize: buffer.length,
		checksum: createHash('sha256').update(buffer).digest('base64'),
	};
	if (fileType.startsWith('video/')) {
		const duration = this.getNodeParameter('duration', i) as number;
		if (!duration || duration <= 0)
			throw new NodeOperationError(this.getNode(), 'Enter the video duration in seconds', {
				itemIndex: i,
			});
		input.duration = duration;
	}
	if (options.width) input.width = options.width;
	if (options.height) input.height = options.height;

	const upload = await schedurlyApiRequest.call(this, 'POST', '/media/uploads', input);
	try {
		await this.helpers.httpRequest({
			method: 'PUT',
			url: upload.uploadUrl as string,
			headers: upload.headers as IDataObject,
			body: buffer,
			json: false,
		});
	} catch (error) {
		throw new NodeApiError(this.getNode(), { message: (error as Error).message }, {
			message: 'Could not upload the file to Schedurly storage',
			itemIndex: i,
		});
	}
	const completed = await schedurlyApiRequest.call(
		this,
		'POST',
		`/media/uploads/${pathSegment(upload.uploadId)}/complete`,
	);
	return (completed.media as IDataObject) ?? completed;
}
