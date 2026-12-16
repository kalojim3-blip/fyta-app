"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  computeTargetJoints,
  createNeutralJoints,
  lerpJoints,
  LuffyJoints,
} from "@/lib/luffy-brain";

export interface LuffyPuppetHandle {
  applyJoints: (joints: LuffyJoints) => void;
}

interface LuffyPuppetProps {
  className?: string;
  autoIdle?: boolean;
}

export const LuffyPuppet = forwardRef<LuffyPuppetHandle, LuffyPuppetProps>(
  function LuffyPuppet({ className = "h-36 w-40", autoIdle = false }, ref) {
    const shadowRef = useRef<SVGEllipseElement | null>(null);
    const bodyRigRef = useRef<SVGGElement | null>(null);
    const torsoRef = useRef<SVGGElement | null>(null);
    const tailRef = useRef<SVGGElement | null>(null);
    const hindFarRef = useRef<SVGGElement | null>(null);
    const frontFarRef = useRef<SVGGElement | null>(null);
    const hindNearRef = useRef<SVGGElement | null>(null);
    const frontNearRef = useRef<SVGGElement | null>(null);
    const pawPadsRef = useRef<SVGGElement | null>(null);
    const headRef = useRef<SVGGElement | null>(null);
    const earLeftRef = useRef<SVGGElement | null>(null);
    const earRightRef = useRef<SVGGElement | null>(null);
    const pupilLeftRef = useRef<SVGGElement | null>(null);
    const pupilRightRef = useRef<SVGGElement | null>(null);
    const eyelidLeftRef = useRef<SVGRectElement | null>(null);
    const eyelidRightRef = useRef<SVGRectElement | null>(null);
    const squintLeftRef = useRef<SVGPathElement | null>(null);
    const squintRightRef = useRef<SVGPathElement | null>(null);
    const eyeGroupLeftRef = useRef<SVGGElement | null>(null);
    const eyeGroupRightRef = useRef<SVGGElement | null>(null);
    const blushLeftRef = useRef<SVGEllipseElement | null>(null);
    const blushRightRef = useRef<SVGEllipseElement | null>(null);
    const mouthCavityRef = useRef<SVGPathElement | null>(null);
    const teethRef = useRef<SVGGElement | null>(null);
    const tongueRef = useRef<SVGGElement | null>(null);
    const noseRef = useRef<SVGGElement | null>(null);

    const applyJoints = (j: LuffyJoints) => {
      if (shadowRef.current) {
        shadowRef.current.setAttribute("rx", (46 * j.shadowScale).toFixed(2));
        shadowRef.current.setAttribute(
          "opacity",
          j.shadowOpacity.toFixed(3)
        );
      }

      if (bodyRigRef.current) {
        bodyRigRef.current.setAttribute(
          "transform",
          `translate(90 ${106 + j.bodyY}) rotate(${j.bodyTilt.toFixed(2)}) scale(${j.bodyScaleX.toFixed(3)} ${j.bodyScaleY.toFixed(3)}) translate(-90 -106)`
        );
      }

      if (torsoRef.current) {
        const sitDrop = j.sitBlend * 8;
        const sitPitch = j.sitBlend * -14;
        torsoRef.current.setAttribute(
          "transform",
          `translate(82 ${108 + sitDrop}) rotate(${sitPitch.toFixed(2)}) translate(-82 -108)`
        );
      }

      if (tailRef.current) {
        const sitTailY = j.sitBlend * 11;
        tailRef.current.setAttribute(
          "transform",
          `translate(44 ${95 + sitTailY}) rotate(${(-j.tailAngle).toFixed(2)}) translate(-44 -95)`
        );
      }

      if (hindFarRef.current) {
        const sitY = j.sitBlend * 8;
        hindFarRef.current.setAttribute(
          "transform",
          `translate(56 ${111 + sitY}) rotate(${j.hindFarAngle.toFixed(2)}) translate(-56 -111)`
        );
      }

      if (frontFarRef.current) {
        frontFarRef.current.setAttribute(
          "transform",
          `translate(108 ${112}) rotate(${j.frontFarAngle.toFixed(2)}) translate(-108 -112)`
        );
      }

      if (hindNearRef.current) {
        const sitY = j.sitBlend * 6;
        hindNearRef.current.setAttribute(
          "transform",
          `translate(${(50 + j.hindNearLiftX).toFixed(2)} ${(112 + sitY + j.hindNearLiftY).toFixed(2)}) rotate(${j.hindNearAngle.toFixed(2)}) translate(-50 -112)`
        );
      }

      if (frontNearRef.current) {
        frontNearRef.current.setAttribute(
          "transform",
          `translate(98 ${(113 + j.frontNearLiftY).toFixed(2)}) rotate(${j.frontNearAngle.toFixed(2)}) translate(-98 -113)`
        );
      }

      if (pawPadsRef.current) {
        const showPads = j.frontNearAngle < -42 ? 1 : 0;
        pawPadsRef.current.setAttribute("opacity", String(showPads));
      }

      if (headRef.current) {
        headRef.current.setAttribute(
          "transform",
          `translate(${(110 + j.headX).toFixed(2)} ${(72 + j.headY).toFixed(2)}) rotate(${j.headAngle.toFixed(2)}) translate(-110 -72)`
        );
      }

      if (earLeftRef.current) {
        earLeftRef.current.setAttribute(
          "transform",
          `translate(90 48) rotate(${j.earLeftAngle.toFixed(2)}) translate(-90 -48)`
        );
      }

      if (earRightRef.current) {
        earRightRef.current.setAttribute(
          "transform",
          `translate(132 48) rotate(${j.earRightAngle.toFixed(2)}) translate(-132 -48)`
        );
      }

      const lookDx = j.eyeLookX * 2.8;
      const lookDy = j.eyeLookY * 2.2;
      if (pupilLeftRef.current) {
        pupilLeftRef.current.setAttribute(
          "transform",
          `translate(${lookDx.toFixed(2)} ${lookDy.toFixed(2)})`
        );
      }
      if (pupilRightRef.current) {
        pupilRightRef.current.setAttribute(
          "transform",
          `translate(${lookDx.toFixed(2)} ${lookDy.toFixed(2)})`
        );
      }

      const wideScale = 1 + j.eyeWide * 0.14;
      if (eyeGroupLeftRef.current) {
        eyeGroupLeftRef.current.setAttribute(
          "transform",
          `translate(103 66) scale(${wideScale.toFixed(3)}) translate(-103 -66)`
        );
      }
      if (eyeGroupRightRef.current) {
        eyeGroupRightRef.current.setAttribute(
          "transform",
          `translate(124 66) scale(${wideScale.toFixed(3)}) translate(-124 -66)`
        );
      }

      const lidH = (j.eyeBlink * 20).toFixed(2);
      if (eyelidLeftRef.current) {
        eyelidLeftRef.current.setAttribute("height", lidH);
      }
      if (eyelidRightRef.current) {
        eyelidRightRef.current.setAttribute("height", lidH);
      }

      const squintOp = j.eyeSquint.toFixed(3);
      if (squintLeftRef.current) {
        squintLeftRef.current.setAttribute("opacity", squintOp);
      }
      if (squintRightRef.current) {
        squintRightRef.current.setAttribute("opacity", squintOp);
      }

      const blushOp = j.blushOpacity.toFixed(3);
      if (blushLeftRef.current) {
        blushLeftRef.current.setAttribute("opacity", blushOp);
      }
      if (blushRightRef.current) {
        blushRightRef.current.setAttribute("opacity", blushOp);
      }

      if (mouthCavityRef.current) {
        const sy = Math.max(0.08, j.mouthOpen);
        mouthCavityRef.current.setAttribute(
          "transform",
          `translate(115 80) scale(1 ${sy.toFixed(3)}) translate(-115 -80)`
        );
      }

      if (teethRef.current) {
        teethRef.current.setAttribute(
          "opacity",
          j.mouthOpen > 0.2 ? "1" : "0"
        );
      }

      if (tongueRef.current) {
        const ty = Math.max(0.02, j.tongueOut);
        const wagRot = j.tongueWag * 16 - j.tongueCurve * 24;
        const curveSkew = j.tongueCurve * -14;
        tongueRef.current.setAttribute(
          "transform",
          `translate(115 83) rotate(${wagRot.toFixed(2)}) skewX(${curveSkew.toFixed(2)}) scale(1 ${ty.toFixed(3)}) translate(-115 -83)`
        );
        tongueRef.current.setAttribute(
          "opacity",
          j.tongueOut > 0.04 ? "1" : "0"
        );
      }

      if (noseRef.current) {
        noseRef.current.setAttribute(
          "transform",
          `translate(0 ${j.noseWiggle.toFixed(2)})`
        );
      }
    };

    useImperativeHandle(ref, () => ({ applyJoints }), []);

    // Optional self-driven breathing/blinking idle loop (used in Settings avatar preview)
    useEffect(() => {
      if (!autoIdle) return;

      let raf = 0;
      let lastTs = performance.now();
      let globalTime = 0;
      let nextBlinkAt = 2.4;
      let current = createNeutralJoints();

      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        globalTime += dt;

        let blink = 0;
        if (globalTime >= nextBlinkAt) {
          const bElapsed = globalTime - nextBlinkAt;
          if (bElapsed < 0.16) {
            blink = Math.sin((bElapsed / 0.16) * Math.PI);
          } else {
            nextBlinkAt = globalTime + 2.2 + Math.random() * 2.5;
          }
        }

        const target = computeTargetJoints("sitting", globalTime, globalTime, blink);
        current = lerpJoints(current, target, 1 - Math.exp(-12 * dt));
        applyJoints(current);
        raf = requestAnimationFrame(tick);
      };

      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [autoIdle]);

    return (
      <svg
        viewBox="0 0 180 160"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="luffyEyeWhite" cx="42%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="85%" stopColor="#F5F3EE" />
            <stop offset="100%" stopColor="#DCD8D0" />
          </radialGradient>
          <linearGradient id="luffyFurDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5C6168" />
            <stop offset="55%" stopColor="#3B3F46" />
            <stop offset="100%" stopColor="#26292E" />
          </linearGradient>
          <linearGradient id="luffyFurTan" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F1BA78" />
            <stop offset="55%" stopColor="#D78E49" />
            <stop offset="100%" stopColor="#AE682C" />
          </linearGradient>
          <linearGradient id="luffyHarness" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A5EC41" />
            <stop offset="60%" stopColor="#7FD025" />
            <stop offset="100%" stopColor="#60AD18" />
          </linearGradient>
          <linearGradient id="luffyTongue" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FF9BB2" />
            <stop offset="60%" stopColor="#F56E8E" />
            <stop offset="100%" stopColor="#D6496C" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse
          ref={shadowRef}
          cx="82"
          cy="148"
          rx="46"
          ry="7.5"
          fill="#1B2A1E"
          opacity="0.28"
        />

        <g ref={bodyRigRef}>
          {/* 1. Far Hind Leg */}
          <g ref={hindFarRef}>
            <path
              d="M52,108 C47,120 48,134 51,142 C53,146 63,146 64,141 C65,134 62,120 63,108 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <ellipse
              cx="58"
              cy="142"
              rx="8"
              ry="4.5"
              fill="#D9904A"
              stroke="#241B14"
              strokeWidth="2"
            />
          </g>

          {/* 2. Far Front Leg */}
          <g ref={frontFarRef}>
            <path
              d="M103,109 C103,121 105,134 108,142 C110,146 120,146 121,141 C121,134 116,120 114,109 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <ellipse
              cx="115"
              cy="142"
              rx="8.2"
              ry="4.6"
              fill="#D9904A"
              stroke="#241B14"
              strokeWidth="2"
            />
          </g>

          {/* 3. Fluffy Wagging Tail */}
          <g ref={tailRef}>
            <path
              d="M46,96 C34,90 28,76 34,68 C39,65 45,70 46,78 C49,74 54,79 52,92 Z"
              fill="url(#luffyFurDark)"
              stroke="#241B14"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M36,75 C39,73 43,78 44,86"
              fill="none"
              stroke="#D89858"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>

          {/* 4. Torso + Lime-Green Harness */}
          <g ref={torsoRef}>
            {/* Charcoal furry body */}
            <path
              d="M44,102 C44,85 60,76 82,78 C100,80 113,90 114,106 C115,120 99,126 78,125 C55,124 44,117 44,102 Z"
              fill="url(#luffyFurDark)"
              stroke="#241B14"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Silver-grey fur highlight streaks on back */}
            <path
              d="M54,90 Q69,84 84,88 M58,97 Q72,92 86,96"
              fill="none"
              stroke="#8B919A"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Golden tan chest fluff */}
            <path
              d="M90,94 C101,94 111,100 112,110 C110,121 97,124 88,121 C86,112 86,102 90,94 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2"
            />

            {/* Iconic Bright Lime-Green Harness with Grey Trim */}
            <path
              d="M72,82 C84,80 98,84 106,96 C108,107 103,118 93,121 C82,122 72,116 69,105 C67,95 68,86 72,82 Z"
              fill="url(#luffyHarness)"
              stroke="#687275"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
            <path
              d="M72,82 C84,80 98,84 106,96 C108,107 103,118 93,121 C82,122 72,116 69,105 C67,95 68,86 72,82 Z"
              fill="none"
              stroke="#241B14"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Harness belly strap + buckle */}
            <path
              d="M57,108 L72,107"
              stroke="#7D8689"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <rect
              x="76"
              y="98"
              width="12"
              height="9"
              rx="2.5"
              fill="#3A4042"
              stroke="#1E2223"
              strokeWidth="1.5"
            />
            <circle cx="80" cy="102.5" r="1.5" fill="#D5FF8C" />
          </g>

          {/* 5. Near Hind Leg */}
          <g ref={hindNearRef}>
            <path
              d="M43,104 C39,117 41,134 45,143 C47,147 58,147 59,142 C60,134 57,120 59,108 C59,101 47,98 43,104 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Dark charcoal thigh cap */}
            <path
              d="M43,103 C44,97 56,97 58,105 C56,113 46,114 43,103 Z"
              fill="#3B3F46"
              stroke="#241B14"
              strokeWidth="2"
            />
            <ellipse
              cx="53"
              cy="143"
              rx="9"
              ry="5"
              fill="#EAA864"
              stroke="#241B14"
              strokeWidth="2.2"
            />
            <path
              d="M49,143 L49,147 M54,143 L54,147"
              stroke="#241B14"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* 6. Near Front Leg */}
          <g ref={frontNearRef}>
            <path
              d="M90,108 C88,122 89,136 92,144 C94,148 106,148 107,143 C108,135 105,121 104,108 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <ellipse
              cx="100"
              cy="144"
              rx="9"
              ry="5"
              fill="#F1BA78"
              stroke="#241B14"
              strokeWidth="2.2"
            />
            <path
              d="M96,144 L96,148 M101,144 L101,148"
              stroke="#241B14"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Cute paw pads visible when paw lifts to lick */}
            <g ref={pawPadsRef} opacity="0">
              <ellipse cx="100" cy="144" rx="4.2" ry="3" fill="#462F24" />
              <circle cx="95.5" cy="140.5" r="1.4" fill="#462F24" />
              <circle cx="100" cy="139.5" r="1.4" fill="#462F24" />
              <circle cx="104.5" cy="140.5" r="1.4" fill="#462F24" />
            </g>
          </g>

          {/* 7. Articulated Head Group */}
          <g ref={headRef}>
            {/* Left Floppy Yorkie Ear (far) */}
            <g ref={earLeftRef}>
              <path
                d="M92,46 C77,42 66,48 69,62 C73,67 84,65 92,58 Z"
                fill="#44484F"
                stroke="#241B14"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M89,49 C78,48 72,53 74,60 C80,62 86,58 90,54 Z"
                fill="#D9904A"
              />
            </g>

            {/* Right Floppy Yorkie Ear (near) */}
            <g ref={earRightRef}>
              <path
                d="M128,46 C143,40 155,46 151,61 C146,66 135,64 128,57 Z"
                fill="#44484F"
                stroke="#241B14"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M130,49 C141,47 147,52 145,59 C139,61 133,57 129,53 Z"
                fill="#D9904A"
              />
            </g>

            {/* Iconic Yorkie Topknot Ponytail + Tan Band */}
            <path
              d="M111,33 C103,20 96,17 97,13 C102,15 107,21 110,28 C108,17 110,8 113,6 C115,10 115,20 114,28 C119,17 126,11 129,12 C126,18 120,24 115,32 C121,25 129,23 132,26 C126,30 119,33 114,35 Z"
              fill="#6A6D73"
              stroke="#241B14"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect
              x="106"
              y="32"
              width="12"
              height="4.5"
              rx="2.2"
              fill="#E3B178"
              stroke="#241B14"
              strokeWidth="1.6"
            />

            {/* Main Fluffy Head Silhouette */}
            <path
              d="M85,62 C82,45 96,34 112,34 C128,34 142,46 139,63 C145,70 143,83 132,87 C125,94 103,95 94,88 C82,84 79,71 85,62 Z"
              fill="url(#luffyFurTan)"
              stroke="#241B14"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Silver-Grey Crown & Eyebrow Fur */}
            <path
              d="M88,58 C88,43 99,35 112,35 C125,35 135,44 135,58 C129,51 120,49 112,56 C104,49 95,51 88,58 Z"
              fill="#8D9096"
              stroke="#241B14"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M112,37 L112,54 M104,40 L108,52 M120,40 L116,52"
              stroke="#D2D4D8"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Rosy Cheeks (for intense pooping squat!) */}
            <ellipse
              ref={blushLeftRef}
              cx="93"
              cy="76"
              rx="6.5"
              ry="4"
              fill="#FF7E8A"
              opacity="0"
            />
            <ellipse
              ref={blushRightRef}
              cx="133"
              cy="76"
              rx="6.5"
              ry="4"
              fill="#FF7E8A"
              opacity="0"
            />

            {/* Big Expressive Cartoon Eyes */}
            <g ref={eyeGroupLeftRef}>
              <ellipse
                cx="103"
                cy="66"
                rx="8.2"
                ry="8.8"
                fill="url(#luffyEyeWhite)"
                stroke="#241B14"
                strokeWidth="2"
              />
              <g ref={pupilLeftRef}>
                <circle cx="104.5" cy="66.5" r="4.6" fill="#6F3713" />
                <circle cx="104.8" cy="66.5" r="2.7" fill="#17120E" />
                <circle cx="106.3" cy="64.5" r="1.6" fill="#FFFFFF" />
              </g>
              <rect
                ref={eyelidLeftRef}
                x="94"
                y="56"
                width="18"
                height="0"
                rx="4"
                fill="#D78E49"
                stroke="#241B14"
                strokeWidth="1.2"
              />
              <path
                ref={squintLeftRef}
                d="M96,67 Q103,60 110,67"
                fill="none"
                stroke="#241B14"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0"
              />
            </g>

            <g ref={eyeGroupRightRef}>
              <ellipse
                cx="124"
                cy="66"
                rx="8.2"
                ry="8.8"
                fill="url(#luffyEyeWhite)"
                stroke="#241B14"
                strokeWidth="2"
              />
              <g ref={pupilRightRef}>
                <circle cx="122.5" cy="66.5" r="4.6" fill="#6F3713" />
                <circle cx="122.8" cy="66.5" r="2.7" fill="#17120E" />
                <circle cx="124.3" cy="64.5" r="1.6" fill="#FFFFFF" />
              </g>
              <rect
                ref={eyelidRightRef}
                x="115"
                y="56"
                width="18"
                height="0"
                rx="4"
                fill="#D78E49"
                stroke="#241B14"
                strokeWidth="1.2"
              />
              <path
                ref={squintRightRef}
                d="M117,67 Q124,60 131,67"
                fill="none"
                stroke="#241B14"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0"
              />
            </g>

            {/* Open Mouth Cavity + Tiny Teeth + Elastic Pink Tongue */}
            <path
              ref={mouthCavityRef}
              d="M104,79 Q115,77 126,79 C125,89 120,93 115,93 C110,93 105,89 104,79 Z"
              fill="#3E171B"
              stroke="#241B14"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <g ref={teethRef}>
              <polygon points="107,80 109,84 111,80" fill="#FFFFFF" />
              <polygon points="119,80 121,84 123,80" fill="#FFFFFF" />
            </g>
            <g ref={tongueRef}>
              <path
                d="M110,83 C109,94 111,101 115,101 C119,101 121,94 120,83 Z"
                fill="url(#luffyTongue)"
                stroke="#A83252"
                strokeWidth="1.6"
              />
              <line
                x1="115"
                y1="85"
                x2="115"
                y2="96"
                stroke="#C94668"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </g>

            {/* Fluffy Mustache Lip Arcs */}
            <path
              d="M99,77 Q108,82 115,78 Q122,82 131,77"
              fill="none"
              stroke="#241B14"
              strokeWidth="2.1"
              strokeLinecap="round"
            />

            {/* Glossy Black Button Nose */}
            <g ref={noseRef}>
              <ellipse
                cx="115"
                cy="74"
                rx="6.2"
                ry="4.5"
                fill="#1E1E22"
                stroke="#0F0F12"
                strokeWidth="1.6"
              />
              <ellipse cx="113.2" cy="72.4" rx="2.2" ry="1.1" fill="#7D828A" />
            </g>
          </g>
        </g>
      </svg>
    );
  }
);
