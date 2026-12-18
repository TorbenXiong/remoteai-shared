import { createContext } from 'react';
import type { ConcurrentUsage, UsageSummary } from '../remote-chat/usage';

/** Share the PC workspace's existing refresh between its composer and account summary. */
export const DesktopUsageContext = createContext<{
  usage: UsageSummary | null; visible: boolean; concurrent?: ConcurrentUsage; refresh?: () => void;
}>({
  usage: null, visible: true,
});
