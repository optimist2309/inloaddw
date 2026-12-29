export type CameraState = "idle" | "busy" | "done";

const BLADES = [0, 60, 120, 180, 240, 300];

export function Lens({ state }: { state: CameraState }) {
  return (
    <svg
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      data-state={state}
      className="iris size-36 drop-shadow-lg sm:size-44"
    >
      <defs>
        <radialGradient id="glass" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#7fb6e8" />
          <stop offset="0.45" stopColor="#274a86" />
          <stop offset="1" stopColor="#0a1024" />
        </radialGradient>
        <clipPath id="barrel">
          <circle r="31" />
        </clipPath>
      </defs>
      <circle r="49" fill="#171516" />
      <circle r="45" fill="#2c2a2b" />
      <circle r="38" fill="#171516" />
      <circle
        r="41.5"
        fill="none"
        stroke="#8b8583"
        strokeWidth="2.5"
        strokeDasharray="0.6 3.746"
      />
      <circle r="31" fill="url(#glass)" />
      <g clipPath="url(#barrel)">
        <g className="iris-blades">
          {BLADES.map((angle) => (
            <rect
              key={angle}
              x="0"
              y="-60"
              width="70"
              height="120"
              fill="#211f20"
              stroke="#565152"
              strokeWidth="0.7"
              className="iris-blade"
              style={{ "--angle": `${angle}deg` } as React.CSSProperties}
            />
          ))}
        </g>
      </g>
      <path
        d="M-23 -9 A25 25 0 0 1 -7 -24"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CameraFront({ state }: { state: CameraState }) {
  return (
    <div aria-hidden="true" className="relative flex justify-center py-6">
      <div className="rainbow absolute inset-x-0 top-1/2 h-14 -translate-y-1/2 sm:h-16" />
      <div
        data-state={state}
        className="flash absolute top-5 left-5 h-9 w-16 rounded-md border-4 border-[#171516] bg-[#d9dde0] sm:left-7 sm:w-24"
      />
      <div className="absolute top-5 right-5 flex size-9 items-center justify-center rounded-md bg-[#171516] sm:right-7">
        <div className="size-4 rounded-full bg-[#274a86] ring-2 ring-[#565152]" />
      </div>
      <div className="relative">
        <Lens state={state} />
      </div>
    </div>
  );
}
