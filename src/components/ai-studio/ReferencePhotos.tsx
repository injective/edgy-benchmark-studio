import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { referenceViews, type AiReference, type ReferenceView } from '../../models/ai-studio';
import { aiStudioApi } from '../../state/ai-studio-api';

/** Downscales in the browser, which also drops camera metadata such as GPS. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1536 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) =>
    canvas.toBlob(
      (blob) => (blob ? done(blob) : fail(new Error('Unreadable photo.'))),
      'image/jpeg',
      0.9,
    ),
  );
}

export function ReferencePhotos(props: {
  projectId: string;
  disabled: boolean;
  onAnalyze: () => void;
}) {
  const { projectId } = props;
  const [photos, setPhotos] = useState<AiReference[]>([]);
  const [view, setView] = useState<ReferenceView>('front');
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      aiStudioApi
        .references(projectId)
        .then(setPhotos)
        .catch((failure: Error) => setError(failure.message)),
    [projectId],
  );
  useEffect(() => void load(), [load]);

  async function change(action: () => Promise<unknown>) {
    try {
      await action();
      setError('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Request failed.');
    }
    await load();
  }

  function add(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    void change(async () => {
      for (const file of files) await aiStudioApi.addReference(projectId, view, await shrink(file));
    });
  }

  return (
    <div className="ai-photos">
      <label>
        Photo view
        <select value={view} onChange={(event) => setView(event.target.value as ReferenceView)}>
          {referenceViews.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <label>
        Add your photos of the card
        <input type="file" accept="image/jpeg,image/png" multiple onChange={add} />
      </label>
      {error && <p className="error">{error}</p>}
      <ul>
        {photos.map((photo) => (
          <li key={photo.id}>
            <img src={aiStudioApi.referenceUrl(photo.id)} alt={`${photo.view} reference`} />
            <button
              className="secondary"
              aria-label={`Remove ${photo.view} photo`}
              onClick={() => void change(() => aiStudioApi.removeReference(photo.id))}
            >
              Remove {photo.view}
            </button>
          </li>
        ))}
      </ul>
      <button disabled={props.disabled || !photos.length} onClick={props.onAnalyze}>
        Describe from photos
      </button>
    </div>
  );
}
