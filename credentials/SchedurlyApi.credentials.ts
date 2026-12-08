import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class SchedurlyApi implements ICredentialType {
	name = 'schedurlyApi';

	displayName = 'Schedurly API';

	icon: Icon = { light: 'file:../icons/schedurly.svg', dark: 'file:../icons/schedurly.dark.svg' };

	documentationUrl = 'https://github.com/schedurly/n8n-nodes-schedurly#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create a key in Schedurly under API & integrations. The key acts in the workspace where you created it.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://schedurly.com/api/v1',
			url: '/account',
		},
	};
}
