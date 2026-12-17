import { router, Stack } from "expo-router";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useServerMembers } from "@/features/servers/model/use-server-members";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { ProfileAvatar } from "@/shared/components/profile-avatar";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";
import { Check } from "@/shared/ui/icons";
import { useChannelPersonPicker } from "../model/channel-person-picker";

export function ChannelPersonPickerScreen() {
  const { t } = useText();
  const request = useChannelPersonPicker((state) => state.request);
  const [selected, setSelected] = useState(() => new Set(request?.members ?? []));
  const [search, setSearch] = useState("");
  const serverId = request?.serverId ?? "";
  const { activeMembers } = useServerMembers(serverId);
  const accent = String(useThemeColor("accent"));
  const choices = useMemo(
    () =>
      (activeMembers ?? []).map((member) => ({
        id: member.membershipId,
        name: member.name || member.email || member.membershipId,
        email: member.email,
        avatarUrl: member.avatarUrl,
        self: member.membershipId === request?.selfId,
      })),
    [activeMembers, request?.selfId],
  );
  useEffect(() => {
    if (!request && router.canGoBack()) router.back();
  }, [request]);
  const words = search.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const matches = choices.filter((member) => {
    const text = `${member.name} ${member.email ?? ""}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
  const toggle = (id: string) => {
    if (id === request?.selfId) return;
    request?.toggle(id);
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };
  return (
    <SettingsContent>
      <Stack.Screen options={{ title: t("mobile.channel.form.people") }} />
      {isIOS ? (
        <Stack.SearchBar
          placeholder={t("mobile.channel.form.searchPeople")}
          autoCapitalize="none"
          hideWhenScrolling={false}
          hideNavigationBar={false}
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch("")}
        />
      ) : (
        <SheetFormField
          label={t("mobile.channel.form.searchPeople")}
          hideLabel
          appearance="soft"
          placeholder={t("mobile.channel.form.searchPeople")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
      )}
      {!request ? null : choices.length === 0 ? (
        <SettingsNote>{t("mobile.channel.form.noPeople")}</SettingsNote>
      ) : matches.length === 0 ? (
        <SettingsNote>{t("mobile.channel.form.noPeopleMatches")}</SettingsNote>
      ) : (
        <SettingsSection>
          {matches.map((member) => {
            const checked = selected.has(member.id);
            return (
              <SettingsRow
                key={member.id}
                checked={checked}
                multiple
                disclosure={false}
                disabled={member.self}
                leading={<ProfileAvatar name={member.name} imageUrl={member.avatarUrl} size={32} />}
                trailing={checked ? <Check size={18} color={accent} /> : null}
                onPress={() => {
                  void haptics.selection();
                  toggle(member.id);
                }}
              >
                <View className="flex-1">
                  <Typography.Paragraph numberOfLines={1}>{member.name}</Typography.Paragraph>
                  {member.email && member.email !== member.name ? (
                    <Typography type="body-xs" numberOfLines={1} className="text-muted">
                      {member.email}
                    </Typography>
                  ) : null}
                </View>
              </SettingsRow>
            );
          })}
        </SettingsSection>
      )}
    </SettingsContent>
  );
}
