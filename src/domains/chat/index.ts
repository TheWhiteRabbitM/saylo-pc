export type {
  CallSignalContent,
  ChatCapability,
  ChatMessage,
  ChatMessageStatus,
  ChatSession,
  FileAttachment,
  FileMeta,
  MessageContent,
  MessagePeer,
  MessagePosition,
  P2PPeer,
  TransferContent,
} from './session/types';
export { useMessageSearch } from './$usecase/search.hooks';
export type { MessageSearchHit } from './$usecase/search';
export { photoUseCase } from './$usecase/photo';
export type { StorageAllowance } from './$usecase/photo';
export type { Photo, PhotoFailure, PhotoProblem, PhotoUploadStage } from './photo/types';
export { useTotalUnreadCount } from './session/hooks';
export { chatMessageService } from './session/service';
export {
  type CallDirection,
  type CallPurpose,
  type CallSessionEffect,
  type CallSessionEvent,
  type CallSessionState,
  type MainToWindowMessage,
  type OfferIdMap,
  type PendingUpgrade,
  type WindowToMainMessage,
  callService,
  callSessionService,
  parseMainToWindow,
  parseWindowToMain,
} from './calls';

export {
  SUBSCRIPTION_BUDGET,
  clearAllP2PChatStorage,
  createP2PChatManagerV2,
  createP2PChatSession,
  isMessageTooLargeError,
  listBlockedPeerIds,
  p2pService,
  subscriptionRegistry,
  trackedSubscribeStatements,
  useNotificationService,
  useP2PRequests,
  useP2PRooms,
} from './p2p';
export type { P2PChatManager, P2PChatRequest, P2PRoom, SearchResult } from './p2p';

export type { ReactionAggregate, ReactorInfo } from './reaction/types';
export { useMessageReactions, useToggleReaction } from './reaction/hooks';

export { useNotificationPreferences, useSetNotificationPreferences } from './notification-preferences/hooks';
export type { NotificationPreferences } from './notification-preferences/types';
export { useHideRequestsByDefault, useSetHideRequestsByDefault } from './request-preferences/hooks';
export { p2pMessagesResource, p2pRequestsResource, p2pRoomsResource } from './p2p/resource';
export { hideRequestsByDefaultResource } from './request-preferences/resource';
