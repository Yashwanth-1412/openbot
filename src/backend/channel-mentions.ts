import { chatTagReferences } from "@openbot/contracts/chat-tag-references";

const NAME_END = /^[\p{L}\p{N}_'’-]/u;

function plainMentions(text: string, members: readonly { id: string; name: string }[]): string[] {
  let plain = text;
  for (const reference of chatTagReferences(text).slice().reverse()) {
    plain = `${plain.slice(0, reference.start)}${" ".repeat(reference.end - reference.start)}${plain.slice(reference.end)}`;
  }
  const named = members
    .map((member) => ({ id: member.id, name: member.name.trim() }))
    .filter((member) => member.name.length > 1)
    .sort((left, right) => right.name.length - left.name.length);
  const found: string[] = [];
  for (let index = plain.indexOf("@"); index !== -1; index = plain.indexOf("@", index + 1)) {
    if (index > 0 && /[\p{L}\p{N}_@]/u.test(plain.charAt(index - 1))) continue;
    const rest = plain.slice(index + 1);
    const lower = rest.toLowerCase();
    const matches = named.filter((member) => lower.startsWith(member.name.toLowerCase()));
    const match = matches.find((member) => {
      const after = rest.slice(member.name.length);
      return after !== rest && !NAME_END.test(after);
    });
    if (match) found.push(match.id);
  }
  return found;
}

export function channelMentionedAgents(
  text: string,
  agents: readonly { id: string; name: string }[],
  eligible: ReadonlySet<string> | readonly string[],
): string[] {
  const allowed = new Set(eligible);
  const members = agents.filter((agent) => allowed.has(agent.id));
  const encoded = chatTagReferences(text)
    .filter((reference) => reference.kind === "agent" && allowed.has(reference.id))
    .map((reference) => reference.id);
  return [...new Set([...encoded, ...plainMentions(text, members).filter((id) => allowed.has(id))])];
}
