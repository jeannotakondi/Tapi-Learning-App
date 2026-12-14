import { type Accent, ACCENT_NAMES, ACCENTS } from '../../audio/files';

const DETAIL: Record<Accent, string> = {
  uk: 'Tapi’s voice and recordings use a British accent.',
  us: 'Tapi’s voice and recordings use an American accent.',
};

/** UK or US English for one child. Used when adding a child and on the child's page. */
export function AccentPicker({ value, onChange, name }: { value: Accent; onChange: (accent: Accent) => void; name: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-label-md">Accent</legend>
      <div className="grid grid-cols-2 gap-2">
        {ACCENTS.map((accent) => (
          <label key={accent} className="flex cursor-pointer items-start gap-2 rounded-DEFAULT bg-surface-container-low p-3">
            <input
              type="radio"
              name={name}
              value={accent}
              checked={value === accent}
              onChange={() => onChange(accent)}
              className="mt-1 h-5 w-5 accent-primary"
            />
            <span>
              <span className="block text-label-lg">{ACCENT_NAMES[accent]}</span>
              <span className="block text-body-sm text-on-surface-variant">{DETAIL[accent]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
