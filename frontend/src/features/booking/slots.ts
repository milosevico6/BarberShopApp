import { formatTime, minutesOf } from '@/lib/datetime'
import type { Slot } from './api'

export type SlotGroup = { label: string; slots: Slot[] }

/** Deli slotove na pre podne / posle podne / veče (po lokalnom vremenu salona). */
export function groupSlots(slots: Slot[]): SlotGroup[] {
  const groups: SlotGroup[] = [
    { label: 'Pre podne', slots: [] },
    { label: 'Posle podne', slots: [] },
    { label: 'Veče', slots: [] },
  ]

  for (const slot of slots) {
    const minutes = minutesOf(formatTime(slot.startsAt))
    const index = minutes < 12 * 60 ? 0 : minutes < 17 * 60 ? 1 : 2
    groups[index]?.slots.push(slot)
  }

  return groups.filter((g) => g.slots.length > 0)
}
