import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  id?: string
  name?: string
  placeholder?: string
  disabled?: boolean
  className?: string
  menuClassName?: string
  title?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  /** Compact icon-only trigger (e.g. split-button chevron). */
  chevronOnly?: boolean
  align?: 'start' | 'end'
}

/**
 * DOM-based dropdown replacement for native <select>.
 * Avoids Linux/Electron native popup focus bugs where clicking a <select> closes it immediately,
 * escapes overflow containers with fixed positioning, and mounts inside the closest open <dialog>
 * so it stays above modal backdrops.
 */
export const Select: React.FC<SelectProps> = ({
  value,
  options,
  onChange,
  id,
  placeholder,
  disabled = false,
  className = 'field',
  menuClassName = '',
  title,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  chevronOnly = false,
  align = 'start'
}) => {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [position, setPosition] = useState<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number } | null>(null)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const typeBufferRef = useRef('')
  const typeTimerRef = useRef<number | null>(null)
  const justClosedByPointerRef = useRef(false)
  const listId = useId()

  const selectedIndex = useMemo(() => options.findIndex(option => option.value === value), [options, value])
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const gap = 4
    const margin = 8
    const minWidth = chevronOnly ? Math.max(160, rect.width) : Math.max(rect.width, 120)
    const width = Math.min(minWidth, viewportW - margin * 2)
    let left = align === 'end' ? rect.right - width : rect.left
    left = Math.max(margin, Math.min(left, viewportW - width - margin))

    const spaceBelow = viewportH - rect.bottom - gap - margin
    const spaceAbove = rect.top - gap - margin
    const estimatedHeight = Math.min(280, Math.max(40, options.length * 32 + 8))
    const openUp = spaceBelow < Math.min(estimatedHeight, 180) && spaceAbove > spaceBelow

    if (openUp) {
      setPosition({
        bottom: viewportH - rect.top + gap,
        left,
        width,
        maxHeight: Math.max(80, Math.min(320, spaceAbove))
      })
    } else {
      setPosition({
        top: rect.bottom + gap,
        left,
        width,
        maxHeight: Math.max(80, Math.min(320, spaceBelow))
      })
    }
  }, [align, chevronOnly, options.length])

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const openMenu = useCallback((initialIndex?: number) => {
    if (disabled || !options.length) return
    const dialog = triggerRef.current?.closest('dialog')
    setPortalTarget(dialog instanceof HTMLElement ? dialog : document.body)
    const fallback = options.findIndex(option => !option.disabled)
    const start = initialIndex !== undefined
      ? initialIndex
      : selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : fallback
    setActiveIndex(start)
    setOpen(true)
  }, [disabled, options, selectedIndex])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return
    const onScrollOrResize = (event: Event) => {
      if (event.type === 'scroll' && menuRef.current?.contains(event.target as Node)) return
      updatePosition()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (menuRef.current?.contains(target)) return
      if (triggerRef.current?.contains(target)) return
      const label = triggerRef.current?.closest('label')
      if (label && label.contains(target)) return
      justClosedByPointerRef.current = true
      setOpen(false)
      window.setTimeout(() => { justClosedByPointerRef.current = false }, 0)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeMenu(true)
      } else if (event.key === 'Tab') {
        closeMenu(false)
      }
    }
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, updatePosition, closeMenu])

  useEffect(() => {
    if (!open || activeIndex < 0) return
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  useEffect(() => () => {
    if (typeTimerRef.current !== null) window.clearTimeout(typeTimerRef.current)
  }, [])

  const moveActive = (delta: 1 | -1) => {
    if (!options.length) return
    let idx = activeIndex < 0 ? (delta === 1 ? -1 : options.length) : activeIndex
    for (let step = 0; step < options.length; step++) {
      idx = (idx + delta + options.length) % options.length
      if (!options[idx]?.disabled) {
        setActiveIndex(idx)
        return
      }
    }
  }

  const pickByTypeahead = (char: string) => {
    typeBufferRef.current += char.toLowerCase()
    if (typeTimerRef.current !== null) window.clearTimeout(typeTimerRef.current)
    typeTimerRef.current = window.setTimeout(() => { typeBufferRef.current = '' }, 500)
    const query = typeBufferRef.current
    const start = open ? activeIndex + 1 : selectedIndex + 1
    const matchIndex = [...options.slice(start), ...options.slice(0, Math.max(0, start))]
      .findIndex(option => !option.disabled && option.label.toLowerCase().startsWith(query))
    if (matchIndex < 0) return
    const resolved = (Math.max(0, start) + matchIndex) % options.length
    if (open) setActiveIndex(resolved)
    else onChange(options[resolved].value)
  }

  const selectIndex = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    closeMenu(true)
    if (option.value !== value) onChange(option.value)
  }

  const onTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) openMenu()
      else moveActive(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) openMenu()
      else moveActive(-1)
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      const first = options.findIndex(option => !option.disabled)
      if (first >= 0) setActiveIndex(first)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) { setActiveIndex(i); break }
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) openMenu()
      else if (activeIndex >= 0) selectIndex(activeIndex)
      else closeMenu(false)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      closeMenu(true)
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      pickByTypeahead(event.key)
    }
  }

  const menu = open && position && portalTarget
    ? createPortal(
      <div
        ref={menuRef}
        id={listId}
        role="listbox"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        style={{
          position: 'fixed',
          top: position.top,
          bottom: position.bottom,
          left: position.left,
          minWidth: position.width,
          maxWidth: 'calc(100vw - 16px)',
          maxHeight: position.maxHeight,
          zIndex: 9999
        }}
        className={`overflow-y-auto rounded-lg border border-surface-650 bg-surface-900 py-1 text-zinc-100 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.75)] ${menuClassName}`}
      >
        {options.map((option, index) => {
          const isSelected = option.value === value
          const isActive = index === activeIndex
          return (
            <button
              key={`${option.value}-${index}`}
              ref={el => { optionRefs.current[index] = el }}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={option.disabled}
              onMouseEnter={() => { if (!option.disabled) setActiveIndex(index) }}
              onClick={event => {
                event.preventDefault()
                event.stopPropagation()
                selectIndex(index)
              }}
              className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs leading-snug ${
                option.disabled
                  ? 'text-zinc-600 cursor-not-allowed'
                  : isActive
                    ? 'bg-surface-800 text-white'
                    : isSelected
                      ? 'text-white'
                      : 'text-zinc-200 hover:bg-surface-800 hover:text-white'
              }`}
            >
              <span className="truncate">{option.label}</span>
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-zinc-200" aria-hidden />}
            </button>
          )
        })}
      </div>,
      portalTarget
    )
    : null

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        title={title}
        disabled={disabled}
        onClick={event => {
          event.stopPropagation()
          if (justClosedByPointerRef.current) return
          if (open) closeMenu(false)
          else openMenu()
        }}
        onKeyDown={onTriggerKeyDown}
        className={`flex items-center ${chevronOnly ? 'justify-center' : 'justify-between gap-2'} text-left disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        {!chevronOnly && (
          <span className="min-w-0 flex-1 truncate">
            {selectedOption?.label ?? placeholder ?? ''}
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {menu}
    </>
  )
}
