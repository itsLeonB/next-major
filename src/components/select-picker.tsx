import type { AriaAttributes, Ref } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Select } from '@base-ui/react/select';
import { Icon } from './icon';
import { cn } from '../lib/utils';

export type SelectOption = { id: string; name: string; disabled?: boolean };
type SelectGroup = { value: string; items: SelectOption[] };
type ValidationProps = Pick<AriaAttributes, 'aria-invalid' | 'aria-describedby'>;

export function MultiSelectPicker({
  id,
  label,
  options = [],
  groups: suppliedGroups,
  value,
  onChange,
  placeholder = 'Any',
  inputRef,
  disabled,
  name,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedby,
}: ValidationProps & {
  id: string;
  label: string;
  options?: SelectOption[];
  groups?: SelectGroup[];
  value: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  disabled?: boolean;
  name?: string;
}) {
  const groups = suppliedGroups ?? [{ value: '', items: options }];
  const byID = new Map(
    groups.flatMap((group) => group.items.map((option) => [option.id, option] as const)),
  );
  const selected = value.map((id) => byID.get(id) ?? { id, name: id });
  return (
    <Combobox.Root
      multiple
      autoHighlight
      disabled={disabled}
      name={name}
      items={groups}
      value={selected}
      onValueChange={(options, details) => {
        if (details.reason !== 'escape-key') onChange(options.map((option) => option.id));
      }}
      itemToStringLabel={(option: SelectOption) => option.name}
      itemToStringValue={(option: SelectOption) => option.id}
      isItemEqualToValue={(a: SelectOption, b: SelectOption) => a.id === b.id}
    >
      <Combobox.InputGroup className="relative flex min-h-[48.8px] w-full min-w-0 cursor-text items-center rounded-xl border border-[#a09184] bg-white py-[6px] pr-[72px] pl-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring data-disabled:cursor-not-allowed data-disabled:opacity-50">
        <Combobox.Chips
          className="flex w-full min-w-0 flex-wrap items-center gap-[6px]"
          aria-label={selected.length ? `Selected ${label}` : undefined}
        >
          {selected.map((option) => (
            <Combobox.Chip
              key={option.id}
              aria-label={option.name}
              className="flex max-w-full items-center gap-1 rounded-lg border border-[#cbbbad] bg-muted py-[3px] pr-1 pl-[9px] text-[14px] leading-[1.4] text-[#594638] outline-none data-highlighted:border-ring data-highlighted:bg-[#e8ddd1]"
            >
              <span className="truncate">{option.name}</span>
              <Combobox.ChipRemove
                aria-label={'Remove ' + option.name}
                className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-[#ddcfc1] focus-visible:outline-3 focus-visible:outline-ring [&_.icon]:size-[14px]"
              >
                <Icon name="close" />
              </Combobox.ChipRemove>
            </Combobox.Chip>
          ))}
          <Combobox.Input
            id={id}
            ref={inputRef}
            data-field={name}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedby}
            placeholder={selected.length ? 'Add another' : placeholder}
            className="h-[34px] min-w-[120px] flex-1 border-0 bg-transparent px-1 text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </Combobox.Chips>
        <div className="absolute top-[7px] right-[6px] flex items-center">
          <Combobox.Clear
            aria-label={`Clear ${label}`}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring [&_.icon]:size-4"
          >
            <Icon name="close" />
          </Combobox.Clear>
          <Combobox.Trigger
            aria-label={`Show ${label}`}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="currentColor">
              <path d="M12 6H4l4 4.5z" />
            </svg>
          </Combobox.Trigger>
        </div>
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner className="z-50 outline-none" sideOffset={6}>
          <Combobox.Popup className="w-max min-w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_32px_#31353c1f,0_2px_6px_#31353c0a] transition-[scale,opacity] duration-150 ease-out motion-reduce:transition-none data-ending-style:scale-[.98] data-ending-style:opacity-0 data-starting-style:scale-[.98] data-starting-style:opacity-0">
            <Combobox.Empty>
              <p className="px-4 py-3 text-[14px] text-muted-foreground">No {label} match.</p>
            </Combobox.Empty>
            <Combobox.List className="max-h-[min(22rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 outline-0 data-empty:p-0">
              {(group: SelectGroup) => (
                <Combobox.Group key={group.value} items={group.items} className="pb-1 last:pb-0">
                  {group.value && (
                    <Combobox.GroupLabel className="px-3 pt-2 pb-1 text-[12px] font-[650] tracking-[.02em] text-muted-foreground uppercase">
                      {group.value}
                    </Combobox.GroupLabel>
                  )}
                  <Combobox.Collection>
                    {(option: SelectOption) => (
                      <Combobox.Item
                        key={option.id}
                        value={option}
                        disabled={option.disabled}
                        className="grid min-h-10 cursor-default grid-cols-[18px_1fr] items-center gap-2 rounded-lg px-3 text-[15px] outline-none select-none data-disabled:opacity-50 data-highlighted:bg-muted"
                      >
                        <Combobox.ItemIndicator className="col-start-1 text-primary [&_.icon]:size-[18px]">
                          <Icon name="check" />
                        </Combobox.ItemIndicator>
                        <span className="col-start-2">{option.name}</span>
                      </Combobox.Item>
                    )}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

export function SelectPicker({
  options,
  value,
  onChange,
  inputRef,
  disabled,
  name,
  className,
  ...props
}: ValidationProps & {
  id?: string;
  options: SelectOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  name?: string;
  inputRef?: Ref<HTMLButtonElement>;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}) {
  return (
    <Select.Root
      value={value}
      onValueChange={(value) => {
        if (value !== null) onChange(value);
      }}
      disabled={disabled}
      name={name}
      items={options.map((option) => ({ value: option.id, label: option.name }))}
    >
      <Select.Trigger
        {...props}
        ref={inputRef}
        data-field={name}
        className={cn(
          'flex min-h-[48.8px] w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-[#a09184] bg-white px-3 py-[9px] text-left text-[16px] leading-[1.55] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <Select.Value className="min-w-0 truncate" />
        <Select.Icon>
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="currentColor">
            <path d="M12 6H4l4 4.5z" />
          </svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50 outline-none"
        >
          <Select.Popup className="w-max min-w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_32px_#31353c1f,0_2px_6px_#31353c0a] transition-[scale,opacity] duration-150 ease-out motion-reduce:transition-none data-ending-style:scale-[.98] data-ending-style:opacity-0 data-starting-style:scale-[.98] data-starting-style:opacity-0">
            <Select.List className="max-h-[min(22rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 outline-0">
              <Select.Group>
                {options.map((option) => (
                  <Select.Item
                    key={option.id}
                    value={option.id}
                    disabled={option.disabled}
                    className="grid min-h-10 cursor-default grid-cols-[18px_1fr] items-center gap-2 rounded-lg px-3 text-[15px] outline-none select-none data-disabled:opacity-50 data-highlighted:bg-muted"
                  >
                    <Select.ItemIndicator className="col-start-1 text-primary [&_.icon]:size-[18px]">
                      <Icon name="check" />
                    </Select.ItemIndicator>
                    <Select.ItemText className="col-start-2">{option.name}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
