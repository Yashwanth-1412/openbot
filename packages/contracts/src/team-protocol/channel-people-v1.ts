import { isDynamicRecord, isString } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CHANNEL_PEOPLE_CAPABILITY = "channel-people-v1";

const MEMBER_ID_LIMIT = 128;
const MAX_PEOPLE = 500;

function personValue(value: unknown): TeamProtocolV2Json {
  if (
    isDynamicRecord(value) &&
    isString(value.memberId) &&
    value.memberId.length > 0 &&
    value.memberId.length <= MEMBER_ID_LIMIT &&
    Object.keys(value).length === 1
  )
    return { memberId: value.memberId };
  throw new Error("Invalid channel member.");
}

function people(value: unknown): TeamProtocolV2Json[] {
  if (!Array.isArray(value) || value.length > MAX_PEOPLE) throw new Error("Invalid channel members.");
  const projected = value.map(personValue);
  const ids = projected.map((item) => (isDynamicRecord(item) ? String(item.memberId) : ""));
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate channel member.");
  return projected;
}

function peopleField(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.people === undefined) return {};
  return { people: people(value.people) };
}

function withPeople(projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(projected)) return projected;
  return { ...projected, ...peopleField(source) };
}

function pathname(path: string): string {
  return teamRoutePathname(path);
}

export function withChannelDraftPeople(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  if (pathname(path) !== CHANNEL_ROUTES.command || !isDynamicRecord(projected) || projected.type !== "save")
    return projected;
  if (!isDynamicRecord(source) || !isDynamicRecord(projected.draft)) return projected;
  return { ...projected, draft: withPeople(projected.draft, source.draft) };
}

export function withChannelPeople(path: string, projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  const route = pathname(path);
  if (route === CHANNEL_ROUTES.command) return withPeople(projected, source);
  if (route === CHANNEL_ROUTES.read) {
    if (!isDynamicRecord(projected) || !isDynamicRecord(source)) return projected;
    return { ...projected, channel: withPeople(projected.channel ?? null, source.channel) };
  }
  if (route !== CHANNEL_ROUTES.list || !Array.isArray(projected) || !Array.isArray(source)) return projected;
  return projected.map((summary, index) => withPeople(summary, source[index]));
}
