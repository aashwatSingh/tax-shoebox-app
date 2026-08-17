import { useCallback, useState } from 'react';
import {
  attachImageAndProcess,
  createReceipt,
} from '@/lib/receipts';
import {
  compressForUpload,
  generateThumbnail,
} from '@/lib/imageProcessing';
import { uploadReceiptImage } from '@/lib/storage';
import { useAuth } from './useAuth';

export type UploadStage =
  | 'idle'
  | 'creating'
  | 'compressing'
  | 'uploading'
  | 'thumbnail'
  | 'queueing'
  | 'done'
  | 'failed';

export type UploadState = {
  stage: UploadStage;
  progress: number; // 0..1, monotonic across stages
  receiptId: string | null;
  error: string | null;
};

const stageProgress: Record<UploadStage, number> = {
  idle: 0,
  creating: 0.05,
  compressing: 0.15,
  uploading: 0.5,
  thumbnail: 0.75,
  queueing: 0.9,
  done: 1.0,
  failed: 0,
};

/**
 * State machine for capturing and uploading a single receipt.
 *
 * Flow:
 *   1. Create a receipts row (gets us an ID for the storage path)
 *   2. Compress the source image
 *   3. Upload full-size image to storage
 *   4. Generate + upload a thumbnail
 *   5. Patch the receipt with image paths and invoke the OCR Edge Function
 *
 * If any step fails, we expose the error via state. Steps 1-2 are local-only
 * so they fail fast; step 3 is the main network risk.
 */
export function useReceiptUpload() {
  const { user } = useAuth();
  const [state, setState] = useState<UploadState>({
    stage: 'idle',
    progress: 0,
    receiptId: null,
    error: null,
  });

  const reset = useCallback(() => {
    setState({ stage: 'idle', progress: 0, receiptId: null, error: null });
  }, []);

  const upload = useCallback(
    async (
      sourceUri: string,
      source: 'camera' | 'gallery' = 'camera',
    ): Promise<string | null> => {
      if (!user) {
        setState((s) => ({ ...s, stage: 'failed', error: 'Not signed in' }));
        return null;
      }

      const update = (stage: UploadStage, extra: Partial<UploadState> = {}) =>
        setState((s) => ({
          ...s,
          stage,
          progress: stageProgress[stage],
          ...extra,
        }));

      try {
        update('creating');
        const receipt = await createReceipt({ userId: user.id, source });

        update('compressing', { receiptId: receipt.id });
        const compressed = await compressForUpload(sourceUri);

        update('uploading');
        const imagePath = await uploadReceiptImage({
          userId: user.id,
          receiptId: receipt.id,
          localUri: compressed.uri,
          variant: 'full',
        });

        update('thumbnail');
        const thumb = await generateThumbnail(sourceUri);
        const thumbPath = await uploadReceiptImage({
          userId: user.id,
          receiptId: receipt.id,
          localUri: thumb.uri,
          variant: 'thumb',
        });

        update('queueing');
        await attachImageAndProcess({
          receiptId: receipt.id,
          imagePath,
          thumbnailPath: thumbPath,
        });

        update('done');
        return receipt.id;
      } catch (e) {
        const message =
          e instanceof Error ? e.message : 'Upload failed for unknown reasons';
        setState((s) => ({ ...s, stage: 'failed', error: message }));
        return null;
      }
    },
    [user],
  );

  return { state, upload, reset };
}
