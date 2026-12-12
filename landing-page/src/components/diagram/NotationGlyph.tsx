import type { JSX } from 'react'
import type { NotationKind } from '../../data/notation'

function GlyphShape({ kind }: { kind: NotationKind }): JSX.Element {
  switch (kind) {
    case 'entity':
      return <rect className="glyph__line" height="26" width="60" x="30" y="20" />
    case 'weak-entity':
      return (
        <>
          <rect className="glyph__line" height="34" width="68" x="26" y="16" />
          <rect className="glyph__line" height="20" width="52" x="34" y="23" />
        </>
      )
    case 'attribute':
      return <ellipse className="glyph__line" cx="60" cy="32" rx="30" ry="15" />
    case 'multivalued':
      return (
        <>
          <ellipse className="glyph__line" cx="60" cy="32" rx="32" ry="17" />
          <ellipse className="glyph__line" cx="60" cy="32" rx="24" ry="11" />
        </>
      )
    case 'derived':
      return (
        <ellipse
          className="glyph__line glyph__line--dashed"
          cx="60"
          cy="32"
          rx="30"
          ry="15"
        />
      )
    case 'primary-key':
      return (
        <>
          <ellipse className="glyph__line" cx="60" cy="32" rx="30" ry="15" />
          <text className="glyph__text" x="60" y="36">
            id
          </text>
          <path className="glyph__key" d="M48 40 H72" />
        </>
      )
    case 'relationship':
      return <polygon className="glyph__line" points="60,14 88,32 60,50 32,32" />
    case 'identifying':
      return (
        <>
          <polygon className="glyph__line" points="60,10 94,32 60,54 26,32" />
          <polygon className="glyph__line" points="60,20 82,32 60,44 38,32" />
        </>
      )
    case 'participation':
      return (
        <>
          <path className="glyph__line" d="M12 24 V42" />
          <path className="glyph__line" d="M12 30 H108" />
          <path className="glyph__line" d="M12 36 H108" />
          <path className="glyph__line" d="M108 24 V42" />
          <text className="glyph__text" x="28" y="23">
            1
          </text>
          <text className="glyph__text" x="92" y="23">
            M
          </text>
        </>
      )
    default:
      return <rect className="glyph__line" height="26" width="60" x="30" y="20" />
  }
}

export function NotationGlyph({ kind }: { kind: NotationKind }): JSX.Element {
  return (
    <svg aria-hidden="true" className="glyph" focusable="false" viewBox="0 0 120 64">
      <GlyphShape kind={kind} />
    </svg>
  )
}
