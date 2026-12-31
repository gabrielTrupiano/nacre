const PATHS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  queue: 'M4 6h11M4 12h11M4 18h7M17 13v7l5-3.5Z',
  history: 'M4.5 8.5a8.5 8.5 0 1 1-1 3.5M4 4v4.5h4.5M12 7.5V12l3 2',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  add: 'M12 5v14M5 12h14',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  block: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM6 6l12 12',
  filter: 'M4 6h16M7 12h10M10 18h4',
  star: 'm12 4 2.4 5.2 5.6.7-4.1 3.9 1.1 5.6-5-2.8-5 2.8 1.1-5.6L4 9.9l5.6-.7Z',
  discover: 'm12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z',
  follows: 'M5 8h14v11H5ZM7.5 4.5h9M10.5 11v5l4-2.5Z',
  more: 'M7 10.5V20H4v-9.5ZM7 11l4-7c1.6 0 2.4 1 2.1 2.6L12.5 10H18c1.3 0 2.2 1.1 1.9 2.4l-1.3 6c-.2 1-1 1.6-2 1.6H7',
  less: 'M7 13.5V4H4v9.5ZM7 13l4 7c1.6 0 2.4-1 2.1-2.6L12.5 14H18c1.3 0 2.2-1.1 1.9-2.4l-1.3-6c-.2-1-1-1.6-2-1.6H7',
  back: 'm14.5 5-7 7 7 7',
} as const

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
)
