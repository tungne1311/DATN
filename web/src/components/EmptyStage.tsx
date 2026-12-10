import type { ReactNode } from 'react'
import { FilmIcon } from 'lucide-react'

import { MODEL_CARDS } from '@/lib/models'

/** Trước khi có kết quả: ba khung trống, mỗi khung nói mô hình đó đã học gì. */
export function EmptyStage() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 xl:gap-5" aria-label="Ba mô hình sẽ được so sánh">
      {MODEL_CARDS.map((m) => (
        <article key={m.key} className="flex flex-col overflow-hidden rounded-xl border bg-card">
          <LensHeader index={m.index} title={m.title} subtitle={m.subtitle} />
          <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 bg-stage px-8 text-center">
            <FilmIcon className="size-7 text-white/30" aria-hidden />
            <p className="max-w-72 text-base leading-relaxed text-balance text-white/80 xl:text-lg">
              {m.learned.split('fine-tune').flatMap((part, j) => (j ? [<span key={j} className="whitespace-nowrap">fine-tune</span>, part] : [part]))}
            </p>
          </div>
          <div className="px-4 py-3.5 text-sm text-muted-foreground">Chưa có kết quả. Chọn video rồi bấm Phân tích.</div>
        </article>
      ))}
    </div>
  )
}

export function LensHeader({ index, title, subtitle, children }: {
  index: number
  title: string
  subtitle: string
  children?: ReactNode
}) {
  return (
    <header className="flex min-h-14 items-center gap-3 border-b px-4 py-2.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground tabular-nums"
            aria-hidden>
        {index}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[15px] leading-tight font-semibold xl:text-base">{title}</h3>
        <p className="truncate text-[13px] leading-tight text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </header>
  )
}
