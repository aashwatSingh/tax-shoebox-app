'use client';

import { useState } from 'react';
import { Text } from '@/src/design/Text';
import { Money } from '@/src/design/Money';
import { Surface } from '@/src/design/Surface';
import { Separator } from '@/src/design/Separator';
import { Stack, Inline } from '@/src/design/Layout';
import { Skeleton } from '@/src/design/Skeleton';
import { Button } from '@/src/design/Button';
import { Field } from '@/src/design/Field';
import { Select } from '@/src/design/Select';
import { Toggle } from '@/src/design/Toggle';
import { SegmentedControl } from '@/src/design/SegmentedControl';
import { Dialog } from '@/src/design/Dialog';
import { Sheet } from '@/src/design/Sheet';
import { Menu } from '@/src/design/Menu';
import { ToastProvider, useToast } from '@/src/design/Toast';
import { CommandPalette } from '@/src/design/CommandPalette';
import { Dropzone } from '@/src/design/Dropzone';
import { ReceiptThumb } from '@/src/design/ReceiptThumb';
import { CategoryPill } from '@/src/design/CategoryPill';
import { ConfidenceIndicator } from '@/src/design/ConfidenceIndicator';
import { DeductionTotal } from '@/src/design/DeductionTotal';
import { EmptyState } from '@/src/design/EmptyState';
import { FilterBar } from '@/src/design/FilterBar';
import { ExpenseTable } from '@/src/design/ExpenseTable';
import { ExpenseRowData } from '@/src/design/ExpenseRow';
import { FeaturePanel } from '@/src/design/FeaturePanel';
import { ThemeToggle } from '@/src/design/ThemeToggle';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Stack gap={4} style={{ paddingBottom: 'var(--s-8)', borderBottom: '1px solid var(--line)' }}>
      <Text variant="h2" id={title.toLowerCase().replace(/\s+/g, '-')}>
        {title}
      </Text>
      {children}
    </Stack>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Stack gap={2}>
      <Text variant="caption" color="faint">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

const SAMPLE_ROWS: ExpenseRowData[] = Array.from({ length: 5000 }, (_, i) => {
  const month = 1 + (i % 12);
  const day = 1 + (i % 27);
  const vendors = ['Starbucks', 'Uber', 'Office Depot', 'Adobe Creative Cloud', 'Delta Air Lines', 'Home Office Supply Co.'];
  const cats = [
    { name: 'Meals', line: '24b' },
    { name: 'Car & Truck Expenses', line: '9' },
    { name: 'Office Expense', line: '18' },
    { name: 'Utilities', line: '25' },
    null,
  ];
  const cat = cats[i % cats.length];
  return {
    id: `sample-${i}`,
    txnDate: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    vendor: vendors[i % vendors.length],
    totalCents: 500 + ((i * 137) % 45000),
    categoryName: cat?.name ?? null,
    categoryLine: cat?.line ?? null,
    thumbnailUrl: null,
    ocrStatus: (['done', 'done', 'done', 'pending', 'failed'] as const)[i % 5],
    isBusiness: i % 9 !== 0,
  };
});

