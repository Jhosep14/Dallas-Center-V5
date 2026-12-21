export type ConnectionsGroup = {
  id: string;
  category: string;
  color: string;
  bannerBg: string;
  words: [string, string, string, string];
};

import { emptyConnections } from "@/views/games/empty-content";

export const connectionsData: ConnectionsGroup[] =
  emptyConnections.content.groups;
