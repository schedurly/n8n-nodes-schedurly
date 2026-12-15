import type { INodeProperties } from 'n8n-workflow';

export const channelOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['channel'] } },
		options: [
			{
				name: 'Get Analytics',
				value: 'getAnalytics',
				description: 'Get performance metrics for a connected channel',
				action: 'Get channel analytics',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many connected channels',
				action: 'Get many channels',
			},
			{
				name: 'Get Pinterest Boards',
				value: 'getBoards',
				description: 'Get the boards of a connected Pinterest account',
				action: 'Get pinterest boards',
			},
			{
				name: 'Get Publishing Options',
				value: 'getOptions',
				description: 'Get the settings a channel needs before you post to it',
				action: 'Get channel publishing options',
			},
		],
		default: 'getAll',
	},
];

export const channelFields: INodeProperties[] = [
	{
		displayName: 'Channel Name or ID',
		name: 'channelId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getChannels' },
		required: true,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: {
			show: { resource: ['channel'], operation: ['getAnalytics', 'getBoards', 'getOptions'] },
		},
	},
	{
		displayName: 'Period',
		name: 'range',
		type: 'options',
		options: [
			{ name: 'Last 7 Days', value: 7 },
			{ name: 'Last 30 Days', value: 30 },
			{ name: 'Last 90 Days', value: 90 },
		],
		default: 7,
		displayOptions: { show: { resource: ['channel'], operation: ['getAnalytics'] } },
	},
];