function KitchenSinkInner() {
  const [toggleOn, setToggleOn] = useState(true);
  const [segment, setSegment] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set([SAMPLE_ROWS[2].id]));
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(482300);
  const toast = useToast();

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <CommandPalette
        commands={[
          { id: 'new', label: 'Capture a receipt', hint: 'C', onRun: () => toast.show('Would navigate to /app/capture') },
          { id: 'export', label: 'Export Schedule C', hint: 'E', onRun: () => toast.show('Would navigate to /app/export') },
        ]}
      />

      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface)', borderBottom: '1px solid var(--line)', padding: 'var(--s-4) var(--s-6)' }}>
        <Inline justify="space-between">
          <Text variant="h3" as="span">Kitchen sink — dev only</Text>
          <ThemeToggle />
        </Inline>
      </div>

      <Stack gap={9} style={{ maxWidth: 960, margin: '0 auto', padding: 'var(--s-8) var(--s-6)' }}>
        <Section title="Text">
          <Text variant="display">Display</Text>
          <Text variant="h1">Heading 1</Text>
          <Text variant="h2">Heading 2</Text>
          <Text variant="h3">Heading 3</Text>
          <Text variant="bodyLg">Drag a photo in, paste a screenshot, or forward the email — however it's easiest.</Text>
          <Text variant="body">Every dollar traced back to a real receipt, sorted onto the right Schedule C line.</Text>
          <Text variant="small" color="muted">Last synced just now</Text>
          <Text variant="caption" color="muted">Form label, caption</Text>
          <Text variant="label" color="faint">Schedule C · Line 24B</Text>
          <Text variant="mono" color="muted">8f2a91c0-4b3d-4e21-9f6a-2d8c1a5e7b90 · mono for IDs only, never money</Text>
        </Section>

        <Section title="Money">
          <Inline gap={6} wrap>
            <Money cents={4231} size="sm" />
            <Money cents={128900} size="md" />
            <Money cents={4823275} size="lg" color="positive" />
            <Money cents={-1250} size="lg" signed color="negative" />
            <Money cents={482300} size="xl" />
          </Inline>
        </Section>

        <Section title="FeaturePanel">
          <Inline gap={5} wrap align="stretch">
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <FeaturePanel
                metaLeft="</>"
                metaRight="Way 01"
                title="Drop"
                footLeft="Desktop · batch"
                kind="Drag and drop"
                heading="Drop a whole folder"
                tags={['JPG', 'PNG', 'HEIC', 'PDF']}
              >
                Static panel: no link, so no arrow.
              </FeaturePanel>
            </div>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <FeaturePanel
                metaLeft="</>"
                metaRight="Link"
                title="Export"
                footLeft="Schedule C"
                kind="As a link"
                heading="With an href"
                href="#feature-panel"
                linkLabel="Open"
              >
                Linked panel: the arrow and link row appear only when there is somewhere to go.
              </FeaturePanel>
            </div>
          </Inline>
        </Section>

        <Section title="Surface / Separator / Skeleton">
          <Inline gap={4} wrap align="stretch">
            <Surface level={0} style={{ padding: 'var(--s-4)', width: 160 }}><Text variant="caption">level 0</Text></Surface>
            <Surface level={1} style={{ padding: 'var(--s-4)', width: 160 }}><Text variant="caption">level 1</Text></Surface>
            <Surface level={2} style={{ padding: 'var(--s-4)', width: 160 }}><Text variant="caption">level 2</Text></Surface>
          </Inline>
          <Separator />
          <Stack gap={2} style={{ maxWidth: 300 }}>
            <Skeleton height={16} />
            <Skeleton height={16} width="70%" />
            <Skeleton height={40} radius="card" />
          </Stack>
        </Section>

        <Section title="Button">
          <Stack gap={4}>
            <Row label="Variants (default / hover shown via border-focus below / disabled)">
              <Inline gap={3} wrap>
                <Button variant="primary">Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="plain">Plain</Button>
                <Button variant="destructive">Destructive</Button>
                <Button variant="primary" disabled>Disabled</Button>
                <Button variant="primary" loading>Loading</Button>
              </Inline>
            </Row>
            <Row label="Sizes">
              <Inline gap={3} align="center">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </Inline>
            </Row>
          </Stack>
        </Section>

        <Section title="Field / Select / Toggle / SegmentedControl">
          <Inline gap={6} wrap align="flex-start">
            <div style={{ width: 240 }}>
              <Field label="Vendor" placeholder="Starbucks" defaultValue="Starbucks Store #4827" />
            </div>
            <div style={{ width: 240 }}>
              <Field label="Amount" placeholder="0.00" error="Enter a valid amount" />
            </div>
            <div style={{ width: 240 }}>
              <Field label="Notes (disabled)" placeholder="Optional" disabled />
            </div>
            <div style={{ width: 220 }}>
              <Select label="Category" options={[{ value: 'meals', label: 'Meals' }, { value: 'office', label: 'Office Expense' }]} />
            </div>
          </Inline>
          <Inline gap={6} wrap>
            <Toggle checked={toggleOn} onChange={setToggleOn} label="Business expense" />
            <Toggle checked={false} onChange={() => {}} label="Disabled off" disabled />
            <SegmentedControl
              label="Range"
              value={segment}
              onChange={setSegment}
              options={[{ value: 'all', label: 'All' }, { value: 'business', label: 'Business' }, { value: 'personal', label: 'Personal' }]}
            />
          </Inline>
        </Section>

        <Section title="Dialog / Sheet / Menu / Toast / CommandPalette">
          <Inline gap={3} wrap>
            <Button onClick={() => setDialogOpen(true)}>Open dialog</Button>
            <Button onClick={() => setSheetOpen(true)}>Open sheet</Button>
            <Menu
              trigger={<Button variant="secondary">Row actions ▾</Button>}
              items={[
                { label: 'Edit', onSelect: () => toast.show('Edit selected') },
                { label: 'Duplicate', onSelect: () => toast.show('Duplicated') },
                { label: 'Delete', destructive: true, onSelect: () => toast.show('Deleted', { variant: 'error', actionLabel: 'Undo', onAction: () => toast.show('Restored') }) },
              ]}
            />
            <Button variant="secondary" onClick={() => toast.show('Receipt uploaded', { variant: 'success', actionLabel: 'View', onAction: () => {} })}>
              Trigger toast
            </Button>
            <Text variant="caption" color="faint" as="span">Press ⌘K / Ctrl+K for the command palette</Text>
          </Inline>
          <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Delete this receipt?" footer={<>
            <Button variant="plain" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => setDialogOpen(false)}>Delete</Button>
          </>}>
            <Text variant="body" color="muted">This can't be undone. The receipt and its extracted data will be permanently removed.</Text>
          </Dialog>
          <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters">
            <Text variant="body" color="muted">Sheet content — filter controls would live here.</Text>
          </Sheet>
        </Section>

        <Section title="Domain — CategoryPill / ConfidenceIndicator / EmptyState / DeductionTotal">
          <Inline gap={3} wrap>
            <CategoryPill name="Meals" scheduleCLine="24b" />
            <CategoryPill name="Office Expense" scheduleCLine="18" onClick={() => toast.show('Would open category picker')} />
          </Inline>
          <Inline gap={6}>
            <ConfidenceIndicator confidence={0.95} />
            <ConfidenceIndicator confidence={0.4} />
          </Inline>
          <Surface level={1} style={{ padding: 'var(--s-6)' }}>
            <EmptyState
              title="No receipts yet"
              body="Drag a photo in, paste a screenshot, or forward a receipt email to get started."
              action={<Button variant="primary">Capture your first receipt</Button>}
            />
          </Surface>
          <Stack gap={3}>
            <DeductionTotal cents={total} />
            <Inline gap={2}>
              <Button size="sm" variant="secondary" onClick={() => setTotal((t) => t + 12750)}>+ $127.50</Button>
              <Button size="sm" variant="secondary" onClick={() => setTotal((t) => Math.max(0, t - 8200))}>− $82.00</Button>
            </Inline>
          </Stack>
        </Section>

        <Section title="ReceiptThumb — every OCR status">
          <Inline gap={3} wrap>
            <ReceiptThumb src={null} alt="pending" status="pending" />
            <ReceiptThumb src={null} alt="processing" status="processing" />
            <ReceiptThumb src={null} alt="done" status="done" />
            <ReceiptThumb src={null} alt="failed" status="failed" />
            <ReceiptThumb src={null} alt="manual" status="manual" />
          </Inline>
        </Section>

        <Section title="Dropzone">
          <Text variant="small" color="faint">Drag a file anywhere on this page, or paste an image, to test the whole-window handlers.</Text>
          <Dropzone onFiles={(files) => toast.show(`Received ${files.length} file(s): ${files.map((f) => f.name).join(', ')}`)} />
        </Section>

        <Section title="FilterBar + ExpenseTable — 5,000 rows, virtualized">
          <FilterBar
            search={search}
            onSearchChange={setSearch}
            active={selectedIds.size > 0 ? [{ id: 'sel', label: `${selectedIds.size} selected` }] : []}
            onRemove={() => setSelectedIds(new Set())}
          >
            <Select label="Category" options={[{ value: 'all', label: 'All categories' }, { value: 'meals', label: 'Meals' }]} />
            <Select label="Business use" options={[{ value: 'all', label: 'All' }, { value: 'business', label: 'Business only' }]} />
          </FilterBar>
          <ExpenseTable
            rows={SAMPLE_ROWS}
            selectedIds={selectedIds}
            onToggleSelect={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                next.has(id) ? next.delete(id) : next.add(id);
                return next;
              })
            }
            onOpen={(id) => toast.show(`Would open /app/expenses/${id}`)}
          />
        </Section>
      </Stack>
    </div>
  );
}

export default function KitchenSinkPage() {
  return (
    <ToastProvider>
      <KitchenSinkInner />
    </ToastProvider>
  );
}
