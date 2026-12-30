import { createFeature } from '@/shared/feature';
import { persistentSlot } from '@/features/app-shell';
import { canPlaceCallAnyOf, chatRoomBannerSlot, chatRoomHeaderActionsSlot } from '@/features/chat';

import { BridgeEndpointBinding } from './ui/BridgeEndpointBinding';
import { CallActivityBar } from './ui/CallActivityBar';
import { CallButtons } from './ui/CallButtons';
import { IncomingCallDetector } from './ui/IncomingCallDetector';

export const callFeature = createFeature({ name: 'chat/call' });

callFeature.inject(chatRoomHeaderActionsSlot, ({ session }) => <CallButtons session={session} />);

callFeature.inject(chatRoomBannerSlot, ({ session }) => <CallActivityBar session={session} />);

callFeature.inject(persistentSlot, () => <IncomingCallDetector />);

callFeature.inject(persistentSlot, () => <BridgeEndpointBinding />);

callFeature.inject(canPlaceCallAnyOf, () => true);
