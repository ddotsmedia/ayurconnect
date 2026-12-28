import NextLink from 'next/link'
import type { ComponentProps } from 'react'

// next/link without background preloading: pages are only fetched when clicked,
// so menus and card grids don't make the server render pages nobody opens.
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />
}
