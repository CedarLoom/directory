/** A row of buttons of which one is pressed, such as the views of a page. */
export function ToggleButtons<T extends string | number>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: readonly { readonly value: T; readonly label: string }[];
  value: T;
  onSelect: (next: T) => void;
}) {
  return (
    <div className="toggle-buttons" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="toggle-button"
          aria-pressed={value === option.value}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
