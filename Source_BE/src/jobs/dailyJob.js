// Tác vụ nền hằng ngày gọi dbo.sp_Job_Daily (cập nhật SP hết hàng 'out', áp giá lịch, cập nhật khuyến mãi)
// và dọn mã email đã cũ.
import { callSp } from '../db/sp.js'
import { knex } from '../db/knex.js'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export async function runDailyJob() {
  await callSp('sp_Job_Daily')
  const purged = await knex('EmailAuthCodes')
    .where('CreatedAt', '<', knex.raw('DATEADD(DAY, -7, SYSUTCDATETIME())'))
    .del()
  if (purged) console.log(`[DailyJob] Đã dọn ${purged} mã email quá 7 ngày.`)
  console.log('[DailyJob] Đã chạy dbo.sp_Job_Daily thành công.')
}

function msUntilNextRun(hour = 0, minute = 5) {
  const now = new Date()
  const next = new Date(now)
  next.setHours(hour, minute, 0, 0)
  if (next <= now) next.setDate(next.getDate() + 1)
  return next.getTime() - now.getTime()
}

export function startDailyJobScheduler() {
  // Chạy 1 lần khi khởi động server, sau đó lặp lại mỗi ngày lúc 00:05
  runDailyJob().catch((err) => console.error('[DailyJob] Lỗi chạy lúc khởi động:', err.message))

  const scheduleNext = () => {
    const timer = setTimeout(async () => {
      try {
        await runDailyJob()
      } catch (err) {
        console.error('[DailyJob] Lỗi chạy định kỳ:', err.message)
      } finally {
        const interval = setInterval(() => {
          runDailyJob().catch((err) => console.error('[DailyJob] Lỗi chạy định kỳ:', err.message))
        }, ONE_DAY_MS)
        interval.unref?.()
      }
    }, msUntilNextRun(0, 5))
    timer.unref?.()
  }

  scheduleNext()
}
