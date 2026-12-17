import { create } from "zustand";

export interface ChannelPersonPickerRequest {
  serverId: string;
  members: readonly string[];
  selfId?: string;
  toggle: (memberId: string) => void;
}

export const useChannelPersonPicker = create<{
  request: ChannelPersonPickerRequest | null;
  open: (request: ChannelPersonPickerRequest) => void;
}>((set) => ({
  request: null,
  open: (request) => set({ request }),
}));
