import { useState } from 'react'

const SEVERITY_COLORS = {
  Critical: '#dc2626',
  Medium: '#d97706',
  Low: '#16a34a',
}

export default function NearbyIssuesMap({
  issues,
  selectedIssueId,
  hoveredIssueId,
  onSelectIssue,
  onHoverIssue,
  youAreHereLabel = 'You are here',
}) {
  const [localHovered, setLocalHovered] = useState(null)
  const activeHover = issues.find((i) => i.id === (hoveredIssueId || localHovered))

  return (
    <div className="relative w-full h-[320px] sm:h-[370px] lg:h-[400px] rounded-xl overflow-hidden bg-white select-none">
      <svg
        viewBox="0 0 596 450"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Map of nearby reported issues around Pita Kotte"
      >
        {/* Background streets (white) */}
        <rect x="0" y="0" width="596" height="450" fill="#ffffff" />

        {/* City blocks (soft cool grey) arranged cleanly to match street grid */}
        <g fill="#e5eaef">
          {/* Row 1 (y: 0..94) */}
          <rect x="0" y="0" width="112" height="94" rx="4" />
          <rect x="122" y="0" width="174" height="94" rx="4" />
          <rect x="310" y="0" width="162" height="94" rx="4" />
          <rect x="482" y="0" width="114" height="94" rx="4" />

          {/* Row 2 left (y: 104..176) */}
          <rect x="0" y="104" width="112" height="72" rx="4" />
          <rect x="122" y="104" width="174" height="72" rx="4" />

          {/* Row 3 left (y: 186..256) */}
          <rect x="0" y="186" width="112" height="70" rx="4" />
          <rect x="122" y="186" width="174" height="70" rx="4" />

          {/* Row 2 + 3 merged right blocks (y: 104..256) */}
          <rect x="310" y="104" width="162" height="152" rx="4" />
          <rect x="482" y="104" width="114" height="152" rx="4" />

          {/* Row 4 left tall blocks (y: 270..386) */}
          <rect x="0" y="270" width="112" height="116" rx="4" />
          <rect x="122" y="270" width="174" height="116" rx="4" />

          {/* Row 4 right split blocks (y: 270..338 & y: 348..386) */}
          <rect x="310" y="270" width="162" height="68" rx="4" />
          <rect x="482" y="270" width="114" height="68" rx="4" />
          <rect x="310" y="348" width="162" height="38" rx="4" />
          <rect x="482" y="348" width="114" height="38" rx="4" />

          {/* Row 5 bottom blocks (y: 396..450) */}
          <rect x="0" y="396" width="112" height="54" rx="4" />
          <rect x="122" y="396" width="174" height="54" rx="4" />
          <rect x="310" y="396" width="162" height="54" rx="4" />
          <rect x="482" y="396" width="114" height="54" rx="4" />
        </g>

        {/* Soft pastel green park zone (upper right) */}
        <rect
          x="404"
          y="34"
          width="152"
          height="114"
          rx="10"
          fill="#bbf7d0"
          fillOpacity="0.48"
        />

        {/* Soft pastel blue water / lake zone (lower left) */}
        <rect
          x="32"
          y="324"
          width="134"
          height="108"
          rx="10"
          fill="#bfdbfe"
          fillOpacity="0.5"
        />

        {/* Your Location Marker (Blue dot + halo + label) */}
        <g>
          <circle cx="303" cy="263" r="20" fill="#3b82f6" fillOpacity="0.2" />
          <circle
            cx="303"
            cy="263"
            r="7"
            fill="#2563eb"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
          <text
            x="315"
            y="289"
            fill="#1e3a8a"
            fontSize="11.5"
            fontWeight="700"
            fontFamily="Inter, sans-serif"
          >
            {youAreHereLabel}
          </text>
        </g>

        {/* Issue Severity Markers */}
        {issues.map((issue) => {
          const isSelected = selectedIssueId === issue.id
          const isHovered = (hoveredIssueId || localHovered) === issue.id
          const fill = SEVERITY_COLORS[issue.severity] || '#16a34a'
          const r = isSelected ? 12 : isHovered ? 11.5 : 9.5

          return (
            <g
              key={issue.id}
              className="cursor-pointer"
              onMouseEnter={() => {
                setLocalHovered(issue.id)
                onHoverIssue?.(issue.id)
              }}
              onMouseLeave={() => {
                setLocalHovered(null)
                onHoverIssue?.(null)
              }}
              onClick={() => onSelectIssue?.(issue)}
            >
              {/* Subtle highlight ring on hover/select */}
              {(isSelected || isHovered) && (
                <circle
                  cx={issue.mapX}
                  cy={issue.mapY}
                  r={r + 5}
                  fill={fill}
                  fillOpacity="0.22"
                />
              )}

              {/* Main pin dot */}
              <circle
                cx={issue.mapX}
                cy={issue.mapY}
                r={r}
                fill={fill}
                stroke="#ffffff"
                strokeWidth="2.2"
                className="transition-all duration-150"
              />

              {/* White exclamation mark for Critical issues */}
              {issue.severity === 'Critical' && (
                <text
                  x={issue.mapX}
                  y={issue.mapY + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11.5"
                  fontWeight="800"
                  fontFamily="Inter, sans-serif"
                  className="pointer-events-none"
                >
                  !
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {/* Floating Tooltip on Marker Hover */}
      {activeHover && (
        <div
          className="absolute z-20 pointer-events-none bg-slate-900/95 text-white text-xs rounded-xl py-2 px-3 shadow-xl border border-slate-700/80 max-w-[230px]"
          style={{
            left: `${Math.min(Math.max((activeHover.mapX / 596) * 100, 18), 80)}%`,
            top: `${Math.max((activeHover.mapY / 450) * 100 - 6, 12)}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="font-bold text-white leading-snug">{activeHover.title}</div>
          <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
            <span>{activeHover.distanceText}</span>
            <span>·</span>
            <span>{activeHover.status}</span>
          </div>
        </div>
      )}
    </div>
  )
}
