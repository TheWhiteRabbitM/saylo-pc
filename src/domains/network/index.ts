export type { Chain, GenesisHash } from './chain/types';
export { chainService } from './chain/service';
export { genesisHash } from './chain/schemas';

export { chainRegistry, initChainConnectionLifecycle } from './api/registry';
export { chainConnectionStatusResource } from './api/resource';
export { useChainConnectionStatus } from './api/hooks';

export type { AccountId, Address } from './account/types';
export { accountId } from './account/schemas';
export { accountService } from './account/service';

export type { ConsumerIdentity, DirectoryEntry } from './identity/types';
export { useConsumerIdentity } from './identity/hooks';
export { consumerIdentityUseCase } from './$usecase/identity';
export { consumerIdentityResource, nameDirectoryResource } from './identity/resource';
