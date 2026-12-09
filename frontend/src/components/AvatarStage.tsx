import type { CSSProperties } from 'react'
import type { AvatarPose } from '../machine/interactionMachine.ts'
import './AvatarStage.css'

type Props = {
  pose: AvatarPose
  /** Otwarcie ust 0–1 (głośność mowy DORY). */
  mouth: number
}

// Robot DORA w warstwach SVG; wygląd każdej pozy w AvatarStage.css (data-pose).
export function AvatarStage({ pose, mouth }: Props) {
  return (
    <section className="avatar-stage" aria-label="Awatar DORY">
      <svg
        className="robot"
        data-pose={pose}
        viewBox="0 0 400 460"
        style={{ '--mouth': Math.min(1, Math.max(0, mouth)) } as CSSProperties}
        aria-hidden="true"
      >
        <ellipse cx="200" cy="440" rx="110" ry="12" className="robot-shadow" />
        <g className="robot-body">
          <rect
            x="128"
            y="290"
            width="144"
            height="140"
            rx="40"
            className="robot-shell"
          />
          <rect
            x="170"
            y="330"
            width="60"
            height="40"
            rx="12"
            className="robot-panel"
          />
          <circle cx="200" cy="350" r="9" className="robot-light" />
          <rect
            x="182"
            y="266"
            width="36"
            height="30"
            rx="8"
            className="robot-joint"
          />
          <rect
            x="94"
            y="300"
            width="30"
            height="96"
            rx="15"
            className="robot-shell"
          />
          <g className="robot-arm">
            <rect
              x="276"
              y="300"
              width="30"
              height="96"
              rx="15"
              className="robot-shell"
            />
          </g>
          <g className="robot-head">
            <path d="M200 92 V60" className="robot-antenna" />
            <circle cx="200" cy="52" r="12" className="robot-light" />
            <rect
              x="90"
              y="92"
              width="220"
              height="180"
              rx="56"
              className="robot-shell"
            />
            <rect
              x="72"
              y="150"
              width="22"
              height="64"
              rx="11"
              className="robot-joint"
            />
            <rect
              x="306"
              y="150"
              width="22"
              height="64"
              rx="11"
              className="robot-joint"
            />
            <rect
              x="114"
              y="118"
              width="172"
              height="128"
              rx="40"
              className="robot-visor"
            />
            <g className="robot-eyes">
              <g className="robot-eye robot-eye-left">
                <rect x="148" y="152" width="30" height="40" rx="15" />
                <rect
                  x="146"
                  y="150"
                  width="34"
                  height="44"
                  className="robot-lid"
                />
              </g>
              <g className="robot-eye robot-eye-right">
                <rect x="222" y="152" width="30" height="40" rx="15" />
                <rect
                  x="220"
                  y="150"
                  width="34"
                  height="44"
                  className="robot-lid"
                />
              </g>
            </g>
            <path
              d="M148 180 q15 -18 30 0 M222 180 q15 -18 30 0"
              className="robot-happy"
            />
            <path
              d="M146 146 L178 136 M222 136 L254 146"
              className="robot-brows"
            />
            <rect
              x="176"
              y="204"
              width="48"
              height="28"
              rx="12"
              className="robot-mouth"
            />
            <circle cx="134" cy="214" r="8" className="robot-cheek" />
            <circle cx="266" cy="214" r="8" className="robot-cheek" />
          </g>
        </g>
      </svg>
    </section>
  )
}
