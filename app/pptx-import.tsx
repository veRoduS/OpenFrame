import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { api, type Slide } from './types';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';

// "Import PowerPoint" for the Slides header: turns each slide of a .pptx
// (for example a Canva export) into an editable OpenFrame slide.
export function PptxImport({
  managingGroupId,
  disabled,
  onImported,
}: {
  managingGroupId?: string | null;
  disabled?: boolean;
  onImported: (count: number) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    count: number;
    warnings: string[];
  } | null>(null);
  async function send(file: File) {
    setBusy(true);
    setError('');
    try {
      const data = new FormData();
      data.set('file', file);
      if (managingGroupId) data.set('managingGroupId', managingGroupId);
      const response = await api<{ slides: Slide[]; warnings: string[] }>(
        '/api/slides/import-pptx',
        'POST',
        data,
      );
      await onImported(response.slides.length);
      setResult({ count: response.slides.length, warnings: response.warnings });
    } catch (cause) {
      setError((cause as Error).message);
      setResult({ count: 0, warnings: [] });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void send(file);
        }}
      />
      <button
        disabled={disabled || busy}
        onClick={() => input.current?.click()}
      >
        <FileUp size={18} />
        {busy ? 'Importing…' : 'Import PowerPoint'}
      </button>
      <Dialog open={!!result} onOpenChange={(open) => !open && setResult(null)}>
        <DialogContent className="of-modal" size="standard">
          <DialogTitle>
            {error ? 'Import failed' : 'PowerPoint imported'}
          </DialogTitle>
          <DialogDescription>
            {error
              ? error
              : `${result?.count} slide${result?.count === 1 ? '' : 's'} added. Text, shapes and pictures are editable; open each slide to check it.`}
          </DialogDescription>
          {!!result?.warnings.length && (
            <>
              <h3>Things to check</h3>
              <ul>
                {result.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </>
          )}
          <button onClick={() => setResult(null)}>Close</button>
        </DialogContent>
      </Dialog>
    </>
  );
}
