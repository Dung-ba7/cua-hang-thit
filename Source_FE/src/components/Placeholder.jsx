import { Construction } from 'lucide-react'
import { PageHeader, Card, EmptyState } from '@/components/ui'

export default function Placeholder({ title, module }) {
  return (
    <>
      <PageHeader title={title} subtitle={`Module ${module}`} />
      <Card><EmptyState icon={Construction} title="Đang dựng giao diện" description="Màn hình này sẽ được thay bằng UI hoàn chỉnh." /></Card>
    </>
  )
}
