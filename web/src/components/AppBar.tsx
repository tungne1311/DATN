import { useEffect, useState } from 'react'
import { BookOpenIcon } from 'lucide-react'

import { fetchHealth, type Health } from '@/lib/api'
import { cn } from '@/lib/utils'

/** Biểu tượng: ba ô nhìn cùng một vật, ô giữa đậm nhất. */
function Mark() {
  return (
    <svg viewBox="0 0 28 28" className="size-7 shrink-0" aria-hidden>
      <rect width="28" height="28" rx="7" className="fill-primary" />
      <rect x="5" y="9" width="5" height="10" rx="1.5" fill="white" opacity=".45" />
      <rect x="11.5" y="7" width="5" height="14" rx="1.5" fill="white" />
      <rect x="18" y="9" width="5" height="10" rx="1.5" fill="white" opacity=".45" />
    </svg>
  )
}

export function AppBar() {
  const [health, setHealth] = useState<Health | null>(null)
  const [down, setDown] = useState(false)

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => setDown(true))
  }, [])

  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="mx-auto flex h-14 max-w-[1880px] items-center gap-3 px-4 sm:gap-4 sm:px-5 xl:px-8">
        <div className="flex items-center gap-2.5">
          <Mark />
          <span className="hidden text-sm font-semibold tracking-tight whitespace-nowrap sm:inline">Demo EFCIL</span>
        </div>
        <span className="hidden h-5 w-px bg-border sm:block" aria-hidden />
        <h1 className="min-w-0 text-sm/tight font-semibold tracking-tight text-balance sm:truncate sm:text-base xl:text-lg">
          Robot học thêm đồ vật mới mà không giữ ảnh cũ
        </h1>
        <div className="ml-auto flex items-center gap-2">
          <span
            className={cn(
              'hidden items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap sm:inline-flex',
              down ? 'border-red-200 bg-red-50 text-red-800' : 'bg-card text-muted-foreground',
            )}
            role="status"
          >
            <span className={cn('size-1.5 rounded-full', down ? 'bg-[#d64541]' : health ? 'bg-[#1e9e57]' : 'bg-muted-foreground/40')} />
            {down
              ? 'Không kết nối được server'
              : health
                ? `Sẵn sàng · ${health.device.toUpperCase()} · ${health.num_classes} đồ vật`
                : 'Đang kết nối…'}
          </span>
          <a
            href="/docs"
            target="_blank"
            rel="noreferrer"
            aria-label="Tài liệu API"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <BookOpenIcon className="size-4" /> <span className="hidden sm:inline">API</span>
          </a>
        </div>
      </div>
    </header>
  )
}
