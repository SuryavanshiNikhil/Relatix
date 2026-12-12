export interface NavLink {
  label: string
  href: string
}

export const PRIMARY_NAV: NavLink[] = [
  { label: 'Notation', href: '#notation' },
  { label: 'Workflow', href: '#workflow' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Outputs', href: '#outputs' },
  { label: 'FAQ', href: '#faq' },
]

export const FOOTER_NAV: ReadonlyArray<{ title: string; links: NavLink[] }> = [
  {
    title: 'Product',
    links: [
      { label: 'Notation', href: '#notation' },
      { label: 'Workflow', href: '#workflow' },
      { label: 'Capabilities', href: '#capabilities' },
      { label: 'Outputs', href: '#outputs' },
    ],
  },
  {
    title: 'Reference',
    links: [
      { label: 'Validation', href: '#validation' },
      { label: 'Principles', href: '#principles' },
      { label: 'Availability', href: '#availability' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
]
