const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash, createHmac } = require('node:crypto');
const { SchedurlyTrigger, verifySignature } = require('../connector/dist/nodes/SchedurlyTrigger/SchedurlyTrigger.node.js');

test('the trigger recognizes the hash of its canonical URL without deleting other endpoints', async () => {
	const url = 'https://receiver.example:443/hook';
	const urlHash = createHash('sha256').update(new URL(url).href).digest('hex');
	const events = ['post.published'];
	const state = { webhookId: 'own', webhookSecret: 'fixture' };
	const methods = [];
	const context = {
		getWorkflowStaticData: () => state,
		getNodeWebhookUrl: () => url,
		getNodeParameter: () => events,
		helpers: {
			httpRequestWithAuthentication: async (_, options) => {
				methods.push(options.method);
				return { items: [{ id: 'own', enabled: true, events, urlHash }, { id: 'other', enabled: true, events }] };
			},
		},
	};
	assert.equal(await new SchedurlyTrigger().webhookMethods.default.checkExists.call(context), true);
	assert.deepEqual(methods, ['GET']);
});

test('rejects altered or stale events', () => {
	const secret = 'test-only';
	const now = Date.now();
	const timestamp = String(Math.floor(now / 1000));
	const signature = 'v1=' + createHmac('sha256', secret).update('event.' + timestamp + '.{}').digest('hex');
	assert.equal(verifySignature(secret, 'event', timestamp, '{}', signature, now), true);
	assert.equal(verifySignature(secret, 'event', timestamp, '[]', signature, now), false);
	assert.equal(verifySignature(secret, 'event', timestamp, '{}', signature, now + 301000), false);
});
