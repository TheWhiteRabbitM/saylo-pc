import { storageAllowanceUseCase } from '@/domains/application';
import { photoUseCase } from '@/domains/chat';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

type Options = Parameters<typeof photoUseCase.uploadPhoto>[2];

/** Uploads a photo with the permission of the paired phone, which is asked only when there is no valid one. */
function uploadPhoto(photo: Parameters<typeof photoUseCase.uploadPhoto>[0], options: Options) {
  return photoUseCase.uploadPhoto(
    photo,
    {
      readKeys: () => storageAllowanceUseCase.readStorageKeys(),
      request: truapiRuntimeUseCase.requestStorageAllowance,
    },
    options,
  );
}

export const photoUploadUseCase = { uploadPhoto };
