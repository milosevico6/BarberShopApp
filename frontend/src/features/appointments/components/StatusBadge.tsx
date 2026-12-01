import { Badge } from '@/components/ui/states'
import { STATUS_LABEL, type AppointmentStatus } from '../api'

const TONE: Record<AppointmentStatus, 'neutral' | 'accent' | 'danger'> = {
  Pending: 'neutral',
  Confirmed: 'accent',
  Completed: 'neutral',
  Cancelled: 'danger',
  NoShow: 'danger',
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge>
}
