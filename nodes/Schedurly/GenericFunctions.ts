import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** The API's own host. Requests no longer pass through the website, which shared one rate limit across customers. */
export const BASE_URL = 'https://api.schedurly.com/v1';

/** An id used as one path segment. IDs come from the user or from API responses; neither may add segments or a query. */
export const pathSegment = (id: unknown) => encodeURIComponent(String(id));

type Context = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

export async function schedurlyApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
	headers?: IDataObject,
): Promise<IDataObject> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		json: true,
		headers: { ...(headers ?? {}) },
	};
	if (body !== undefined) options.body = body;
	if (qs !== undefined) options.qs = qs;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'schedurlyApi',
			options,
		)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject, apiErrorMessage(error));
	}
}

/** Schedurly errors are `{ error: { code, message } }`. Surface the message instead of a generic HTTP error. */
function apiErrorMessage(error: unknown) {
	const response = (error as { response?: { body?: unknown; data?: unknown } }).response;
	const body = (response?.body ?? response?.data) as { error?: { message?: string } } | undefined;
	const message = body?.error?.message;
	return message ? { message, description: message } : {};
}

/** Follows `nextCursor` until the API has no more rows or the limit is reached. */
export async function schedurlyApiRequestAllItems(
	this: IExecuteFunctions,
	endpoint: string,
	property: string,
	limit?: number,
): Promise<IDataObject[]> {
	const items: IDataObject[] = [];
	let before: string | undefined;
	do {
		const pageSize = limit === undefined ? 100 : Math.min(100, limit - items.length);
		const response = await schedurlyApiRequest.call(this, 'GET', endpoint, undefined, {
			limit: pageSize,
			...(before ? { before } : {}),
		});
		items.push(...((response[property] as IDataObject[]) ?? []));
		before = (response.nextCursor as string | null) ?? undefined;
	} while (before && (limit === undefined || items.length < limit));
	return limit === undefined ? items : items.slice(0, limit);
}

function timeZoneOffsetMinutes(timestamp: number, timeZone: string) {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	}).formatToParts(new Date(timestamp));
	const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
	const wallClock = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
	return (wallClock - timestamp) / 60000;
}

/**
 * The API needs an ISO 8601 time with an offset. A value without one is read in the workflow's timezone,
 * which is what the n8n date picker shows the user.
 */
export function toScheduleDate(value: string, timeZone: string): string | undefined {
	const text = value.trim();
	if (/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) {
		const date = new Date(text);
		return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
	}
	const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(text);
	if (!match) return undefined;
	const [, year, month, day, hour, minute, second = '0'] = match;
	const wallClock = Date.UTC(+year, +month - 1, +day, +hour, +minute, +second);
	let timestamp = wallClock - timeZoneOffsetMinutes(wallClock, timeZone) * 60000;
	// A second pass settles times near a daylight-saving change.
	timestamp = wallClock - timeZoneOffsetMinutes(timestamp, timeZone) * 60000;
	return new Date(timestamp).toISOString();
}
