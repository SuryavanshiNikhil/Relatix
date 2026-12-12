import type { JSX } from 'react'

export function ChenDiagram(): JSX.Element {
  return (
    <svg
      aria-labelledby="chen-diagram-title chen-diagram-desc"
      className="chen"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      viewBox="0 0 760 520"
    >
      <title id="chen-diagram-title">Illustrative Chen ER diagram</title>
      <desc id="chen-diagram-desc">
        Two entities, Customer and Orders, joined by a one-to-many Places relationship with
        attributes and primary key underlines.
      </desc>

      <g className="chen__connectors">
        <path className="chen__line" d="M72 120 L104 228" pathLength={1} />
        <path className="chen__line" d="M208 84 L154 228" pathLength={1} />
        <path className="chen__line" d="M100 392 L113 288" pathLength={1} />
        <path className="chen__line chen__line--double" d="M196 253 H314" pathLength={1} />
        <path className="chen__line chen__line--double" d="M196 263 H314" pathLength={1} />
        <path className="chen__line" d="M446 258 H564" pathLength={1} />
        <path className="chen__line" d="M628 120 L632 228" pathLength={1} />
        <path className="chen__line" d="M690 200 L654 228" pathLength={1} />
        <path className="chen__line" d="M678 392 L654 288" pathLength={1} />
      </g>

      <g className="chen__attributes">
        <ellipse className="chen__shape" cx="78" cy="96" rx="64" ry="27" />
        <text className="chen__attribute-label" x="78" y="97">
          CUSTOMER_ID
        </text>
        <path className="chen__key" d="M32 106 H124" />

        <ellipse className="chen__shape" cx="226" cy="62" rx="48" ry="24" />
        <text className="chen__attribute-label" x="226" y="63">
          NAME
        </text>

        <ellipse className="chen__shape" cx="82" cy="414" rx="49" ry="23" />
        <text className="chen__attribute-label" x="82" y="415">
          EMAIL
        </text>

        <ellipse className="chen__shape" cx="624" cy="96" rx="54" ry="26" />
        <text className="chen__attribute-label" x="624" y="97">
          ORDER_ID
        </text>
        <path className="chen__key" d="M588 105 H660" />

        <ellipse className="chen__shape" cx="698" cy="178" rx="56" ry="23" />
        <text className="chen__attribute-label" x="698" y="179">
          PLACED_AT
        </text>

        <ellipse className="chen__shape" cx="698" cy="414" rx="45" ry="22" />
        <text className="chen__attribute-label" x="698" y="415">
          STATUS
        </text>
      </g>

      <g className="chen__entities">
        <rect className="chen__shape" height="60" width="156" x="40" y="228" />
        <text className="chen__entity-label" x="118" y="259">
          CUSTOMER
        </text>

        <rect className="chen__shape" height="60" width="156" x="564" y="228" />
        <text className="chen__entity-label" x="642" y="259">
          ORDERS
        </text>
      </g>

      <g className="chen__relationships">
        <polygon className="chen__shape" points="380,211 446,258 380,305 314,258" />
        <text className="chen__relationship-label" x="380" y="259">
          PLACES
        </text>
      </g>

      <g className="chen__cardinality">
        <text x="224" y="244">
          1
        </text>
        <text x="526" y="244">
          M
        </text>
      </g>
    </svg>
  )
}
