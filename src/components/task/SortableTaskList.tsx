import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AnimatePresence } from 'motion/react'
import { useData } from '@/store/data'
import type { Task } from '@/store/schema'
import { cn } from '@/lib/cn'
import { TaskRow } from './TaskRow'

/** A vertical list of open tasks, reorderable with a drag handle (pointer, touch long-press or keyboard). */
export function SortableTaskList({ tasks, showDay, hideList }: { tasks: Task[]; showDay?: boolean; hideList?: boolean }) {
  const reorder = useData((s) => s.reorder)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = tasks.map((t) => t.id)

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    reorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="grid gap-2">
          <AnimatePresence initial={false}>
            {tasks.map((t, i) => (
              <SortableItem key={t.id} index={i} task={t} showDay={showDay} hideList={hideList} />
            ))}
          </AnimatePresence>
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function SortableItem({ task, showDay, hideList, index }: { task: Task; showDay?: boolean; hideList?: boolean; index: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative', isDragging && 'z-10 [&_.group]:shadow-[0_12px_32px_-12px_rgb(21_19_26/0.35)] [&_.group]:ring-tangerine')}
    >
      <TaskRow
        task={task}
        index={index}
        showDay={showDay}
        hideList={hideList}
        handle={
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Reorder "${task.title}"`}
            className="grid h-10 w-7 cursor-grab touch-none place-items-center rounded-md text-muted opacity-60 hover:opacity-100 active:cursor-grabbing"
          >
            <svg viewBox="0 0 10 16" className="h-4 w-2.5" fill="currentColor" aria-hidden="true">
              {[2, 8, 14].flatMap((y) => [<circle key={`a${y}`} cx="2" cy={y} r="1.5" />, <circle key={`b${y}`} cx="8" cy={y} r="1.5" />])}
            </svg>
          </button>
        }
      />
    </li>
  )
}
