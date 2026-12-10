import { useMemo, useState } from 'react'
import { CheckIcon, ChevronsUpDownIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { fold } from '@/lib/format'
import type { ObjectClass } from '@/lib/types'
import { cn } from '@/lib/utils'

interface Props {
  classes: ObjectClass[]
  value: number | null
  onChange: (label: number | null) => void
  disabled?: boolean
  loading?: boolean
}

/** Tìm không phân biệt dấu: gõ "coc 3" vẫn ra "cốc 3". */
function filterItem(value: string, search: string): number {
  const words = fold(search).split(/\s+/).filter(Boolean)
  const hay = fold(value)
  return words.every((w) => hay.includes(w)) ? 1 : 0
}

export function ObjectPicker({ classes, value, onChange, disabled, loading }: Props) {
  const [open, setOpen] = useState(false)
  const selected = classes.find((c) => c.label === value) ?? null
  const groups = useMemo(() => ([
    { heading: 'Đồ cũ (học ở đợt 1)', items: classes.filter((c) => c.role === 'cũ') },
    { heading: 'Đồ mới (học thêm ở đợt 2)', items: classes.filter((c) => c.role === 'mới') },
  ]), [classes])

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="object-picker"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled || loading}
            className="h-11 min-w-0 flex-1 justify-between px-3 text-sm font-normal"
          >
            {selected ? (
              <span className="flex items-center gap-2 truncate">
                {selected.name}
                <RoleTag role={selected.role} />
              </span>
            ) : (
              <span className="truncate text-muted-foreground">
                {loading ? 'Đang tải danh sách đồ vật…' : 'Không chọn: chỉ xem nhãn'}
              </span>
            )}
            <ChevronsUpDownIcon className="ml-2 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
          <Command filter={filterItem}>
            <CommandInput placeholder="Tìm đồ vật, ví dụ: coc 3" />
            <CommandList className="max-h-80">
              <CommandEmpty>Không tìm thấy đồ vật nào.</CommandEmpty>
              {groups.map((g) => (
                <CommandGroup key={g.heading} heading={g.heading}>
                  {g.items.map((c) => (
                    <CommandItem
                      key={c.label}
                      value={`${c.name} #${c.label}`}
                      onSelect={() => { onChange(c.label); setOpen(false) }}
                    >
                      <CheckIcon className={cn('size-4', value === c.label ? 'opacity-100' : 'opacity-0')} />
                      <span className="flex-1">{c.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">#{c.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selected && (
        <Button variant="ghost" size="icon-lg" className="size-11 shrink-0" aria-label="Bỏ chọn đồ vật"
                disabled={disabled} onClick={() => onChange(null)}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}

export function RoleTag({ role, className }: { role: 'cũ' | 'mới' | null; className?: string }) {
  if (!role) return null
  return (
    <span className={cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-xs font-medium text-foreground/80',
      className,
    )}>
      <span className={cn('size-1.5 rounded-full', role === 'cũ' ? 'bg-amber-600' : 'bg-teal-600')} aria-hidden />
      đồ {role}
    </span>
  )
}
