import type { SVGProps } from 'react'

export type VisualIconName =
  | 'spark' | 'bolt' | 'droplet' | 'snow' | 'clean' | 'tools'
  | 'paint' | 'car' | 'leaf' | 'book' | 'box' | 'home'
  | 'building' | 'land' | 'search' | 'arrow' | 'shield' | 'pin' | 'heart'

const paths: Record<VisualIconName, JSX.Element> = {
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>,
  spark: <><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
  bolt: <path d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/>,
  droplet: <path d="M12 2s7 7.2 7 12a7 7 0 1 1-14 0c0-4.8 7-12 7-12Z"/>,
  snow: <><path d="M12 2v20M4 7l16 10M20 7 4 17"/><path d="m9 4 3-2 3 2M9 20l3 2 3-2M4 11 4 7l4-1M16 18l4-1v-4M20 11V7l-4-1M8 18l-4-1v-4"/></>,
  clean: <><path d="m4 20 9-9M12 4l1.5 3.5L17 9l-3.5 1.5L12 14l-1.5-3.5L7 9l3.5-1.5L12 4Z"/><path d="m19 13 .8 2.2L22 16l-2.2.8L19 19l-.8-2.2L16 16l2.2-.8L19 13Z"/></>,
  tools: <><path d="m14.7 6.3 3-3a5 5 0 0 0-6.4 6.4L4 17a2.1 2.1 0 0 0 3 3l7.3-7.3a5 5 0 0 0 6.4-6.4l-3 3-3-3Z"/></>,
  paint: <><path d="M3 21h18M5 17l9-13 5 4-9 13H5v-4Z"/><path d="m12 7 5 4"/></>,
  car: <><path d="m5 11 1.5-5h11L19 11l2 2v5h-2v2h-3v-2H8v2H5v-2H3v-5l2-2Z"/><path d="M6 11h12M7 15h.01M17 15h.01"/></>,
  leaf: <><path d="M20 4C10 4 4 8 4 15a5 5 0 0 0 5 5c7 0 11-6 11-16Z"/><path d="M3 21c3-5 7-8 13-11"/></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17a2.5 2.5 0 0 1 2.5-2.5H20M8 7h8"/></>,
  box: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5v9l-9 5-9-5V8ZM12 13v9"/></>,
  home: <><path d="m3 11 9-8 9 8v10h-6v-6H9v6H3V11Z"/></>,
  building: <><path d="M4 21V4h11v17M15 9h5v12M8 8h3M8 12h3M8 16h3M18 13h.01M18 17h.01M2 21h20"/></>,
  land: <><path d="M3 18 8 6l5 7 3-4 5 9H3Z"/><path d="M7 18v-3m5 3v-2m5 2v-3"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>
}

export default function VisualIcon({
  name,
  size = 24,
  strokeWidth = 1.8,
  ...props
}: SVGProps<SVGSVGElement> & { name: VisualIconName; size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  )
}
