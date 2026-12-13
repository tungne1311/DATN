import { cn } from '@/lib/utils'

/** Chip "đồ thuộc task cũ / đồ mới": chấm hổ phách cho task cũ, xanh mòng két cho đồ mới. */
export function RoleTag({ role, className }: { role: 'cũ' | 'mới' | null; className?: string }) {
  if (!role) return null
  return (
    <span className={cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-xs font-medium text-foreground/80',
      className,
    )}>
      <span className={cn('size-1.5 rounded-full', role === 'cũ' ? 'bg-amber-600' : 'bg-teal-600')} aria-hidden />
      {role === 'cũ' ? 'đồ thuộc task cũ' : 'đồ mới'}
    </span>
  )
}
