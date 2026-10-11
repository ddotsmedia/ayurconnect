import type { AyurEvent } from '../types/platform'

export const EVENTS: AyurEvent[] = []

export const EVENT_SLUGS = EVENTS.map((e) => e.slug)
export const getEvent = (slug: string) => EVENTS.find((e) => e.slug === slug)
