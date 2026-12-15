import type { INodeProperties } from 'n8n-workflow';

export const postOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['post'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				description: 'Cancel a draft or scheduled post before publishing starts',
				action: 'Cancel a post',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Save a draft or schedule a post',
				action: 'Create a post',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a post and its publishing results',
				action: 'Get a post',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many drafts and scheduled posts',
				action: 'Get many posts',
			},
		],
		default: 'create',
	},
];

const create = { show: { resource: ['post'], operation: ['create'] } };

export const postFields: INodeProperties[] = [
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		placeholder: '6751f0c2a1b2c3d4e5f60718',
		displayOptions: { show: { resource: ['post'], operation: ['cancel', 'get'] } },
	},
	{
		displayName: 'Channel Names or IDs',
		name: 'channelIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getChannels' },
		required: true,
		default: [],
		description:
			'Connected accounts to post to. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		displayOptions: create,
	},
	{
		displayName: 'Text',
		name: 'content',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		placeholder: 'Our spring collection is live',
		description: 'The post text. Up to 10,000 characters.',
		displayOptions: create,
	},
	{
		displayName: 'Mode',
		name: 'mode',
		type: 'options',
		options: [
			{
				name: 'Save as Draft',
				value: 'draft',
				description: 'Save the post in Schedurly without publishing it',
			},
			{
				name: 'Schedule',
				value: 'schedule',
				description: 'Publish the post at the scheduled time',
			},
		],
		default: 'draft',
		displayOptions: create,
	},
	{
		displayName: 'Publish At',
		name: 'scheduleDate',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'When to publish. Times without an offset use the workflow timezone.',
		displayOptions: { show: { resource: ['post'], operation: ['create'], mode: ['schedule'] } },
	},
	{
		displayName: 'Platform Settings',
		name: 'platformSettings',
		type: 'fixedCollection',
		placeholder: 'Add platform settings',
		default: {},
		description:
			'Settings that YouTube, Pinterest, Instagram and TikTok need. Use Get Publishing Options to see what a channel requires.',
		displayOptions: create,
		options: [
			{
				displayName: 'YouTube',
				name: 'youtube',
				values: [
					{
						displayName: 'Contains Synthetic Media',
						name: 'containsSyntheticMedia',
						type: 'boolean',
						default: false,
						description: 'Whether the video contains realistic altered or synthetic content',
					},
					{
						displayName: 'Description',
						name: 'description',
						type: 'string',
						default: '',
						placeholder: 'A quick look at every piece in the new collection',
						description: 'Up to 5,000 characters',
					},
					{
						displayName: 'Has Paid Product Placement',
						name: 'hasPaidProductPlacement',
						type: 'boolean',
						default: false,
						description: 'Whether the video includes paid promotion',
					},
					{
						displayName: 'Made for Kids',
						name: 'madeForKids',
						type: 'boolean',
						default: false,
						description: 'Whether the video is made for children',
					},
					{
						displayName: 'Privacy',
						name: 'privacyLevel',
						type: 'options',
						options: [
							{
								name: 'Private',
								value: 'private',
							},
							{
								name: 'Public',
								value: 'public',
							},
							{
								name: 'Unlisted',
								value: 'unlisted',
							},
						],
						default: 'private',
					},
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						placeholder: 'Spring collection walkthrough',
						description: 'Up to 100 characters',
					},
			],
			},
			{
				displayName: 'Pinterest',
				name: 'pinterest',
				values: [
					{
						displayName: 'Board ID',
						name: 'boardId',
						type: 'string',
						default: '',
						placeholder: '1234567890123456789',
						description: 'Use Channel > Get Pinterest Boards to find board IDs',
					},
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						placeholder: 'Spring collection',
					},
					{
						displayName: 'Description',
						name: 'description',
						type: 'string',
						typeOptions: { rows: 3 },
						default: '',
						placeholder: 'Every piece from the new collection',
					},
				],
			},
			{
				displayName: 'Instagram',
				name: 'instagram',
				values: [
					{
						displayName: 'Caption',
						name: 'description',
						type: 'string',
						typeOptions: { rows: 3 },
						default: '',
						placeholder: 'Our spring collection is live',
					},
				],
			},
			{
				displayName: 'TikTok',
				name: 'tiktok',
				values: [
					{
						displayName: 'Settings (JSON)',
						name: 'settings',
						type: 'json',
						default: '{\n  "sendAsDraft": true,\n  "publishingConsent": true\n}',
						description:
							'TikTok settings, such as sendAsDraft, publishingConsent and privacyLevel. Use Get Publishing Options for the accepted values.',
					},
				],
			},
		],
	},
	{
		displayName: 'Channel Settings',
		name: 'channelSettings',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add channel settings',
		default: {},
		description:
			'Settings for one channel, such as the Discord or Slack channel to post in. Use Get Publishing Options to see the fields.',
		displayOptions: create,
		options: [
			{
				displayName: 'Channel',
				name: 'channel',
				values: [
					{
						displayName: 'Channel Name or ID',
						name: 'channelId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getChannels' },
						default: '',
						description:
							'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Settings (JSON)',
						name: 'settings',
						type: 'json',
						default: '{}',
						description: 'Settings for this channel, for example {"channel": "123456789"}',
					},
				],
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: create,
		options: [
			{
				displayName: 'Draft ID',
				name: 'draftId',
				type: 'string',
				default: '',
				placeholder: '6751f0c2a1b2c3d4e5f60718',
				description: 'Update or schedule this existing draft instead of creating a new post',
			},
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				placeholder: 'order-1042-announcement',
				description:
					'16 to 128 letters, numbers, hyphens or underscores. A repeated key never creates a second post. By default the node uses a key unique to this execution and item.',
			},
			{
				displayName: 'Media ID',
				name: 'mediaId',
				type: 'string',
				default: '',
				placeholder: '6751f0c2a1b2c3d4e5f60718',
				description: 'An image or video from your media library. Use Media > Upload to add one.',
			},
		],
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: ['post'], operation: ['getAll'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['post'], operation: ['getAll'], returnAll: [false] } },
	},
];
