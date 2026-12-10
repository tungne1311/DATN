import { CheckCircle2Icon, CheckIcon, CircleHelpIcon, XCircleIcon, XIcon } from 'lucide-react'

import { RoleTag } from '@/components/ObjectPicker'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { COLOR_BAD, COLOR_NEUTRAL, COLOR_OK, pct } from '@/lib/format'
import type { AnalyzeResult } from '@/lib/types'

export function SummaryCard({ result }: { result: AnalyzeResult }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card" data-summary aria-labelledby="summary-title">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-3.5">
        <h2 id="summary-title" className="text-base font-semibold xl:text-lg">Tổng kết cả video</h2>
        <p className="text-[13px] text-muted-foreground">
          {result.expected == null
            ? 'Chưa chọn đồ vật thật nên không chấm đúng/sai.'
            : 'Nhãn chiếm đa số của mỗi mô hình so với đồ vật thật.'}
        </p>
      </header>
      {result.story && (
        <p className="border-b bg-muted/40 px-5 py-3 text-[15px] leading-relaxed font-medium xl:text-base" data-story>
          <Story text={result.story} />
        </p>
      )}
      <Table className="text-[15px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-5">Mô hình</TableHead>
            <TableHead>Nhãn chiếm đa số</TableHead>
            <TableHead className="text-right">Tỉ lệ khung</TableHead>
            <TableHead className="text-right">Độ tin cậy TB</TableHead>
            <TableHead className="pr-5 text-right">Kết luận</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.summary.map((row, i) => (
            <TableRow key={row.model}>
              <TableCell className="py-3 pl-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-md bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <div>
                    <div className="font-semibold">{row.model}</div>
                    <div className="text-[13px] text-muted-foreground">{row.subtitle}</div>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="inline-flex items-center gap-2">
                  {row.top_name} <RoleTag role={row.top_role} />
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{pct(row.share)}</TableCell>
              <TableCell className="text-right tabular-nums">{pct(row.mean_conf)}</TableCell>
              <TableCell className="pr-5 text-right">
                <Verdict correct={row.correct} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="border-t px-5 py-3 text-[13px] leading-relaxed text-muted-foreground">
        Nhãn ở mỗi khung được bỏ phiếu trong cửa sổ khoảng 1 giây. Độ tin cậy là xác suất đã hiệu chỉnh nhiệt độ của
        từng mô hình, làm mượt trong cùng cửa sổ đó.
      </p>
    </section>
  )
}

function Verdict({ correct }: { correct: boolean | null }) {
  if (correct == null) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: COLOR_NEUTRAL }}>
        <CircleHelpIcon className="size-[18px]" aria-hidden /> chưa rõ
      </span>
    )
  }
  return correct ? (
    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: COLOR_OK }}>
      <CheckCircle2Icon className="size-[18px]" aria-hidden /> đúng
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: COLOR_BAD }}>
      <XCircleIcon className="size-[18px]" aria-hidden /> sai
    </span>
  )
}

/** Câu tổng kết từ API có dấu ✓ / ✗: hiển thị bằng icon thay cho ký tự. */
function Story({ text }: { text: string }) {
  return text.split(/([\u2713\u2717])/).map((part, i) =>
    part === '\u2713' ? <CheckIcon key={i} className="mx-0.5 inline size-4 -translate-y-px" strokeWidth={3} style={{ color: COLOR_OK }} aria-label="đúng" />
    : part === '\u2717' ? <XIcon key={i} className="mx-0.5 inline size-4 -translate-y-px" strokeWidth={3} style={{ color: COLOR_BAD }} aria-label="sai" />
    : part,
  )
}
