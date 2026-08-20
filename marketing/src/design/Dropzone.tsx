'use client';

import { useEffect, useRef, useState } from 'react';
import { Text } from './Text';
import { Stack } from './Layout';
import { Button } from './Button';

type Props = {
  onFiles: (files: File[]) => void;
  accept?: string;
};

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/heic', 'image/webp', 'application/pdf'];

function filterAccepted(files: FileList | File[]): File[] {
  return Array.from(files).filter((f) => ACCEPTED_TYPES.includes(f.type));
}

/**
 * The whole-window drop target, global paste handler, and mobile camera
 * capture in one component — brief §1's four ingress paths, three of them
 * live here (the fourth, email forwarding, is a separate display, not a
 * file input). Dropping 40 files at once works the same as dropping one;
 * the caller decides what happens per-file via onFiles.
 */
export function Dropzone({ onFiles, accept = 'image/*,application/pdf' }: Props) {
  const [dragActive, setDragActive] = useState(false);
  const dragCounter = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onDragEnter(e: DragEvent) {
      if (!e.dataTransfer?.types.includes('Files')) return;
      dragCounter.current += 1;
      setDragActive(true);
    }
    function onDragOver(e: DragEvent) {
      e.preventDefault();
    }
    function onDragLeave() {
      dragCounter.current -= 1;
      if (dragCounter.current <= 0) {
        dragCounter.current = 0;
        setDragActive(false);
      }
    }
    function onDrop(e: DragEvent) {
      e.preventDefault();
      dragCounter.current = 0;
      setDragActive(false);
      if (e.dataTransfer?.files?.length) {
        const accepted = filterAccepted(e.dataTransfer.files);
        if (accepted.length) onFiles(accepted);
      }
    }
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      const accepted = filterAccepted(files);
      if (accepted.length) onFiles(accepted);
    }

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [onFiles]);

  return (
    <>
      {/* Whole-window overlay while dragging — not a small dashed rectangle */}
      {dragActive && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 'var(--z-backdrop)',
            background: 'color-mix(in oklch, var(--accent) 10%, transparent)',
            border: '3px dashed var(--accent)',
            borderRadius: 'var(--radius-card)',
            margin: 'var(--s-4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <Text variant="h2" color="accent">
            Drop receipts anywhere
          </Text>
        </div>
      )}

      <Stack gap={4}>
        {/* Primary action on touch devices — not buried in a menu. Hidden
            on desktop via CSS (.ts-camera-cta), where drag/paste/browse
            cover the same job better. */}
        <div className="ts-camera-cta">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => cameraInputRef.current?.click()}
          >
            Take a photo
          </Button>
        </div>

        <div
          className="ts-dropzone"
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
        >
          <Stack gap={2} align="center" style={{ textAlign: 'center' }}>
            <Text variant="h3" as="p">
              Drag receipts here, paste, or click to browse
            </Text>
            <Text variant="small" color="ink3">
              JPG, PNG, HEIC, or PDF — drop a whole batch at once
            </Text>
          </Stack>
        </div>
      </Stack>

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(filterAccepted(e.target.files));
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(filterAccepted(e.target.files));
          e.target.value = '';
        }}
      />
    </>
  );
}
